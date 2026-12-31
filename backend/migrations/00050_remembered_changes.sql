-- +goose Up
CREATE TABLE remembered_changes (
    is_saved_word boolean NOT NULL,
    term text NOT NULL,
    answer_id uuid NOT NULL UNIQUE,
    prior_remembered_at timestamptz,
    prior_times integer NOT NULL,
    PRIMARY KEY (is_saved_word, term)
);

-- +goose Down
DROP TABLE remembered_changes;
