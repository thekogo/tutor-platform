-- +goose Up
-- A Question Generation may target a whole Course (concept_id NULL): the job
-- then spreads the Questions over the Course's Topics, favoring the Concepts
-- where the Learner has the fewest unanswered Questions left.
ALTER TABLE question_generations ADD COLUMN course_id uuid REFERENCES courses (id);
UPDATE question_generations g
SET course_id = t.course_id
FROM concepts c JOIN topics t ON t.id = c.topic_id
WHERE c.id = g.concept_id;
ALTER TABLE question_generations ALTER COLUMN course_id SET NOT NULL;
ALTER TABLE question_generations ALTER COLUMN concept_id DROP NOT NULL;

-- Mixed Quizzes: Quizzes drawn from across a Course's Topics, with neither a
-- Concept nor a Topic. Replace the "a Quiz has a Concept or a Topic" check.
ALTER TABLE study_sessions ADD COLUMN mixed boolean NOT NULL DEFAULT false;
-- +goose StatementBegin
DO $$
DECLARE c text;
BEGIN
    FOR c IN SELECT conname FROM pg_constraint
             WHERE conrelid = 'study_sessions'::regclass AND contype = 'c'
               AND pg_get_constraintdef(oid) LIKE '%topic_id IS NOT NULL%'
    LOOP
        EXECUTE format('ALTER TABLE study_sessions DROP CONSTRAINT %I', c);
    END LOOP;
END $$;
-- +goose StatementEnd
ALTER TABLE study_sessions ADD CONSTRAINT study_sessions_quiz_scope
    CHECK (kind <> 'quiz' OR concept_id IS NOT NULL OR topic_id IS NOT NULL OR mixed);
ALTER TABLE study_sessions ADD CONSTRAINT study_sessions_mixed_quiz
    CHECK (NOT mixed OR (kind = 'quiz' AND concept_id IS NULL AND topic_id IS NULL));

-- +goose Down
DELETE FROM study_sessions WHERE mixed;
ALTER TABLE study_sessions DROP CONSTRAINT study_sessions_mixed_quiz;
ALTER TABLE study_sessions DROP CONSTRAINT study_sessions_quiz_scope;
ALTER TABLE study_sessions ADD CHECK (kind <> 'quiz' OR concept_id IS NOT NULL OR topic_id IS NOT NULL);
ALTER TABLE study_sessions DROP COLUMN mixed;
DELETE FROM question_generations WHERE concept_id IS NULL;
ALTER TABLE question_generations ALTER COLUMN concept_id SET NOT NULL;
ALTER TABLE question_generations DROP COLUMN course_id;
