-- +goose Up
ALTER TABLE reading_answers ADD COLUMN is_by_ear boolean NOT NULL DEFAULT false;

-- +goose Down
ALTER TABLE reading_answers DROP COLUMN is_by_ear;
