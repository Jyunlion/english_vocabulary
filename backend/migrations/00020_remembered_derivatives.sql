-- +goose Up
CREATE TABLE remembered_derivatives (
    term text PRIMARY KEY,
    remembered_at timestamptz NOT NULL DEFAULT now()
);

-- +goose Down
DROP TABLE remembered_derivatives;
