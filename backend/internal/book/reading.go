package book

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

type Paragraph struct {
	Text        string   `json:"text"`
	Translation string   `json:"translation"`
	Focus       []string `json:"focus"`
}

type ReadingTitle struct {
	ID          int64  `json:"id"`
	Title       string `json:"title"`
	Translation string `json:"translation"`
	Page        int    `json:"page"`
	Extra       bool   `json:"extra"`
	Own         bool   `json:"own"`
	Finished    bool   `json:"finished"`
}

type Reading struct {
	ReadingTitle
	Paragraphs []Paragraph       `json:"paragraphs"`
	Glosses    map[string]string `json:"glosses"`
}

type ImportReading struct {
	Title       string      `json:"title"`
	Translation string      `json:"translation"`
	Page        int         `json:"page"`
	Extra       bool        `json:"extra"`
	Paragraphs  []Paragraph `json:"paragraphs"`
}

func (r ImportReading) validate() error {
	if r.Title == "" || r.Translation == "" || r.Page < 1 || len(r.Paragraphs) == 0 {
		return errors.New("title, translation, page and paragraphs are required")
	}
	for _, paragraph := range r.Paragraphs {
		if err := validateText(paragraph.Text, paragraph.Translation, paragraph.Focus); err != nil {
			return err
		}
	}
	return nil
}

func importReading(ctx context.Context, tx pgx.Tx, reading ImportReading) error {
	_, err := tx.Exec(ctx, `
		INSERT INTO readings (title, translation, page, is_extra, paragraphs)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (title) DO UPDATE
		SET translation = excluded.translation, page = excluded.page,
		    is_extra = excluded.is_extra, paragraphs = excluded.paragraphs
		WHERE NOT readings.is_own`,
		reading.Title, reading.Translation, reading.Page, reading.Extra, reading.Paragraphs)
	return err
}

func (s *Store) Readings(ctx context.Context) ([]ReadingTitle, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, title, translation, page, is_extra, is_own, finished_at IS NOT NULL
		FROM readings ORDER BY page, id`)
	if err != nil {
		return nil, fmt.Errorf("list readings: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[ReadingTitle])
}

func (s *Store) Reading(ctx context.Context, id int64) (Reading, error) {
	var reading Reading
	err := s.pool.QueryRow(ctx, `
		SELECT id, title, translation, page, is_extra, is_own, finished_at IS NOT NULL, paragraphs
		FROM readings WHERE id = $1`, id).
		Scan(&reading.ID, &reading.Title, &reading.Translation, &reading.Page, &reading.Extra, &reading.Own, &reading.Finished, &reading.Paragraphs)
	if errors.Is(err, pgx.ErrNoRows) {
		return Reading{}, ErrNotFound
	}
	if err != nil {
		return Reading{}, fmt.Errorf("read reading %d: %w", id, err)
	}
	if reading.Own {
		if err := s.markBookWords(ctx, reading.Paragraphs); err != nil {
			return Reading{}, err
		}
	}
	if reading.Glosses, err = s.glossesFor(ctx, reading.Paragraphs); err != nil {
		return Reading{}, err
	}
	return reading, nil
}

func (s *Store) FinishReading(ctx context.Context, id int64) error {
	tag, err := s.pool.Exec(ctx, `UPDATE readings SET finished_at = coalesce(finished_at, now()) WHERE id = $1`, id)
	if err != nil {
		return fmt.Errorf("finish reading %d: %w", id, err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *Store) ReadingWordIDs(ctx context.Context, id int64) ([]int64, error) {
	reading, err := s.Reading(ctx, id)
	if err != nil {
		return nil, err
	}
	var forms []string
	for _, paragraph := range reading.Paragraphs {
		for _, focus := range paragraph.Focus {
			forms = append(forms, lookupForms(focus)...)
		}
	}
	rows, err := s.pool.Query(ctx, `
		SELECT id FROM (
			SELECT DISTINCT ON (lower(headword)) id, page
			FROM words WHERE lower(headword) = ANY ($1)
			ORDER BY lower(headword), page > $2, CASE WHEN $3 THEN page ELSE -page END
		) matches ORDER BY page, id`, forms, reading.Page, reading.Own)
	if err != nil {
		return nil, fmt.Errorf("list words of reading %d: %w", id, err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[int64])
}
