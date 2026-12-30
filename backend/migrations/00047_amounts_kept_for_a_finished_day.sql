-- +goose Up
ALTER TABLE study_settings
    ADD COLUMN kept_amounts_on date,
    ADD COLUMN kept_new_per_day integer,
    ADD COLUMN kept_reviews_per_round integer;

-- +goose Down
ALTER TABLE study_settings
    DROP COLUMN kept_amounts_on,
    DROP COLUMN kept_new_per_day,
    DROP COLUMN kept_reviews_per_round;
