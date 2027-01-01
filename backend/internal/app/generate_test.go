package app_test

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"sync"
	"testing"

	"github.com/google/uuid"

	"github.com/thekogo/tutor-platform/backend/internal/app"
	"github.com/thekogo/tutor-platform/backend/internal/llm"
	"github.com/thekogo/tutor-platform/backend/internal/store"
	"github.com/thekogo/tutor-platform/backend/internal/testutil"
)

// genModel plays both agents: it writes a Question whose correct choice is
// "RIGHT …", and as the verifier answers with the label of that choice
// (or a wrong one when lie is set).
type genModel struct {
	mu       sync.Mutex
	writes   int
	writer   [][]llm.Message
	verifier [][]llm.Message
	lie      bool          // verifier picks a wrong label
	err      error         // every call fails
	gate     chan struct{} // if set, each call waits for a receive
}

var choiceLine = regexp.MustCompile(`(?m)^([A-E])\. (.*)$`)

func (m *genModel) Chat(ctx context.Context, msgs []llm.Message) (llm.Reply, error) {
	if m.gate != nil {
		select {
		case <-m.gate:
		case <-ctx.Done():
			return llm.Reply{}, ctx.Err()
		}
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.err != nil {
		return llm.Reply{}, m.err
	}
	if strings.Contains(msgs[0].Content, "independently check") {
		m.verifier = append(m.verifier, msgs)
		right, wrong := "", ""
		for _, sm := range choiceLine.FindAllStringSubmatch(msgs[1].Content, -1) {
			if strings.HasPrefix(sm[2], "RIGHT") {
				right = sm[1]
			} else if wrong == "" {
				wrong = sm[1]
			}
		}
		ans := right
		if m.lie {
			ans = wrong
		}
		return llm.Reply{Content: fmt.Sprintf(`{"work": "computed it", "answer": %q}`, ans)}, nil
	}
	m.writer = append(m.writer, msgs)
	m.writes++
	return llm.Reply{Content: fmt.Sprintf("```json\n"+`{"stem_md": "Generated stem %d", "choices": ["RIGHT %d", "w1", "w2", "w3", "w4"], "correct_index": 0, "explanation_md": "SECRET explanation %d", "difficulty": 2, "format": "nope"}`+"\n```",
		m.writes, m.writes, m.writes)}, nil
}

func startGen(t *testing.T, e *testutil.Env, a app.Actor, concept string, req app.GenerationRequest) app.QuestionGeneration {
	t.Helper()
	g := must[app.QuestionGeneration](t)(e.App.StartQuestionGeneration(ctx, a, e.Concepts[concept], req))
	e.App.WaitQuestionGenerations()
	return must[app.QuestionGeneration](t)(e.App.GetQuestionGeneration(ctx, a, g.ID))
}

func TestQuestionGeneration(t *testing.T) {
	e := testutil.NewEnv(t)
	a := e.Learner(t, "a@example.com", false)
	other := e.Learner(t, "b@example.com", false)
	e.ActiveQuestions(t, 4, 1, "b") // examples for the writer

	_, err := e.App.StartQuestionGeneration(ctx, a, e.Concepts["b"], app.GenerationRequest{Count: 2})
	wantKind(t, err, app.KindUnavailable, "generation_disabled")

	m := &genModel{}
	e.App.SetHelp(app.HelpConfig{Model: &fakeModel{}, MaxPerHour: 100})
	e.App.SetQuestionGeneration(app.GenerateConfig{Model: m})
	if d := must[app.ConceptDetail](t)(e.App.ConceptDetail(ctx, a, e.Concepts["b"])); !d.QuestionGenerationAvailable {
		t.Fatal("generation should be available")
	}

	for _, n := range []int{0, 11} {
		_, err := e.App.StartQuestionGeneration(ctx, a, e.Concepts["b"], app.GenerationRequest{Count: n})
		wantKind(t, err, app.KindInvalid, "invalid_count")
	}
	_, err = e.App.StartQuestionGeneration(ctx, a, uuid.New(), app.GenerationRequest{Count: 1})
	wantKind(t, err, app.KindNotFound, "not_found")

	got := startGen(t, e, a, "b", app.GenerationRequest{Count: 2})
	if got.Status != app.GenerationFinished || got.Created != 2 || got.Attempts != 2 || got.StopReason != nil || got.MaxAttempts != 4 {
		t.Fatalf("generation %+v", got)
	}
	if got.Difficulty != app.GenerationMixed {
		t.Fatalf("difficulty %q", got.Difficulty)
	}

	// Writer: sees the Lesson context and 3 example Questions with keys.
	w := m.writer[0][1].Content
	if strings.Count(w, "<example ") != 3 || !strings.Contains(w, "<answer>A</answer>") || !strings.Contains(w, "Because A.") {
		t.Fatalf("writer prompt lacks examples:\n%s", w)
	}
	if !strings.Contains(m.writer[0][0].Content, "Write EVERYTHING in English") || strings.Contains(m.writer[0][0].Content, "Thai if unsure") {
		t.Error("writer must be told to write the Question in English")
	}
	if !strings.Contains(m.writer[0][0].Content, `"Concept B"`) || !strings.Contains(m.writer[0][0].Content, "Concept A") {
		t.Error("writer system prompt should name the Concept and its Prerequisites")
	}
	if !strings.Contains(m.writer[1][1].Content, "<already_written>\n- Generated stem 1") {
		t.Error("second writer call should be told what was already written")
	}
	// Verifier: a fresh two-message conversation with no key, Explanation or writer output.
	for _, v := range m.verifier {
		if len(v) != 2 || strings.Contains(v[1].Content, "SECRET") || strings.Contains(v[1].Content, "correct_index") {
			t.Fatalf("verifier saw too much: %+v", v)
		}
	}

	// Stored as Active, tagged with the Concept, linked to the generation.
	ids := must[[]uuid.UUID](t)(e.Q.ListGeneratedQuestions(ctx, &got.ID))
	if len(ids) != 2 {
		t.Fatalf("%d generated Questions", len(ids))
	}
	for _, id := range ids {
		d := must[app.QuestionDetail](t)(e.App.GetQuestionDetail(ctx, id))
		if d.Status != app.StatusActive || d.PrimaryConcept != "b" || d.Format != "standard" || d.Source != app.SourceAIGenerated ||
			len(d.Choices) != 5 || d.VerificationNote == nil || !strings.Contains(*d.VerificationNote, "auto-verified") {
			t.Fatalf("question %+v", d)
		}
		for _, c := range d.Choices {
			if c.IsCorrect != strings.HasPrefix(c.BodyMd, "RIGHT") {
				t.Fatalf("key does not follow the shuffled choice: %+v", d.Choices)
			}
		}
	}

	// A Quiz of exactly those Questions — for its owner only.
	quiz := must[app.SessionView](t)(e.App.CreateSession(ctx, a, app.CreateSessionInput{Kind: app.KindQuiz, CourseID: e.CourseID, GenerationID: &got.ID}))
	if quiz.TotalQuestions == nil || *quiz.TotalQuestions != 2 || quiz.ConceptID == nil || *quiz.ConceptID != e.Concepts["b"] {
		t.Fatalf("quiz %+v", quiz)
	}
	q := must[*app.ServedQuestion](t)(e.App.NextQuestion(ctx, a, quiz.ID))
	if !strings.HasPrefix(q.StemMd, "Generated stem") {
		t.Fatalf("served %q", q.StemMd)
	}
	_, err = e.App.CreateSession(ctx, other, app.CreateSessionInput{Kind: app.KindQuiz, CourseID: e.CourseID, GenerationID: &got.ID})
	wantKind(t, err, app.KindInvalid, "unknown_generation")
	_, err = e.App.CreateSession(ctx, a, app.CreateSessionInput{Kind: app.KindExam, CourseID: e.CourseID, GenerationID: &got.ID})
	wantKind(t, err, app.KindInvalid, "invalid_kind")
	_, err = e.App.GetQuestionGeneration(ctx, other, got.ID)
	wantKind(t, err, app.KindNotFound, "not_found")

	// The shared pool grew: another Learner's ordinary Quiz can get them.
	if d := must[app.ConceptDetail](t)(e.App.ConceptDetail(ctx, other, e.Concepts["b"])); d.ActiveQuestionCount != 6 {
		t.Fatalf("pool has %d Questions", d.ActiveQuestionCount)
	}
}

func TestQuestionGenerationDifficulty(t *testing.T) {
	e := testutil.NewEnv(t)
	a := e.Learner(t, "a@example.com", false)
	m := &genModel{}
	e.App.SetHelp(app.HelpConfig{Model: &fakeModel{}, MaxPerHour: 100})
	e.App.SetQuestionGeneration(app.GenerateConfig{Model: m})

	// The target difficulty the writer was given in one call's system prompt.
	target := func(w []llm.Message) int {
		t.Helper()
		sm := regexp.MustCompile(`Target difficulty (\d)`).FindStringSubmatch(w[0].Content)
		if sm == nil {
			t.Fatalf("no target difficulty in writer prompt:\n%s", w[0].Content)
		}
		return int(sm[1][0] - '0')
	}

	// hard: every Question targets 3 and is stored as 3, even though the fake
	// writer self-reports 2.
	got := startGen(t, e, a, "b", app.GenerationRequest{Count: 3, Difficulty: app.GenerationHard})
	if got.Difficulty != app.GenerationHard {
		t.Fatalf("difficulty %q", got.Difficulty)
	}
	if len(m.writer) != 3 {
		t.Fatalf("%d writer calls", len(m.writer))
	}
	for i, w := range m.writer {
		if d := target(w); d != 3 {
			t.Fatalf("writer call %d targets %d, want 3", i+1, d)
		}
	}
	ids := must[[]uuid.UUID](t)(e.Q.ListGeneratedQuestions(ctx, &got.ID))
	if len(ids) != 3 {
		t.Fatalf("%d generated Questions", len(ids))
	}
	for _, id := range ids {
		if d := must[app.QuestionDetail](t)(e.App.GetQuestionDetail(ctx, id)).Difficulty; d != 3 {
			t.Fatalf("stored difficulty %d, want 3", d)
		}
	}

	// mixed: a balanced spread — the three targets are exactly {1, 2, 3}.
	mixed := &genModel{}
	e.App.SetQuestionGeneration(app.GenerateConfig{Model: mixed})
	got = startGen(t, e, a, "b", app.GenerationRequest{Count: 3, Difficulty: app.GenerationMixed})
	if got.Difficulty != app.GenerationMixed {
		t.Fatalf("difficulty %q", got.Difficulty)
	}
	levels := map[int]bool{}
	for _, w := range mixed.writer {
		levels[target(w)] = true
	}
	if len(levels) != 3 || !levels[1] || !levels[2] || !levels[3] {
		t.Fatalf("mixed targets %v, want {1, 2, 3}", levels)
	}

	// An omitted choice means mixed.
	got = startGen(t, e, a, "b", app.GenerationRequest{Count: 1})
	if got.Difficulty != app.GenerationMixed {
		t.Fatalf("difficulty %q", got.Difficulty)
	}

	// An unknown choice is rejected before anything starts.
	_, err := e.App.StartQuestionGeneration(ctx, a, e.Concepts["b"], app.GenerationRequest{Count: 1, Difficulty: "extreme"})
	wantKind(t, err, app.KindInvalid, "invalid_difficulty")

	// Course-wide with easy: every target is 1.
	easy := &genModel{}
	e.App.SetQuestionGeneration(app.GenerateConfig{Model: easy})
	g := must[app.QuestionGeneration](t)(e.App.StartCourseQuestionGeneration(ctx, a, e.CourseID, app.GenerationRequest{Count: 3, Difficulty: app.GenerationEasy}))
	e.App.WaitQuestionGenerations()
	got = must[app.QuestionGeneration](t)(e.App.GetQuestionGeneration(ctx, a, g.ID))
	if got.Difficulty != app.GenerationEasy || got.Created != 3 {
		t.Fatalf("generation %+v", got)
	}
	if len(easy.writer) != 3 {
		t.Fatalf("%d writer calls", len(easy.writer))
	}
	for i, w := range easy.writer {
		if d := target(w); d != 1 {
			t.Fatalf("writer call %d targets %d, want 1", i+1, d)
		}
	}
}

func TestQuestionGenerationLanguage(t *testing.T) {
	e := testutil.NewEnv(t)
	a := e.Learner(t, "a@example.com", false)
	m := &genModel{}
	e.App.SetHelp(app.HelpConfig{Model: &fakeModel{}, MaxPerHour: 100})
	e.App.SetQuestionGeneration(app.GenerateConfig{Model: m})

	// Thai: the writer is told to write everything in Thai, and not told
	// English, and the choice is kept on the generation.
	got := startGen(t, e, a, "b", app.GenerationRequest{Count: 2, Language: app.GenerationThai})
	if got.Language != app.GenerationThai {
		t.Fatalf("language %q, want th", got.Language)
	}
	if len(m.writer) != 2 {
		t.Fatalf("%d writer calls", len(m.writer))
	}
	for i, w := range m.writer {
		sys := w[0].Content
		if !strings.Contains(sys, "Write EVERYTHING in Thai") || strings.Contains(sys, "Write EVERYTHING in English") {
			t.Errorf("writer call %d not told Thai only:\n%s", i+1, sys)
		}
	}

	// The verifier prompt is language-agnostic: the same wording whatever the
	// choice, and it never mentions Thai.
	thVerifier := m.verifier[0][0].Content
	en := &genModel{}
	e.App.SetQuestionGeneration(app.GenerateConfig{Model: en})
	got = startGen(t, e, a, "b", app.GenerationRequest{Count: 1})
	if got.Language != app.GenerationEnglish {
		t.Fatalf("language %q, want en", got.Language)
	}
	if len(en.verifier) != 1 || en.verifier[0][0].Content != thVerifier {
		t.Fatalf("verifier prompt differs between languages:\n%s\n%s", thVerifier, en.verifier[0][0].Content)
	}
	if strings.Contains(thVerifier, "Thai") {
		t.Errorf("verifier prompt mentions Thai:\n%s", thVerifier)
	}

	// An unknown language is rejected before anything starts.
	_, err := e.App.StartQuestionGeneration(ctx, a, e.Concepts["b"], app.GenerationRequest{Count: 1, Language: "jp"})
	wantKind(t, err, app.KindInvalid, "invalid_language")

	// Course-wide with Thai is kept on the generation too.
	th := &genModel{}
	e.App.SetQuestionGeneration(app.GenerateConfig{Model: th})
	g := must[app.QuestionGeneration](t)(e.App.StartCourseQuestionGeneration(ctx, a, e.CourseID, app.GenerationRequest{Count: 1, Language: app.GenerationThai}))
	e.App.WaitQuestionGenerations()
	got = must[app.QuestionGeneration](t)(e.App.GetQuestionGeneration(ctx, a, g.ID))
	if got.Language != app.GenerationThai || got.Created != 1 {
		t.Fatalf("course generation %+v", got)
	}
}

func TestQuestionGenerationDiscardsMismatches(t *testing.T) {
	e := testutil.NewEnv(t)
	a := e.Learner(t, "a@example.com", false)
	m := &genModel{lie: true}
	e.App.SetHelp(app.HelpConfig{Model: &fakeModel{}, MaxPerHour: 100})
	e.App.SetQuestionGeneration(app.GenerateConfig{Model: m})

	got := startGen(t, e, a, "a", app.GenerationRequest{Count: 3})
	if got.Created != 0 || got.Attempts != 6 || got.StopReason == nil || *got.StopReason != app.StopAttemptsExhausted {
		t.Fatalf("generation %+v", got)
	}
	// Nothing was stored, not even as Draft.
	if d, err := e.App.ListQuestionsForVerification(ctx, testutil.CourseSlug, 50); err != nil || len(d) != 0 {
		t.Fatalf("drafts %v %v", d, err)
	}
	// No examples on an empty Concept; no Lesson either.
	if w := m.writer[0][1].Content; strings.Contains(w, "<examples>") || !strings.Contains(w, "no lesson yet") {
		t.Fatalf("writer prompt:\n%s", w)
	}
	_, err := e.App.CreateSession(ctx, a, app.CreateSessionInput{Kind: app.KindQuiz, CourseID: e.CourseID, GenerationID: &got.ID})
	wantKind(t, err, app.KindInvalid, "no_questions")
}

func TestQuestionGenerationBudgetAndFailures(t *testing.T) {
	e := testutil.NewEnv(t)
	a := e.Learner(t, "a@example.com", false)
	m := &genModel{}
	e.App.SetHelp(app.HelpConfig{Model: &fakeModel{}, MaxPerHour: 3})
	e.App.SetQuestionGeneration(app.GenerateConfig{Model: m})

	// One budget unit per written Question: stops when the hour's budget is spent.
	got := startGen(t, e, a, "a", app.GenerationRequest{Count: 5})
	if got.Created != 3 || got.StopReason == nil || *got.StopReason != app.StopRateLimited {
		t.Fatalf("generation %+v", got)
	}
	_, err := e.App.StartQuestionGeneration(ctx, a, e.Concepts["a"], app.GenerationRequest{Count: 1})
	wantKind(t, err, app.KindTooManyRequests, "help_rate_limited")

	// Gateway errors: give up after a few in a row.
	b := e.Learner(t, "b@example.com", false)
	m.err = errors.New("boom")
	got = startGen(t, e, b, "a", app.GenerationRequest{Count: 5})
	if got.Created != 0 || got.Attempts != 3 || got.StopReason == nil || *got.StopReason != app.StopModelFailed {
		t.Fatalf("generation %+v", got)
	}
}

func TestQuestionGenerationOneAtATimeAndShutdown(t *testing.T) {
	e := testutil.NewEnv(t)
	a := e.Learner(t, "a@example.com", false)
	m := &genModel{gate: make(chan struct{})}
	e.App.SetHelp(app.HelpConfig{Model: &fakeModel{}, MaxPerHour: 100})
	e.App.SetQuestionGeneration(app.GenerateConfig{Model: m})

	first := must[app.QuestionGeneration](t)(e.App.StartQuestionGeneration(ctx, a, e.Concepts["a"], app.GenerationRequest{Count: 2}))
	if first.Status != app.GenerationRunning {
		t.Fatalf("status %s", first.Status)
	}
	_, err := e.App.StartQuestionGeneration(ctx, a, e.Concepts["b"], app.GenerationRequest{Count: 1})
	wantKind(t, err, app.KindConflict, "generation_running")
	_, err = e.App.CreateSession(ctx, a, app.CreateSessionInput{Kind: app.KindQuiz, CourseID: e.CourseID, GenerationID: &first.ID})
	wantKind(t, err, app.KindConflict, "generation_running")

	// Shutdown cancels the job, which records that it was interrupted.
	e.App.StopQuestionGenerations(ctx)
	got := must[app.QuestionGeneration](t)(e.App.GetQuestionGeneration(ctx, a, first.ID))
	if got.Status != app.GenerationFinished || got.StopReason == nil || *got.StopReason != app.StopInterrupted {
		t.Fatalf("generation %+v", got)
	}

	// A job left running by a crashed process is marked interrupted at startup.
	stale := must[store.QuestionGeneration](t)(e.Q.CreateQuestionGeneration(ctx, store.CreateQuestionGenerationParams{LearnerID: a.LearnerID, CourseID: e.CourseID, ConceptID: ptr(e.Concepts["a"]), Requested: 1, Difficulty: app.GenerationMixed, Language: app.GenerationEnglish}))
	if n := must[int64](t)(e.App.InterruptStaleGenerations(ctx)); n != 1 {
		t.Fatalf("interrupted %d", n)
	}
	got = must[app.QuestionGeneration](t)(e.App.GetQuestionGeneration(ctx, a, stale.ID))
	if got.StopReason == nil || *got.StopReason != app.StopInterrupted {
		t.Fatalf("stale %+v", got)
	}
}

func TestCourseQuestionGeneration(t *testing.T) {
	e := testutil.NewEnv(t)
	a := e.Learner(t, "a@example.com", false)
	m := &genModel{}
	e.App.SetHelp(app.HelpConfig{Model: &fakeModel{}, MaxPerHour: 100})
	e.App.SetQuestionGeneration(app.GenerateConfig{Model: m})
	// Topic t1 (a, b, c) has fresh Questions; Topic t2 (d) has none.
	e.ActiveQuestions(t, 3, 1, "a")

	_, err := e.App.StartCourseQuestionGeneration(ctx, a, uuid.New(), app.GenerationRequest{Count: 1})
	wantKind(t, err, app.KindNotFound, "not_found")

	g := must[app.QuestionGeneration](t)(e.App.StartCourseQuestionGeneration(ctx, a, e.CourseID, app.GenerationRequest{Count: 3}))
	if g.ConceptID != nil || g.CourseID != e.CourseID {
		t.Fatalf("started %+v", g)
	}
	e.App.WaitQuestionGenerations()
	g = must[app.QuestionGeneration](t)(e.App.GetQuestionGeneration(ctx, a, g.ID))
	if g.Created != 3 || g.StopReason != nil {
		t.Fatalf("finished %+v", g)
	}
	// Exhausted Topic first, then round the Topics: d, a t1 Concept without fresh Questions (b or c), d.
	var primaries []string
	for _, id := range must[[]uuid.UUID](t)(e.Q.ListGeneratedQuestions(ctx, &g.ID)) {
		primaries = append(primaries, must[app.QuestionDetail](t)(e.App.GetQuestionDetail(ctx, id)).PrimaryConcept)
	}
	if len(primaries) != 3 || primaries[0] != "d" || (primaries[1] != "b" && primaries[1] != "c") || primaries[2] != "d" {
		t.Fatalf("targets %v", primaries)
	}
	if !strings.Contains(m.writer[0][0].Content, `"Concept D"`) || !strings.Contains(m.writer[1][0].Content, `"Topic 1"`) {
		t.Error("each writer call should be about its own target Concept")
	}

	// A Quiz from it is a Mixed Quiz: no Concept on the session.
	quiz := must[app.SessionView](t)(e.App.CreateSession(ctx, a, app.CreateSessionInput{Kind: app.KindQuiz, CourseID: e.CourseID, GenerationID: &g.ID}))
	if quiz.ConceptID != nil || quiz.TopicID != nil || !quiz.Mixed || *quiz.TotalQuestions != 3 {
		t.Fatalf("quiz %+v", quiz)
	}
}

func TestMixedQuizAndPracticePool(t *testing.T) {
	e := testutil.NewEnv(t)
	a := e.Learner(t, "a@example.com", false)
	e.ActiveQuestions(t, 12, 1, "a") // Topic 1
	e.ActiveQuestions(t, 2, 2, "d")  // Topic 2
	exam := e.ActiveQuestions(t, 1, 1, "d")
	if _, err := e.App.CreateExam(ctx, testutil.CourseSlug, "Mock", 600, exam); err != nil {
		t.Fatal(err)
	}

	p := must[app.PracticePool](t)(e.App.PracticePool(ctx, a, e.CourseID))
	if p.FreshCount != 14 || p.ActiveCount != 14 || len(p.Topics) != 2 || p.Topics[1].FreshCount != 2 || p.QuestionGenerationAvailable {
		t.Fatalf("pool %+v", p)
	}

	for _, bad := range []app.CreateSessionInput{
		{Kind: app.KindQuiz, CourseID: e.CourseID, Mixed: true, QuestionCount: 15},
		{Kind: app.KindQuiz, CourseID: e.CourseID, Mixed: true, ConceptID: ptr(e.Concepts["a"])},
		{Kind: app.KindExam, CourseID: e.CourseID, Mixed: true},
	} {
		_, err := e.App.CreateSession(ctx, a, bad)
		if err == nil {
			t.Fatalf("accepted %+v", bad)
		}
	}

	// 10 of 14: both Topics are represented even though Topic 2 has only 2.
	quiz := must[app.SessionView](t)(e.App.CreateSession(ctx, a, app.CreateSessionInput{Kind: app.KindQuiz, CourseID: e.CourseID, Mixed: true}))
	if quiz.ConceptID != nil || quiz.TopicID != nil || !quiz.Mixed || *quiz.TotalQuestions != 10 {
		t.Fatalf("quiz %+v", quiz)
	}
	topics := map[string]int{}
	for {
		q := must[*app.ServedQuestion](t)(e.App.NextQuestion(ctx, a, quiz.ID))
		if q == nil {
			break
		}
		if q.ID == exam[0] {
			t.Fatal("Exam Question served in a Mixed Quiz")
		}
		res := must[app.AnswerResult](t)(e.App.SubmitAnswer(ctx, a, app.SubmitAnswerInput{SessionID: quiz.ID, QuestionID: q.ID, ChoiceID: e.Choice(t, q.ID, "A")}))
		pc := res.PrimaryConcept
		if pc == nil || pc.ConceptName == "" || pc.TopicName == "" {
			t.Fatalf("no Topic revealed: %+v", res)
		}
		topics[pc.TopicName]++
	}
	if topics["Topic 2"] != 2 || topics["Topic 1"] != 8 {
		t.Fatalf("topics %v", topics)
	}
	must[app.SessionResult](t)(e.App.FinishSession(ctx, a, quiz.ID))
	r := must[app.SessionResult](t)(e.App.SessionResult(ctx, a, quiz.ID))
	if r.Answered != 10 || len(r.TopicBreakdown) != 2 {
		t.Fatalf("result %+v", r)
	}
	p = must[app.PracticePool](t)(e.App.PracticePool(ctx, a, e.CourseID))
	if p.FreshCount != 4 || p.Topics[1].FreshCount != 0 {
		t.Fatalf("pool after quiz %+v", p)
	}

	// A larger Mixed Quiz serves the 4 fresh first, then repeats.
	quiz = must[app.SessionView](t)(e.App.CreateSession(ctx, a, app.CreateSessionInput{Kind: app.KindQuiz, CourseID: e.CourseID, Mixed: true, QuestionCount: 20}))
	if *quiz.TotalQuestions != 14 {
		t.Fatalf("quiz size %d", *quiz.TotalQuestions)
	}
}

func TestQuestionGenerationExamplesExcludeExamQuestions(t *testing.T) {
	e := testutil.NewEnv(t)
	a := e.Learner(t, "a@example.com", false)
	e.ActiveQuestions(t, 1, 1, "b")
	exam := e.ActiveQuestions(t, 2, 1, "b")
	must[store.Exam](t)(e.App.CreateExam(ctx, testutil.CourseSlug, "Mock", 600, exam))
	m := &genModel{}
	e.App.SetHelp(app.HelpConfig{Model: &fakeModel{}, MaxPerHour: 100})
	e.App.SetQuestionGeneration(app.GenerateConfig{Model: m})

	startGen(t, e, a, "b", app.GenerationRequest{Count: 1})
	if n := strings.Count(m.writer[0][1].Content, "<example "); n != 1 {
		t.Fatalf("writer saw %d examples, want only the 1 non-Exam Question", n)
	}
}
