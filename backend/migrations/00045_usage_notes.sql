-- +goose Up
CREATE TABLE word_usage_notes (
    headword text PRIMARY KEY,
    text text NOT NULL
);

-- +goose Down
DROP TABLE word_usage_notes;
