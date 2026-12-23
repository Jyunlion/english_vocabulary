-- +goose Up
CREATE TABLE saved_words (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    term text NOT NULL UNIQUE,
    meaning text NOT NULL,
    sentence text NOT NULL DEFAULT '',
    focus text NOT NULL DEFAULT '',
    saved_at timestamptz NOT NULL DEFAULT now(),
    remembered_at timestamptz,
    times integer NOT NULL DEFAULT 0
);

-- +goose Down
DROP TABLE saved_words;
