-- +goose Up
ALTER TABLE study_settings ALTER COLUMN reviews_per_round SET DEFAULT 40;
UPDATE study_settings SET reviews_per_round = 40 WHERE reviews_per_round = 30;

-- +goose Down
ALTER TABLE study_settings ALTER COLUMN reviews_per_round SET DEFAULT 30;
