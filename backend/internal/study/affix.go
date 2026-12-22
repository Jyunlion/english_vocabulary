package study

import (
	"context"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
)

type ListedAffix struct {
	book.Affix
	SectionID *int64 `json:"sectionId"`
	Learned   bool   `json:"learned"`
}

func (s *Service) Affixes(ctx context.Context) ([]ListedAffix, error) {
	affixes, err := s.book.Affixes(ctx)
	if err != nil {
		return nil, err
	}
	sections, err := s.Sections(ctx)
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
			item.Learned = item.Learned || section.LearnedCount > 0
		}
		listed = append(listed, item)
	}
	return listed, nil
}
