-- +goose Up
ALTER TABLE study_settings
    ADD COLUMN extra_words integer NOT NULL DEFAULT 0 CHECK (extra_words >= 0),
    ADD COLUMN extra_words_on date;

-- +goose Down
ALTER TABLE study_settings
    DROP COLUMN extra_words,
    DROP COLUMN extra_words_on;
