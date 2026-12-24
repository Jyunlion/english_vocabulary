-- +goose Up
CREATE TABLE reading_answers (
    id uuid PRIMARY KEY,
    reading_id bigint NOT NULL REFERENCES readings (id) ON DELETE CASCADE,
    kind text NOT NULL,
    place integer NOT NULL,
    is_right boolean NOT NULL,
    answered_on date NOT NULL,
    answered_at timestamptz NOT NULL,
    UNIQUE (reading_id, kind, place)
);

-- +goose Down
DROP TABLE reading_answers;
