-- +goose Up
CREATE TABLE word_origins (
    headword text PRIMARY KEY,
    text text NOT NULL
);

-- +goose Down
DROP TABLE word_origins;
