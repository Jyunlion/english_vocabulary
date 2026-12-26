package book

import (
	"cmp"
	"context"
	"fmt"
	"slices"

	"github.com/jackc/pgx/v5"
)

type headwordPlace struct {
	id   int64
	page int
}

type headwordIndex map[string][]headwordPlace

func (s *Store) headwords(ctx context.Context) (headwordIndex, error) {
	rows, err := s.pool.Query(ctx, `SELECT lower(headword), id, page FROM words ORDER BY page, id`)
	if err != nil {
		return nil, fmt.Errorf("list headwords: %w", err)
	}
	index := headwordIndex{}
	var headword string
	var place headwordPlace
	if _, err := pgx.ForEachRow(rows, []any{&headword, &place.id, &place.page}, func() error {
		index[headword] = append(index[headword], place)
		return nil
	}); err != nil {
		return nil, fmt.Errorf("read headwords: %w", err)
	}
	return index, nil
}

func headwordsOfWords(words []Word) []string {
	headwords := make([]string, len(words))
	for i := range words {
		headwords[i] = words[i].Headword
	}
	return headwords
}

func (i headwordIndex) has(headword string) bool {
	return len(i[headword]) > 0
}

func (i headwordIndex) wordIDs(reading Reading) []int64 {
	chosen := map[string]headwordPlace{}
	for _, paragraph := range reading.Paragraphs {
		for _, focus := range paragraph.Focus {
			for _, form := range lookupForms(focus) {
				if i.has(form) {
					chosen[form] = i.placeFor(form, reading)
				}
			}
		}
	}
	places := make([]headwordPlace, 0, len(chosen))
	for _, place := range chosen {
		places = append(places, place)
	}
	slices.SortFunc(places, func(a, b headwordPlace) int {
		return cmp.Or(cmp.Compare(a.page, b.page), cmp.Compare(a.id, b.id))
	})
	ids := make([]int64, 0, len(places))
	for _, place := range places {
		ids = append(ids, place.id)
	}
	return ids
}

func (i headwordIndex) placeFor(headword string, reading Reading) headwordPlace {
	places := i[headword]
	reached := places[:0:0]
	for _, place := range places {
		if place.page <= reading.Page {
			reached = append(reached, place)
		}
	}
	if len(reached) == 0 {
		reached = places
	}
	if reading.Own {
		return reached[0]
	}
	return reached[len(reached)-1]
}
