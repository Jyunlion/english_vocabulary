-- +goose Up
CREATE TABLE audio_tracks (
    track integer PRIMARY KEY CHECK (track BETWEEN 0 AND 999),
    content bytea NOT NULL,
    content_hash bytea NOT NULL GENERATED ALWAYS AS (sha256(content)) STORED,
    updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE audio_tracks ALTER COLUMN content SET STORAGE EXTERNAL;

-- +goose Down
DROP TABLE audio_tracks;
