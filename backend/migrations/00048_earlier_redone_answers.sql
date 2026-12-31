-- +goose Up
ALTER TABLE reading_answers
    ADD COLUMN earlier_redone_on date,
    ADD COLUMN earlier_redone_right boolean NOT NULL DEFAULT false,
    ADD COLUMN earlier_redone_id uuid;

-- +goose Down
ALTER TABLE reading_answers
    DROP COLUMN earlier_redone_on,
    DROP COLUMN earlier_redone_right,
    DROP COLUMN earlier_redone_id;
