package book

import (
	"context"
	"fmt"
	"regexp"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5"
)

var (
	askedPage  = regexp.MustCompile(`^(?:第|p\.?|page)?\s*([1-9]\d{0,2})\s*頁?$`)
	askedTrack = regexp.MustCompile(`^(?:mp3\s*(\d{1,3})|(0\d{2}))$`)
)

func placeIn(text string) (column string, number int, isPlace bool) {
	asked := strings.ToLower(strings.TrimSpace(text))
	column, digits := "page", askedPage.FindStringSubmatch(asked)
	if digits == nil {
		column, digits = "track", askedTrack.FindStringSubmatch(asked)
	}
	if digits == nil {
		return "", 0, false
	}
	number, err := strconv.Atoi(strings.Join(digits[1:], ""))
	return column, number, err == nil
}

func (s *Store) wordsAt(ctx context.Context, column string, number int) ([]int64, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT words.id FROM words JOIN sections ON sections.id = section_id
		WHERE words.`+column+` = $1 ORDER BY part, start_page, sections.ordinal, words.ordinal`, number)
	if err != nil {
		return nil, fmt.Errorf("list words at %s %d: %w", column, number, err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[int64])
}
