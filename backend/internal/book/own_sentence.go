package book

import (
	"context"
	"fmt"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
)

const (
	mostOwnSentences     = 2
	longestOwnSentence   = 60
	articlesWithSentence = 200
)

func (s *Store) addOwnSentences(ctx context.Context, words []Word) error {
	found := make(map[string][]StorySentence, len(words))
	for _, headword := range headwordsOfWords(words) {
		found[strings.ToLower(headword)] = []StorySentence{}
	}
	if len(words) > 0 {
		rows, err := s.pool.Query(ctx, `
			SELECT id, title, paragraphs FROM readings WHERE is_own ORDER BY id DESC LIMIT $1`, articlesWithSentence)
		if err != nil {
			return fmt.Errorf("list own articles: %w", err)
		}
		articles, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Reading, error) {
			var article Reading
			err := row.Scan(&article.ID, &article.Title, &article.Paragraphs)
			return article, err
		})
		if err != nil {
			return fmt.Errorf("read own articles: %w", err)
		}
		collectOwnSentences(articles, found)
	}
	for i := range words {
		words[i].OwnSentences = found[strings.ToLower(words[i].Headword)]
	}
	return nil
}

func collectOwnSentences(articles []Reading, found map[string][]StorySentence) {
	headwords := map[string][]string{}
	for _, article := range articles {
		for _, paragraph := range article.Paragraphs {
			sentences := splitSentences(paragraph.Text)
			for at, sentence := range sentences {
				if wordCount([]string{sentence}) > longestOwnSentence {
					continue
				}
				for _, word := range englishWord.FindAllString(withoutAddresses(sentence), -1) {
					if _, known := headwords[word]; !known {
						headwords[word] = headwordsOf(word, found)
					}
					for _, headword := range headwords[word] {
						kept := found[headword]
						fromThisArticle := slices.ContainsFunc(kept, func(other StorySentence) bool { return other.ReadingID == article.ID })
						if len(kept) == mostOwnSentences || fromThisArticle {
							continue
						}
						found[headword] = append(kept, StorySentence{
							ReadingID: article.ID,
							Title:     article.Title,
							Text:      readableSentence(sentences, at),
							Focus:     []string{word},
						})
					}
				}
			}
		}
	}
}

func headwordsOf(word string, wanted map[string][]StorySentence) []string {
	if slices.Contains(usuallyOtherWords, strings.ToLower(word)) {
		return nil
	}
	var headwords []string
	for _, form := range lookupForms(word) {
		if _, isWanted := wanted[form]; isWanted && !slices.Contains(headwords, form) {
			headwords = append(headwords, form)
		}
	}
	return headwords
}
