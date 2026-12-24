-- +goose Up
CREATE TABLE near_synonyms (
    headword text PRIMARY KEY,
    group_number integer NOT NULL,
    detail jsonb NOT NULL
);

-- +goose Down
DROP TABLE near_synonyms;
