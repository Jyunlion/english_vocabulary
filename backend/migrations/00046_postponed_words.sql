-- +goose Up
CREATE TABLE postponed_words (
    word_id bigint PRIMARY KEY REFERENCES words (id) ON DELETE CASCADE
);

-- +goose Down
DROP TABLE postponed_words;
