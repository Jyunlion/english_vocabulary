package concurrent_test

import (
	"context"
	"errors"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/concurrent"
)

func TestEveryResultArrives(t *testing.T) {
	var count int
	var name string
	err := concurrent.Run(context.Background(),
		concurrent.Into(&count, func(context.Context) (int, error) { return 3, nil }),
		concurrent.IntoWith(&name, func(_ context.Context, given string) (string, error) { return given, nil }, "root"))
	if err != nil || count != 3 || name != "root" {
		t.Fatalf("got %d, %q, %v", count, name, err)
	}
}

func TestAFailureStopsTheOthers(t *testing.T) {
	failure := errors.New("no connection")
	err := concurrent.Run(context.Background(),
		func(context.Context) error { return failure },
		func(ctx context.Context) error {
			<-ctx.Done()
			return ctx.Err()
		})
	if !errors.Is(err, failure) {
		t.Fatalf("got %v", err)
	}
}
