package study

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"

	"github.com/Jyunlion/english_vocabulary/backend/internal/book"
	"github.com/Jyunlion/english_vocabulary/backend/internal/concurrent"
)

type OfflineCopy struct {
	Content  string                  `json:"content"`
	Words    []SearchResult          `json:"words"`
	Readings []book.ReadingWithWords `json:"readings"`
}

type OfflineProgress struct {
	Content  string           `json:"content"`
	Progress OfflineStandings `json:"progress"`
}

type OfflineStandings struct {
	Words    []OfflineWord    `json:"words"`
	Readings []OfflineReading `json:"readings"`
}

type OfflineWord struct {
	ID               int64        `json:"id"`
	Status           string       `json:"status"`
	Known            bool         `json:"known"`
	DueInDays        *int         `json:"dueInDays"`
	FirstTomorrow    bool         `json:"firstTomorrow,omitempty"`
	MixUps           []book.MixUp `json:"mixUps,omitempty"`
	LearnedElsewhere bool         `json:"learnedElsewhere,omitempty"`
}

type OfflineReading struct {
	ID int64 `json:"id"`
	book.ReadingProgress
}

func (s *Service) OfflineCopy(ctx context.Context) (OfflineCopy, error) {
	sections, err := s.book.Sections(ctx)
	if err != nil {
		return OfflineCopy{}, err
	}
	ids := []int64{}
	for _, section := range sections {
		ids = append(ids, section.WordIDs...)
	}
	var offline OfflineCopy
	err = concurrent.Run(ctx,
		concurrent.Into(&offline.Words, func(ctx context.Context) ([]SearchResult, error) { return s.searchResults(ctx, "", ids) }),
		concurrent.Into(&offline.Readings, s.book.ReadingsWithWords),
	)
	if err != nil {
		return OfflineCopy{}, err
	}
	offline.Content, err = contentOf(offline)
	return offline, err
}

func (c OfflineCopy) ProgressOnly() OfflineProgress {
	standings := OfflineStandings{Words: make([]OfflineWord, 0, len(c.Words)), Readings: make([]OfflineReading, 0, len(c.Readings))}
	for _, word := range c.Words {
		standings.Words = append(standings.Words, OfflineWord{ID: word.ID, Status: word.Status, Known: word.Known, DueInDays: word.DueInDays, FirstTomorrow: word.FirstTomorrow, MixUps: word.MixUps, LearnedElsewhere: word.LearnedElsewhere})
	}
	for _, reading := range c.Readings {
		standings.Readings = append(standings.Readings, OfflineReading{ID: reading.ID, ReadingProgress: reading.ReadingProgress})
	}
	return OfflineProgress{Content: c.Content, Progress: standings}
}

func contentOf(offline OfflineCopy) (string, error) {
	hash := sha256.New()
	encoder := json.NewEncoder(hash)
	for _, word := range offline.Words {
		word.Status, word.Known, word.DueInDays, word.FirstTomorrow, word.MixUps, word.LearnedElsewhere = "", false, nil, false, nil, false
		if err := encoder.Encode(word); err != nil {
			return "", err
		}
	}
	for _, reading := range offline.Readings {
		reading.ReadingProgress = book.ReadingProgress{}
		if err := encoder.Encode(reading); err != nil {
			return "", err
		}
	}
	return hex.EncodeToString(hash.Sum(nil)[:16]), nil
}
