package main

import (
	"context"
	"errors"
	"fmt"
	"os"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres"
)

func main() {
	if err := run(context.Background(), os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, "import:", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, paths []string) error {
	if len(paths) == 0 {
		return errors.New("pass one or more content JSON files")
	}
	pool, err := postgres.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		return err
	}
	defer pool.Close()
	store := book.NewStore(pool)
	for _, path := range paths {
		words, err := importFile(ctx, store, path)
		if err != nil {
			return fmt.Errorf("%s: %w", path, err)
		}
		fmt.Printf("%s: %d words\n", path, words)
	}
	return nil
}

func importFile(ctx context.Context, store *book.Store, path string) (int, error) {
	file, err := os.Open(path)
	if err != nil {
		return 0, err
	}
	defer func() { _ = file.Close() }()
	content, err := book.Parse(file)
	if err != nil {
		return 0, err
	}
	words := 0
	for _, section := range content.Sections {
		words += len(section.Words)
	}
	return words, store.Import(ctx, content)
}
