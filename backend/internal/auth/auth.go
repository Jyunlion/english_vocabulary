package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/time/rate"
)

const (
	SessionLifetime = 90 * 24 * time.Hour
	renewWhenBelow  = 60 * 24 * time.Hour
)

var (
	ErrWrongPassword   = errors.New("wrong password")
	ErrTooManyAttempts = errors.New("too many attempts")
)

type Service struct {
	pool         *pgxpool.Pool
	passwordHash [sha256.Size]byte
	attempts     *rate.Limiter
}

func NewService(pool *pgxpool.Pool, password string) *Service {
	return &Service{
		pool:         pool,
		passwordHash: sha256.Sum256([]byte(password)),
		attempts:     rate.NewLimiter(rate.Every(12*time.Second), 5),
	}
}

func (s *Service) SignIn(ctx context.Context, password string) (string, error) {
	if !s.attempts.Allow() {
		return "", ErrTooManyAttempts
	}
	given := sha256.Sum256([]byte(password))
	if subtle.ConstantTimeCompare(given[:], s.passwordHash[:]) != 1 {
		return "", ErrWrongPassword
	}
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return "", fmt.Errorf("create token: %w", err)
	}
	token := base64.RawURLEncoding.EncodeToString(raw)
	if _, err := s.pool.Exec(ctx, `DELETE FROM sessions WHERE expires_at < now()`); err != nil {
		return "", fmt.Errorf("remove expired sessions: %w", err)
	}
	_, err := s.pool.Exec(ctx, `INSERT INTO sessions (token_hash, expires_at) VALUES ($1, $2)`,
		hash(token), time.Now().Add(SessionLifetime))
	if err != nil {
		return "", fmt.Errorf("save session: %w", err)
	}
	return token, nil
}

func (s *Service) Valid(ctx context.Context, token string) (bool, error) {
	var valid bool
	err := s.pool.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM sessions WHERE token_hash = $1 AND expires_at > now())`, hash(token)).Scan(&valid)
	if err != nil {
		return false, fmt.Errorf("check session: %w", err)
	}
	return valid, nil
}

func (s *Service) Renew(ctx context.Context, token string) (bool, error) {
	now := time.Now()
	result, err := s.pool.Exec(ctx, `
		UPDATE sessions SET expires_at = $2 WHERE token_hash = $1 AND expires_at > $3 AND expires_at < $4`,
		hash(token), now.Add(SessionLifetime), now, now.Add(renewWhenBelow))
	if err != nil {
		return false, fmt.Errorf("renew session: %w", err)
	}
	return result.RowsAffected() > 0, nil
}

func (s *Service) SignOut(ctx context.Context, token string) error {
	if _, err := s.pool.Exec(ctx, `DELETE FROM sessions WHERE token_hash = $1`, hash(token)); err != nil {
		return fmt.Errorf("remove session: %w", err)
	}
	return nil
}

func (s *Service) SignOutOthers(ctx context.Context, token string) error {
	if _, err := s.pool.Exec(ctx, `DELETE FROM sessions WHERE token_hash <> $1`, hash(token)); err != nil {
		return fmt.Errorf("remove other sessions: %w", err)
	}
	return nil
}

func hash(token string) []byte {
	sum := sha256.Sum256([]byte(token))
	return sum[:]
}
