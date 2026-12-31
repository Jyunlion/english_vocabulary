package httpapi

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

const maxSearchLength = 50

type studyHandler struct {
	secure bool
	study  *study.Service
}

func (h studyHandler) summary(w http.ResponseWriter, r *http.Request) {
	summary, err := h.study.Summary(r.Context())
	respond(w, r, summary, err)
}

func (h studyHandler) history(w http.ResponseWriter, r *http.Request) {
	history, err := h.study.History(r.Context())
	respond(w, r, history, err)
}

func (h studyHandler) queue(w http.ResponseWriter, r *http.Request) {
	queue, err := h.study.Queue(r.Context())
	respond(w, r, queue, err)
}

func (h studyHandler) tomorrowQueue(w http.ResponseWriter, r *http.Request) {
	queue, err := h.study.TomorrowQueue(r.Context())
	respond(w, r, queue, err)
}

func (h studyHandler) sections(w http.ResponseWriter, r *http.Request) {
	sections, err := h.study.Sections(r.Context())
	respond(w, r, map[string]any{"sections": sections}, err)
}

func (h studyHandler) section(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	section, err := h.study.Section(r.Context(), id)
	respond(w, r, section, err)
}

func (h studyHandler) unlearnedWords(w http.ResponseWriter, r *http.Request) {
	words, err := h.study.UnlearnedWords(r.Context())
	respond(w, r, map[string]any{"words": words}, err)
}

func (h studyHandler) search(w http.ResponseWriter, r *http.Request) {
	text := strings.TrimSpace(r.URL.Query().Get("q"))
	if text == "" || utf8.RuneCountInString(text) > maxSearchLength || strings.ContainsRune(text, 0) || !utf8.ValidString(text) {
		writeProblem(w, http.StatusUnprocessableEntity, fmt.Sprintf("搜尋的字要在 1 到 %d 個字之間。", maxSearchLength))
		return
	}
	results, err := h.study.Search(r.Context(), text)
	respond(w, r, results, err)
}

func (h studyHandler) offlineCopy(w http.ResponseWriter, r *http.Request) {
	offline, err := h.study.OfflineCopy(r.Context())
	if err == nil && r.URL.Query().Get("content") == offline.Content {
		respond(w, r, offline.ProgressOnly(), nil)
		return
	}
	respond(w, r, offline, err)
}

func (h studyHandler) finishOptions(w http.ResponseWriter, r *http.Request) {
	daysPerWeek := 7.0
	if text := r.URL.Query().Get("daysPerWeek"); text == "recent" {
		daysPerWeek = study.RecentPace
	} else if text != "" {
		count, err := strconv.ParseFloat(text, 64)
		if err != nil || !(count > 0 && count <= 7) {
			writeProblem(w, http.StatusBadRequest, "一週的天數要大於 0，最多 7。")
			return
		}
		daysPerWeek = count
	}
	var target time.Time
	if text := r.URL.Query().Get("target"); text != "" {
		day, err := time.Parse(time.DateOnly, text)
		if err != nil || !day.After(h.study.Today()) {
			writeProblem(w, http.StatusBadRequest, "日期要在今天以後。")
			return
		}
		target = day
	}
	options, err := h.study.FinishOptions(r.Context(), daysPerWeek, target)
	respond(w, r, options, err)
}

func (h studyHandler) postponedWords(w http.ResponseWriter, r *http.Request) {
	words, err := h.study.PostponedWords(r.Context())
	respond(w, r, map[string]any{"words": words}, err)
}

func (h studyHandler) learned(w http.ResponseWriter, r *http.Request) {
	learned, err := h.study.Learned(r.Context())
	respond(w, r, learned, err)
}

func (h studyHandler) relatedTerms(w http.ResponseWriter, r *http.Request) {
	terms, err := h.study.RelatedTerms(r.Context())
	respond(w, r, terms, err)
}

func (h studyHandler) beyondWords(w http.ResponseWriter, r *http.Request) {
	words, err := h.study.BeyondWords(r.Context())
	respond(w, r, words, err)
}

func (h studyHandler) splitWords(w http.ResponseWriter, r *http.Request) {
	words, err := study.SplitWords()
	respond(w, r, map[string]any{"words": words}, err)
}

func (h studyHandler) term(change func(ctx context.Context, term string) error) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		if id, err := uuid.Parse(r.Header.Get("Answer-Id")); err == nil {
			ctx = study.ForAnswer(ctx, id)
		}
		if err := change(ctx, r.PathValue("term")); err != nil {
			writeStudyError(w, r, err)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

func (h studyHandler) forget(forget func(ctx context.Context, term string) error) http.HandlerFunc {
	forgetTerm := h.term(forget)
	return func(w http.ResponseWriter, r *http.Request) {
		undone, err := uuid.Parse(r.Header.Get("Undo-Answer"))
		if err != nil {
			forgetTerm(w, r)
			return
		}
		if err := h.study.UndoRemembered(r.Context(), undone); err != nil {
			writeStudyError(w, r, err)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

func (h studyHandler) savedWords(w http.ResponseWriter, r *http.Request) {
	words, err := h.study.SavedWords(r.Context())
	respond(w, r, map[string]any{"words": words}, err)
}

func (h studyHandler) saveWord(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Meaning  string `json:"meaning"`
		Sentence string `json:"sentence"`
		Focus    string `json:"focus"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	word := study.SavedWord{Term: r.PathValue("term"), Meaning: body.Meaning, Sentence: body.Sentence, Focus: body.Focus}
	if err := h.study.SaveWord(r.Context(), word); err != nil {
		writeStudyError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h studyHandler) keptSentences(w http.ResponseWriter, r *http.Request) {
	sentences, err := h.study.KeptSentences(r.Context())
	respond(w, r, map[string]any{"sentences": sentences}, err)
}

func (h studyHandler) keepSentence(w http.ResponseWriter, r *http.Request) {
	id, ok := pathUUID(w, r)
	if !ok {
		return
	}
	var body struct {
		Text        string    `json:"text"`
		Translation string    `json:"translation"`
		Source      string    `json:"source"`
		KeptAt      time.Time `json:"keptAt"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	sentence := study.KeptSentence{ID: id, Text: body.Text, Translation: body.Translation, Source: body.Source, KeptAt: body.KeptAt}
	if err := h.study.KeepSentence(r.Context(), sentence); err != nil {
		writeStudyError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h studyHandler) dropSentence(w http.ResponseWriter, r *http.Request) {
	id, ok := pathUUID(w, r)
	if !ok {
		return
	}
	if err := h.study.DropSentence(r.Context(), id); err != nil {
		writeStudyError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func pathUUID(w http.ResponseWriter, r *http.Request) (uuid.UUID, bool) {
	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		writeProblem(w, http.StatusNotFound, "找不到這個內容。")
		return uuid.UUID{}, false
	}
	return id, true
}

func (h studyHandler) addExtraWords(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Count int `json:"count"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	if body.Count < 1 || body.Count > study.MaxExtraWords {
		writeProblem(w, http.StatusUnprocessableEntity, fmt.Sprintf("一次可以多學 1 到 %d 個新單字。", study.MaxExtraWords))
		return
	}
	if err := h.study.AddExtraWords(r.Context(), body.Count); err != nil {
		writeStudyError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h studyHandler) dropExtraWords(w http.ResponseWriter, r *http.Request) {
	if err := h.study.DropExtraWords(r.Context()); err != nil {
		writeStudyError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h studyHandler) reviewByTomorrow(w http.ResponseWriter, r *http.Request) {
	var body struct {
		WordIDs []int64 `json:"wordIds"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	if err := h.study.ReviewByTomorrow(r.Context(), body.WordIDs); err != nil {
		writeStudyError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h studyHandler) onWord(change func(context.Context, int64) error) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, ok := pathID(w, r)
		if !ok {
			return
		}
		if err := change(r.Context(), id); err != nil {
			writeStudyError(w, r, err)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

func (h studyHandler) review(w http.ResponseWriter, r *http.Request) {
	id, reviewID, ok := reviewPath(w, r)
	if !ok {
		return
	}
	var body struct {
		Rating study.Rating `json:"rating"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	if !body.Rating.Valid() {
		writeProblem(w, http.StatusUnprocessableEntity, "評分只能是忘了、想起來了或很熟。")
		return
	}
	reviewed, err := h.study.Review(r.Context(), id, reviewID, body.Rating)
	respond(w, r, reviewed, err)
}

func (h studyHandler) markKnown(w http.ResponseWriter, r *http.Request) {
	id, reviewID, ok := reviewPath(w, r)
	if !ok {
		return
	}
	if err := h.study.MarkKnown(r.Context(), id, reviewID); err != nil {
		writeStudyError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h studyHandler) undoReview(w http.ResponseWriter, r *http.Request) {
	id, reviewID, ok := reviewPath(w, r)
	if !ok {
		return
	}
	if err := h.study.UndoReview(r.Context(), id, reviewID); err != nil {
		writeStudyError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type settingsChange struct {
	NewPerDay       *int    `json:"newPerDay"`
	ReviewsPerRound *int    `json:"reviewsPerRound"`
	TargetDate      *string `json:"targetDate"`
	DaysPerWeek     *int    `json:"daysPerWeek"`
}

func (c settingsChange) count() int {
	count := 0
	for _, isSet := range []bool{c.NewPerDay != nil, c.ReviewsPerRound != nil, c.TargetDate != nil, c.DaysPerWeek != nil} {
		if isSet {
			count++
		}
	}
	return count
}

func (h studyHandler) updateSettings(w http.ResponseWriter, r *http.Request) {
	var change settingsChange
	if !readJSON(w, r, &change) {
		return
	}
	if change.count() != 1 {
		writeProblem(w, http.StatusUnprocessableEntity, "一次只能改一項設定。")
		return
	}
	save, problem := h.settingSaver(change)
	if problem != "" {
		writeProblem(w, http.StatusUnprocessableEntity, problem)
		return
	}
	if err := save(r.Context()); err != nil {
		writeStudyError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h studyHandler) settingSaver(change settingsChange) (save func(context.Context) error, problem string) {
	switch {
	case change.NewPerDay != nil:
		if *change.NewPerDay < 0 || *change.NewPerDay > study.MaxNewPerDay {
			return nil, fmt.Sprintf("每天新單字要在 0 到 %d 個之間。", study.MaxNewPerDay)
		}
		return func(ctx context.Context) error { return h.study.SetNewPerDay(ctx, *change.NewPerDay) }, ""
	case change.ReviewsPerRound != nil:
		if *change.ReviewsPerRound < study.MinReviewsPerRound || *change.ReviewsPerRound > study.MaxReviewsPerRound {
			return nil, fmt.Sprintf("每天最多複習要在 %d 到 %d 個之間。", study.MinReviewsPerRound, study.MaxReviewsPerRound)
		}
		return func(ctx context.Context) error { return h.study.SetReviewsPerRound(ctx, *change.ReviewsPerRound) }, ""
	case change.DaysPerWeek != nil:
		if *change.DaysPerWeek < 0 || *change.DaysPerWeek > 7 {
			return nil, "一週的天數要是 0 到 7。"
		}
		return func(ctx context.Context) error { return h.study.SetDaysPerWeek(ctx, *change.DaysPerWeek) }, ""
	case *change.TargetDate == "":
		return func(ctx context.Context) error { return h.study.SetTarget(ctx, nil) }, ""
	default:
		day, err := time.Parse(time.DateOnly, *change.TargetDate)
		if err != nil {
			return nil, "日期的格式不正確。"
		}
		return func(ctx context.Context) error { return h.study.SetTarget(ctx, &day) }, ""
	}
}

func (h studyHandler) readings(w http.ResponseWriter, r *http.Request) {
	readings, err := h.study.Readings(r.Context())
	respond(w, r, map[string]any{"readings": readings}, err)
}

func (h studyHandler) readingWords(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	words, err := h.study.ReadingWords(r.Context(), id)
	respond(w, r, map[string]any{"words": words}, err)
}

func (h studyHandler) affixes(w http.ResponseWriter, r *http.Request) {
	affixes, err := h.study.Affixes(r.Context())
	respond(w, r, map[string]any{"affixes": affixes}, err)
}

func (h studyHandler) families(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	related, err := h.study.RelatedWords(r.Context(), id)
	respond(w, r, related, err)
}

func (h studyHandler) setNote(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	var note struct {
		Text string `json:"text"`
	}
	if !readJSON(w, r, &note) {
		return
	}
	if err := h.study.SetNote(r.Context(), id, note.Text); err != nil {
		writeStudyError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h studyHandler) pair(change func(ctx context.Context, wordID, otherID int64) error) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, ok := pathID(w, r)
		if !ok {
			return
		}
		otherID, err := strconv.ParseInt(r.PathValue("otherID"), 10, 64)
		if err != nil {
			writeStudyError(w, r, study.ErrNotFound)
			return
		}
		if err := change(r.Context(), id, otherID); err != nil {
			writeStudyError(w, r, err)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

func respond(w http.ResponseWriter, r *http.Request, body any, err error) {
	if err != nil {
		writeStudyError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, body)
}

func writeStudyError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, study.ErrNotFound), errors.Is(err, book.ErrNotFound):
		writeProblem(w, http.StatusNotFound, "找不到這個內容。")
	case errors.Is(err, study.ErrNoteTooLong):
		writeProblem(w, http.StatusUnprocessableEntity, "記法太長，請寫在 500 個字以內。")
	case errors.Is(err, study.ErrInvalidSavedWord):
		writeProblem(w, http.StatusUnprocessableEntity, "要有中文意思，而且不能超過 200 個字。")
	case errors.Is(err, study.ErrInvalidKeptSentence):
		writeProblem(w, http.StatusUnprocessableEntity, "句子不能是空的，也不能超過 1,000 個字元。")
	case errors.Is(err, study.ErrInvalidExamResult):
		writeProblem(w, http.StatusUnprocessableEntity, "小考的題數或答對的題數不正確。")
	case errors.Is(err, study.ErrInvalidUse):
		writeProblem(w, http.StatusUnprocessableEntity, "練習的種類或單字不正確。")
	case errors.Is(err, study.ErrInvalidTerm):
		writeProblem(w, http.StatusUnprocessableEntity, "衍生字太長了。")
	case errors.Is(err, study.ErrSameWord):
		writeProblem(w, http.StatusUnprocessableEntity, "不能和自己配成一對。")
	case errors.Is(err, study.ErrNotDue):
		writeProblem(w, http.StatusConflict, "這個單字今天已經複習過了。")
	case errors.Is(err, study.ErrNotUndoable):
		writeProblem(w, http.StatusConflict, "這次評分已經不能復原。")
	default:
		writeInternalError(w, r, err)
	}
}

func (h studyHandler) practice(record func(context.Context, uuid.UUID) error) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, err := uuid.Parse(r.PathValue("id"))
		if err != nil {
			writeProblem(w, http.StatusBadRequest, "練習編號格式不正確。")
			return
		}
		if err := record(r.Context(), id); err != nil {
			writeInternalError(w, r, err)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

func (h studyHandler) useAnswers(w http.ResponseWriter, r *http.Request) {
	answers, err := h.study.UseAnswers(r.Context())
	respond(w, r, answers, err)
}

func (h studyHandler) recordUse(w http.ResponseWriter, r *http.Request) {
	recordAnswer(w, r, h.study.RecordUse)
}

func (h studyHandler) recordReadingAnswer(w http.ResponseWriter, r *http.Request) {
	recordAnswer(w, r, h.study.RecordReadingAnswer)
}

func recordAnswer[Answer any](w http.ResponseWriter, r *http.Request, record func(context.Context, uuid.UUID, Answer) error) {
	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		writeProblem(w, http.StatusBadRequest, "練習編號格式不正確。")
		return
	}
	var body Answer
	if !readJSON(w, r, &body) {
		return
	}
	if err := record(r.Context(), id, body); err != nil {
		writeStudyError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h studyHandler) examResults(w http.ResponseWriter, r *http.Request) {
	results, err := h.study.ExamResults(r.Context())
	respond(w, r, map[string]any{"results": results}, err)
}

func (h studyHandler) saveExamResult(w http.ResponseWriter, r *http.Request) {
	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		writeProblem(w, http.StatusBadRequest, "小考編號格式不正確。")
		return
	}
	var body struct {
		Correct int `json:"correct"`
		Total   int `json:"total"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	if err := h.study.SaveExamResult(r.Context(), id, body.Correct, body.Total); err != nil {
		writeStudyError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

const maxReadSeconds = 24 * 60 * 60

func (h studyHandler) finishReading(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	var reading struct {
		Seconds *int `json:"seconds"`
	}
	if r.ContentLength != 0 && !readJSON(w, r, &reading) {
		return
	}
	if reading.Seconds != nil && (*reading.Seconds < 1 || *reading.Seconds > maxReadSeconds) {
		writeProblem(w, http.StatusUnprocessableEntity, "閱讀時間不正確。")
		return
	}
	if err := h.study.FinishReading(r.Context(), id, reading.Seconds); err != nil {
		respond(w, r, nil, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h studyHandler) reopenReading(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	if err := h.study.ReopenReading(r.Context(), id); err != nil {
		respond(w, r, nil, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func reviewPath(w http.ResponseWriter, r *http.Request) (int64, uuid.UUID, bool) {
	id, ok := pathID(w, r)
	if !ok {
		return 0, uuid.Nil, false
	}
	reviewID, err := uuid.Parse(r.PathValue("reviewID"))
	if err != nil {
		writeProblem(w, http.StatusBadRequest, "複習編號格式不正確。")
		return 0, uuid.Nil, false
	}
	return id, reviewID, true
}

func pathID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id < 1 {
		writeProblem(w, http.StatusNotFound, "找不到這個內容。")
		return 0, false
	}
	return id, true
}
