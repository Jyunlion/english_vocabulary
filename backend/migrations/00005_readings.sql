-- +goose Up
CREATE TABLE readings (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title text NOT NULL UNIQUE,
    translation text NOT NULL,
    page integer NOT NULL CHECK (page > 0),
    paragraphs jsonb NOT NULL
);

-- +goose Down
DROP TABLE readings;
