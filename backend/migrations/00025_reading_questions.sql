-- +goose Up
ALTER TABLE readings
    ADD COLUMN questions jsonb NOT NULL DEFAULT '[]';

-- +goose Down
ALTER TABLE readings
    DROP COLUMN questions;
