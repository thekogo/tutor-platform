package app_test

import (
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/thekogo/tutor-platform/backend/internal/app"
	"github.com/thekogo/tutor-platform/backend/internal/llm"
	"github.com/thekogo/tutor-platform/backend/internal/testutil"
)

func chat() []app.HelpMessage {
	return []app.HelpMessage{
		{Role: "user", Content: "ทำไมต้องหารด้วยค่าเดิม?"},
		{Role: "assistant", Content: "เพราะร้อยละการเปลี่ยนแปลงเทียบกับค่าเริ่มต้น"},
	}
}

func TestFaqEntries(t *testing.T) {
	e := testutil.NewEnv(t)
	a := e.Learner(t, "a@example.com", false)
	other := e.Learner(t, "b@example.com", false)
	b := e.Concepts["b"]
	in := app.AddFaqEntryInput{ConceptID: b, Messages: chat()}

	_, err := e.App.AddFaqEntry(ctx, a, in)
	wantKind(t, err, app.KindUnavailable, "help_disabled")

	m := &fakeModel{reply: "```json\n{\"question\": \"ทำไมต้องหารด้วยค่าเดิม?\", \"answer\": \"เพราะเทียบกับ **ค่าเริ่มต้น**: $\\\\frac{ใหม่-เดิม}{เดิม}$\"}\n```"}
	e.App.SetHelp(app.HelpConfig{Model: m, MaxPerHour: 4})

	got := must[app.FaqEntry](t)(e.App.AddFaqEntry(ctx, a, in))
	if got.ConceptID != b || got.QuestionMd != "ทำไมต้องหารด้วยค่าเดิม?" || !strings.Contains(got.AnswerMd, "**ค่าเริ่มต้น**") {
		t.Fatalf("entry %+v", got)
	}
	// The summarizer gets the chat as one data block, not as turns to continue.
	if len(m.last) != 2 || m.last[0].Role != llm.RoleSystem || m.last[1].Role != llm.RoleUser {
		t.Fatalf("prompt shape %+v", m.last)
	}
	for _, want := range []string{"<chat>", "<student>\nทำไมต้องหารด้วยค่าเดิม?", "<tutor>\nเพราะร้อยละ"} {
		if !strings.Contains(m.last[1].Content, want) {
			t.Errorf("transcript missing %q", want)
		}
	}
	if !strings.Contains(m.last[0].Content, `"Concept B"`) {
		t.Error("system prompt does not name the Concept")
	}

	// Private: listed for the author only.
	if l := must[[]app.FaqEntry](t)(e.App.ListFaqEntries(ctx, a, b)); len(l) != 1 || l[0].ID != got.ID {
		t.Fatalf("author list %+v", l)
	}
	if l := must[[]app.FaqEntry](t)(e.App.ListFaqEntries(ctx, other, b)); len(l) != 0 {
		t.Fatalf("other Learner sees %d entries", len(l))
	}
	wantKind(t, e.App.DeleteFaqEntry(ctx, other, got.ID), app.KindNotFound, "not_found")

	// Needs a tutor reply; unknown Concepts are not found.
	_, err = e.App.AddFaqEntry(ctx, a, app.AddFaqEntryInput{ConceptID: b, Messages: ask("hi")})
	wantKind(t, err, app.KindInvalid, "invalid_messages")
	_, err = e.App.AddFaqEntry(ctx, a, app.AddFaqEntryInput{ConceptID: uuid.New(), Messages: chat()})
	wantKind(t, err, app.KindNotFound, "not_found")

	// An unparseable summary stores nothing.
	m.reply = "Sorry, I can't."
	_, err = e.App.AddFaqEntry(ctx, a, in)
	wantKind(t, err, app.KindUnavailable, "help_failed")
	if l := must[[]app.FaqEntry](t)(e.App.ListFaqEntries(ctx, a, b)); len(l) != 1 {
		t.Fatalf("after failed summary: %d entries", len(l))
	}

	// Delete.
	if err := e.App.DeleteFaqEntry(ctx, a, got.ID); err != nil {
		t.Fatal(err)
	}
	if l := must[[]app.FaqEntry](t)(e.App.ListFaqEntries(ctx, a, b)); len(l) != 0 {
		t.Fatalf("after delete: %d entries", len(l))
	}
	wantKind(t, e.App.DeleteFaqEntry(ctx, a, got.ID), app.KindNotFound, "not_found")

	// Shares the hourly Tutor Chat budget (4 per hour, 2 used above).
	m.reply = `{"question":"q","answer":"a"}`
	must[app.FaqEntry](t)(e.App.AddFaqEntry(ctx, a, in))
	must[string](t)(e.App.AskConceptHelp(ctx, a, app.AskConceptHelpInput{ConceptID: b, Messages: ask("more?")}))
	_, err = e.App.AddFaqEntry(ctx, a, in)
	wantKind(t, err, app.KindTooManyRequests, "help_rate_limited")
}
