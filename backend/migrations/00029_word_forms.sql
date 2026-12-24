-- +goose Up
CREATE TABLE word_forms (
    headword text PRIMARY KEY,
    detail jsonb NOT NULL
);

-- +goose Down
DROP TABLE word_forms;
