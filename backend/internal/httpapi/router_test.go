package httpapi_test

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Jyunlion/english_vocabulary/backend/internal/auth"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/httpapi"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

const (
	password     = "a-long-password"
	trackContent = "ID3456789"
)

type client struct {
	t         *testing.T
	handler   http.Handler
	cookie    *http.Cookie
	staticDir string
	pool      *pgxpool.Pool
}

func newClient(t *testing.T) *client {
	t.Helper()
	pool := postgrestest.New(t)
	store := book.NewStore(pool)
	if err := store.Import(context.Background(), booktest.File("alpha", "beta")); err != nil {
		t.Fatal(err)
	}
	if err := store.SaveAudio(context.Background(), 1, []byte(trackContent)); err != nil {
		t.Fatal(err)
	}
	static := t.TempDir()
	if err := os.WriteFile(filepath.Join(static, "index.html"), []byte("<title>app</title>"), 0o600); err != nil {
		t.Fatal(err)
	}
	return &client{t: t, staticDir: static, pool: pool, handler: httpapi.NewRouter(httpapi.Options{
		Auth:      auth.NewService(pool, password),
		Study:     study.NewService(study.NewStore(pool), store, time.UTC, time.Now),
		Book:      store,
		StaticDir: static,
	})}
}

func (c *client) do(method, path, body string, headers ...string) *httptest.ResponseRecorder {
	c.t.Helper()
	request := httptest.NewRequest(method, path, strings.NewReader(body))
	for i := 0; i+1 < len(headers); i += 2 {
		request.Header.Set(headers[i], headers[i+1])
	}
	if c.cookie != nil {
		request.AddCookie(c.cookie)
	}
	recorder := httptest.NewRecorder()
	c.handler.ServeHTTP(recorder, request)
	return recorder
}

func (c *client) expect(status int, method, path, body string) *httptest.ResponseRecorder {
	c.t.Helper()
	response := c.do(method, path, body)
	if response.Code != status {
		c.t.Fatalf("%s %s: got %d %s, want %d", method, path, response.Code, response.Body, status)
	}
	return response
}

func (c *client) signIn() {
	c.t.Helper()
	response := c.expect(http.StatusNoContent, "POST", "/api/session", `{"password":"`+password+`"}`)
	c.cookie = response.Result().Cookies()[0]
	if !c.cookie.HttpOnly || c.cookie.SameSite != http.SameSiteStrictMode {
		c.t.Fatalf("cookie %+v", c.cookie)
	}
}

func TestBookContentNeedsSignIn(t *testing.T) {
	c := newClient(t)
	for _, path := range []string{"/api/session", "/api/summary", "/api/queue", "/api/queue/tomorrow", "/api/sections", "/api/sections/1", "/api/words?q=alpha", "/api/unlearned-words", "/api/audio", "/api/audio/1", "/api/backup", "/api/readings", "/api/readings/1", "/api/readings/1/words", "/api/words/1/families", "/api/saved-words", "/api/exam-results"} {
		c.expect(http.StatusUnauthorized, "GET", path, "")
	}
	c.expect(http.StatusUnauthorized, "PUT", "/api/settings", `{"newPerDay":5}`)
	c.expect(http.StatusUnauthorized, "PUT", "/api/audio/1", trackContent)
	c.expect(http.StatusUnauthorized, "PUT", "/api/backup", "{}")
	c.expect(http.StatusUnauthorized, "PUT", "/api/practice-answers/0191f8a4-0000-7000-8000-000000000001", "")
	c.expect(http.StatusUnauthorized, "PUT", "/api/readings/1/finished", "")
	c.expect(http.StatusUnauthorized, "DELETE", "/api/readings/1/finished", "")
	c.expect(http.StatusUnauthorized, "POST", "/api/imports", booktest.JSON("unlockable", "root"))
	c.expect(http.StatusOK, "GET", "/api/health", "")
}

func TestSignOutEndsSession(t *testing.T) {
	c := newClient(t)
	c.signIn()
	c.expect(http.StatusNoContent, "GET", "/api/session", "")
	signedOut := c.expect(http.StatusNoContent, "DELETE", "/api/session", "")
	if cleared := signedOut.Header().Get("Clear-Site-Data"); cleared != `"cache"` {
		t.Fatalf("audio and pages stay in the browser: %q", cleared)
	}
	c.expect(http.StatusUnauthorized, "GET", "/api/session", "")
}

func TestSignOutOthersKeepsThisDevice(t *testing.T) {
	c := newClient(t)
	c.expect(http.StatusUnauthorized, "DELETE", "/api/sessions/others", "")
	c.signIn()
	lost := c.cookie
	c.signIn()
	kept := c.cookie
	c.expect(http.StatusNoContent, "DELETE", "/api/sessions/others", "")
	c.expect(http.StatusNoContent, "GET", "/api/session", "")
	c.cookie = lost
	c.expect(http.StatusUnauthorized, "GET", "/api/summary", "")
	c.cookie = kept
	c.expect(http.StatusOK, "GET", "/api/summary", "")
}

func TestSignInAttemptsAreLimited(t *testing.T) {
	c := newClient(t)
	for range 5 {
		c.expect(http.StatusUnauthorized, "POST", "/api/session", `{"password":"wrong"}`)
	}
	c.expect(http.StatusTooManyRequests, "POST", "/api/session", `{"password":"`+password+`"}`)
}

func TestSomeoneElsesAttemptsDoNotBlockTheOwner(t *testing.T) {
	c := newClient(t)
	attempt := func(forwarded, given string) int {
		return c.do("POST", "/api/session", `{"password":"`+given+`"}`, "X-Forwarded-For", forwarded).Code
	}
	for i := range 5 {
		if code := attempt(fmt.Sprintf("192.0.2.%d, 198.51.100.7", i), "wrong"); code != http.StatusUnauthorized {
			t.Fatalf("attempt %d: got %d", i, code)
		}
	}
	if code := attempt("203.0.113.5, 198.51.100.7", "wrong"); code != http.StatusTooManyRequests {
		t.Fatalf("an address the visitor made up reset the limit: got %d", code)
	}
	if code := attempt("203.0.113.5", password); code != http.StatusNoContent {
		t.Fatalf("the owner was blocked: got %d", code)
	}
	for i := range 5 {
		attempt(fmt.Sprintf("2001:db8:1:2::%d", i), "wrong")
	}
	if code := attempt("2001:db8:1:2::9", "wrong"); code != http.StatusTooManyRequests {
		t.Fatalf("another address in the same network reset the limit: got %d", code)
	}
}

func TestStudyFlow(t *testing.T) {
	c := newClient(t)
	c.signIn()
	var queue study.Queue
	response := c.expect(http.StatusOK, "GET", "/api/queue", "")
	if err := json.Unmarshal(response.Body.Bytes(), &queue); err != nil {
		t.Fatal(err)
	}
	if len(queue.Items) != 2 || queue.Items[0].Word.ID < 1 {
		t.Fatalf("got %+v", queue)
	}
	c.expect(http.StatusNoContent, "PUT", "/api/words/1/card", "")
	c.expect(http.StatusUnprocessableEntity, "PUT", "/api/words/1/reviews/"+uuid.NewString(), `{"rating":"hard"}`)
	c.expect(http.StatusBadRequest, "PUT", "/api/words/1/reviews/not-an-id", `{"rating":"easy"}`)
	c.expect(http.StatusBadRequest, "DELETE", "/api/words/1/reviews/not-an-id", "")
	mistaken := "/api/words/1/reviews/" + uuid.NewString()
	c.expect(http.StatusOK, "PUT", mistaken, `{"rating":"recalled"}`)
	c.expect(http.StatusNoContent, "DELETE", mistaken, "")
	c.expect(http.StatusOK, "PUT", "/api/words/1/reviews/"+uuid.NewString(), `{"rating":"easy"}`)
	c.expect(http.StatusConflict, "PUT", "/api/words/1/reviews/"+uuid.NewString(), `{"rating":"easy"}`)
	c.expect(http.StatusNotFound, "PUT", "/api/words/99/card", "")
	c.expect(http.StatusOK, "GET", "/api/sections/1", "")
	c.expect(http.StatusNotFound, "GET", "/api/sections/99", "")
}

func TestSettingsAreValidated(t *testing.T) {
	c := newClient(t)
	c.signIn()
	for _, body := range []string{`{}`, `{"newPerDay":-1}`, `{"newPerDay":51}`} {
		c.expect(http.StatusUnprocessableEntity, "PUT", "/api/settings", body)
	}
	for _, body := range []string{`{"reviewsPerRound":9}`, `{"reviewsPerRound":101}`, `{"reviewsPerRound":30,"newPerDay":10}`, `{"daysPerWeek":-1}`, `{"daysPerWeek":8}`, `{"targetDate":"soon"}`} {
		c.expect(http.StatusUnprocessableEntity, "PUT", "/api/settings", body)
	}
	c.expect(http.StatusNoContent, "PUT", "/api/settings", `{"reviewsPerRound":20}`)
	c.expect(http.StatusBadRequest, "PUT", "/api/settings", `{"other":1}`)
	c.expect(http.StatusNoContent, "PUT", "/api/settings", `{"newPerDay":1}`)
	var summary study.Summary
	if err := json.Unmarshal(c.expect(http.StatusOK, "GET", "/api/summary", "").Body.Bytes(), &summary); err != nil {
		t.Fatal(err)
	}
	if summary.NewPerDay != 1 || summary.NewInRound != 1 {
		t.Fatalf("got %+v", summary)
	}
	c.expect(http.StatusUnprocessableEntity, "POST", "/api/extra-words", `{"count":31}`)
	c.expect(http.StatusNoContent, "POST", "/api/extra-words", `{"count":30}`)
	c.expect(http.StatusNoContent, "DELETE", "/api/extra-words", "")
	c.expect(http.StatusNoContent, "POST", "/api/reviews/tomorrow", `{"wordIds":[1]}`)
}

func TestSearch(t *testing.T) {
	c := newClient(t)
	c.signIn()
	c.expect(http.StatusOK, "POST", "/api/imports", booktest.JSON("unlockable", "root"))
	for query, want := range map[string][]string{
		"BETA":      {"beta"},
		"al":        {"alpha"},
		"a":         {"alpha", "beta", "unlockable"},
		"解鎖":        {"unlockable"},
		"鎖匠":        {"unlockable"},
		"locks":     {"unlockable"},
		"smith":     {},
		"%":         {},
		"zzz":       {},
		"alhpa":     {"alpha"},
		"unlokabel": {"unlockable"},
	} {
		var found study.SearchResults
		response := c.expect(http.StatusOK, "GET", "/api/words?q="+url.QueryEscape(query), "")
		if err := json.Unmarshal(response.Body.Bytes(), &found); err != nil {
			t.Fatal(err)
		}
		misspelled := query == "alhpa" || query == "unlokabel"
		if found.Similar != misspelled {
			t.Errorf("%q: got similar %v", query, found.Similar)
		}
		got := []string{}
		for _, word := range found.Words {
			got = append(got, word.Headword)
			if word.Affix == "" || word.Status != "new" {
				t.Errorf("%q: got %+v", query, word)
			}
		}
		if !slices.Equal(got, want) {
			t.Errorf("%q: got %v, want %v", query, got, want)
		}
	}
	c.expect(http.StatusUnprocessableEntity, "GET", "/api/words?q=+", "")
	c.expect(http.StatusUnprocessableEntity, "GET", "/api/words?q="+strings.Repeat("a", 51), "")
	c.expect(http.StatusUnprocessableEntity, "GET", "/api/words?q=%00", "")
}

func TestPracticeAnswersCanBeSentTwiceAndUndone(t *testing.T) {
	c := newClient(t)
	c.signIn()
	path := "/api/practice-answers/0191f8a4-0000-7000-8000-000000000001"
	for _, method := range []string{"PUT", "PUT", "DELETE", "DELETE"} {
		c.expect(http.StatusNoContent, method, path, "")
	}
	c.expect(http.StatusBadRequest, "PUT", "/api/practice-answers/first", "")
}

func TestARecordSentLateCountsOnItsOwnDay(t *testing.T) {
	c := newClient(t)
	c.signIn()
	earlier := time.Now().AddDate(0, 0, -2).Format(time.DateOnly)
	for i, day := range []string{earlier, "yesterday"} {
		path := fmt.Sprintf("/api/practice-answers/0191f8a4-0000-7000-8000-00000000000%d", i)
		if response := c.do("PUT", path, "", "Study-Day", day); response.Code != http.StatusNoContent {
			t.Fatalf("got %d %s", response.Code, response.Body)
		}
	}
	var history struct {
		Days []struct{ Date string }
	}
	if err := json.Unmarshal(c.expect(http.StatusOK, "GET", "/api/history", "").Body.Bytes(), &history); err != nil {
		t.Fatal(err)
	}
	if len(history.Days) != 2 || !slices.ContainsFunc(history.Days, func(day struct{ Date string }) bool { return day.Date == earlier }) {
		t.Fatalf("got %+v", history)
	}
}

func TestUseAnswersAreRecordedAndListed(t *testing.T) {
	c := newClient(t)
	path := "/api/use-answers/0191f8a4-0000-7000-8000-000000000002"
	c.expect(http.StatusUnauthorized, "GET", "/api/use-answers", "")
	c.expect(http.StatusUnauthorized, "PUT", path, `{"wordId":1,"clue":"word-form","isRight":true}`)
	c.signIn()
	c.expect(http.StatusNoContent, "PUT", path, `{"wordId":1,"clue":"word-form","isRight":true}`)
	c.expect(http.StatusUnprocessableEntity, "PUT", path, `{"wordId":1,"clue":"spelling","isRight":true}`)
	c.expect(http.StatusNoContent, "PUT", "/api/reading-answers/0191f8a4-0000-7000-8000-000000000003", `{"readingId":1,"kind":"passage-gap","place":1,"isRight":true}`)
	c.expect(http.StatusUnprocessableEntity, "PUT", "/api/reading-answers/0191f8a4-0000-7000-8000-000000000004", `{"readingId":1,"kind":"word-form","place":1,"isRight":true}`)
	c.expect(http.StatusBadRequest, "PUT", "/api/use-answers/first", `{"wordId":1,"clue":"word-form","isRight":true}`)
	if got := strings.TrimSpace(c.expect(http.StatusOK, "GET", "/api/use-answers", "").Body.String()); !strings.HasPrefix(got, `{"missed":[],"results":{`) {
		t.Fatalf("got %s", got)
	}
}

func TestExamResultCanBeSentTwice(t *testing.T) {
	c := newClient(t)
	path := "/api/exam-results/0191f8a4-0000-7000-8000-000000000001"
	c.expect(http.StatusUnauthorized, "PUT", path, `{"correct":15,"total":20}`)
	c.signIn()
	for range 2 {
		c.expect(http.StatusNoContent, "PUT", path, `{"correct":15,"total":20}`)
	}
	if got := c.expect(http.StatusOK, "GET", "/api/exam-results", "").Body.String(); strings.Count(got, `"correct":15,"total":20`) != 1 {
		t.Fatalf("got %s", got)
	}
	c.expect(http.StatusUnprocessableEntity, "PUT", path, `{"correct":21,"total":20}`)
	c.expect(http.StatusBadRequest, "PUT", "/api/exam-results/first", `{"correct":15,"total":20}`)
}

func TestSavedWordsAreListedUntilRemoved(t *testing.T) {
	c := newClient(t)
	c.signIn()
	path := "/api/saved-words/top%20up"
	c.expect(http.StatusUnprocessableEntity, "PUT", path, `{"meaning":" "}`)
	c.expect(http.StatusNoContent, "PUT", path, `{"meaning":"加滿","sentence":"Top up the tank.","focus":"Top up"}`)
	c.expect(http.StatusNoContent, "PUT", path+"/remembered", "")
	if got := c.expect(http.StatusOK, "GET", "/api/saved-words", "").Body.String(); !strings.Contains(got, `"term":"top up"`) || !strings.Contains(got, `"isWaiting":false`) {
		t.Fatalf("got %s", got)
	}
	c.expect(http.StatusNoContent, "DELETE", path+"/remembered", "")
	c.expect(http.StatusNoContent, "DELETE", path, "")
	if got := c.expect(http.StatusOK, "GET", "/api/saved-words", "").Body.String(); !strings.Contains(got, `"words":[]`) {
		t.Fatalf("got %s", got)
	}
}

func TestAnUndoneAnswerPutsBackWhatWasRemembered(t *testing.T) {
	c := newClient(t)
	c.signIn()
	path := "/api/saved-words/top%20up"
	c.expect(http.StatusNoContent, "PUT", path, `{"meaning":"加滿"}`)
	send := func(method, header, answer, want string) {
		t.Helper()
		if response := c.do(method, path+"/remembered", "", header, answer); response.Code != http.StatusNoContent {
			t.Fatalf("got %d", response.Code)
		}
		if got := c.expect(http.StatusOK, "GET", "/api/saved-words", "").Body.String(); !strings.Contains(got, want) {
			t.Fatalf("got %s, want %s", got, want)
		}
	}
	remembered, forgotten := uuid.NewString(), uuid.NewString()
	send("PUT", "Answer-Id", remembered, `"times":1`)
	send("DELETE", "Answer-Id", forgotten, `"times":0`)
	send("DELETE", "Undo-Answer", forgotten, `"times":1`)
	send("DELETE", "Undo-Answer", forgotten, `"times":1`)
	send("DELETE", "Answer-Id", "", `"times":0`)
}

func TestKeptSentencesAreListedUntilDropped(t *testing.T) {
	c := newClient(t)
	c.signIn()
	path := "/api/kept-sentences/" + uuid.NewString()
	c.expect(http.StatusUnprocessableEntity, "PUT", path, `{"text":" "}`)
	c.expect(http.StatusNotFound, "PUT", "/api/kept-sentences/1", `{"text":"Top up the tank."}`)
	c.expect(http.StatusNoContent, "PUT", path, `{"text":"Top up the tank.","translation":"把油加滿。","source":"A Long Drive"}`)
	c.expect(http.StatusNoContent, "PUT", path, `{"text":"Top up the tank."}`)
	c.expect(http.StatusNoContent, "PUT", "/api/kept-sentences/"+uuid.NewString(), `{"text":"Top up the tank."}`)
	if got := c.expect(http.StatusOK, "GET", "/api/kept-sentences", "").Body.String(); strings.Count(got, "Top up") != 1 || !strings.Contains(got, "A Long Drive") {
		t.Fatalf("got %s", got)
	}
	c.expect(http.StatusNoContent, "DELETE", path, "")
	c.expect(http.StatusNoContent, "PUT", path, `{"text":"Top up the tank.","keptAt":"2020-03-01T08:00:00Z"}`)
	if got := c.expect(http.StatusOK, "GET", "/api/kept-sentences", "").Body.String(); !strings.Contains(got, "2020-03-01T") {
		t.Fatalf("a sentence put back lost its date: %s", got)
	}
	c.expect(http.StatusNoContent, "DELETE", path, "")
	if got := c.expect(http.StatusOK, "GET", "/api/kept-sentences", "").Body.String(); !strings.Contains(got, `"sentences":[]`) {
		t.Fatalf("got %s", got)
	}
}

func TestBackupRoundTrip(t *testing.T) {
	c := newClient(t)
	c.signIn()
	c.expect(http.StatusNoContent, "PUT", "/api/words/1/card", "")
	c.expect(http.StatusOK, "GET", "/api/backup?automatic=true", "")
	saved := c.expect(http.StatusOK, "GET", "/api/backup", "")
	if disposition := saved.Header().Get("Content-Disposition"); !strings.HasPrefix(disposition, "attachment;") {
		t.Fatalf("got %q", disposition)
	}
	if got := c.expect(http.StatusOK, "PUT", "/api/backup", saved.Body.String()).Body.String(); !strings.Contains(got, `"missingReadings":0`) {
		t.Fatalf("got %s", got)
	}
	c.expect(http.StatusConflict, "PUT", "/api/backup", strings.Replace(saved.Body.String(), "alpha", "gamma", 1))
	c.expect(http.StatusUnprocessableEntity, "PUT", "/api/backup", booktest.JSON("unlockable", "root"))
	c.expect(http.StatusUnprocessableEntity, "PUT", "/api/backup", `{"version":2}`)
}

func TestAudioSupportsRanges(t *testing.T) {
	c := newClient(t)
	c.signIn()
	response := c.do("GET", "/api/audio/1", "", "Range", "bytes=2-4")
	if response.Code != http.StatusPartialContent || response.Body.String() != "345" {
		t.Fatalf("got %d %q", response.Code, response.Body)
	}
	for _, track := range []string{"2", "1000", "..%2f001"} {
		c.expect(http.StatusNotFound, "GET", "/api/audio/"+track, "")
	}
}

func TestAudioIsRevalidatedByHash(t *testing.T) {
	c := newClient(t)
	c.signIn()
	etag := c.expect(http.StatusOK, "GET", "/api/audio/1", "").Header().Get("ETag")
	if response := c.do("GET", "/api/audio/1", "", "If-None-Match", etag); response.Code != http.StatusNotModified {
		t.Fatalf("got %d", response.Code)
	}
}

func TestUploadAudio(t *testing.T) {
	c := newClient(t)
	c.signIn()
	c.expect(http.StatusUnprocessableEntity, "PUT", "/api/audio/2", "not audio")
	c.expect(http.StatusNotFound, "PUT", "/api/audio/1000", trackContent)
	c.expect(http.StatusRequestEntityTooLarge, "PUT", "/api/audio/2", "ID3"+strings.Repeat("0", book.MaxAudioBytes))
	c.expect(http.StatusNoContent, "PUT", "/api/audio/2", "ID3 new")
	if got := c.expect(http.StatusOK, "GET", "/api/audio/2", "").Body.String(); got != "ID3 new" {
		t.Fatalf("got %q", got)
	}
	var list struct{ Tracks []book.AudioTrack }
	if err := json.Unmarshal(c.expect(http.StatusOK, "GET", "/api/audio", "").Body.Bytes(), &list); err != nil {
		t.Fatal(err)
	}
	if len(list.Tracks) != 2 || list.Tracks[1].Track != 2 {
		t.Fatalf("got %+v", list)
	}
}

func TestLastImportSaysWhetherEveryFileArrived(t *testing.T) {
	c := newClient(t)
	c.signIn()
	lastImport := func() book.LastImport {
		t.Helper()
		var last book.LastImport
		if err := json.Unmarshal(c.expect(http.StatusOK, "GET", "/api/imports", "").Body.Bytes(), &last); err != nil {
			t.Fatal(err)
		}
		return last
	}
	started := time.Now().Add(-time.Minute)
	const glosses = `{"glosses": [{"word": "harbor", "meaning": "港口"}]}`
	c.expect(http.StatusOK, "POST", "/api/imports", glosses)
	if last := lastImport(); !last.Unfinished {
		t.Fatalf("got %+v before the last file", last)
	}
	c.expect(http.StatusNoContent, "POST", "/api/imports/finished", "")
	finished := lastImport()
	if finished.Unfinished || finished.ImportedAt == nil || finished.ImportedAt.Before(started) {
		t.Fatalf("got %+v after the last file", finished)
	}
	c.expect(http.StatusOK, "POST", "/api/imports", glosses)
	again := lastImport()
	if !again.Unfinished || again.ImportedAt == nil || !again.ImportedAt.Equal(*finished.ImportedAt) {
		t.Fatalf("got %+v after another import stopped halfway", again)
	}
}

func TestLastImportSaysWhenContentChanged(t *testing.T) {
	c := newClient(t)
	c.signIn()
	started := time.Now().Add(-time.Minute)
	c.expect(http.StatusOK, "POST", "/api/imports", `{"glosses": [{"word": "harbor", "meaning": "港口"}, {"word": "boat", "meaning": "船"}]}`)
	c.expect(http.StatusNoContent, "POST", "/api/imports/finished", "")
	var last book.LastImport
	if err := json.Unmarshal(c.expect(http.StatusOK, "GET", "/api/imports", "").Body.Bytes(), &last); err != nil {
		t.Fatal(err)
	}
	if last.GlossCount != 2 || last.ImportedAt == nil || last.ImportedAt.Before(started) {
		t.Fatalf("got %+v", last)
	}
}

func TestUploadWordsKeepsOtherFilesAndProgress(t *testing.T) {
	c := newClient(t)
	c.signIn()
	c.expect(http.StatusNoContent, "PUT", "/api/words/1/card", "")
	response := c.expect(http.StatusOK, "POST", "/api/imports", booktest.JSON("unlockable", "root"))
	if got := strings.TrimSpace(response.Body.String()); got != `{"affixCount":0,"collocationCount":0,"frequencyCount":0,"glossCount":0,"guideCount":0,"mixUpCount":0,"nearSynonymCount":0,"originCount":0,"patternCount":0,"readingCount":0,"sentenceCount":0,"usageNoteCount":0,"wordCount":1,"wordFormCount":0}` {
		t.Fatalf("got %s", got)
	}
	var summary study.Summary
	if err := json.Unmarshal(c.expect(http.StatusOK, "GET", "/api/summary", "").Body.Bytes(), &summary); err != nil {
		t.Fatal(err)
	}
	if summary.WordCount != 3 || summary.IntroducedToday != 1 {
		t.Fatalf("got %+v", summary)
	}
	c.expect(http.StatusUnprocessableEntity, "POST", "/api/imports", booktest.JSON("unlockable", "other"))
	c.expect(http.StatusConflict, "POST", "/api/imports", booktest.Encode(t, booktest.File("beta")))
}

func TestStaticFallsBackToApp(t *testing.T) {
	c := newClient(t)
	response := c.expect(http.StatusOK, "GET", "/book/3", "")
	if !strings.Contains(response.Body.String(), "app") {
		t.Fatalf("got %q", response.Body)
	}
	c.expect(http.StatusNotFound, "GET", "/assets/missing.js", "")
}

func TestPageFollowsARollbackToAnOlderVersion(t *testing.T) {
	c := newClient(t)
	page := filepath.Join(c.staticDir, "index.html")
	opened := c.expect(http.StatusOK, "GET", "/", "").Header()
	revalidate := []string{"If-None-Match", opened.Get("ETag"), "If-Modified-Since", opened.Get("Last-Modified")}
	if response := c.do("GET", "/", "", revalidate...); response.Code != http.StatusNotModified {
		t.Fatalf("unchanged page: got %d", response.Code)
	}
	if err := os.WriteFile(page, []byte("<title>older</title>"), 0o600); err != nil {
		t.Fatal(err)
	}
	lastYear := time.Now().AddDate(-1, 0, 0)
	if err := os.Chtimes(page, lastYear, lastYear); err != nil {
		t.Fatal(err)
	}
	if response := c.do("GET", "/", "", revalidate...); !strings.Contains(response.Body.String(), "older") {
		t.Fatalf("got %d %q", response.Code, response.Body)
	}
}

func TestPagesOnlyLoadContentFromThisSite(t *testing.T) {
	policy := newClient(t).do("GET", "/", "").Header().Get("Content-Security-Policy")
	if !strings.HasPrefix(policy, "default-src 'self';") || !strings.Contains(policy, "frame-ancestors 'none'") {
		t.Fatalf("got %q", policy)
	}
}

func TestTextIsCompressedButAudioIsNot(t *testing.T) {
	c := newClient(t)
	c.signIn()
	page := strings.Repeat("<p>page</p>", 500)
	if err := os.WriteFile(filepath.Join(c.staticDir, "index.html"), []byte(page), 0o600); err != nil {
		t.Fatal(err)
	}
	compressed := c.do("GET", "/", "", "Accept-Encoding", "gzip")
	if compressed.Header().Get("Content-Encoding") != "gzip" || compressed.Body.Len() >= len(page)/2 {
		t.Fatalf("got %v, %d bytes", compressed.Header(), compressed.Body.Len())
	}
	if plain := c.do("GET", "/", ""); plain.Header().Get("Content-Encoding") != "" || plain.Body.String() != page {
		t.Fatalf("got %v", plain.Header())
	}
	audio := c.do("GET", "/api/audio/1", "", "Accept-Encoding", "gzip", "Range", "bytes=2-4")
	if audio.Code != http.StatusPartialContent || audio.Header().Get("Content-Encoding") != "" || audio.Body.String() != "345" {
		t.Fatalf("got %d %v", audio.Code, audio.Header())
	}
}

func TestAssetsAreServedInTheSmallestFormTheBrowserReads(t *testing.T) {
	c := newClient(t)
	assets := filepath.Join(c.staticDir, "assets")
	if err := os.Mkdir(assets, 0o700); err != nil {
		t.Fatal(err)
	}
	for name, content := range map[string]string{"app-1.js": "let plain", "app-1.js.br": "brotli", "app-1.js.gz": "gzipped", "font-1.woff2": "font"} {
		if err := os.WriteFile(filepath.Join(assets, name), []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	for _, want := range []struct{ path, accepts, encoding, body string }{
		{"/assets/app-1.js", "gzip, deflate, br, zstd", "br", "brotli"},
		{"/assets/app-1.js", "gzip, br;q=0", "gzip", "gzipped"},
		{"/assets/app-1.js", "GZIP; q=0.5", "gzip", "gzipped"},
		{"/assets/app-1.js", "", "", "let plain"},
		{"/assets/font-1.woff2", "gzip, br", "", "font"},
	} {
		response := c.do("GET", want.path, "", "Accept-Encoding", want.accepts)
		header := response.Header()
		if response.Code != http.StatusOK || header.Get("Content-Encoding") != want.encoding || response.Body.String() != want.body {
			t.Errorf("%+v: got %d %v %q", want, response.Code, header, response.Body)
		}
		if vary := header.Values("Vary"); !slices.Equal(vary, []string{"Accept-Encoding"}) || !strings.Contains(header.Get("Cache-Control"), "immutable") {
			t.Errorf("%+v: got %v", want, header)
		}
		if strings.HasSuffix(want.path, ".js") && !strings.HasPrefix(header.Get("Content-Type"), "text/javascript") {
			t.Errorf("%+v: got %v", want, header)
		}
	}
	etag := c.do("GET", "/assets/app-1.js", "", "Accept-Encoding", "br").Header().Get("ETag")
	if again := c.do("GET", "/assets/app-1.js", "", "Accept-Encoding", "br", "If-None-Match", etag); again.Code != http.StatusNotModified {
		t.Errorf("same form: got %d", again.Code)
	}
	if other := c.do("GET", "/assets/app-1.js", "", "Accept-Encoding", "gzip", "If-None-Match", etag); other.Code != http.StatusOK {
		t.Errorf("other form: got %d", other.Code)
	}
	if missing := c.do("GET", "/assets/app-0.js", "", "Accept-Encoding", "br"); missing.Code != http.StatusNotFound || missing.Header().Get("Cache-Control") != "" {
		t.Errorf("missing file: got %d %v", missing.Code, missing.Header())
	}
}

func TestOpeningTheAppExtendsAnAgingLogin(t *testing.T) {
	c := newClient(t)
	c.signIn()
	open := func(remaining string) (*httptest.ResponseRecorder, bool) {
		t.Helper()
		if _, err := c.pool.Exec(context.Background(), `UPDATE sessions SET expires_at = now() + $1::interval`, remaining); err != nil {
			t.Fatal(err)
		}
		response := c.do("GET", "/api/session", "")
		var extended bool
		if err := c.pool.QueryRow(context.Background(), `SELECT expires_at > now() + interval '89 days' FROM sessions`).Scan(&extended); err != nil {
			t.Fatal(err)
		}
		return response, extended
	}
	if response, extended := open("80 days"); response.Code != http.StatusNoContent || extended || len(response.Result().Cookies()) != 0 {
		t.Fatalf("a recent login was renewed: %v", response.Header())
	}
	if response, extended := open("59 days"); response.Code != http.StatusNoContent || !extended || len(response.Result().Cookies()) != 1 {
		t.Fatalf("an aging login was not renewed: %v", response.Header())
	}
	if response, extended := open("-1 minute"); response.Code != http.StatusUnauthorized || extended {
		t.Fatalf("an expired login was accepted: %d", response.Code)
	}
}

var finishedAt = regexp.MustCompile(`"finishedAt":"[^"]+",`)

func TestFinishedReadingSurvivesReimport(t *testing.T) {
	c := newClient(t)
	c.signIn()
	const file = `{"readings":[{"title":"A Pen","translation":"一枝筆","page":3,"extra":true,"paragraphs":[{"text":"A pen.","translation":"一枝筆。"}]}]}`
	c.expect(http.StatusOK, "POST", "/api/imports", file)
	c.expect(http.StatusNotFound, "PUT", "/api/readings/999/finished", "")
	c.expect(http.StatusNotFound, "DELETE", "/api/readings/999/finished", "")
	c.expect(http.StatusNoContent, "PUT", "/api/readings/1/finished", "")
	c.expect(http.StatusNoContent, "DELETE", "/api/readings/1/finished", "")
	c.expect(http.StatusUnprocessableEntity, "PUT", "/api/readings/1/finished", `{"seconds":0}`)
	c.expect(http.StatusNoContent, "PUT", "/api/readings/1/finished", `{"seconds":95}`)
	c.expect(http.StatusNoContent, "PUT", "/api/readings/1/finished", `{"seconds":5}`)
	c.expect(http.StatusNotFound, "PUT", "/api/readings/999/liked", "")
	c.expect(http.StatusNoContent, "PUT", "/api/readings/1/liked", "")
	c.expect(http.StatusOK, "POST", "/api/imports", file)
	got := finishedAt.ReplaceAllString(strings.TrimSpace(c.expect(http.StatusOK, "GET", "/api/readings", "").Body.String()), "")
	want := `{"readings":[{"id":1,"title":"A Pen","translation":"一枝筆","page":3,"extra":true,"own":false,"gapCount":0,"questionCount":0,"wordCount":2,"opening":"一枝筆。","finished":true,"gapsRight":null,"questionsRight":null,"gapsMissed":0,"questionsMissed":0,"missedOn":null,"readSeconds":95,"liked":true,"forgottenCount":0,"wordsLeft":2}]}`
	if got != want {
		t.Fatalf("got %s", got)
	}
}

func TestArticlesAreAddedAndDeleted(t *testing.T) {
	c := newClient(t)
	c.signIn()
	created := c.expect(http.StatusCreated, "POST", "/api/readings", `{"title":"Mine","text":"Hello there."}`)
	var article struct{ ID int64 }
	if err := json.Unmarshal(created.Body.Bytes(), &article); err != nil {
		t.Fatal(err)
	}
	c.expect(http.StatusConflict, "POST", "/api/readings", `{"title":"Mine","text":"Hello again."}`)
	c.expect(http.StatusUnprocessableEntity, "POST", "/api/readings", `{"title":"Empty","text":""}`)
	path := fmt.Sprintf("/api/readings/%d", article.ID)
	c.expect(http.StatusOK, "GET", path, "")
	c.expect(http.StatusNoContent, "PUT", path, `{"title":"Mine","text":"Hello again."}`)
	c.expect(http.StatusUnprocessableEntity, "PUT", path, `{"title":"Mine","text":""}`)
	c.expect(http.StatusNoContent, "DELETE", path, "")
	c.expect(http.StatusNotFound, "DELETE", path, "")
	c.expect(http.StatusNotFound, "PUT", path, `{"title":"Mine","text":"Hello again."}`)
}

func TestOfflineCopyHoldsWordsAndWholeReadings(t *testing.T) {
	c := newClient(t)
	c.expect(http.StatusUnauthorized, "GET", "/api/offline-copy", "")
	c.signIn()
	c.expect(http.StatusOK, "POST", "/api/imports", `{"readings":[{"title":"A Pen","translation":"一枝筆","page":3,"extra":true,"paragraphs":[{"text":"A pen.","translation":"一枝筆。"}],"questions":[{"question":"What is it?","answer":"A pen","distractors":["A cup","A key","A hat"],"paragraph":1,"explanation":"文章說是筆。"}]}]}`)
	c.expect(http.StatusCreated, "POST", "/api/readings", `{"title":"Mine","text":"Hello there."}`)
	var offline struct {
		Content  string
		Words    []struct{ Headword, Status string }
		Readings []struct {
			ID         int64
			Paragraphs []struct{ Text string }
			WordIDs    []int64
			Questions  []struct{ Answer string }
		}
	}
	if err := json.Unmarshal(c.expect(http.StatusOK, "GET", "/api/offline-copy", "").Body.Bytes(), &offline); err != nil {
		t.Fatal(err)
	}
	if len(offline.Words) == 0 || offline.Words[0].Headword == "" || offline.Words[0].Status != "new" {
		t.Fatalf("got words %+v", offline.Words)
	}
	if len(offline.Readings) != 2 || offline.Readings[1].Paragraphs[0].Text == "" || offline.Readings[1].WordIDs == nil {
		t.Fatalf("got readings %+v", offline.Readings)
	}
	if len(offline.Readings[1].Questions) != 1 || offline.Readings[0].Questions == nil {
		t.Fatalf("got readings %+v", offline.Readings)
	}

	c.expect(http.StatusNoContent, "PUT", fmt.Sprintf("/api/readings/%d/finished", offline.Readings[1].ID), "")
	c.expect(http.StatusNoContent, "PUT", "/api/words/1/known/"+uuid.NewString(), "")
	path := "/api/offline-copy?content=" + offline.Content
	var update struct {
		Content  string
		Words    []struct{}
		Progress struct {
			Words []struct {
				ID     int64
				Status string
				Known  bool
			}
			Readings []struct {
				ID       int64
				Finished bool
			}
		}
	}
	if err := json.Unmarshal(c.expect(http.StatusOK, "GET", path, "").Body.Bytes(), &update); err != nil {
		t.Fatal(err)
	}
	if update.Content != offline.Content || update.Words != nil || len(update.Progress.Words) != len(offline.Words) || len(update.Progress.Readings) != 2 {
		t.Fatalf("got %+v", update)
	}
	if !update.Progress.Words[0].Known || !update.Progress.Readings[1].Finished || update.Progress.Readings[0].Finished {
		t.Fatalf("got progress %+v", update.Progress)
	}

	c.expect(http.StatusNoContent, "PUT", "/api/words/1/note", `{"text":"mine"}`)
	if err := json.Unmarshal(c.expect(http.StatusOK, "GET", path, "").Body.Bytes(), &offline); err != nil {
		t.Fatal(err)
	}
	if offline.Content == update.Content || len(offline.Words) != len(update.Progress.Words) {
		t.Fatalf("a changed note did not send the whole copy again")
	}
}

func TestNotesAreValidated(t *testing.T) {
	c := newClient(t)
	c.signIn()
	c.expect(http.StatusNoContent, "PUT", "/api/words/1/note", `{"text":"mine"}`)
	c.expect(http.StatusUnprocessableEntity, "PUT", "/api/words/1/note", `{"text":"`+strings.Repeat("a", 501)+`"}`)
	c.expect(http.StatusNotFound, "PUT", "/api/words/999/note", `{"text":"mine"}`)
}

func TestReminderIsADailyCalendarEvent(t *testing.T) {
	c := newClient(t)
	c.expect(http.StatusUnauthorized, "GET", "/api/reminder.ics?time=07:30", "")
	c.signIn()
	c.expect(http.StatusBadRequest, "GET", "/api/reminder.ics?time=25:00", "")
	response := c.expect(http.StatusOK, "GET", "/api/reminder.ics?time=07:30", "")
	if got := response.Header().Get("Content-Type"); got != "text/calendar; charset=utf-8" {
		t.Fatalf("got %s", got)
	}
	for _, want := range []string{"T073000\r\n", "\r\nRRULE:FREQ=DAILY\r\n", "\r\nURL:http://example.com/\r\n"} {
		if !strings.Contains(response.Body.String(), want) {
			t.Errorf("missing %q in %s", want, response.Body)
		}
	}
}

func TestReminderCanSkipDays(t *testing.T) {
	c := newClient(t)
	c.signIn()
	c.expect(http.StatusBadRequest, "GET", "/api/reminder.ics?time=07:30&days=MO,XX", "")
	calendar := c.expect(http.StatusOK, "GET", "/api/reminder.ics?time=07:30&days=TU,SA", "").Body.String()
	if !strings.Contains(calendar, "\r\nRRULE:FREQ=WEEKLY;BYDAY=TU,SA\r\n") {
		t.Fatalf("got %s", calendar)
	}
	_, after, _ := strings.Cut(calendar, "DTSTART:")
	first, err := time.Parse("20060102", after[:8])
	if err != nil || (first.Weekday() != time.Tuesday && first.Weekday() != time.Saturday) {
		t.Fatalf("starts on %s, %v", first.Weekday(), err)
	}
}

func TestFinishOptionsNeedAPossibleWeek(t *testing.T) {
	c := newClient(t)
	c.signIn()
	c.expect(http.StatusOK, "GET", "/api/finish-options?daysPerWeek=3", "")
	c.expect(http.StatusOK, "GET", "/api/finish-options?daysPerWeek=2.45", "")
	c.expect(http.StatusOK, "GET", "/api/finish-options?daysPerWeek=recent", "")
	c.expect(http.StatusOK, "GET", "/api/postponed-words", "")
	c.expect(http.StatusBadRequest, "GET", "/api/finish-options?daysPerWeek=0", "")
	c.expect(http.StatusBadRequest, "GET", "/api/finish-options?daysPerWeek=NaN", "")
	c.expect(http.StatusBadRequest, "GET", "/api/finish-options?daysPerWeek=often", "")
	c.expect(http.StatusOK, "GET", "/api/finish-options?target=2999-01-01", "")
	c.expect(http.StatusBadRequest, "GET", "/api/finish-options?target=2020-01-01", "")
	c.expect(http.StatusBadRequest, "GET", "/api/finish-options?target=soon", "")
}

func TestRelatedTermsAreRemembered(t *testing.T) {
	c := newClient(t)
	c.expect(http.StatusUnauthorized, "GET", "/api/related-terms", "")
	c.signIn()
	c.expect(http.StatusNoContent, "PUT", "/api/related-terms/locksmith", "")
	c.expect(http.StatusNoContent, "DELETE", "/api/related-terms/locksmith", "")
	c.expect(http.StatusUnprocessableEntity, "PUT", "/api/related-terms/"+strings.Repeat("a", 101), "")
	c.expect(http.StatusOK, "GET", "/api/related-terms", "")
	c.expect(http.StatusOK, "GET", "/api/beyond-words", "")
	c.expect(http.StatusOK, "GET", "/api/split-words", "")
	c.expect(http.StatusNoContent, "PUT", "/api/beyond-words/unwrap/remembered", "")
	c.expect(http.StatusNoContent, "DELETE", "/api/beyond-words/unwrap/remembered", "")
	c.expect(http.StatusNoContent, "PUT", "/api/affixes/re-/remembered", "")
	c.expect(http.StatusNoContent, "DELETE", "/api/affixes/re-/remembered", "")
}

func TestTextThatCannotBeStoredIsRefused(t *testing.T) {
	c := newClient(t)
	c.signIn()
	c.expect(http.StatusBadRequest, "POST", "/api/readings", `{"title":"Ro\u0000pe","text":"They fixed it."}`)
	c.expect(http.StatusBadRequest, "PUT", "/api/saved-words/top%00up", `{"meaning":"加滿"}`)
	c.expect(http.StatusNotFound, "GET", "/api/guides/1/pages/9223372036854775807", "")
}
