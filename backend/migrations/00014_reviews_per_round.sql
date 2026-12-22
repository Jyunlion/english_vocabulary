-- +goose Up
ALTER TABLE study_settings
    ADD COLUMN reviews_per_round integer NOT NULL DEFAULT 30 CHECK (reviews_per_round BETWEEN 10 AND 100);

-- +goose Down
ALTER TABLE study_settings DROP COLUMN reviews_per_round;
