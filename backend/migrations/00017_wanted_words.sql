-- +goose Up
ALTER TABLE cards ADD COLUMN wanted_on date;

-- +goose Down
ALTER TABLE cards DROP COLUMN wanted_on;
