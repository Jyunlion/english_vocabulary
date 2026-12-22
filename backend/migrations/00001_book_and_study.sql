-- +goose Up
CREATE TABLE sections (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    part smallint NOT NULL CHECK (part BETWEEN 1 AND 5),
    group_title text NOT NULL,
    affix text NOT NULL,
    variants text[] NOT NULL,
    meaning text NOT NULL,
    start_page integer NOT NULL,
    ordinal integer NOT NULL,
    UNIQUE (part, group_title, affix)
);

CREATE TABLE words (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    section_id bigint NOT NULL REFERENCES sections (id),
    ordinal integer NOT NULL,
    headword text NOT NULL,
    page integer NOT NULL,
    track integer NOT NULL CHECK (track BETWEEN 0 AND 999),
    detail jsonb NOT NULL,
    UNIQUE (section_id, headword)
);

CREATE TABLE cards (
    word_id bigint PRIMARY KEY REFERENCES words (id),
    introduced_on date NOT NULL,
    due_on date NOT NULL,
    stability double precision NOT NULL DEFAULT 0,
    difficulty double precision NOT NULL DEFAULT 0,
    last_reviewed_on date
);
CREATE INDEX cards_due_on_idx ON cards (due_on);
CREATE INDEX cards_introduced_on_idx ON cards (introduced_on);

CREATE TABLE reviews (
    id uuid PRIMARY KEY,
    word_id bigint NOT NULL REFERENCES cards (word_id),
    rating text NOT NULL CHECK (rating IN ('forgot', 'recalled', 'easy')),
    reviewed_on date NOT NULL,
    reviewed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reviews_word_id_idx ON reviews (word_id);
CREATE INDEX reviews_reviewed_on_idx ON reviews (reviewed_on);

CREATE TABLE study_settings (
    id boolean PRIMARY KEY DEFAULT true CHECK (id),
    new_per_day integer NOT NULL CHECK (new_per_day BETWEEN 0 AND 50)
);
INSERT INTO study_settings (new_per_day) VALUES (10);

CREATE TABLE sessions (
    token_hash bytea PRIMARY KEY,
    expires_at timestamptz NOT NULL
);

-- +goose Down
DROP TABLE sessions;
DROP TABLE study_settings;
DROP TABLE reviews;
DROP TABLE cards;
DROP TABLE words;
DROP TABLE sections;
