-- +goose Up
ALTER TABLE remembered_terms ADD COLUMN times integer NOT NULL DEFAULT 1;

-- +goose Down
ALTER TABLE remembered_terms DROP COLUMN times;
