-- +goose Up
CREATE TABLE word_pairs (
    first_id bigint NOT NULL REFERENCES words,
    second_id bigint NOT NULL REFERENCES words,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (first_id, second_id),
    CHECK (first_id < second_id)
);

-- +goose Down
DROP TABLE word_pairs;
