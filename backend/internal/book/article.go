package book

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
)

const (
	maxArticleTitleLength = 200
	maxArticleTextLength  = 50_000
	ownArticlePage        = 1
)

var (
	ErrInvalidArticle = errors.New("article is not valid")
	ErrTitleTaken     = errors.New("title is already used")
	englishWord       = regexp.MustCompile(`[A-Za-z]+(?:-[A-Za-z]+)*`)
)

type Article struct {
	Title string `json:"title"`
	Text  string `json:"text"`
}

func (a Article) paragraphs() ([]Paragraph, error) {
	if a.Title == "" || utf8.RuneCountInString(a.Title) > maxArticleTitleLength ||
		utf8.RuneCountInString(a.Text) > maxArticleTextLength || !englishWord.MatchString(a.Text) {
		return nil, ErrInvalidArticle
	}
	var paragraphs []Paragraph
	for line := range strings.Lines(a.Text) {
		if text := strings.Join(strings.Fields(line), " "); text != "" {
			paragraphs = append(paragraphs, Paragraph{Text: text})
		}
	}
	return paragraphs, nil
}

func (a Article) Validate() error {
	_, err := a.paragraphs()
	return err
}

func AddArticle(ctx context.Context, tx pgx.Tx, article Article) (int64, error) {
	paragraphs, err := article.paragraphs()
	if err != nil {
		return 0, err
	}
	var id int64
	err = tx.QueryRow(ctx, `
		INSERT INTO readings (title, translation, page, is_own, paragraphs)
		VALUES ($1, '', $2, true, $3) ON CONFLICT (title) DO NOTHING RETURNING id`,
		article.Title, ownArticlePage, paragraphs).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, ErrTitleTaken
	}
	if err != nil {
		return 0, fmt.Errorf("save article: %w", err)
	}
	return id, nil
}

func (s *Store) AddArticle(ctx context.Context, article Article) (int64, error) {
	article.Title = strings.Join(strings.Fields(article.Title), " ")
	var id int64
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) (err error) {
		id, err = AddArticle(ctx, tx, article)
		return err
	})
	return id, err
}

func (s *Store) DeleteArticle(ctx context.Context, id int64) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM readings WHERE id = $1 AND is_own`, id)
	if err != nil {
		return fmt.Errorf("delete article %d: %w", id, err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *Store) markBookWords(ctx context.Context, paragraphs []Paragraph) error {
	var forms []string
	for _, paragraph := range paragraphs {
		for _, word := range englishWord.FindAllString(paragraph.Text, -1) {
			forms = append(forms, lookupForms(word)...)
		}
	}
	rows, err := s.pool.Query(ctx, `SELECT DISTINCT lower(headword) FROM words WHERE lower(headword) = ANY ($1)`, forms)
	if err != nil {
		return fmt.Errorf("find book words: %w", err)
	}
	headwords, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return fmt.Errorf("read book words: %w", err)
	}
	inBook := make(map[string]bool, len(headwords))
	for _, headword := range headwords {
		inBook[headword] = true
	}
	for i := range paragraphs {
		focus := []string{}
		for _, word := range englishWord.FindAllString(paragraphs[i].Text, -1) {
			if !slices.Contains(focus, word) && slices.ContainsFunc(lookupForms(word), func(form string) bool { return inBook[form] }) {
				focus = append(focus, word)
			}
		}
		paragraphs[i].Focus = focus
	}
	return nil
}

func lookupForms(word string) []string {
	lower := strings.ToLower(word)
	return append([]string{lower}, baseForms(lower)...)
}
