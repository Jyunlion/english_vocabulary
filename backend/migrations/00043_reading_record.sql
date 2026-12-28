-- +goose Up
ALTER TABLE readings
    ADD COLUMN liked_at timestamptz,
    ADD COLUMN read_seconds integer CHECK (read_seconds > 0),
    ADD COLUMN word_count integer NOT NULL GENERATED ALWAYS AS (
        cardinality(regexp_split_to_array(btrim(jsonb_path_query_array(paragraphs, '$[*].text')::text), '\s+'))
    ) STORED;

-- +goose Down
ALTER TABLE readings
    DROP COLUMN liked_at,
    DROP COLUMN read_seconds,
    DROP COLUMN word_count;
