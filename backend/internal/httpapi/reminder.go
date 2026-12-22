package httpapi

import (
	"fmt"
	"net/http"
	"strings"
	"time"
)

const calendarTime = "20060102T150405"

func (h studyHandler) reminder(w http.ResponseWriter, r *http.Request) {
	at, err := time.Parse("15:04", r.URL.Query().Get("time"))
	if err != nil {
		writeProblem(w, http.StatusBadRequest, "提醒時間不正確。")
		return
	}
	start := h.study.Today().Add(time.Duration(at.Hour())*time.Hour + time.Duration(at.Minute())*time.Minute)
	scheme := "http"
	if h.secure {
		scheme = "https"
	}
	lines := []string{
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//english_vocabulary//reminder//ZH",
		"BEGIN:VEVENT",
		"UID:daily-reminder@" + r.Host,
		"DTSTAMP:" + time.Now().UTC().Format(calendarTime) + "Z",
		"DTSTART:" + start.Format(calendarTime),
		"DURATION:PT15M",
		"RRULE:FREQ=DAILY",
		"TRANSP:TRANSPARENT",
		"SUMMARY:學今天的單字",
		"URL:" + scheme + "://" + r.Host + "/",
		"DESCRIPTION:" + scheme + "://" + r.Host + "/",
		"BEGIN:VALARM",
		"ACTION:DISPLAY",
		"DESCRIPTION:學今天的單字",
		"TRIGGER:PT0M",
		"END:VALARM",
		"END:VEVENT",
		"END:VCALENDAR",
		"",
	}
	w.Header().Set("Content-Type", "text/calendar; charset=utf-8")
	w.Header().Set("Content-Disposition", `inline; filename="vocabulary-reminder.ics"`)
	_, _ = fmt.Fprint(w, strings.Join(lines, "\r\n"))
}
