package main

import (
	"reflect"
	"testing"
)

func TestGenerateModelFallsBackToChat(t *testing.T) {
	t.Setenv("AI_MODEL", "glm-flash")
	t.Setenv("AI_EXTRA_BODY", `{"thinking":{"type":"disabled"}}`)
	t.Setenv("AI_GENERATE_MODEL", "")
	t.Setenv("AI_GENERATE_EXTRA_BODY", "")
	c, err := loadConfig()
	if err != nil {
		t.Fatal(err)
	}
	if c.AIGenerateModel != "glm-flash" || !reflect.DeepEqual(c.AIGenerateExtraBody, c.AIExtraBody) {
		t.Fatalf("fallback: model %q body %v", c.AIGenerateModel, c.AIGenerateExtraBody)
	}

	t.Setenv("AI_GENERATE_MODEL", "glm-full")
	t.Setenv("AI_GENERATE_EXTRA_BODY", `{"thinking":{"type":"enabled"}}`)
	if c, err = loadConfig(); err != nil {
		t.Fatal(err)
	}
	if c.AIModel != "glm-flash" || c.AIGenerateModel != "glm-full" {
		t.Fatalf("models chat %q generate %q", c.AIModel, c.AIGenerateModel)
	}
	if got := c.AIGenerateExtraBody["thinking"].(map[string]any)["type"]; got != "enabled" {
		t.Fatalf("generate body %v", c.AIGenerateExtraBody)
	}
	if got := c.AIExtraBody["thinking"].(map[string]any)["type"]; got != "disabled" {
		t.Fatalf("chat body changed: %v", c.AIExtraBody)
	}

	t.Setenv("AI_GENERATE_EXTRA_BODY", "not json")
	if _, err := loadConfig(); err == nil {
		t.Fatal("want an error for a malformed AI_GENERATE_EXTRA_BODY")
	}
}
