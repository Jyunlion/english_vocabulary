-- +goose Up
CREATE TABLE kept_sentences (
    id uuid PRIMARY KEY,
    text text NOT NULL UNIQUE,
    translation text NOT NULL DEFAULT '',
    source text NOT NULL DEFAULT '',
    kept_at timestamptz NOT NULL DEFAULT now()
);

-- +goose Down
DROP TABLE kept_sentences;
