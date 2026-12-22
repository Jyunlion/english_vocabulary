package book_test

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/jpeg"
	"strings"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/book/booktest"
	"github.com/Jyunlion/english_vocabulary/backend/internal/postgres/postgrestest"
)

func blankPage(t *testing.T, width, height int) []byte {
	t.Helper()
	var encoded bytes.Buffer
	if err := jpeg.Encode(&encoded, image.NewGray(image.Rect(0, 0, width, height)), nil); err != nil {
		t.Fatal(err)
	}
	return encoded.Bytes()
}

func TestGuidesAreReplacedOnReimport(t *testing.T) {
	ctx := context.Background()
	store := book.NewStore(postgrestest.New(t))
	first, second := blankPage(t, 20, 30), blankPage(t, 20, 10)
	guide := book.ImportGuide{Title: "怎麼使用", Summary: []string{"先看這裡。"}, Pages: [][]byte{first, second}}
	for _, pages := range [][][]byte{{first, second}, {second}} {
		guide.Pages = pages
		file, err := book.Parse(strings.NewReader(booktest.Encode(t, book.ImportFile{Guides: []book.ImportGuide{guide}})))
		if err != nil {
			t.Fatal(err)
		}
		if err := store.Import(ctx, file); err != nil {
			t.Fatal(err)
		}
	}
	titles, err := store.Guides(ctx)
	if err != nil || len(titles) != 1 {
		t.Fatalf("got %+v, %v", titles, err)
	}
	saved, err := store.Guide(ctx, titles[0].ID)
	if err != nil || len(saved.Pages) != 1 || saved.Pages[0].Height != 10 || saved.Summary[0] != "先看這裡。" {
		t.Fatalf("got %+v, %v", saved, err)
	}
	content, err := store.GuidePageImage(ctx, titles[0].ID, 1)
	if err != nil || !bytes.Equal(content, second) {
		t.Fatalf("got %d bytes, %v", len(content), err)
	}
	if _, err := store.GuidePageImage(ctx, titles[0].ID, 2); !errors.Is(err, book.ErrNotFound) {
		t.Fatalf("got %v", err)
	}
	if _, err := store.Guide(ctx, 999); !errors.Is(err, book.ErrNotFound) {
		t.Fatalf("got %v", err)
	}
}

func TestGuidePagesMustBeImages(t *testing.T) {
	file := book.ImportFile{Guides: []book.ImportGuide{{Title: "怎麼使用", Pages: [][]byte{[]byte("<svg/>")}}}}
	if _, err := book.Parse(strings.NewReader(booktest.Encode(t, file))); err == nil {
		t.Fatal("expected an error")
	}
}
