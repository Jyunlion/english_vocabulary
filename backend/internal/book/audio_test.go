package book_test

import (
	"context"
	"errors"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func TestSaveAudioReplacesContent(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	for _, content := range []string{"ID3 first", "ID3 first", "ID3 second"} {
		if err := store.SaveAudio(ctx, 7, []byte(content)); err != nil {
			t.Fatal(err)
		}
		saved, err := store.AudioContent(ctx, 7)
		if err != nil || string(saved) != content {
			t.Fatalf("got %q, %v", saved, err)
		}
	}
	tracks, err := store.AudioTracks(ctx)
	if err != nil || len(tracks) != 1 || tracks[0].Track != 7 || len(tracks[0].Hash) != 64 {
		t.Fatalf("got %+v, %v", tracks, err)
	}
	if _, err := store.AudioTrack(ctx, 8); !errors.Is(err, book.ErrNotFound) {
		t.Fatalf("got %v", err)
	}
}

func TestSaveAudioRejectsOtherFiles(t *testing.T) {
	store := book.NewStore(postgrestest.New(t))
	if err := store.SaveAudio(context.Background(), 1, []byte("%PDF-1.7")); !errors.Is(err, book.ErrNotMP3) {
		t.Fatalf("got %v", err)
	}
}

func TestTrackFromFileName(t *testing.T) {
	if track, err := book.TrackFromFileName("/music/012.mp3"); err != nil || track != 12 {
		t.Fatalf("got %d, %v", track, err)
	}
	for _, name := range []string{"12.mp3", "012.wav", "a012.mp3", "012 (1).mp3"} {
		if _, err := book.TrackFromFileName(name); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
}
