-- +goose Up
ALTER TABLE reading_answers
    ADD COLUMN redone_on date,
    ADD COLUMN redone_right boolean NOT NULL DEFAULT false;

-- +goose Down
ALTER TABLE reading_answers
    DROP COLUMN redone_on,
    DROP COLUMN redone_right;
