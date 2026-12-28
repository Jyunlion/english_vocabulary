package study

import (
	"testing"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
)

func TestWordsPassedOverWhilePickingAreNotExpectedToBeKnown(t *testing.T) {
	const wordCount = 1000
	ids := make([]int64, wordCount)
	for i := range ids {
		ids[i] = int64(i)
	}
	share := func(introduced func(int64) bool, knownIDs func(int64) bool) float64 {
		p := plan{sections: []book.Section{{WordIDs: ids}}, cards: map[int64]card{}}
		known := map[int64]bool{}
		for _, id := range ids {
			if knownIDs(id) {
				known[id] = true
			}
			if introduced(id) || knownIDs(id) {
				p.cards[id] = card{WordID: id}
			}
		}
		return p.shareKnownAhead(known)
	}
	nobody := func(int64) bool { return false }
	firstHundred := func(id int64) bool { return id < 100 }
	aThird := func(id int64) bool { return id < 100 && id%3 == 0 }

	daily := share(firstHundred, aThird)
	if daily < 0.24 || daily > 0.28 {
		t.Errorf("got %.2f known ahead after learning day by day", daily)
	}
	if got := share(firstHundred, func(id int64) bool { return aThird(id) || id == 950 }); got < daily-0.03 {
		t.Errorf("got %.2f known ahead after one word far ahead, want about %.2f", got, daily)
	}
	if got := share(nobody, func(id int64) bool { return id%3 == 0 }); got > 0.06 {
		t.Errorf("got %.2f known ahead after looking through the whole book", got)
	}
	if got := share(nobody, func(id int64) bool { return id < 500 && id%3 == 0 }); got < 0.15 || got > 0.25 {
		t.Errorf("got %.2f known ahead after looking through half of the book", got)
	}
	if got := share(firstHundred, nobody); got != 0 {
		t.Errorf("got %.2f without known words", got)
	}
}
