-- +goose Up
ALTER TABLE readings
    ADD COLUMN is_extra boolean NOT NULL DEFAULT false,
    ADD COLUMN finished_at timestamptz;

-- +goose Down
ALTER TABLE readings
    DROP COLUMN is_extra,
    DROP COLUMN finished_at;
