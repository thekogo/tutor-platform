-- +goose Up
-- The difficulty a Learner chose for a Question Generation: one level for
-- every Question, or 'mixed' (a balanced spread of 1-3 in random order).
ALTER TABLE question_generations ADD COLUMN difficulty text NOT NULL DEFAULT 'mixed'
    CHECK (difficulty IN ('easy', 'medium', 'hard', 'mixed'));

-- +goose Down
ALTER TABLE question_generations DROP COLUMN difficulty;
