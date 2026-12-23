-- +goose Up
CREATE TABLE word_notes (
    word_id bigint PRIMARY KEY REFERENCES words,
    text text NOT NULL CHECK (text <> '')
);

-- +goose Down
DROP TABLE word_notes;
