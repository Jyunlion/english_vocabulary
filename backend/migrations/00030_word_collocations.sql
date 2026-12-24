-- +goose Up
CREATE TABLE word_collocations (
    headword text PRIMARY KEY,
    detail jsonb NOT NULL
);

-- +goose Down
DROP TABLE word_collocations;
