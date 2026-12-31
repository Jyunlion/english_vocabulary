package httpapi

import (
	"net/http"
	"time"

	"github.com/klauspost/compress/gzhttp"

	"github.com/Jyunlion/english_vocabulary/backend/internal/auth"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

type Options struct {
	Auth         *auth.Service
	Study        *study.Service
	Book         *book.Store
	StaticDir    string
	CookieSecure bool
}

func NewRouter(options Options) http.Handler {
	sessions := sessionHandler{auth: options.Auth, cookieSecure: options.CookieSecure}
	studies := studyHandler{study: options.Study, secure: options.CookieSecure}
	contents := contentHandler{book: options.Book}

	private := http.NewServeMux()
	private.HandleFunc("GET /api/session", sessions.show)
	private.HandleFunc("GET /api/summary", studies.summary)
	private.HandleFunc("GET /api/finish-options", studies.finishOptions)
	private.HandleFunc("GET /api/queue", studies.queue)
	private.HandleFunc("GET /api/queue/tomorrow", studies.tomorrowQueue)
	private.HandleFunc("GET /api/words", studies.search)
	private.HandleFunc("GET /api/unlearned-words", studies.unlearnedWords)
	private.HandleFunc("GET /api/offline-copy", studies.offlineCopy)
	private.HandleFunc("GET /api/learned", studies.learned)
	private.HandleFunc("GET /api/history", studies.history)
	private.HandleFunc("PUT /api/practice-answers/{id}", studies.practice(options.Study.RecordPractice))
	private.HandleFunc("PUT /api/use-answers/{id}", studies.recordUse)
	private.HandleFunc("PUT /api/reading-answers/{id}", studies.recordReadingAnswer)
	private.HandleFunc("GET /api/use-answers", studies.useAnswers)
	private.HandleFunc("DELETE /api/practice-answers/{id}", studies.practice(options.Study.UndoPractice))
	private.HandleFunc("GET /api/exam-results", studies.examResults)
	private.HandleFunc("PUT /api/exam-results/{id}", studies.saveExamResult)
	private.HandleFunc("GET /api/related-terms", studies.relatedTerms)
	private.HandleFunc("PUT /api/related-terms/{term}", studies.term(options.Study.RememberTerm))
	private.HandleFunc("DELETE /api/related-terms/{term}", studies.forget(options.Study.ForgetTerm))
	private.HandleFunc("GET /api/beyond-words", studies.beyondWords)
	private.HandleFunc("GET /api/split-words", studies.splitWords)
	private.HandleFunc("PUT /api/beyond-words/{term}/remembered", studies.term(options.Study.RememberBeyondWord))
	private.HandleFunc("DELETE /api/beyond-words/{term}/remembered", studies.forget(options.Study.ForgetBeyondWord))
	private.HandleFunc("PUT /api/affixes/{term}/remembered", studies.term(options.Study.RememberAffix))
	private.HandleFunc("DELETE /api/affixes/{term}/remembered", studies.forget(options.Study.ForgetAffix))
	private.HandleFunc("GET /api/saved-words", studies.savedWords)
	private.HandleFunc("GET /api/kept-sentences", studies.keptSentences)
	private.HandleFunc("PUT /api/kept-sentences/{id}", studies.keepSentence)
	private.HandleFunc("DELETE /api/kept-sentences/{id}", studies.dropSentence)
	private.HandleFunc("PUT /api/saved-words/{term}", studies.saveWord)
	private.HandleFunc("DELETE /api/saved-words/{term}", studies.term(options.Study.RemoveSavedWord))
	private.HandleFunc("PUT /api/saved-words/{term}/remembered", studies.term(options.Study.RememberSavedWord))
	private.HandleFunc("DELETE /api/saved-words/{term}/remembered", studies.forget(options.Study.ForgetSavedWord))
	private.HandleFunc("GET /api/words/{id}/families", studies.families)
	private.HandleFunc("PUT /api/words/{id}/note", studies.setNote)
	private.HandleFunc("PUT /api/words/{id}/pairs/{otherID}", studies.pair(options.Study.PairWords))
	private.HandleFunc("DELETE /api/words/{id}/pairs/{otherID}", studies.pair(options.Study.UnpairWords))
	private.HandleFunc("PUT /api/words/{id}/card", studies.onWord(options.Study.Introduce))
	private.HandleFunc("PUT /api/words/{id}/postponement", studies.onWord(options.Study.Postpone))
	private.HandleFunc("DELETE /api/words/{id}/postponement", studies.onWord(options.Study.StopPostponing))
	private.HandleFunc("PUT /api/words/{id}/reviews/{reviewID}", studies.review)
	private.HandleFunc("PUT /api/words/{id}/known/{reviewID}", studies.markKnown)
	private.HandleFunc("DELETE /api/words/{id}/reviews/{reviewID}", studies.undoReview)
	private.HandleFunc("DELETE /api/sessions/others", sessions.signOutOthers)
	private.HandleFunc("GET /api/sections", studies.sections)
	private.HandleFunc("GET /api/postponed-words", studies.postponedWords)
	private.HandleFunc("GET /api/sections/{id}", studies.section)
	private.HandleFunc("PUT /api/settings", studies.updateSettings)
	private.HandleFunc("POST /api/extra-words", studies.addExtraWords)
	private.HandleFunc("DELETE /api/extra-words", studies.dropExtraWords)
	private.HandleFunc("POST /api/reviews/tomorrow", studies.reviewByTomorrow)
	private.HandleFunc("GET /api/reminder.ics", studies.reminder)
	private.HandleFunc("GET /api/backup", studies.backup)
	private.HandleFunc("PUT /api/backup", studies.restore)
	private.HandleFunc("GET /api/audio", contents.tracks)
	private.HandleFunc("GET /api/audio/{track}", contents.audio)
	private.HandleFunc("PUT /api/audio/{track}", contents.saveAudio)
	private.HandleFunc("GET /api/affixes", studies.affixes)
	private.HandleFunc("GET /api/guides", contents.guides)
	private.HandleFunc("GET /api/guides/{id}", contents.guide)
	private.HandleFunc("GET /api/guides/{id}/pages/{number}", contents.guidePage)
	private.HandleFunc("GET /api/glosses", contents.glosses)
	private.HandleFunc("GET /api/readings", studies.readings)
	private.HandleFunc("GET /api/paragraphs", contents.paragraphsUsing)
	private.HandleFunc("POST /api/readings", contents.addArticle)
	private.HandleFunc("GET /api/readings/{id}", contents.reading)
	private.HandleFunc("PUT /api/readings/{id}", contents.updateArticle)
	private.HandleFunc("DELETE /api/readings/{id}", contents.deleteArticle)
	private.HandleFunc("PUT /api/readings/{id}/finished", studies.finishReading)
	private.HandleFunc("DELETE /api/readings/{id}/finished", studies.reopenReading)
	private.HandleFunc("PUT /api/readings/{id}/liked", contents.likeReading)
	private.HandleFunc("DELETE /api/readings/{id}/liked", contents.likeReading)
	private.HandleFunc("GET /api/readings/{id}/words", studies.readingWords)
	private.HandleFunc("GET /api/imports", contents.lastImport)
	private.HandleFunc("POST /api/imports", contents.importWords)
	private.HandleFunc("POST /api/imports/finished", contents.finishImport)
	private.HandleFunc("/api/", func(w http.ResponseWriter, _ *http.Request) {
		writeProblem(w, http.StatusNotFound, "找不到這個功能。")
	})

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("POST /api/session", sessions.signIn)
	mux.HandleFunc("DELETE /api/session", sessions.signOut)
	mux.Handle("/api/", sessions.require(onStudyDay(private)))
	if options.StaticDir != "" {
		mux.Handle("/", staticHandler(options.StaticDir))
	}
	return secureHeaders(gzhttp.GzipHandler(mux))
}

const contentSecurityPolicy = "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; media-src 'self' blob:; " +
	"worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"

func onStudyDay(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if day, err := time.Parse(time.DateOnly, r.Header.Get("Study-Day")); err == nil {
			r = r.WithContext(study.OnDay(r.Context(), day))
		}
		next.ServeHTTP(w, r)
	})
}

func secureHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Security-Policy", contentSecurityPolicy)
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "same-origin")
		w.Header().Set("X-Robots-Tag", "noindex")
		next.ServeHTTP(w, r)
	})
}
