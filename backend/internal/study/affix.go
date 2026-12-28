package study

import (
	"context"
	"fmt"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/concurrent"
)

type ListedAffix struct {
	book.Affix
	SectionID      *int64 `json:"sectionId"`
	Learned        bool   `json:"learned"`
	TimesForgotten int    `json:"timesForgotten"`
	IsWaiting      bool   `json:"isWaiting"`
}

const affixTermPrefix = "affix:"

func (s *Service) Affixes(ctx context.Context) ([]ListedAffix, error) {
	var affixes []book.Affix
	var sections []SectionProgress
	var forgotten map[int64]int
	var remembered map[string]RememberedTerm
	err := concurrent.Run(ctx,
		concurrent.Into(&affixes, s.book.Affixes),
		concurrent.Into(&sections, s.Sections),
		concurrent.Into(&forgotten, s.store.forgottenBySection),
		concurrent.Into(&remembered, s.store.rememberedTerms),
	)
	if err != nil {
		return nil, err
	}
	listed := make([]ListedAffix, 0, len(affixes))
	for _, affix := range affixes {
		item := ListedAffix{Affix: affix}
		for _, section := range sections {
			if section.Affix != affix.Affix {
				continue
			}
			if item.SectionID == nil {
				item.SectionID = &section.ID
			}
			item.Learned = item.Learned || section.IsTaught
			item.TimesForgotten += forgotten[section.ID]
		}
		known, isRemembered := remembered[affixTermPrefix+affix.Affix]
		item.IsWaiting = item.Learned && (!isRemembered || known.isAskedAgain(s.now()))
		listed = append(listed, item)
	}
	return listed, nil
}

func (s *Service) RememberAffix(ctx context.Context, affix string) error {
	return s.RememberTerm(ctx, affixTermPrefix+affix)
}

func (s *Service) ForgetAffix(ctx context.Context, affix string) error {
	return s.ForgetTerm(ctx, affixTermPrefix+affix)
}

func (s *Store) forgottenBySection(ctx context.Context) (map[int64]int, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT section_id, count(*)
		FROM reviews JOIN cards USING (word_id) JOIN words ON words.id = word_id
		WHERE rating = 'forgot' AND stability < $1
		GROUP BY section_id`, firmStability)
	if err != nil {
		return nil, fmt.Errorf("count forgotten words by section: %w", err)
	}
	defer rows.Close()
	times := map[int64]int{}
	for rows.Next() {
		var sectionID int64
		var count int
		if err := rows.Scan(&sectionID, &count); err != nil {
			return nil, fmt.Errorf("read forgotten words by section: %w", err)
		}
		times[sectionID] = count
	}
	return times, rows.Err()
}
