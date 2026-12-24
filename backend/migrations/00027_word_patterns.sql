-- +goose Up
CREATE TABLE word_patterns (
    headword text PRIMARY KEY,
    detail jsonb NOT NULL
);

-- +goose Down
DROP TABLE word_patterns;
