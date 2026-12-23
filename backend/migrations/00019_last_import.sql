-- +goose Up
CREATE TABLE last_import (
    only_row boolean PRIMARY KEY DEFAULT true CHECK (only_row),
    imported_at timestamptz NOT NULL
);

-- +goose Down
DROP TABLE last_import;
