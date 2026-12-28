-- +goose Up
ALTER TABLE study_settings
    ADD COLUMN target_on date,
    ADD COLUMN days_per_week integer CHECK (days_per_week BETWEEN 1 AND 7);

-- +goose Down
ALTER TABLE study_settings
    DROP COLUMN target_on,
    DROP COLUMN days_per_week;
