-- +goose Up
ALTER TABLE last_import ALTER COLUMN imported_at DROP NOT NULL;
ALTER TABLE last_import ADD COLUMN changed_at timestamptz;

-- +goose Down
DELETE FROM last_import WHERE imported_at IS NULL;
ALTER TABLE last_import DROP COLUMN changed_at;
ALTER TABLE last_import ALTER COLUMN imported_at SET NOT NULL;
