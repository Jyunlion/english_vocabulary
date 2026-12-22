-- +goose Up
CREATE TABLE guides (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title text NOT NULL UNIQUE,
    ordinal integer NOT NULL,
    summary text[] NOT NULL
);

CREATE TABLE guide_pages (
    guide_id bigint NOT NULL REFERENCES guides (id) ON DELETE CASCADE,
    number integer NOT NULL CHECK (number > 0),
    width integer NOT NULL,
    height integer NOT NULL,
    image bytea NOT NULL,
    PRIMARY KEY (guide_id, number)
);

-- +goose Down
DROP TABLE guide_pages;
DROP TABLE guides;
