-- +goose Up
ALTER TABLE study_settings ADD COLUMN last_backup_on date;

-- +goose Down
ALTER TABLE study_settings DROP COLUMN last_backup_on;
