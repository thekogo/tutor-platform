-- Question Generations (see app/generate.go).

-- name: CreateQuestionGeneration :one
INSERT INTO question_generations (learner_id, course_id, concept_id, requested, difficulty, language)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING *;

-- name: GetQuestionGeneration :one
SELECT * FROM question_generations WHERE id = $1 AND learner_id = $2;

-- name: RecordGenerationAttempt :one
UPDATE question_generations
SET attempts = attempts + 1,
    created_count = created_count + CASE WHEN @created::boolean THEN 1 ELSE 0 END
WHERE id = $1
RETURNING *;

-- name: FinishQuestionGeneration :one
UPDATE question_generations
SET status = 'finished', stop_reason = $2, finished_at = now()
WHERE id = $1 AND status = 'running'
RETURNING *;

-- name: InterruptRunningGenerations :execrows
-- Run at startup: jobs live in the server process, so any still marked
-- running were cut off by a restart.
UPDATE question_generations
SET status = 'finished', stop_reason = 'interrupted', finished_at = now()
WHERE status = 'running';

-- name: SetQuestionGeneration :exec
UPDATE questions SET generation_id = $2 WHERE id = $1;

-- name: ListGeneratedQuestions :many
-- The Questions a Question Generation created that are still servable.
SELECT id FROM questions
WHERE generation_id = $1 AND status = 'active'
ORDER BY created_at, id;

-- name: ExampleQuestionsForConcept :many
-- A few random Active, non-Exam Questions whose Primary Concept is this one,
-- shown to the writer as examples of the Course's style and level. Exam
-- Questions stay out, so nothing modelled on them reaches a Quiz.
SELECT q.*
FROM questions q
JOIN question_concepts qc ON qc.question_id = q.id AND qc.is_primary
WHERE qc.concept_id = $1 AND q.status = 'active'
  AND NOT EXISTS (SELECT 1 FROM exam_questions eq WHERE eq.question_id = q.id)
ORDER BY random()
LIMIT $2;
