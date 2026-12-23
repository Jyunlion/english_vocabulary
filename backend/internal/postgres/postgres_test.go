package postgres_test

import (
	"context"
	"io"
	"net"
	"net/url"
	"os"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres"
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

func forward(to io.Writer, from io.Reader, silent *atomic.Bool) {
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

func TestAConnectionThatWentSilentIsReplaced(t *testing.T) {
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
	proxy.silence()
	time.Sleep(1100 * time.Millisecond)
	var one int
	if err := pool.QueryRow(ctx, `SELECT 1`).Scan(&one); err != nil {
		t.Fatal(err)
	}
	pool.Reset()
}
