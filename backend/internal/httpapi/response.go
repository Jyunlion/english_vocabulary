package httpapi

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres"
)

const maxBodyBytes = 16 << 10

type problem struct {
	Type   string `json:"type"`
	Title  string `json:"title"`
	Status int    `json:"status"`
	Detail string `json:"detail"`
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	write(w, status, body)
}

func writeProblem(w http.ResponseWriter, status int, detail string) {
	w.Header().Set("Content-Type", "application/problem+json; charset=utf-8")
	write(w, status, problem{Type: "about:blank", Title: http.StatusText(status), Status: status, Detail: detail})
}

func write(w http.ResponseWriter, status int, body any) {
	if w.Header().Get("Cache-Control") == "" {
		w.Header().Set("Cache-Control", "no-store")
	}
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		slog.Error("write response", "error", err)
	}
}

func readJSON(w http.ResponseWriter, r *http.Request, target any) bool {
	return readJSONUpTo(w, r, maxBodyBytes, target)
}

func readJSONUpTo(w http.ResponseWriter, r *http.Request, limit int64, target any) bool {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, limit))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(target); err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			writeProblem(w, http.StatusRequestEntityTooLarge, "送出的資料太大。")
			return false
		}
		writeProblem(w, http.StatusBadRequest, "送出的資料格式不正確。")
		return false
	}
	return true
}

func writeInternalError(w http.ResponseWriter, r *http.Request, err error) {
	if postgres.IsUnstorableText(err) {
		writeProblem(w, http.StatusBadRequest, "送出的資料格式不正確。")
		return
	}
	slog.ErrorContext(r.Context(), "request failed", "method", r.Method, "path", r.URL.Path, "error", err)
	writeProblem(w, http.StatusInternalServerError, "伺服器出了問題，請稍後再試。")
}
