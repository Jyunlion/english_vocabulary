-- +goose Up
CREATE TABLE exam_results (
    id uuid PRIMARY KEY,
    taken_on date NOT NULL,
    submitted_at timestamptz NOT NULL,
    correct integer NOT NULL,
    total integer NOT NULL CHECK (total > 0),
    CHECK (correct BETWEEN 0 AND total)
);

-- +goose Down
DROP TABLE exam_results;
