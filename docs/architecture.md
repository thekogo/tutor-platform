# Architecture

Vocabulary follows [CONTEXT.md](../CONTEXT.md). Decisions with lasting trade-offs live in [docs/adr](./adr).

## Shape

```
                 ┌──────────────┐  REST /api (cookie session)   ┌─────────────────────────────┐
 Learner ───────▶│  Next.js web │──────────────────────────────▶│                             │
 (browser)       └──────────────┘                               │   Go server (one binary)    │
                                                                │                             │
 Owner's AI  ──── MCP (streamable HTTP /mcp, bearer token) ────▶│  transport: httpapi | mcp   │
 agent (Claude)                                                 │  app: use-case services     │
                                                                │  domain: graph, mastery,    │
                                                                │          recommendation     │
                                                                │  store: pgx + sqlc          │
                                                                └──────────────┬──────────────┘
                                                                               │
                                                                        ┌──────▼──────┐
                                                                        │ PostgreSQL  │
                                                                        └─────────────┘
```

- **One Go binary** serves the REST API (`/api/*`), the MCP endpoint (`/mcp`), and health probes (`/healthz`, `/readyz`). Both transports call the same `app` services; neither contains business logic.
- **The platform calls an LLM for the Tutor Chat** (ADR 0004), including summarizing a Concept Tutor Chat into the Learner's own FAQ Entry, **and for Question Generation** (ADR 0005): a Learner-requested writer/verifier loop that adds Active Questions on one Concept. All other content authoring, and verification of Questions created over MCP, is done by the Owner's AI agent through MCP tools (ADR 0003).
- **Contract-first.** `api/openapi.yaml` is the source of truth for REST. The backend implements it (oapi-codegen strict server); the frontend consumes generated types (openapi-typescript). Changing the API means changing the spec first.

## Repository layout

```
api/openapi.yaml            REST contract (source of truth)
backend/
  cmd/server/               main: config, wiring, graceful shutdown
  cmd/seed/                 imports content/<course>/graph.yaml
  internal/domain/          PURE Go, no I/O: graph, mastery, recommendation, placement
  internal/app/             use-case services; transaction boundaries; authorization
  internal/store/           sqlc queries + pgx; migrations (goose, embedded)
  internal/httpapi/         oapi-codegen generated server + handlers, auth middleware
  internal/mcpserver/       MCP tools (modelcontextprotocol/go-sdk) → app services
  internal/auth/            Google OIDC, sessions, invites
  internal/llm/             OpenAI-compatible chat completions client (Tutor Chat)
frontend/                   Next.js (App Router, TypeScript, Tailwind)
content/<course>/graph.yaml seed knowledge graphs
e2e/                        Playwright end-to-end tests against docker compose
deploy/                     Dockerfiles, compose overrides
scripts/                    dev utilities (graph_check.py)
```

## Backend

**Layers and dependency rule:** `httpapi`/`mcpserver` → `app` → `domain` + `store`. `domain` imports nothing from the project and does no I/O; it is exhaustively unit-tested. `store` returns plain structs; `app` maps them into `domain` types.

**Mastery is a projection** (ADR 0002). Every Answer is stored. After each Answer, `app` recomputes Mastery for the affected Concepts from that Learner's Answers and upserts the `mastery` cache table. A full rebuild command recomputes everything (used after graph edits or calculation changes).

**Domain engine** (`internal/domain`) — see the Go doc comments for exact rules:
- `Graph`: validated DAG of Concepts and Prerequisites; ancestors/descendants queries.
- `ComputeMastery`: recency- and difficulty-weighted accuracy; Primary Concept weight 1.0, secondary 0.5, repeat Answers 0.3; levels Unassessed / Weak / Developing / Mastered via `MasteryConfig`.
- `Recommend`: Root Cause search (skips below Mastered Concepts; Unassessed Prerequisites yield a Diagnose recommendation), Priority = Weak descendants unblocked × Topic Exam Weight (default 1).
- `NextPathStep`: walks a Learning Path, skipping Concepts already Developing or better.
- `NextPlacementConcept`: adaptive Placement Test probe selection.

**Question serving rules:** only Active Questions; Exam Questions never appear in Quizzes; prefer Questions the Learner hasn't answered; when a Concept's pool is exhausted, serve repeats and raise a Content Request.

**Auth:** Google OIDC, invite-only. First login with no Learners → that person becomes Owner. Others need a valid invite token. Sessions are opaque random tokens stored hashed in Postgres, sent as `HttpOnly; Secure; SameSite=Lax` cookie. State-changing requests require a matching `Origin`. `AUTH_DEV_LOGIN=true` enables `POST /api/auth/dev-login` for local dev and e2e only (new dev-login Learners get every existing Course).

**Course Access:** a Learner may study only the Courses the Owner granted (`course_access`); the Owner implicitly has every Course. Access is set per Learner from `/admin` (`PUT /api/admin/learners/{id}/courses`) or chosen on an invite (`invite_courses`, granted on signup). Every course-scoped use case checks it in `app` and answers 404 for a Course without access, so it isn't revealed; revoking access also closes the Learner's open sessions in that Course. A new Course is not granted to anyone automatically.

**Tutor Chat** (ADR 0004): `POST /api/sessions/{id}/questions/{qid}/help` with the conversation so far. `app.AskHelp` checks the session is the Learner's own, open, a **Quiz**, and contains the Question; builds a system prompt with the stem, choices, answer key and Explanation marked confidential plus tutoring rules (hint one step at a time, never reveal the key or final answer); and calls the configured OpenAI-compatible gateway (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`). Stateless: nothing is stored. In-memory per-Learner limit (`AI_HELP_PER_HOUR`). `ServedQuestion.helpAvailable` tells the UI when to offer it.
On a Concept page, `POST /api/concepts/{id}/help` (`app.AskConceptHelp`) does the same with the Concept's Lesson, Topic, Prerequisites, dependents and the Learner's Mastery as context, and rules to explain and stay on the Concept; `ConceptDetail.helpAvailable` gates it. Both share the Learner's hourly budget.
**FAQ Entries:** the Concept Tutor Chat's "add to FAQ" button sends the conversation to `POST /api/concepts/{id}/faq` (`app.AddFaqEntry`), which asks the model to condense it into one question and answer (JSON) and stores them in `faq_entries`, the only Tutor Chat output that is kept. It costs one unit of the hourly budget and is capped per Learner per Concept. Entries are private: `GET /api/concepts/{id}/faq` lists only the caller's own, and `DELETE /api/faq/{id}` answers 404 for anyone else's. The Concept page shows them under the Lesson.

**Question Generation** (ADR 0005): `POST /api/concepts/{id}/question-generations` `{count: 1-10, difficulty, language}` (`app.StartQuestionGeneration`) answers 202 at once and runs a background goroutine; the page polls `GET /api/question-generations/{id}` (own only, else 404). One running job per Learner (partial unique index → 409). Per attempt: the **writer** call gets the Concept, Topic, Prerequisites, Question Formats, Lesson, 3 random Active, non-Exam Questions on the Concept as examples (with key and Explanation), and stems already written in this job, and must write the whole Question in the requested language (`en`, the default, or `th`) whatever the Lesson's language. It returns JSON, which the server validates; the server then shuffles the choices and relabels them A–E. The **verifier** call is a fresh two-message conversation with only the stem and the shuffled choices, and returns `{work, answer}`. If they match, the Question is stored Active in one transaction (`source = ai_generated`, `questions.generation_id`, verification note); otherwise nothing is stored. The job stops at `requested` created, or with `stop_reason` `attempts_exhausted` (2× requested written), `rate_limited` (each attempt spends one unit of the Tutor Chat hourly budget), `model_failed` (3 errors in a row) or `interrupted` (shutdown; jobs left running are also marked interrupted at startup). It uses the same gateway and key through a second client with its own `AI_GENERATE_TIMEOUT`/`AI_GENERATE_MAX_TOKENS`, since it runs outside the 30s request timeout, and optionally its own `AI_GENERATE_MODEL` and `AI_GENERATE_EXTRA_BODY` (default: the Tutor Chat's), so a stronger model can write and verify Questions while a fast one serves the chat. `POST /api/sessions` with `generationId` starts a Quiz of exactly that job's still-Active Questions. `POST /api/courses/{id}/question-generations` (`app.StartCourseQuestionGeneration`) is the Course-wide variant (`concept_id NULL`): `generationTargets` picks one Concept per requested Question by going round the Topics, those with the fewest unanswered Questions for this Learner first, and within each Topic the Concepts with the fewest. A rejected Question is rewritten on the same Concept, and a Quiz started from the job is a Mixed Quiz.

**Mixed Quiz:** `POST /api/sessions` `{kind: quiz, mixed: true, questionCount: 10|20|30}`. `mixedQuizPicks` takes Active, non-Exam Questions by Primary Concept across all live Concepts. It picks one per Topic in turn, Topics in random order, using unanswered Questions first and then repeats (least recently answered first), and shuffles the final order. The session has `mixed = true` and no `concept_id`/`topic_id`, so the UI shows no Topic. Every non-Exam `AnswerResult` carries `primaryConcept` (Concept and Topic) to reveal it after answering. No Content Request is raised from a Mixed Quiz. `GET /api/courses/{id}/practice-pool` gives fresh/active counts overall and per Topic, so the Course page can show used-up Topics and offer Course-wide Question Generation. `ConceptDetail.questionGenerationAvailable` gates the UI.

**Visualizations** (ADR 0006, [visualizations.md](visualizations.md)): a Lesson's Markdown may hold fenced ` ```visualization ` blocks of JSON. The Concept page renders them as React components (`frontend/src/components/visualization/`), loaded only when a Lesson has one; everywhere else they stay plain code. `upsert_lesson` rejects a block without a type, title, description and config. The Tutor Chat and Question Generation see only the title and description.

**MCP auth:** `Authorization: Bearer <MCP_TOKEN>` (env), acts as Content Admin with Owner visibility.

**MCP tools** (Content Admin):

| Tool | Purpose |
|---|---|
| `get_course_graph` | Course, Topics, Concepts, Prerequisites |
| `import_course_graph` | Upsert a whole graph (same shape as `graph.yaml`); validates DAG |
| `upsert_topic`, `upsert_concept`, `archive_concept` | Graph edits |
| `set_prerequisites` | Replace a Concept's Prerequisites; rejects cycles |
| `upsert_lesson` | Markdown Lesson for a Concept |
| `create_questions` | Batch-create Draft Questions (stem, choices, key, Explanation, tags, Primary Concept, Difficulty, Format, Source) |
| `list_questions_for_verification` | Draft Questions **without** answer key, for the independent verifier |
| `submit_verification` | Verifier's chosen answer; match → Active, mismatch → stays Draft with note |
| `update_question`, `retire_question` | Fix or retire |
| `create_exam` | Fixed paper from Active Questions, time limit |
| `list_flags`, `resolve_flag` | Fix Flagged Questions (`key_changed` drops prior Answers from Mastery) |
| `list_content_requests`, `fulfill_content_request` | Pool exhaustion loop |
| `get_pool_stats`, `get_mastery_overview` | Read-only stats; counts and Concept names, never served Question content |

## Data model (PostgreSQL)

`learners(id, email, name, is_owner, created_at)` · `invites(token_hash, created_by, expires_at, used_by)` · `invite_courses(invite_id, course_id)` · `course_access(learner_id, course_id)` · `sessions(token_hash, learner_id, expires_at)`
`courses` · `topics(course_id, slug, name, exam_weight NULL)` · `concepts(topic_id, slug, name, archived_at)` · `prerequisites(concept_id, prerequisite_id)`
`lessons(concept_id, body_md, updated_at)`
`questions(id, course_id, stem_md, explanation_md, difficulty 1-3, format, source, status, verification_note)` · `question_choices(question_id, label, body_md, is_correct)` · `question_concepts(question_id, concept_id, is_primary)`
`exams(course_id, name, time_limit_s)` · `exam_questions(exam_id, question_id, position)`
`study_sessions(id, learner_id, course_id, kind quiz|diagnostic|placement|exam, concept_id?, topic_id?, exam_id?, mixed, started_at, finished_at, deadline)` · `session_questions(session_id, question_id, position)`
`answers(id, learner_id, question_id, session_id, choice_id, correct, is_repeat, answered_at, excluded)` — append-only except `excluded`
`mastery(learner_id, concept_id, score, evidence, level, updated_at)` — cache
`learning_paths(learner_id, course_id, root_concept_id, target_concept_id, path concept_id[], started_at, completed_at, abandoned_at)`
`faq_entries(learner_id, concept_id, question_md, answer_md, created_at)` · `question_generations(learner_id, course_id, concept_id NULL = Course-wide, requested, status running|finished, attempts, created_count, stop_reason, started_at, finished_at)`; `questions.generation_id` links the Questions it created · `flags(question_id, learner_id, reason, created_at, resolved_at)` · `content_requests(concept_id, reason, created_at, fulfilled_at)`

Slugs from `graph.yaml` are stable external IDs; DB uses UUIDs internally.

## Frontend

Next.js App Router, TypeScript strict, Tailwind. Thai UI copy. Built as a static export (`output: "export"`) and served by nginx, which proxies same-origin `/api/*` to the backend; pages load data in the browser via a typed client generated from `api/openapi.yaml`, and ids travel as `?id=` query params. Math: `react-markdown` + `remark-math` + `rehype-katex`. Mastery Map: `@xyflow/react` + `dagre` layout, Concepts colored by Mastery Level, grouped by Topic.

Pages: login · `/` Course selection (one card per Course with the Learner's Mastery summary, Placement Test status and active Learning Path) · under `/courses/[id]`: dashboard (top Recommendation with its reason path, other Root Causes, Mastery Map preview), `map`, `learning-path`, `reports/formats` · `/concepts/[id]` (Lesson + start Quiz; Course from `ConceptDetail.courseId`) · `/sessions/[id]` (Quiz/Diagnostic/Placement one-at-a-time with immediate feedback + Flag; Exam timed, feedback at end) · `/sessions/[id]/result` · `/admin` (Owner: invites with Course selection, Flags, Content Requests, learners with per-Course access checkboxes). Placement Test status is per Course (`CourseSummary.placementDone`). Branding lives in `frontend/src/lib/brand.ts` and is Course-neutral.

## Quality & SDLC

- **Branching:** trunk-based, short-lived branches, PRs with CI required; Conventional Commits.
- **CI (GitHub Actions):** backend `gofmt`/`go vet`/`golangci-lint`, unit tests with `-race`, integration tests against Postgres service container; spec drift check (regenerate and `git diff --exit-code`); frontend `tsc`, ESLint, Vitest, `next build`; Playwright e2e on docker compose; graph validation (`scripts/graph_check.py`); Docker image builds; dependency scanning (`govulncheck`, `npm audit`).
- **Testing pyramid:** domain unit tests (table-driven, high coverage) → store/app integration tests (real Postgres) → HTTP handler tests → a few e2e journeys (login → placement → recommendation → quiz → flag).
- **Config:** 12-factor env vars; `.env.example` documents all. No secrets in repo.
- **Observability:** `log/slog` JSON logs with request IDs, `/healthz` (liveness) and `/readyz` (DB ping).
- **Security:** invite-only OIDC, hashed session/invite tokens, Origin check, parameterized SQL only, answer keys never sent before answering, MCP token scoped to server-to-server.
