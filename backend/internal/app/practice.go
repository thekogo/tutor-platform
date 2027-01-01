package app

import (
	"context"

	"github.com/google/uuid"

	"github.com/thekogo/tutor-platform/backend/internal/store"
)

// conceptPool counts the Quiz-servable Questions whose Primary Concept is one
// Concept: all of them, and those the Learner has not answered yet.
type conceptPool struct{ active, fresh int }

// poolCounts returns conceptPool per live Concept of the Course.
func (s *Service) poolCounts(ctx context.Context, g *CourseGraph, learner uuid.UUID) (map[uuid.UUID]conceptPool, error) {
	out := map[uuid.UUID]conceptPool{}
	var concepts []uuid.UUID
	for _, c := range g.LiveConcepts() {
		concepts = append(concepts, c.ID)
		out[c.ID] = conceptPool{}
	}
	if len(concepts) == 0 {
		return out, nil
	}
	cands, err := s.q.MixedQuizCandidates(ctx, store.MixedQuizCandidatesParams{ConceptIds: concepts, LearnerID: learner})
	if err != nil {
		return nil, err
	}
	for _, c := range cands {
		p := out[c.PrimaryConceptID]
		p.active++
		if c.TimesAnswered == 0 {
			p.fresh++
		}
		out[c.PrimaryConceptID] = p
	}
	return out, nil
}

// TopicPool is the practice pool of one Topic.
type TopicPool struct {
	TopicID     uuid.UUID
	TopicName   string
	FreshCount  int
	ActiveCount int
}

// PracticePool is how many Quiz Questions a Learner has left in a Course.
type PracticePool struct {
	FreshCount                  int
	ActiveCount                 int
	Topics                      []TopicPool // in Course order
	QuestionGenerationAvailable bool
}

// PracticePool reports, overall and per Topic, how many Quiz-servable Active
// Questions the Course has and how many the Actor has not answered yet, so
// the Course page can show where the pool has run out.
func (s *Service) PracticePool(ctx context.Context, a Actor, courseID uuid.UUID) (PracticePool, error) {
	g, err := s.accessibleGraph(ctx, a, courseID)
	if err != nil {
		return PracticePool{}, err
	}
	counts, err := s.poolCounts(ctx, g, a.LearnerID)
	if err != nil {
		return PracticePool{}, err
	}
	out := PracticePool{Topics: []TopicPool{}, QuestionGenerationAvailable: s.QuestionGenerationAvailable()}
	idx := map[uuid.UUID]int{}
	for _, c := range g.LiveConcepts() {
		i, ok := idx[c.TopicID]
		if !ok {
			i = len(out.Topics)
			idx[c.TopicID] = i
			out.Topics = append(out.Topics, TopicPool{TopicID: c.TopicID, TopicName: g.TopicByID[c.TopicID].Name})
		}
		p := counts[c.ID]
		out.Topics[i].ActiveCount += p.active
		out.Topics[i].FreshCount += p.fresh
		out.ActiveCount += p.active
		out.FreshCount += p.fresh
	}
	return out, nil
}
