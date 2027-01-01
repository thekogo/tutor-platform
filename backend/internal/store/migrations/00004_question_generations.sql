-- +goose Up
-- Question Generations: a Learner's request, from a Concept page, for the
-- platform's AI to write N more Questions on that Concept. A writer model
-- drafts each Question and an independent verifier model (which never sees
-- the key) answers it; only matching Questions are stored, as Active.
CREATE TABLE question_generations (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    learner_id    uuid        NOT NULL REFERENCES learners (id) ON DELETE CASCADE,
    concept_id    uuid        NOT NULL REFERENCES concepts (id),
    requested     integer     NOT NULL CHECK (requested BETWEEN 1 AND 10),
    status        text        NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'finished')),
    attempts      integer     NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    created_count integer     NOT NULL DEFAULT 0 CHECK (created_count BETWEEN 0 AND requested),
    -- Why it stopped short of `requested` (NULL when it did not).
    stop_reason   text        CHECK (stop_reason IN ('attempts_exhausted', 'rate_limited', 'model_failed', 'interrupted')),
    started_at    timestamptz NOT NULL DEFAULT now(),
    finished_at   timestamptz,
    CHECK ((status = 'finished') = (finished_at IS NOT NULL))
);
-- At most one running Question Generation per Learner.
CREATE UNIQUE INDEX question_generations_one_running ON question_generations (learner_id) WHERE status = 'running';

ALTER TABLE questions ADD COLUMN generation_id uuid REFERENCES question_generations (id) ON DELETE SET NULL;
CREATE INDEX questions_generation ON questions (generation_id) WHERE generation_id IS NOT NULL;

-- +goose Down
DROP INDEX questions_generation;
ALTER TABLE questions DROP COLUMN generation_id;
DROP TABLE question_generations;
