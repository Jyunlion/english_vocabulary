-- +goose Up
ALTER TABLE remembered_derivatives RENAME TO remembered_terms;

-- +goose Down
ALTER TABLE remembered_terms RENAME TO remembered_derivatives;
