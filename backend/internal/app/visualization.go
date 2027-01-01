package app

import (
	"bytes"
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
)

// A Visualization is an interactive figure inside a Lesson: a fenced
// ```visualization block holding one JSON object (ADR 0006). The frontend
// owns the types and their config; the server only needs what lets it reject
// a broken block and describe a good one to the AI.
type visualization struct {
	Type        string          `json:"type"`
	Title       string          `json:"title"`
	Description string          `json:"description"`
	Config      json.RawMessage `json:"config"`
}

var (
	visualizationBlock = regexp.MustCompile("(?ms)^```visualization[ \\t]*\\r?\\n(.*?)\\r?\\n```[ \\t]*\\r?$")
	visualizationFence = regexp.MustCompile("(?mi)^[ \\t>]*(?:`{3,}|~{3,})[ \\t]*visualization\\b")
)

func parseVisualization(raw string) (visualization, error) {
	var v visualization
	dec := json.NewDecoder(strings.NewReader(raw))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&v); err != nil {
		return v, fmt.Errorf("must be one JSON object with type, title, description and config: %w", err)
	}
	if dec.More() {
		return v, fmt.Errorf("must be one JSON object")
	}
	for _, f := range []struct{ name, value string }{{"type", v.Type}, {"title", v.Title}, {"description", v.Description}} {
		if strings.TrimSpace(f.value) == "" {
			return v, fmt.Errorf("%s is required", f.name)
		}
	}
	if !bytes.HasPrefix(v.Config, []byte("{")) {
		return v, fmt.Errorf("config must be an object")
	}
	return v, nil
}

// checkVisualizations rejects a Lesson with a Visualization block that could
// not be shown or described. The config itself is checked when it is authored.
func checkVisualizations(body string) error {
	blocks := visualizationBlock.FindAllStringSubmatch(body, -1)
	for i, b := range blocks {
		if _, err := parseVisualization(b[1]); err != nil {
			return E(KindInvalid, "invalid_visualization", "visualization %d: %v", i+1, err)
		}
	}
	if n := len(visualizationFence.FindAllString(body, -1)); n != len(blocks) {
		return E(KindInvalid, "invalid_visualization",
			"a visualization block must open with ```visualization and close with ```, each at the start of its own line")
	}
	return nil
}

// describeVisualizations replaces each Visualization in a Lesson with its
// title and description, for the AI: the config is long and says little.
func describeVisualizations(body string) string {
	return visualizationBlock.ReplaceAllStringFunc(body, func(block string) string {
		v, err := parseVisualization(visualizationBlock.FindStringSubmatch(block)[1])
		if err != nil {
			return "[Interactive figure]"
		}
		return fmt.Sprintf("[Interactive figure %q: %s]", v.Title, v.Description)
	})
}
