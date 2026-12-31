package httpapi

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/Jyunlion/english_vocabulary/backend/internal/study"
)

const maxBackupBytes = 30 << 20

func (h studyHandler) backup(w http.ResponseWriter, r *http.Request) {
	create := h.study.Backup
	if r.URL.Query().Get("automatic") == "true" {
		create = h.study.AutomaticBackup
	}
	backup, err := create(r.Context())
	if err != nil {
		writeInternalError(w, r, err)
		return
	}
	name := "vocabulary-progress-" + h.study.Today().Format(time.DateOnly) + ".json"
	w.Header().Set("Content-Disposition", `attachment; filename="`+name+`"`)
	writeJSON(w, http.StatusOK, backup)
}

func (h studyHandler) restore(w http.ResponseWriter, r *http.Request) {
	var backup study.Backup
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBackupBytes))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&backup); err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			writeProblem(w, http.StatusRequestEntityTooLarge, "備份檔太大，不能超過 30 MB。")
			return
		}
		writeProblem(w, http.StatusUnprocessableEntity, "這不是學習進度的備份檔，進度沒有變動。")
		return
	}
	missingReadings, err := h.study.Restore(r.Context(), backup)
	var missing study.MissingWordsError
	switch {
	case errors.Is(err, study.ErrInvalidBackup):
		writeProblem(w, http.StatusUnprocessableEntity, "備份檔的內容不正確，進度沒有變動。")
	case errors.As(err, &missing):
		writeProblem(w, http.StatusConflict,
			fmt.Sprintf("備份裡有 %d 個單字還沒匯入。請先匯入單字檔再還原，進度沒有變動。", missing.Count))
	case err != nil:
		writeInternalError(w, r, err)
	default:
		writeJSON(w, http.StatusOK, map[string]int{"missingReadings": missingReadings})
	}
}
