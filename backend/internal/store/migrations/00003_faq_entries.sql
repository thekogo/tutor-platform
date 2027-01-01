-- +goose Up
-- FAQ Entries: a Learner's own question and answer on a Concept, summarized by
-- the AI from one Concept Tutor Chat. Private to the Learner.
CREATE TABLE faq_entries (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    learner_id  uuid        NOT NULL REFERENCES learners (id) ON DELETE CASCADE,
    concept_id  uuid        NOT NULL REFERENCES concepts (id),
    question_md text        NOT NULL CHECK (char_length(btrim(question_md)) BETWEEN 1 AND 1000),
    answer_md   text        NOT NULL CHECK (char_length(btrim(answer_md)) BETWEEN 1 AND 6000),
    created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX faq_entries_learner_concept ON faq_entries (learner_id, concept_id, created_at DESC);

-- +goose Down
DROP TABLE faq_entries;
