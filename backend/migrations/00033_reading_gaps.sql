-- +goose Up
ALTER TABLE readings
    ADD COLUMN gaps jsonb NOT NULL DEFAULT '[]';

-- +goose Down
ALTER TABLE readings
    DROP COLUMN gaps;
