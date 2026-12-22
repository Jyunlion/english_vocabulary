-- +goose Up
ALTER TABLE reviews
    ADD COLUMN prior_due_on date,
    ADD COLUMN prior_stability double precision,
    ADD COLUMN prior_difficulty double precision,
    ADD COLUMN prior_last_reviewed_on date;

-- +goose Down
ALTER TABLE reviews
    DROP COLUMN prior_due_on,
    DROP COLUMN prior_stability,
    DROP COLUMN prior_difficulty,
    DROP COLUMN prior_last_reviewed_on;
