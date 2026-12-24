package book

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"image/jpeg"

	"github.com/jackc/pgx/v5"
)

type GuideTitle struct {
	ID    int64  `json:"id"`
	Title string `json:"title"`
}

type GuidePage struct {
	Number int `json:"number"`
	Width  int `json:"width"`
	Height int `json:"height"`
}

type Guide struct {
	GuideTitle
	Summary []string    `json:"summary"`
	Pages   []GuidePage `json:"pages"`
}

type ImportGuide struct {
	Title   string   `json:"title"`
	Summary []string `json:"summary"`
	Pages   [][]byte `json:"pages"`
}

func (g ImportGuide) validate() error {
	if g.Title == "" || len(g.Pages) == 0 {
		return errors.New("title and pages are required")
	}
	for i, page := range g.Pages {
		if _, err := jpeg.DecodeConfig(bytes.NewReader(page)); err != nil {
			return fmt.Errorf("page %d is not a JPEG image: %w", i+1, err)
		}
	}
	return nil
}

func importGuide(ctx context.Context, tx pgx.Tx, ordinal int, guide ImportGuide) error {
	summary := guide.Summary
	if summary == nil {
		summary = []string{}
	}
	var id int64
	err := tx.QueryRow(ctx, `
		INSERT INTO guides (title, ordinal, summary) VALUES ($1, $2, $3)
		ON CONFLICT (title) DO UPDATE SET ordinal = excluded.ordinal, summary = excluded.summary
		RETURNING id`, guide.Title, ordinal, summary).Scan(&id)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM guide_pages WHERE guide_id = $1`, id); err != nil {
		return err
	}
	for i, page := range guide.Pages {
		size, err := jpeg.DecodeConfig(bytes.NewReader(page))
		if err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO guide_pages (guide_id, number, width, height, image) VALUES ($1, $2, $3, $4, $5)`,
			id, i+1, size.Width, size.Height, page)
		if err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) Guides(ctx context.Context) ([]GuideTitle, error) {
	rows, err := s.pool.Query(ctx, `SELECT id, title FROM guides ORDER BY ordinal, id`)
	if err != nil {
		return nil, fmt.Errorf("list guides: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[GuideTitle])
}

func (s *Store) Guide(ctx context.Context, id int64) (Guide, error) {
	guide := Guide{GuideTitle: GuideTitle{ID: id}}
	err := s.pool.QueryRow(ctx, `SELECT title, summary FROM guides WHERE id = $1`, id).Scan(&guide.Title, &guide.Summary)
	if errors.Is(err, pgx.ErrNoRows) {
		return Guide{}, ErrNotFound
	}
	if err != nil {
		return Guide{}, fmt.Errorf("read guide %d: %w", id, err)
	}
	rows, err := s.pool.Query(ctx, `SELECT number, width, height FROM guide_pages WHERE guide_id = $1 ORDER BY number`, id)
	if err != nil {
		return Guide{}, fmt.Errorf("list pages of guide %d: %w", id, err)
	}
	guide.Pages, err = pgx.CollectRows(rows, pgx.RowToStructByPos[GuidePage])
	return guide, err
}

func (s *Store) GuidePageImage(ctx context.Context, id int64, number int) ([]byte, error) {
	var image []byte
	err := s.pool.QueryRow(ctx, `SELECT image FROM guide_pages WHERE guide_id = $1 AND number = $2::bigint`, id, number).Scan(&image)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("read page %d of guide %d: %w", number, id, err)
	}
	return image, nil
}
