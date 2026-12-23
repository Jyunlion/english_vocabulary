package main

import (
	"os"
	"path/filepath"
	"slices"
	"testing"
)

func TestContentFilesFindsWordsAndAudio(t *testing.T) {
	dir := t.TempDir()
	if err := os.Mkdir(filepath.Join(dir, "audio"), 0o700); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"01.json", "notes.txt", "audio/001.mp3", "audio/cover.mp3"} {
		if err := os.WriteFile(filepath.Join(dir, name), nil, 0o600); err != nil {
			t.Fatal(err)
		}
	}
	files, err := contentFiles([]string{dir})
	if err != nil {
		t.Fatal(err)
	}
	want := []string{filepath.Join(dir, "01.json"), filepath.Join(dir, "audio", "001.mp3")}
	if !slices.Equal(files, want) {
		t.Fatalf("got %v, want %v", files, want)
	}
	if _, err := contentFiles([]string{filepath.Join(dir, "missing")}); err == nil {
		t.Fatal("missing path accepted")
	}
}
