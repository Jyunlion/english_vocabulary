-- +goose Up
CREATE TABLE new_sentences (
    headword text PRIMARY KEY,
    detail jsonb NOT NULL
);

-- +goose Down
DROP TABLE new_sentences;
