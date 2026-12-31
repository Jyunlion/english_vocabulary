package httpapi

import (
	"errors"
	"net"
	"net/http"
	"net/netip"
	"strings"

	"github.com/Jyunlion/english_vocabulary/backend/internal/auth"
)

const (
	cookieName      = "session"
	homeNetworkBits = 64
)

type sessionHandler struct {
	auth         *auth.Service
	cookieSecure bool
}

func (h sessionHandler) signIn(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Password string `json:"password"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	token, err := h.auth.SignIn(r.Context(), clientOf(r), body.Password)
	switch {
	case errors.Is(err, auth.ErrWrongPassword):
		writeProblem(w, http.StatusUnauthorized, "密碼不對，請再輸入一次。")
	case errors.Is(err, auth.ErrTooManyAttempts):
		writeProblem(w, http.StatusTooManyRequests, "試太多次了，請等一分鐘再試。")
	case err != nil:
		writeInternalError(w, r, err)
	default:
		h.setCookie(w, token, int(auth.SessionLifetime.Seconds()))
		w.WriteHeader(http.StatusNoContent)
	}
}

func (h sessionHandler) signOut(w http.ResponseWriter, r *http.Request) {
	if cookie, err := r.Cookie(cookieName); err == nil {
		if err := h.auth.SignOut(r.Context(), cookie.Value); err != nil {
			writeInternalError(w, r, err)
			return
		}
	}
	h.setCookie(w, "", -1)
	w.Header().Set("Clear-Site-Data", `"cache"`)
	w.WriteHeader(http.StatusNoContent)
}

func (h sessionHandler) signOutOthers(w http.ResponseWriter, r *http.Request) {
	cookie, err := r.Cookie(cookieName)
	if err != nil {
		writeInternalError(w, r, err)
		return
	}
	if err := h.auth.SignOutOthers(r.Context(), cookie.Value); err != nil {
		writeInternalError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h sessionHandler) show(w http.ResponseWriter, r *http.Request) {
	if cookie, err := r.Cookie(cookieName); err == nil {
		renewed, err := h.auth.Renew(r.Context(), cookie.Value)
		if err != nil {
			writeInternalError(w, r, err)
			return
		}
		if renewed {
			h.setCookie(w, cookie.Value, int(auth.SessionLifetime.Seconds()))
		}
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h sessionHandler) require(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		cookie, err := r.Cookie(cookieName)
		if err != nil {
			writeProblem(w, http.StatusUnauthorized, "請先登入。")
			return
		}
		valid, err := h.auth.Valid(r.Context(), cookie.Value)
		if err != nil {
			writeInternalError(w, r, err)
			return
		}
		if !valid {
			writeProblem(w, http.StatusUnauthorized, "登入已過期，請重新登入。")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (h sessionHandler) setCookie(w http.ResponseWriter, value string, maxAge int) {
	http.SetCookie(w, &http.Cookie{
		Name:     cookieName,
		Value:    value,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,
		Secure:   h.cookieSecure,
		SameSite: http.SameSiteStrictMode,
	})
}

func clientOf(r *http.Request) string {
	forwarded := strings.Split(strings.Join(r.Header.Values("X-Forwarded-For"), ","), ",")
	address := strings.TrimSpace(forwarded[len(forwarded)-1])
	if address == "" {
		address, _, _ = net.SplitHostPort(r.RemoteAddr)
	}
	ip, err := netip.ParseAddr(address)
	if err != nil {
		return "unknown"
	}
	ip = ip.Unmap().WithZone("")
	if ip.Is6() {
		network, _ := ip.Prefix(homeNetworkBits)
		return network.String()
	}
	return ip.String()
}
