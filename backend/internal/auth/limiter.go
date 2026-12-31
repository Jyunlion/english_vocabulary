package auth

import (
	"sync"
	"time"

	"golang.org/x/time/rate"
)

const (
	attemptEvery    = 12 * time.Second
	attemptsAtOnce  = 5
	forgetClientsAt = 1000
)

type clientLimiter struct {
	mu      sync.Mutex
	clients map[string]*rate.Limiter
}

func newClientLimiter() *clientLimiter {
	return &clientLimiter{clients: map[string]*rate.Limiter{}}
}

func (l *clientLimiter) allow(client string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	attempts, isKnown := l.clients[client]
	if !isKnown {
		if len(l.clients) >= forgetClientsAt {
			l.forgetRested(now)
		}
		if len(l.clients) >= forgetClientsAt {
			return false
		}
		attempts = rate.NewLimiter(rate.Every(attemptEvery), attemptsAtOnce)
		l.clients[client] = attempts
	}
	return attempts.AllowN(now, 1)
}

func (l *clientLimiter) forgetRested(now time.Time) {
	for client, attempts := range l.clients {
		if attempts.TokensAt(now) >= attemptsAtOnce {
			delete(l.clients, client)
		}
	}
}
