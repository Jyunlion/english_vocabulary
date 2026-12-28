package main

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"slices"
	"strings"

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
	files, err := contentFiles(paths)
	if err != nil {
		return err
	}
	if len(files) == 0 {
		return errors.New("pass content JSON files, MP3 files or directories that contain them")
	}
	pool, err := postgres.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		return err
	}
	defer pool.Close()
	store := book.NewStore(pool)
	for _, path := range files {
		result, err := importFile(ctx, store, path)
		if err != nil {
			return fmt.Errorf("%s: %w", path, err)
		}
		fmt.Printf("%s: %s\n", path, result)
	}
	if !slices.ContainsFunc(files, isWords) {
		return nil
	}
	return store.FinishImport(ctx)
}

func contentFiles(paths []string) ([]string, error) {
	var files []string
	for _, root := range paths {
		err := filepath.WalkDir(root, func(path string, entry fs.DirEntry, err error) error {
			if err != nil {
				return err
			}
			if entry.IsDir() {
				return nil
			}
			if path == root || isContent(path) {
				files = append(files, path)
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
	}
	return files, nil
}

func isWords(path string) bool {
	return strings.HasSuffix(path, ".json")
}

func isContent(path string) bool {
	if isWords(path) {
		return true
	}
	_, err := book.TrackFromFileName(path)
	return err == nil
}

func importFile(ctx context.Context, store *book.Store, path string) (string, error) {
	if isWords(path) {
		return importWords(ctx, store, path)
	}
	track, err := book.TrackFromFileName(path)
	if err != nil {
		return "", err
	}
	content, err := os.ReadFile(path)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("audio track %d", track), store.SaveAudio(ctx, track, content)
}

func importWords(ctx context.Context, store *book.Store, path string) (string, error) {
	file, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer func() { _ = file.Close() }()
	content, err := book.Parse(file)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%d words, %d readings, %d affixes, %d guides, %d sentences, %d patterns, %d collocations, %d word forms, %d groups of near synonyms, %d mix-ups, %d word origins, %d usage notes, %d glosses, %d word frequencies",
		content.WordCount(), len(content.Readings), len(content.Affixes), len(content.Guides), len(content.Sentences), len(content.Patterns), len(content.Collocations), len(content.WordForms), len(content.NearSynonyms), len(content.MixUps), len(content.Origins), len(content.UsageNotes), len(content.Glosses), len(content.Frequencies)), store.Import(ctx, content)
}
