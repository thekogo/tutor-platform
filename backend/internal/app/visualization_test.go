package app_test

import (
	"strings"
	"testing"

	"github.com/thekogo/tutor-platform/backend/internal/app"
	"github.com/thekogo/tutor-platform/backend/internal/testutil"
)

func vizBlock(json string) string { return "```visualization\n" + json + "\n```" }

func TestUpsertLessonChecksVisualizations(t *testing.T) {
	e := testutil.NewEnv(t)
	good := `{"type":"flow-simulator","title":"T","description":"D","config":{"x":1}}`
	for name, body := range map[string]string{
		"one":            "Intro\n\n" + vizBlock(good) + "\n\nOutro",
		"two":            vizBlock(good) + "\n\n" + vizBlock(good),
		"other fences":   "```yaml\na: 1\n```\n\n" + vizBlock(good),
		"word in prose":  "A visualization helps.",
		"windows breaks": strings.ReplaceAll("Intro\n\n"+vizBlock(good)+"\n", "\n", "\r\n"),
	} {
		if err := e.App.UpsertLesson(ctx, testutil.CourseSlug, "b", body); err != nil {
			t.Errorf("%s: %v", name, err)
		}
	}
	for name, body := range map[string]string{
		"not JSON":       vizBlock("type: flow-simulator"),
		"unknown field":  vizBlock(`{"type":"a","title":"T","description":"D","config":{},"cases":[]}`),
		"no description": vizBlock(`{"type":"a","title":"T","description":" ","config":{}}`),
		"no config":      vizBlock(`{"type":"a","title":"T","description":"D"}`),
		"two objects":    vizBlock(good + good),
		"never closed":   "```visualization\n" + good,
		"indented":       "- item\n  ```visualization\n  " + good + "\n  ```",
		"tildes":         "~~~visualization\n" + good + "\n~~~",
	} {
		t.Run(name, func(t *testing.T) {
			wantKind(t, e.App.UpsertLesson(ctx, testutil.CourseSlug, "b", body), app.KindInvalid, "invalid_visualization")
		})
	}
}

func TestAISeesVisualizationDescriptionOnly(t *testing.T) {
	e := testutil.NewEnv(t)
	a := e.Learner(t, "a@example.com", false)
	// The config alone is over the Lesson cap: the text after it must survive.
	body := "Before.\n\n" + vizBlock(`{"type":"flow-simulator","title":"Routing","description":"Shows the path.","config":{"x":"`+strings.Repeat("SECRET", 5000)+`"}}`) + "\n\nAfter."
	if err := e.App.UpsertLesson(ctx, testutil.CourseSlug, "b", body); err != nil {
		t.Fatal(err)
	}
	chat, gen := &fakeModel{}, &genModel{}
	e.App.SetHelp(app.HelpConfig{Model: chat, MaxPerHour: 100})
	e.App.SetQuestionGeneration(app.GenerateConfig{Model: gen})

	must[string](t)(e.App.AskConceptHelp(ctx, a, app.AskConceptHelpInput{ConceptID: e.Concepts["b"], Messages: ask("why?")}))
	startGen(t, e, a, "b", app.GenerationRequest{Count: 1})
	for name, prompt := range map[string]string{"Tutor Chat": chat.last[0].Content, "Question Generation": gen.writer[0][1].Content} {
		if strings.Contains(prompt, "SECRET") {
			t.Errorf("%s: the config is in the prompt", name)
		}
		if want := "Before.\n\n[Interactive figure \"Routing\": Shows the path.]\n\nAfter."; !strings.Contains(prompt, want) {
			t.Errorf("%s: prompt lacks %q", name, want)
		}
	}
}
