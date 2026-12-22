-- +goose Up
ALTER TABLE readings ADD COLUMN is_own boolean NOT NULL DEFAULT false;

-- +goose Down
DELETE FROM readings WHERE is_own;
ALTER TABLE readings DROP COLUMN is_own;
