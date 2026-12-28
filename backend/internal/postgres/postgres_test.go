package postgres_test

import (
	"context"
	"database/sql"
	"io"
	"net"
	"net/url"
	"os"
	"slices"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"

	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
	"github.com/Jyunlion/english_vocabulary/backend/migrations"
)

type silentProxy struct {
	target   string
	listener net.Listener
	silenced []*atomic.Bool
	mu       sync.Mutex
}

func (p *silentProxy) serve() {
	for {
		client, err := p.listener.Accept()
		if err != nil {
			return
		}
		server, err := net.Dial("tcp", p.target)
		if err != nil {
			_ = client.Close()
			continue
		}
		silent := &atomic.Bool{}
		p.mu.Lock()
		p.silenced = append(p.silenced, silent)
		p.mu.Unlock()
		go forward(server, client, silent)
		go forward(client, server, silent)
	}
}

func (p *silentProxy) silence() {
	p.mu.Lock()
	defer p.mu.Unlock()
	for _, silent := range p.silenced {
		silent.Store(true)
	}
}

func forward(to io.WriteCloser, from io.Reader, silent *atomic.Bool) {
	defer func() { _ = to.Close() }()
	buffer := make([]byte, 32<<10)
	for {
		n, err := from.Read(buffer)
		if err != nil {
			return
		}
		if silent.Load() {
			continue
		}
		if _, err := to.Write(buffer[:n]); err != nil {
			return
		}
	}
}

func TestConnectionsThatWentSilentAreReplacedTogether(t *testing.T) {
	source := os.Getenv("TEST_DATABASE_URL")
	if source == "" {
		t.Fatal("TEST_DATABASE_URL is not set; run `docker compose up -d db` and see AGENTS.md")
	}
	address, err := url.Parse(source)
	if err != nil {
		t.Fatal(err)
	}
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = listener.Close() })
	proxy := &silentProxy{target: address.Host, listener: listener}
	go proxy.serve()
	address.Host = listener.Addr().String()

	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	pool, err := postgres.Connect(ctx, address.String())
	if err != nil {
		t.Fatal(err)
	}
	var used []*pgxpool.Conn
	for range pool.Config().MaxConns {
		conn, err := pool.Acquire(ctx)
		if err != nil {
			t.Fatal(err)
		}
		used = append(used, conn)
	}
	for _, conn := range used {
		conn.Release()
	}
	proxy.silence()
	time.Sleep(1100 * time.Millisecond)
	startedAt := time.Now()
	var one int
	if err := pool.QueryRow(ctx, `SELECT 1`).Scan(&one); err != nil {
		t.Fatal(err)
	}
	if waited := time.Since(startedAt); waited > 2*time.Second {
		t.Fatalf("waited %s for a working connection", waited)
	}
	pool.Reset()
}

func TestMigrationsCanBeUndoneAndAppliedAgain(t *testing.T) {
	ctx := context.Background()
	db := stdlib.OpenDBFromPool(postgrestest.New(t))
	defer func() { _ = db.Close() }()
	provider, err := goose.NewProvider(goose.DialectPostgres, db, migrations.Files)
	if err != nil {
		t.Fatal(err)
	}
	before := schemaOf(t, db)
	if _, err := provider.DownTo(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if left := schemaOf(t, db); len(left) != 0 {
		t.Fatalf("left behind: %v", left)
	}
	if _, err := provider.Up(ctx); err != nil {
		t.Fatal(err)
	}
	if after := schemaOf(t, db); !slices.Equal(before, after) {
		t.Fatalf("got %v, want %v", after, before)
	}
}

func schemaOf(t *testing.T, db *sql.DB) []string {
	t.Helper()
	rows, err := db.Query(`
		SELECT table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable || ' ' || coalesce(column_default, '')
		FROM information_schema.columns
		WHERE table_schema = current_schema() AND table_name <> 'goose_db_version'
		ORDER BY table_name, column_name`)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = rows.Close() }()
	var columns []string
	for rows.Next() {
		var column string
		if err := rows.Scan(&column); err != nil {
			t.Fatal(err)
		}
		columns = append(columns, column)
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	return columns
}
