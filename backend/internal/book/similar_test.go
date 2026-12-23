package book

import (
	"slices"
	"testing"
)

func TestTyposBetween(t *testing.T) {
	for _, c := range []struct {
		a, b string
		want int
	}{
		{"refill", "refill", 0},
		{"refil", "refill", 1},
		{"refiill", "refill", 1},
		{"rafill", "refill", 1},
		{"erfill", "refill", 1},
		{"rafil", "refill", 2},
		{"", "refill", 6},
	} {
		if got := typosBetween(c.a, c.b); got != c.want {
			t.Errorf("%q to %q: got %d, want %d", c.a, c.b, got, c.want)
		}
	}
}

func TestClosestPutsTheFewestTyposFirst(t *testing.T) {
	spellings := []spelling{
		{ID: 1, Headword: "refile"},
		{ID: 2, Headword: "refill", Related: []string{"Refillable"}},
		{ID: 3, Headword: "unlock"},
	}
	if got := closest(spellings, "refil", 1); !slices.Equal(got, []int64{1, 2}) {
		t.Errorf("got %v", got)
	}
	if got := closest(spellings, "refilable", 2); !slices.Equal(got, []int64{2}) {
		t.Errorf("got %v", got)
	}
}

func TestClosestIgnoresRelatedWordsThatLookDifferentFromTheHeadword(t *testing.T) {
	spellings := []spelling{{ID: 1, Headword: "unwinding", Related: []string{"winder"}}}
	if got := closest(spellings, "winter", 1); len(got) != 0 {
		t.Errorf("got %v", got)
	}
}

func TestAllowedTyposGrowWithLength(t *testing.T) {
	for typed, want := range map[string]int{"cat": 0, "refil": 1, "unlokable": 2, "鎖匠鎖匠": 0, "100%": 0} {
		if got := allowedTypos(typed); got != want {
			t.Errorf("%q: got %d, want %d", typed, got, want)
		}
	}
}

func TestLookalikePairsUseEveryWordOnce(t *testing.T) {
	spellings := []spelling{
		{ID: 1, Headword: "sampling"},
		{ID: 2, Headword: "stapling"},
		{ID: 3, Headword: "scampling"},
		{ID: 4, Headword: "bottle"},
		{ID: 5, Headword: "battle"},
	}
	if got := lookalikePairs(spellings, []int64{9, 5, 2, 1, 3, 4}, 3); !slices.Equal(got, [][2]int64{{5, 4}, {2, 1}}) {
		t.Errorf("got %v", got)
	}
	if got := lookalikePairs(spellings, []int64{5, 2}, 1); !slices.Equal(got, [][2]int64{{5, 4}}) {
		t.Errorf("got %v", got)
	}
}

func TestLookalikesLeaveOutFormsOfTheSameWord(t *testing.T) {
	word := spelling{ID: 1, Headword: "sampling", Related: []string{"sampline"}}
	spellings := []spelling{
		word,
		{ID: 2, Headword: "samplings"},
		{ID: 3, Headword: "sampline"},
		{ID: 4, Headword: "scampling"},
		{ID: 5, Headword: "stapling"},
		{ID: 6, Headword: "Stapling"},
		{ID: 7, Headword: "bottle"},
	}
	if got := lookalikes(spellings, word); !slices.Equal(got, []int64{4, 5}) {
		t.Errorf("got %v", got)
	}
}
