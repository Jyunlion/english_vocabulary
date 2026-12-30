package book

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Jyunlion/english_vocabulary/backend/internal/concurrent"
)

const (
	foreignKeyViolation = "23503"
	shortestPhrase      = 5
)

type Store struct {
	pool    *pgxpool.Pool
	stories storyCache
}

func NewStore(pool *pgxpool.Pool) *Store {
	return &Store{pool: pool}
}

func (s *Store) Import(ctx context.Context, file ImportFile) error {
	if err := s.recordChange(ctx); err != nil {
		return err
	}
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		for ordinal, section := range file.Sections {
			if err := importSection(ctx, tx, ordinal, section); err != nil {
				return fmt.Errorf("section %q: %w", section.Affix, err)
			}
		}
		if err := importReadings(ctx, tx, file.Readings); err != nil {
			return err
		}
		if err := importAffixes(ctx, tx, file.Affixes); err != nil {
			return fmt.Errorf("affixes: %w", err)
		}
		for ordinal, guide := range file.Guides {
			if err := importGuide(ctx, tx, ordinal, guide); err != nil {
				return fmt.Errorf("guide %q: %w", guide.Title, err)
			}
		}
		if err := importSentences(ctx, tx, file.Sentences); err != nil {
			return fmt.Errorf("sentences: %w", err)
		}
		if err := importPatterns(ctx, tx, patternTable, file.Patterns); err != nil {
			return fmt.Errorf("patterns: %w", err)
		}
		if err := importPatterns(ctx, tx, collocationTable, file.Collocations); err != nil {
			return fmt.Errorf("collocations: %w", err)
		}
		if err := importWordForms(ctx, tx, file.WordForms); err != nil {
			return fmt.Errorf("word forms: %w", err)
		}
		if err := importNearSynonyms(ctx, tx, file.NearSynonyms); err != nil {
			return fmt.Errorf("near synonyms: %w", err)
		}
		if err := importMixUps(ctx, tx, file.MixUps); err != nil {
			return fmt.Errorf("mix-ups: %w", err)
		}
		if err := importWordTexts(ctx, tx, originTable, file.Origins); err != nil {
			return fmt.Errorf("word origins: %w", err)
		}
		if err := importWordTexts(ctx, tx, usageNoteTable, file.UsageNotes); err != nil {
			return fmt.Errorf("usage notes: %w", err)
		}
		if err := importGlosses(ctx, tx, file.Glosses); err != nil {
			return fmt.Errorf("glosses: %w", err)
		}
		if err := importFrequencies(ctx, tx, file.Frequencies); err != nil {
			return fmt.Errorf("frequencies: %w", err)
		}
		return nil
	})
}

func importSection(ctx context.Context, tx pgx.Tx, ordinal int, section ImportSection) error {
	variants := section.Variants
	if variants == nil {
		variants = []string{}
	}
	var sectionID int64
	err := tx.QueryRow(ctx, `
		INSERT INTO sections (part, group_title, affix, variants, meaning, start_page, ordinal)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT (part, group_title, affix) DO UPDATE
		SET variants = excluded.variants, meaning = excluded.meaning,
		    start_page = excluded.start_page, ordinal = excluded.ordinal
		RETURNING id`,
		section.Part, section.Group, section.Affix, variants, section.Meaning, section.Words[0].Page, ordinal,
	).Scan(&sectionID)
	if err != nil {
		return err
	}
	headwords := make([]string, 0, len(section.Words))
	batch := &pgx.Batch{}
	for wordOrdinal, word := range section.Words {
		headwords = append(headwords, word.Headword)
		named("word", word.Headword, batch.Queue(`
			INSERT INTO words (section_id, ordinal, headword, page, track, detail)
			VALUES ($1, $2, $3, $4, $5, $6)
			ON CONFLICT (section_id, headword) DO UPDATE
			SET ordinal = excluded.ordinal, page = excluded.page, track = excluded.track, detail = excluded.detail`,
			sectionID, wordOrdinal, word.Headword, word.Page, word.Track, word.Detail))
	}
	if err := tx.SendBatch(ctx, batch).Close(); err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `DELETE FROM words WHERE section_id = $1 AND headword <> ALL ($2)`, sectionID, headwords)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == foreignKeyViolation {
		return ErrWordInUse
	}
	return err
}

func named(kind, name string, query *pgx.QueuedQuery) {
	query.Fn = func(results pgx.BatchResults) error {
		if _, err := results.Exec(); err != nil {
			return fmt.Errorf("%s %q: %w", kind, name, err)
		}
		return nil
	}
}

func (s *Store) Sections(ctx context.Context) ([]Section, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT s.id, s.part, s.group_title, s.affix, s.variants, s.meaning, array_agg(w.id ORDER BY w.ordinal)
		FROM sections s JOIN words w ON w.section_id = s.id
		GROUP BY s.id
		ORDER BY s.part, s.start_page, s.ordinal`)
	if err != nil {
		return nil, fmt.Errorf("list sections: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Section, error) {
		var section Section
		err := row.Scan(&section.ID, &section.Part, &section.Group, &section.Affix, &section.Variants, &section.Meaning, &section.WordIDs)
		return section, err
	})
}

func (s *Store) Words(ctx context.Context, ids []int64) ([]Word, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, section_id, headword, page, track, detail,
		       EXISTS (SELECT 1 FROM audio_tracks WHERE audio_tracks.track = words.track), coalesce(text, '')
		FROM words LEFT JOIN word_notes ON word_id = id WHERE id = ANY ($1)`, ids)
	if err != nil {
		return nil, fmt.Errorf("list words: %w", err)
	}
	words, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Word, error) {
		var word Word
		var hasAudio bool
		err := row.Scan(&word.ID, &word.SectionID, &word.Headword, &word.Page, &word.Track, &word.Detail, &hasAudio, &word.Note)
		if !hasAudio {
			word.removeClips()
		}
		return word, err
	})
	if err != nil {
		return nil, fmt.Errorf("read words: %w", err)
	}
	additions := []concurrent.Task{}
	for _, add := range []func(context.Context, []Word) error{
		s.addStorySentences, s.addOwnSentences, s.addNewSentences, s.addPatterns, s.addWordForms,
		s.addNearSynonyms, s.addMixUps, s.addOrigins, s.addUsageNotes, s.addFrequencies, s.addRelatedMeanings,
	} {
		additions = append(additions, func(ctx context.Context) error { return add(ctx, words) })
	}
	if err := concurrent.Run(ctx, additions...); err != nil {
		return nil, err
	}
	slices.SortFunc(words, func(a, b Word) int {
		return slices.Index(ids, a.ID) - slices.Index(ids, b.ID)
	})
	return words, nil
}

func phraseIn(typed string) string {
	phrase := strings.ReplaceAll(strings.TrimSpace(typed), "’", "'")
	if !strings.ContainsAny(phrase, " -") || len(phrase) < shortestPhrase {
		return ""
	}
	return phrase
}

func (s *Store) Search(ctx context.Context, text string, limit int) ([]int64, error) {
	if column, number, isPlace := placeIn(text); isPlace {
		return s.wordsAt(ctx, column, number)
	}
	typed := strings.ToLower(text)
	rows, err := s.pool.Query(ctx, `
		WITH typed_in_json AS (
			SELECT regexp_replace(to_jsonb($1::text)::text, '^.|.$', '', 'g') AS term,
			       regexp_replace(to_jsonb($3::text)::text, '^.|.$', '', 'g') AS meaning,
			       regexp_replace(to_jsonb($5::text)::text, '^.|.$', '', 'g') AS phrase
		), texts AS MATERIALIZED (
			SELECT id, lower(headword) AS headword, lower(note.text) AS note, detail,
			       (detail->'related')::text AS related, (detail->'senses')::text AS senses
			FROM words LEFT JOIN word_notes note ON note.word_id = id
		), explained_by_gloss AS (
			SELECT id FROM texts, jsonb_array_elements_text(jsonb_path_query_array(detail, '$.related[*] ? (@.meaning == "").term')) term
			JOIN glosses ON word = lower(term)
			WHERE strpos(related, '"meaning": ""') > 0 AND strpos(glosses.meaning, $3) > 0
		), with_phrase AS (
			SELECT id FROM words, jsonb_array_elements(detail->'examples') example
			WHERE $5 <> '' AND strpos(translate(lower((detail->'examples')::text), '’', ''''), (SELECT phrase FROM typed_in_json)) > 0
			  AND strpos(translate(lower(example->>'text'), '’', ''''), $5) > 0
			UNION ALL SELECT id FROM words JOIN word_patterns uses USING (headword)
			WHERE $5 <> '' AND strpos(translate(lower(uses.detail->>'phrase'), '’', ''''), $5) > 0
			UNION ALL SELECT id FROM words JOIN word_collocations uses USING (headword)
			WHERE $5 <> '' AND strpos(translate(lower(uses.detail->>'phrase'), '’', ''''), $5) > 0
		), candidates AS MATERIALIZED (
			SELECT id, headword, note,
			       ARRAY(SELECT lower(term) FROM jsonb_array_elements_text(jsonb_path_query_array(detail, '$.related[*].term')) term) AS related,
			       ARRAY(SELECT meaning FROM jsonb_array_elements_text(jsonb_path_query_array(detail, '$.senses[*].meaning')) meaning) AS meanings,
			       ARRAY(SELECT meaning FROM jsonb_array_elements_text(jsonb_path_query_array(detail, '$.related[*].meaning')) meaning) AS related_meanings
			FROM texts
			WHERE strpos(headword, $1) > 0
			   OR headword = ANY ($2)
			   OR strpos(senses, (SELECT meaning FROM typed_in_json)) > 0
			   OR strpos(related, (SELECT meaning FROM typed_in_json)) > 0
			   OR EXISTS (SELECT 1 FROM unnest($2 || (SELECT term FROM typed_in_json)) form WHERE strpos(lower(related), form) > 0)
			   OR strpos(note, $1) > 0
			   OR id IN (SELECT id FROM explained_by_gloss)
			   OR id IN (SELECT id FROM with_phrase)
		), ranked AS MATERIALIZED (
			SELECT id, headword, CASE
				WHEN headword = $1 THEN 1
				WHEN headword = ANY ($2) THEN 2
				WHEN related && ($2 || $1) THEN 3
				WHEN starts_with(headword, $1) THEN 4
				WHEN strpos(headword, $1) > 0 THEN 5
				WHEN EXISTS (SELECT 1 FROM unnest(related) term WHERE strpos(' ' || term, ' ' || $1) > 0) THEN 6
				WHEN EXISTS (SELECT 1 FROM unnest(meanings) meaning WHERE $3 = ANY (regexp_split_to_array(meaning, '[；，、]'))) THEN 7
				WHEN EXISTS (SELECT 1 FROM unnest(meanings) meaning WHERE strpos(meaning, $3) > 0) THEN 8
				WHEN EXISTS (SELECT 1 FROM unnest(related_meanings) meaning WHERE strpos(meaning, $3) > 0) THEN 9
				WHEN id IN (SELECT id FROM explained_by_gloss) THEN 9
				WHEN strpos(note, $1) > 0 THEN 10
				WHEN id IN (SELECT id FROM with_phrase) THEN 11
			END AS rank
			FROM candidates
		)
		SELECT id FROM ranked
		WHERE rank IS NOT NULL
		ORDER BY rank, headword, id
		LIMIT $4`, typed, baseForms(typed), text, limit, phraseIn(typed))
	if err != nil {
		return nil, fmt.Errorf("search words: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[int64])
}
