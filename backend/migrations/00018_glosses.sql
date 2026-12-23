-- +goose Up
CREATE TABLE glosses (
    word text PRIMARY KEY,
    meaning text NOT NULL
);

-- +goose Down
DROP TABLE glosses;
