-- FAQ Entries (private to their Learner; see app/faq.go).

-- name: CreateFaqEntry :one
INSERT INTO faq_entries (learner_id, concept_id, question_md, answer_md)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: ListFaqEntries :many
SELECT * FROM faq_entries
WHERE learner_id = $1 AND concept_id = $2
ORDER BY created_at DESC, id;

-- name: CountFaqEntries :one
SELECT count(*) FROM faq_entries WHERE learner_id = $1 AND concept_id = $2;

-- name: DeleteFaqEntry :execrows
DELETE FROM faq_entries WHERE id = $1 AND learner_id = $2;
