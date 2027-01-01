-- +goose Up
-- The language a Learner chose for a Question Generation: the language the
-- writer is told to write every Question in ('en' English or 'th' Thai).
ALTER TABLE question_generations ADD COLUMN language text NOT NULL DEFAULT 'en'
    CHECK (language IN ('en', 'th'));

-- +goose Down
ALTER TABLE question_generations DROP COLUMN language;
