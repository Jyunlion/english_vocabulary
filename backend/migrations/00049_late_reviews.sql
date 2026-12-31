-- +goose Up
ALTER TABLE reviews ADD COLUMN is_late boolean NOT NULL DEFAULT false;

-- +goose Down
ALTER TABLE reviews DROP COLUMN is_late;
