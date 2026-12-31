package httpapi

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"regexp"
	"slices"
	"strconv"
	"time"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
)

const (
	maxImportBytes  = 10 << 20
	maxArticleBytes = 1 << 20
	maxWordForms    = 20
)

var wordForm = regexp.MustCompile(`^[a-z]{1,40}$`)

type contentHandler struct {
	book *book.Store
}

func (h contentHandler) tracks(w http.ResponseWriter, r *http.Request) {
	tracks, err := h.book.AudioTracks(r.Context())
	if err != nil {
		writeInternalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"tracks": tracks})
}

func (h contentHandler) audio(w http.ResponseWriter, r *http.Request) {
	number, ok := trackNumber(w, r)
	if !ok {
		return
	}
	track, err := h.book.AudioTrack(r.Context(), number)
	if err != nil {
		writeAudioError(w, r, err)
		return
	}
	etag := `"` + track.Hash + `"`
	w.Header().Set("ETag", etag)
	w.Header().Set("Cache-Control", "private, max-age=604800")
	if r.Header.Get("If-None-Match") == etag {
		w.WriteHeader(http.StatusNotModified)
		return
	}
	content, err := h.book.AudioContent(r.Context(), number)
	if err != nil {
		w.Header().Del("ETag")
		writeAudioError(w, r, err)
		return
	}
	w.Header().Set("Content-Type", "audio/mpeg")
	http.ServeContent(w, r, "", track.UpdatedAt, bytes.NewReader(content))
}

func (h contentHandler) saveAudio(w http.ResponseWriter, r *http.Request) {
	number, ok := trackNumber(w, r)
	if !ok {
		return
	}
	content, err := io.ReadAll(http.MaxBytesReader(w, r.Body, book.MaxAudioBytes))
	if err != nil {
		writeUploadError(w, err, "音檔太大，每個不能超過 8 MB。")
		return
	}
	if err := h.book.SaveAudio(r.Context(), number, content); err != nil {
		writeAudioError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h contentHandler) importWords(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxImportBytes))
	if err != nil {
		writeUploadError(w, err, "單字檔太大，每個不能超過 10 MB。")
		return
	}
	file, err := book.Parse(bytes.NewReader(body))
	if err != nil {
		slog.WarnContext(r.Context(), "import rejected", "error", err)
		writeProblem(w, http.StatusUnprocessableEntity, "單字檔的內容不正確，沒有匯入。")
		return
	}
	err = h.book.Import(r.Context(), file)
	if errors.Is(err, book.ErrWordInUse) {
		writeProblem(w, http.StatusConflict, "單字檔少了已經學過的單字，沒有匯入。")
		return
	}
	if err != nil {
		writeInternalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]int{
		"wordCount": file.WordCount(), "readingCount": len(file.Readings), "affixCount": len(file.Affixes), "guideCount": len(file.Guides), "sentenceCount": len(file.Sentences), "patternCount": len(file.Patterns), "collocationCount": len(file.Collocations), "wordFormCount": len(file.WordForms), "nearSynonymCount": len(file.NearSynonyms), "mixUpCount": len(file.MixUps), "originCount": len(file.Origins), "usageNoteCount": len(file.UsageNotes), "glossCount": len(file.Glosses), "frequencyCount": len(file.Frequencies),
	})
}

func (h contentHandler) finishImport(w http.ResponseWriter, r *http.Request) {
	if err := h.book.FinishImport(r.Context()); err != nil {
		writeInternalError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h contentHandler) lastImport(w http.ResponseWriter, r *http.Request) {
	last, err := h.book.LastImport(r.Context())
	respond(w, r, last, err)
}

func (h contentHandler) guides(w http.ResponseWriter, r *http.Request) {
	guides, err := h.book.Guides(r.Context())
	respond(w, r, map[string]any{"guides": guides}, err)
}

func (h contentHandler) guide(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	guide, err := h.book.Guide(r.Context(), id)
	respond(w, r, guide, err)
}

func (h contentHandler) guidePage(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	number, err := strconv.Atoi(r.PathValue("number"))
	if err != nil {
		writeProblem(w, http.StatusBadRequest, "頁碼不正確。")
		return
	}
	image, err := h.book.GuidePageImage(r.Context(), id, number)
	if err != nil {
		writeStudyError(w, r, err)
		return
	}
	w.Header().Set("Cache-Control", "private, max-age=86400")
	w.Header().Set("Content-Type", "image/jpeg")
	http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(image))
}

func (h contentHandler) paragraphsUsing(w http.ResponseWriter, r *http.Request) {
	forms := r.URL.Query()["form"]
	if len(forms) == 0 || len(forms) > maxWordForms || slices.ContainsFunc(forms, func(form string) bool { return !wordForm.MatchString(form) }) {
		writeProblem(w, http.StatusUnprocessableEntity, fmt.Sprintf("要找的字要在 1 到 %d 個之間，只能用英文字母。", maxWordForms))
		return
	}
	paragraphs, err := h.book.ParagraphsUsing(r.Context(), forms)
	if err != nil {
		writeInternalError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"paragraphs": paragraphs})
}

func (h contentHandler) glosses(w http.ResponseWriter, r *http.Request) {
	glosses, err := h.book.Glosses(r.Context())
	if err != nil {
		writeInternalError(w, r, err)
		return
	}
	w.Header().Set("Cache-Control", "private, max-age=3600, stale-while-revalidate=2592000")
	writeJSON(w, http.StatusOK, map[string]any{"glosses": glosses})
}

func (h contentHandler) reading(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	reading, err := h.book.Reading(r.Context(), id)
	respond(w, r, reading, err)
}

func (h contentHandler) addArticle(w http.ResponseWriter, r *http.Request) {
	var article book.Article
	if !readJSONUpTo(w, r, maxArticleBytes, &article) {
		return
	}
	id, err := h.book.AddArticle(r.Context(), article)
	if err != nil {
		writeArticleProblem(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]int64{"id": id})
}

func (h contentHandler) updateArticle(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	var article book.Article
	if !readJSONUpTo(w, r, maxArticleBytes, &article) {
		return
	}
	if err := h.book.UpdateArticle(r.Context(), id, article); err != nil {
		writeArticleProblem(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func writeArticleProblem(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, book.ErrNoEnglish):
		writeProblem(w, http.StatusUnprocessableEntity, "內文裡沒有英文，請貼上英文文章。")
	case errors.Is(err, book.ErrInvalidArticle):
		writeProblem(w, http.StatusUnprocessableEntity, "標題最多 200 個字，內文最多 50,000 個字元。")
	case errors.Is(err, book.ErrTitleTaken):
		writeProblem(w, http.StatusConflict, "已經有同名的短文，請換一個標題。")
	default:
		respond(w, r, nil, err)
	}
}

func (h contentHandler) deleteArticle(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	if err := h.book.DeleteArticle(r.Context(), id); err != nil {
		respond(w, r, nil, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h contentHandler) likeReading(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	if err := h.book.LikeReading(r.Context(), id, r.Method == http.MethodPut); err != nil {
		respond(w, r, nil, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func trackNumber(w http.ResponseWriter, r *http.Request) (int, bool) {
	track, err := strconv.Atoi(r.PathValue("track"))
	if err != nil || track < 0 || track > book.MaxTrack {
		writeProblem(w, http.StatusNotFound, "找不到這段音檔。")
		return 0, false
	}
	return track, true
}

func writeAudioError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, book.ErrNotFound):
		writeProblem(w, http.StatusNotFound, "找不到這段音檔。")
	case errors.Is(err, book.ErrNotMP3):
		writeProblem(w, http.StatusUnprocessableEntity, "這個檔案不是 MP3 音檔。")
	default:
		writeInternalError(w, r, err)
	}
}

func writeUploadError(w http.ResponseWriter, err error, tooLargeDetail string) {
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		writeProblem(w, http.StatusRequestEntityTooLarge, tooLargeDetail)
		return
	}
	writeProblem(w, http.StatusBadRequest, "檔案沒有傳完，請再試一次。")
}
