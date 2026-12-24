-- +goose Up
ALTER TABLE reading_answers ADD COLUMN redone_id uuid;

-- +goose Down
ALTER TABLE reading_answers DROP COLUMN redone_id;
