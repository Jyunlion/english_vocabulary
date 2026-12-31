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
	"github.com/jackc/pgx/v5/pgconn"
)

const (
	maxArticleTitleLength = 200
	maxArticleTextLength  = 50_000
	ownArticlePage        = 1
	madeTitleLength       = 40
	mostSameTitles        = 100
	uniqueViolation       = "23505"
)

var (
	ErrInvalidArticle = errors.New("article is not valid")
	ErrNoEnglish      = fmt.Errorf("%w: no English text", ErrInvalidArticle)
	ErrTitleTaken     = errors.New("title is already used")
	webAddress        = regexp.MustCompile(`(?i)\b(?:https?://|www\.)\S+`)
	englishWord       = regexp.MustCompile(`[A-Za-z]+(?:-[A-Za-z]+)*`)
)

type Article struct {
	Title string `json:"title"`
	Text  string `json:"text"`
}

func (a Article) paragraphs() ([]Paragraph, error) {
	if a.Title == "" || utf8.RuneCountInString(a.Title) > maxArticleTitleLength ||
		utf8.RuneCountInString(a.Text) > maxArticleTextLength {
		return nil, ErrInvalidArticle
	}
	if !englishWord.MatchString(withoutAddresses(a.Text)) {
		return nil, ErrNoEnglish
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

const insertArticle = `
	INSERT INTO readings (title, translation, page, is_own, paragraphs)
	VALUES ($1, '', $2, true, $3) ON CONFLICT (title) DO NOTHING RETURNING id`

func AddMissingArticles(ctx context.Context, tx pgx.Tx, articles []Article) error {
	batch := &pgx.Batch{}
	for _, article := range articles {
		paragraphs, err := article.paragraphs()
		if err != nil {
			return err
		}
		batch.Queue(insertArticle, article.Title, ownArticlePage, paragraphs)
	}
	return tx.SendBatch(ctx, batch).Close()
}

func addArticle(ctx context.Context, tx pgx.Tx, article Article) (int64, error) {
	paragraphs, err := article.paragraphs()
	if err != nil {
		return 0, err
	}
	var id int64
	err = tx.QueryRow(ctx, insertArticle, article.Title, ownArticlePage, paragraphs).Scan(&id)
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
	if article.Title == "" {
		return s.addUntitled(ctx, article.Text)
	}
	return s.addTitled(ctx, article)
}

func (s *Store) addTitled(ctx context.Context, article Article) (int64, error) {
	var id int64
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) (err error) {
		id, err = addArticle(ctx, tx, article)
		return err
	})
	return id, err
}

func (s *Store) addUntitled(ctx context.Context, text string) (int64, error) {
	made := titleFrom(text)
	if made == "" {
		return 0, ErrNoEnglish
	}
	title := made
	for count := 2; count <= mostSameTitles; count++ {
		id, err := s.addTitled(ctx, Article{Title: title, Text: text})
		if !errors.Is(err, ErrTitleTaken) {
			return id, err
		}
		title = fmt.Sprintf("%s (%d)", made, count)
	}
	return 0, ErrTitleTaken
}

func titleFrom(text string) string {
	for line := range strings.Lines(withoutAddresses(text)) {
		if !englishWord.MatchString(line) {
			continue
		}
		title := ""
		for _, word := range strings.Fields(line) {
			longer := strings.TrimSpace(title + " " + word)
			if utf8.RuneCountInString(longer) > madeTitleLength {
				if title == "" {
					return string([]rune(word)[:madeTitleLength])
				}
				return strings.TrimRight(title, ",.;:!?") + "…"
			}
			title = longer
		}
		return title
	}
	return ""
}

func withoutAddresses(text string) string {
	return webAddress.ReplaceAllString(text, "")
}

func (s *Store) UpdateArticle(ctx context.Context, id int64, article Article) error {
	article.Title = strings.Join(strings.Fields(article.Title), " ")
	if article.Title == "" {
		article.Title = titleFrom(article.Text)
	}
	if article.Title == "" {
		return ErrNoEnglish
	}
	paragraphs, err := article.paragraphs()
	if err != nil {
		return err
	}
	tag, err := s.pool.Exec(ctx, `
		UPDATE readings SET title = $2, paragraphs = $3 WHERE id = $1 AND is_own`, id, article.Title, paragraphs)
	var refused *pgconn.PgError
	if errors.As(err, &refused) && refused.Code == uniqueViolation {
		return ErrTitleTaken
	}
	if err != nil {
		return fmt.Errorf("change article %d: %w", id, err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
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

var usuallyOtherWords = []string{"found", "minute", "minutes"}

func markBookWords(paragraphs []Paragraph, headwords headwordIndex) {
	for i := range paragraphs {
		focus := []string{}
		for _, word := range englishWord.FindAllString(withoutAddresses(paragraphs[i].Text), -1) {
			if slices.Contains(usuallyOtherWords, strings.ToLower(word)) || slices.Contains(focus, word) {
				continue
			}
			if slices.ContainsFunc(lookupForms(word), headwords.has) {
				focus = append(focus, word)
			}
		}
		paragraphs[i].Focus = focus
	}
}

func lookupForms(word string) []string {
	lower := strings.ToLower(word)
	return append([]string{lower}, baseForms(lower)...)
}
