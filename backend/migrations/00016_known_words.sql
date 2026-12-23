-- +goose Up
ALTER TABLE cards ADD COLUMN already_known boolean NOT NULL DEFAULT false;

-- +goose Down
ALTER TABLE cards DROP COLUMN already_known;
