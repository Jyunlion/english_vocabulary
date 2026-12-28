-- +goose Up
ALTER TABLE study_settings ADD COLUMN amounts_changed_on date;

-- +goose Down
ALTER TABLE study_settings DROP COLUMN amounts_changed_on;
