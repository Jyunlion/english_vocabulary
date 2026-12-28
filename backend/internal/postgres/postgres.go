package postgres

import (
	"context"
	"fmt"
	"sync/atomic"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"

	"github.com/Jyunlion/english_vocabulary/backend/migrations"
)

const (
	pingTimeout     = time.Second
	freshlyUsed     = time.Second
	staleAfter      = 4 * time.Minute
	connectTimeout  = 10 * time.Second
	connectAttempts = 3
	betweenAttempts = time.Second
	mostConns       = 10
)

func Connect(ctx context.Context, url string) (*pgxpool.Pool, error) {
	config, err := pgxpool.ParseConfig(url)
	if err != nil {
		return nil, fmt.Errorf("read database URL: %w", err)
	}
	config.MaxConns = max(config.MaxConns, mostConns)
	config.PingTimeout = pingTimeout
	config.ShouldPing = (&liveness{}).shouldPing
	config.ConnConfig.ConnectTimeout = connectTimeout
	pool, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		return nil, fmt.Errorf("open database: %w", err)
	}
	if err := reach(ctx, pool); err != nil {
		pool.Close()
		return nil, fmt.Errorf("reach database: %w", err)
	}
	return pool, nil
}

type liveness struct {
	lastSilence atomic.Int64
}

func (l *liveness) shouldPing(ctx context.Context, idle pgxpool.ShouldPingParams) bool {
	if idle.IdleDuration <= freshlyUsed {
		return false
	}
	lastUsed := time.Now().Add(-idle.IdleDuration)
	if idle.IdleDuration > staleAfter || lastUsed.UnixNano() < l.lastSilence.Load() {
		_ = idle.Conn.PgConn().Conn().Close()
		return true
	}
	pingCtx, cancel := context.WithTimeout(ctx, pingTimeout)
	defer cancel()
	if err := idle.Conn.Ping(pingCtx); err != nil {
		l.lastSilence.Store(time.Now().UnixNano())
		return true
	}
	return false
}

func reach(ctx context.Context, pool *pgxpool.Pool) error {
	var err error
	for attempt := range connectAttempts {
		if attempt > 0 {
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-time.After(betweenAttempts):
			}
		}
		if err = pool.Ping(ctx); err == nil {
			return nil
		}
	}
	return err
}

func Migrate(ctx context.Context, pool *pgxpool.Pool) error {
	db := stdlib.OpenDBFromPool(pool)
	defer func() { _ = db.Close() }()
	provider, err := goose.NewProvider(goose.DialectPostgres, db, migrations.Files)
	if err != nil {
		return fmt.Errorf("load migrations: %w", err)
	}
	if _, err := provider.Up(ctx); err != nil {
		return fmt.Errorf("apply migrations: %w", err)
	}
	return nil
}
