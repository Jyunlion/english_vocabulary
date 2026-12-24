package study

import (
	"slices"
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
)

func TestWordsOfTheSameRootAreKeptApart(t *testing.T) {
	sections := []book.Section{
		{ID: 1, Part: 1, Group: "甲", WordIDs: []int64{1, 2, 3}},
		{ID: 2, Part: 1, Group: "甲", WordIDs: []int64{4}},
		{ID: 3, Part: 1, Group: "乙", WordIDs: []int64{5}},
		{ID: 4, Part: 2, Group: "丙", WordIDs: []int64{6}},
	}
	if got := spreadSections([]int64{1, 2, 3, 4, 5, 6}, sections); !slices.Equal(got, []int64{1, 5, 4, 6, 2, 3}) {
		t.Errorf("got %v", got)
	}
	if got := spreadSections([]int64{3, 1, 2}, sections); !slices.Equal(got, []int64{3, 1, 2}) {
		t.Errorf("got %v for a single root", got)
	}
}
