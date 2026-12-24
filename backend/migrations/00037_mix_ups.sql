-- +goose Up
CREATE TABLE mix_ups (
    group_number integer NOT NULL,
    headword text NOT NULL,
    tip text NOT NULL,
    PRIMARY KEY (group_number, headword)
);

-- +goose Down
DROP TABLE mix_ups;
