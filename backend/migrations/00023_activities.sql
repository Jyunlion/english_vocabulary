-- +goose Up
CREATE TABLE activities (
    id uuid PRIMARY KEY,
    kind text NOT NULL CHECK (kind IN ('practice', 'reading')),
    done_on date NOT NULL
);

CREATE INDEX activities_done_on_idx ON activities (done_on);

INSERT INTO activities (id, kind, done_on)
SELECT gen_random_uuid(), 'reading', (finished_at AT TIME ZONE 'Asia/Taipei' - interval '4 hours')::date
FROM readings WHERE finished_at IS NOT NULL;

-- +goose Down
DROP TABLE activities;
