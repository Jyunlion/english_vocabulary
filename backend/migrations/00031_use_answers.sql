-- +goose Up
CREATE TABLE use_answers (
    id uuid PRIMARY KEY,
    word_id bigint NOT NULL REFERENCES words (id) ON DELETE CASCADE,
    clue text NOT NULL,
    is_right boolean NOT NULL,
    answered_on date NOT NULL,
    answered_at timestamptz NOT NULL
);

CREATE INDEX use_answers_word_id_clue_idx ON use_answers (word_id, clue);

-- +goose Down
DROP TABLE use_answers;
