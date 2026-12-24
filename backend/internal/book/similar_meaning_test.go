package book

import (
	"slices"
	"testing"
)

func TestClosestMeaningsShareMostCharacters(t *testing.T) {
	words := []meaningOf{
		{1, "empty", []string{"空的"}},
		{2, "deserted", []string{"離開的", "沒有人住的"}},
		{3, "lodger", []string{"住在別人家裡的人"}},
		{4, "uninhabited", []string{"無人居住的"}},
	}
	for text, want := range map[string][]int64{
		"沒人住":   {2, 4, 3},
		"人":     {},
		"大家都很忙": {},
		"空的":    {},
	} {
		if got := closestMeanings(words, text); !slices.Equal(got, want) {
			t.Errorf("%s: got %v, want %v", text, got, want)
		}
	}
}
