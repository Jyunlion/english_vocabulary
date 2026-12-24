-- +goose Up
CREATE TABLE word_frequencies (
    headword text PRIMARY KEY,
    level text NOT NULL CHECK (level IN ('common', 'rare'))
);

-- +goose Down
DROP TABLE word_frequencies;
