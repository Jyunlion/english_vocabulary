-- +goose Up
CREATE TABLE affixes (
    affix text PRIMARY KEY,
    ordinal integer NOT NULL,
    detail jsonb NOT NULL
);

-- +goose Down
DROP TABLE affixes;
