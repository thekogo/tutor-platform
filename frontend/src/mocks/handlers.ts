/**
 * MSW handlers implementing api/openapi.yaml against the in-memory mock db.
 * Used by Vitest.
 */
import { http, HttpResponse, type JsonBodyType } from "msw";
import type {
  AnswerResult,
  HelpReply,
  FaqEntry,
  PracticePool,
  QuestionGeneration,
  GenerationDifficulty,
  GenerationLanguage,
  ApiError,
  ConceptDetail,
  ConceptRef,
  CourseSummary,
  CreateSessionRequest,
  CreatedInvite,
  ExamSummary,
  FormatStat,
  LearningPath,
  Learner,
  Mastery,
  MasteryChange,
  MasteryLevel,
  Recommendation,
  ServedQuestion,
  SessionResult,
  StudySession,
} from "@/lib/api/types";
import {
  COURSE_ID,
  EXAMS,
  OWNER_ID,
  SEED_RECOMMENDATIONS,
  conceptById,
  conceptBySlug,
  conceptId,
  courseGraph,
  db,
  topicById,
  type MockMastery,
  type MockSession,
} from "./db";
import { mockId, newId } from "./ids";
import { lessonFor } from "./lessons";
import { mockQuestions, questionById, type MockQuestion } from "./questions";

/** Name of the opaque session cookie set by the backend. */
const SESSION_COOKIE = "tp_session";

const api = (path: string) => `*/api${path}`;

/** Typed JSON response (body checked against the contract type T). */
function json<T>(body: T, init?: ResponseInit) {
  return HttpResponse.json(body as unknown as JsonBodyType, init);
}

function error(status: number, code: string, message: string) {
  return json<ApiError>({ code, message }, { status });
}

const unauthorized = () => error(401, "unauthorized", "กรุณาเข้าสู่ระบบ");
const notFound = (what = "ไม่พบข้อมูล") => error(404, "not_found", what);

/** Course Access: the Owner has every Course; others only those granted. */
function canStudy(me: Learner, courseId: string): boolean {
  return me.isOwner || (me.courseIds ?? []).includes(courseId);
}

function currentLearner(cookies: Record<string, string>): Learner | null {
  const state = db();
  const token = cookies[SESSION_COOKIE];
  if (token) return state.learners.find((l) => l.id === token) ?? null;
  if (state.autoLogin) return state.learners.find((l) => l.id === OWNER_ID) ?? null;
  return null;
}

function sessionCookie(learnerId: string): string {
  return `${SESSION_COOKIE}=${learnerId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`;
}

// ── Mastery helpers ─────────────────────────────────────────

function masteryOf(id: string): MockMastery {
  return db().mastery.get(id) ?? { level: "unassessed", score: 0, evidence: 0 };
}

function toMastery(id: string): Mastery {
  const m = masteryOf(id);
  return { conceptId: id, score: m.score, evidence: m.evidence, level: m.level };
}

function ref(id: string): ConceptRef {
  return { id, name: conceptById.get(id)?.name ?? "", level: masteryOf(id).level };
}

function nextLevel(level: MasteryLevel, correct: boolean): MasteryLevel {
  if (correct) {
    return level === "developing" || level === "mastered" ? "mastered" : "developing";
  }
  if (level === "mastered") return "developing";
  return "weak";
}

const LEVEL_SCORE: Record<MasteryLevel, number> = { unassessed: 0, weak: 0.3, developing: 0.6, mastered: 0.88 };

function applyAnswer(question: MockQuestion, correct: boolean): MasteryChange[] {
  const id = conceptId(question.primary);
  const before = masteryOf(id);
  const after = nextLevel(before.level, correct);
  db().mastery.set(id, { level: after, score: LEVEL_SCORE[after], evidence: before.evidence + 1 });
  return [{ conceptId: id, conceptName: conceptById.get(id)?.name ?? "", before: before.level, after }];
}

// ── Recommendations ─────────────────────────────────────────

function recommendations(): Recommendation[] {
  return SEED_RECOMMENDATIONS.filter((r) => {
    const level = masteryOf(conceptId(r.root)).level;
    return r.kind === "diagnose" ? level === "unassessed" : level === "weak";
  })
    .map((r) => ({
      kind: r.kind,
      conceptId: conceptId(r.root),
      conceptName: conceptBySlug.get(r.root)?.name ?? r.root,
      targetConceptId: conceptId(r.target),
      path: r.path.map((slug) => ref(conceptId(slug))),
      unblocks: r.unblocks,
      priority: r.unblocks * 1.0,
    }))
    .sort((a, b) => b.priority - a.priority);
}

// ── Learning Path ───────────────────────────────────────────

function toLearningPath(): LearningPath | null {
  const lp = db().learningPath;
  if (!lp) return null;
  const current = lp.path.find((id) => {
    const level = masteryOf(id).level;
    return level === "weak" || level === "unassessed";
  });
  if (!current && !lp.completedAt) lp.completedAt = new Date().toISOString();
  return {
    id: lp.id,
    courseId: COURSE_ID,
    steps: lp.path.map(ref),
    currentStepConceptId: current ?? null,
    startedAt: lp.startedAt,
    completedAt: lp.completedAt,
  };
}

// ── Sessions ────────────────────────────────────────────────

function servable(q: MockQuestion) {
  return !q.examOnly && !db().retired.has(q.id) && !db().flags.some((f) => f.questionId === q.id && !f.resolvedAt);
}

function toGeneration(g: QuestionGeneration): QuestionGeneration {
  const { id, courseId, conceptId, requested, created, attempts, maxAttempts, status, difficulty, language, stopReason, startedAt, finishedAt } = g;
  return { id, courseId, conceptId, requested, created, attempts, maxAttempts, status, difficulty, language, stopReason, startedAt, finishedAt };
}

function pickQuestions(req: CreateSessionRequest): string[] {
  const pool = mockQuestions.filter(servable);
  const want = req.kind === "diagnostic" ? 3 : 4;
  let picked: MockQuestion[] = [];
  if (req.conceptId) {
    const slug = conceptById.get(req.conceptId)?.slug;
    picked = pool.filter((q) => slug && q.concepts.includes(slug));
    // Pad with neighbouring Topic Questions so a Quiz is never empty.
    const topic = conceptById.get(req.conceptId)?.topicId;
    if (picked.length < want) {
      picked.push(
        ...pool.filter((q) => !picked.includes(q) && conceptBySlug.get(q.primary)?.topicId === topic),
      );
    }
  } else if (req.topicId) {
    picked = pool.filter((q) => conceptBySlug.get(q.primary)?.topicId === req.topicId);
  }
  if (picked.length < want) picked.push(...pool.filter((q) => !picked.includes(q)));
  return picked.slice(0, want).map((q) => q.id);
}

function toStudySession(s: MockSession): StudySession {
  return {
    id: s.id,
    kind: s.kind,
    courseId: COURSE_ID,
    conceptId: s.conceptId,
    topicId: s.topicId,
    examId: s.examId,
    mixed: s.mixed ?? false,
    totalQuestions: s.kind === "placement" ? null : s.questionIds.length,
    answeredCount: s.answers.size,
    startedAt: s.startedAt,
    deadline: s.deadline,
    finishedAt: s.finishedAt,
  };
}

function isExpired(s: MockSession) {
  return s.deadline !== null && Date.now() > Date.parse(s.deadline);
}

function finish(s: MockSession) {
  if (!s.finishedAt) {
    s.finishedAt = new Date().toISOString();
    if (s.kind === "placement") {
      const l = db().learners.find((x) => x.id === s.learnerId);
      if (l) l.placementDone = true;
    }
  }
}

function toResult(s: MockSession): SessionResult {
  const breakdown = new Map<string, { topicId: string; topicName: string; answered: number; correct: number }>();
  let correctCount = 0;
  const review = s.questionIds.map((qid) => {
    const q = questionById.get(qid)!;
    const chosen = s.answers.get(qid) ?? null;
    const key = q.choices.find((c) => c.correct)!;
    const correct = chosen === key.id;
    if (chosen) {
      const topic = topicById.get(conceptBySlug.get(q.primary)!.topicId)!;
      const row = breakdown.get(topic.id) ?? { topicId: topic.id, topicName: topic.name, answered: 0, correct: 0 };
      row.answered++;
      if (correct) {
        row.correct++;
        correctCount++;
      }
      breakdown.set(topic.id, row);
    }
    return { questionId: qid, stemMd: q.stemMd, chosenChoiceId: chosen, correctChoiceId: key.id, correct, explanationMd: q.explanationMd };
  });
  return {
    sessionId: s.id,
    kind: s.kind,
    answered: s.answers.size,
    correct: correctCount,
    total: s.questionIds.length,
    topicBreakdown: [...breakdown.values()],
    rootCauses: recommendations(),
    review,
  };
}

function ownSession(id: string, learner: Learner): MockSession | null {
  const s = db().sessions.get(id);
  return s && s.learnerId === learner.id ? s : null;
}

// ── Handlers ────────────────────────────────────────────────

export const handlers = [
  // auth
  http.get(api("/auth/google/login"), ({ request }) => {
    const invite = new URL(request.url).searchParams.get("invite");
    // Mock Google: log in straight away (Owner, or the sample Learner when an invite is carried).
    const learnerId = invite ? db().learners.find((l) => !l.isOwner)!.id : OWNER_ID;
    return new HttpResponse(null, { status: 302, headers: { Location: "/", "Set-Cookie": sessionCookie(learnerId) } });
  }),
  http.get(api("/auth/google/callback"), () => new HttpResponse(null, { status: 302, headers: { Location: "/" } })),
  http.post(api("/auth/dev-login"), async ({ request }) => {
    const body = (await request.json()) as { email?: string; name?: string };
    if (!body?.email) return error(422, "invalid", "ต้องระบุอีเมล");
    const state = db();
    let learner = state.learners.find((l) => l.email.toLowerCase() === body.email!.toLowerCase());
    if (!learner) {
      // Dev login grants every Course (matches the backend).
      learner = { id: mockId("learner", body.email), email: body.email, name: body.name || body.email.split("@")[0], isOwner: false, placementDone: false, courseIds: [COURSE_ID] };
      state.learners.push(learner);
    }
    return new HttpResponse(null, { status: 204, headers: { "Set-Cookie": sessionCookie(learner.id) } });
  }),
  http.post(api("/auth/logout"), () =>
    new HttpResponse(null, { status: 204, headers: { "Set-Cookie": `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` } }),
  ),
  http.get(api("/me"), ({ cookies }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const { courseIds: _ids, ...rest } = me; // admin views only
    void _ids;
    return json<Learner>(rest);
  }),

  // courses
  http.get(api("/courses"), ({ cookies }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const { id, slug, name, goal } = courseGraph;
    if (!canStudy(me, id)) return json<CourseSummary[]>([]);
    return json<CourseSummary[]>([{ id, slug, name, goal, placementDone: me.placementDone ?? false }]);
  }),
  http.get(api("/courses/:courseId"), ({ cookies, params }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    return params.courseId === COURSE_ID && canStudy(me, COURSE_ID) ? json(courseGraph) : notFound("ไม่พบคอร์ส");
  }),
  http.get(api("/courses/:courseId/exams"), ({ cookies, params }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    if (params.courseId !== COURSE_ID) return notFound("ไม่พบคอร์ส");
    const sessions = [...db().sessions.values()].filter((s) => s.learnerId === me.id && s.kind === "exam" && s.finishedAt);
    return json<ExamSummary[]>(
      EXAMS.map((e) => {
        const last = sessions.filter((s) => s.examId === e.id).at(-1);
        return {
          id: e.id,
          name: e.name,
          timeLimitSeconds: e.timeLimitSeconds,
          questionCount: e.questionSlugs.length,
          lastScore: last ? toResult(last).correct / e.questionSlugs.length : null,
        };
      }),
    );
  }),
  http.get(api("/concepts/:conceptId"), ({ cookies, params }) => {
    if (!currentLearner(cookies)) return unauthorized();
    const c = conceptById.get(String(params.conceptId));
    if (!c) return notFound("ไม่พบแนวคิด");
    const detail: ConceptDetail = {
      ...c,
      courseId: COURSE_ID,
      topicName: topicById.get(c.topicId)?.name,
      lessonMd: lessonFor(c.slug),
      dependentIds: courseGraph.concepts.filter((d) => d.prerequisiteIds.includes(c.id)).map((d) => d.id),
      mastery: toMastery(c.id),
      activeQuestionCount: mockQuestions.filter((q) => servable(q) && q.concepts.includes(c.slug)).length,
      helpAvailable: true,
      questionGenerationAvailable: true,
    };
    return json(detail);
  }),
  http.post(api("/concepts/:conceptId/help"), async ({ cookies, params, request }) => {
    if (!currentLearner(cookies)) return unauthorized();
    const c = conceptById.get(String(params.conceptId));
    if (!c) return notFound("ไม่พบแนวคิด");
    const body = (await request.json()) as { messages?: { role: string; content: string }[] };
    const turns = body.messages ?? [];
    if (turns.length === 0 || turns.at(-1)?.role !== "user") return error(422, "invalid_messages", "ข้อความไม่ถูกต้อง");
    return json<HelpReply>({
      reply: `เรื่อง **${c.name}** — ลองดูตัวอย่างนี้: ถ้า $x = 2$ แล้ว $2x = 4$ อยากให้อธิบายส่วนไหนเพิ่มอีกไหม?`,
    });
  }),

  http.get(api("/concepts/:conceptId/faq"), ({ cookies, params }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    if (!conceptById.has(String(params.conceptId))) return notFound("ไม่พบแนวคิด");
    return json<FaqEntry[]>(
      db()
        .faq.filter((e) => e.learnerId === me.id && e.conceptId === params.conceptId)
        .map((e): FaqEntry => ({ id: e.id, conceptId: e.conceptId, questionMd: e.questionMd, answerMd: e.answerMd, createdAt: e.createdAt }))
        .reverse(),
    );
  }),
  http.post(api("/concepts/:conceptId/faq"), async ({ cookies, params, request }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const c = conceptById.get(String(params.conceptId));
    if (!c) return notFound("ไม่พบแนวคิด");
    const body = (await request.json()) as { messages?: { role: string; content: string }[] };
    const turns = body.messages ?? [];
    const first = turns.find((m) => m.role === "user");
    if (!first || !turns.some((m) => m.role === "assistant")) return error(422, "invalid_messages", "ยังไม่มีคำตอบจากติวเตอร์");
    const entry: FaqEntry = {
      id: newId("faq"),
      conceptId: c.id,
      questionMd: first.content,
      answerMd: `สรุปเรื่อง **${c.name}**: ${turns.filter((m) => m.role === "assistant").at(-1)!.content}`,
      createdAt: new Date().toISOString(),
    };
    db().faq.push({ ...entry, learnerId: me.id });
    return json(entry, { status: 201 });
  }),
  http.post(api("/concepts/:conceptId/question-generations"), async ({ cookies, params, request }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const c = conceptById.get(String(params.conceptId));
    if (!c) return notFound("ไม่พบแนวคิด");
    const { count, difficulty, language } = (await request.json()) as {
      count?: number;
      difficulty?: GenerationDifficulty;
      language?: GenerationLanguage;
    };
    if (!count || count < 1 || count > 10) return error(422, "invalid_count", "ขอได้ 1-10 ข้อ");
    if (db().generations.some((g) => g.learnerId === me.id && g.status === "running"))
      return error(409, "generation_running", "กำลังสร้างโจทย์ชุดก่อนอยู่");
    // Stand-ins for the generated Questions: existing servable ones on the Concept.
    const questionIds = mockQuestions
      .filter((q) => servable(q) && q.concepts.includes(c.slug))
      .slice(0, count)
      .map((q) => q.id);
    const gen = {
      id: newId("generation"),
      courseId: COURSE_ID,
      conceptId: c.id as string | null,
      requested: count,
      created: 0,
      attempts: 0,
      maxAttempts: count * 2,
      status: "running" as const,
      difficulty: difficulty ?? "mixed",
      language: language ?? "en",
      stopReason: null,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      learnerId: me.id,
      questionIds,
    };
    db().generations.push(gen);
    return json<QuestionGeneration>(toGeneration(gen), { status: 202 });
  }),
  http.post(api("/courses/:courseId/question-generations"), async ({ cookies, params, request }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    if (params.courseId !== COURSE_ID) return notFound("ไม่พบคอร์ส");
    const { count, difficulty, language } = (await request.json()) as {
      count?: number;
      difficulty?: GenerationDifficulty;
      language?: GenerationLanguage;
    };
    if (!count || count < 1 || count > 10) return error(422, "invalid_count", "ขอได้ 1-10 ข้อ");
    if (db().generations.some((g) => g.learnerId === me.id && g.status === "running"))
      return error(409, "generation_running", "กำลังสร้างโจทย์ชุดก่อนอยู่");
    // Stand-ins for the generated Questions: servable ones from different Topics.
    const byTopic = new Map<string, string[]>();
    for (const q of mockQuestions.filter(servable)) {
      const t = conceptBySlug.get(q.primary)?.topicId ?? "";
      byTopic.set(t, [...(byTopic.get(t) ?? []), q.id]);
    }
    const lists = [...byTopic.values()];
    const questionIds: string[] = [];
    for (let i = 0; questionIds.length < count && lists.some((l) => l.length > i); i++)
      for (const l of lists) if (l[i] && questionIds.length < count) questionIds.push(l[i]);
    const gen = {
      id: newId("generation"),
      courseId: COURSE_ID,
      conceptId: null,
      requested: count,
      created: 0,
      attempts: 0,
      maxAttempts: count * 2,
      status: "running" as const,
      difficulty: difficulty ?? "mixed",
      language: language ?? "en",
      stopReason: null,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      learnerId: me.id,
      questionIds,
    };
    db().generations.push(gen);
    return json<QuestionGeneration>(toGeneration(gen), { status: 202 });
  }),
  http.get(api("/courses/:courseId/practice-pool"), ({ cookies, params }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    if (params.courseId !== COURSE_ID) return notFound("ไม่พบคอร์ส");
    const answered = new Set<string>();
    for (const s of db().sessions.values()) if (s.learnerId === me.id) for (const qid of s.answers.keys()) answered.add(qid);
    const topics = courseGraph.topics.map((t) => {
      const qs = mockQuestions.filter((q) => servable(q) && conceptBySlug.get(q.primary)?.topicId === t.id);
      return { topicId: t.id, topicName: t.name, activeCount: qs.length, freshCount: qs.filter((q) => !answered.has(q.id)).length };
    });
    return json<PracticePool>({
      activeCount: topics.reduce((n, t) => n + t.activeCount, 0),
      freshCount: topics.reduce((n, t) => n + t.freshCount, 0),
      questionGenerationAvailable: true,
      topics,
    });
  }),
  http.get(api("/question-generations/:id"), ({ cookies, params }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const gen = db().generations.find((g) => g.id === params.id && g.learnerId === me.id);
    if (!gen) return notFound("ไม่พบการสร้างโจทย์");
    if (gen.status === "running") {
      gen.attempts++;
      if (gen.created < gen.questionIds.length) gen.created++;
      if (gen.created >= gen.requested || gen.attempts >= gen.maxAttempts) {
        gen.status = "finished";
        gen.finishedAt = new Date().toISOString();
        gen.stopReason = gen.created < gen.requested ? "attempts_exhausted" : null;
      }
    }
    return json<QuestionGeneration>(toGeneration(gen));
  }),
  http.delete(api("/faq/:id"), ({ cookies, params }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const i = db().faq.findIndex((e) => e.id === params.id && e.learnerId === me.id);
    if (i < 0) return notFound("ไม่พบรายการ FAQ");
    db().faq.splice(i, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  // progress
  http.get(api("/courses/:courseId/mastery"), ({ cookies, params }) => {
    if (!currentLearner(cookies)) return unauthorized();
    if (params.courseId !== COURSE_ID) return notFound("ไม่พบคอร์ส");
    return json<Mastery[]>(courseGraph.concepts.map((c) => toMastery(c.id)));
  }),
  http.get(api("/courses/:courseId/recommendations"), ({ cookies, params }) => {
    if (!currentLearner(cookies)) return unauthorized();
    if (params.courseId !== COURSE_ID) return notFound("ไม่พบคอร์ส");
    return json(recommendations());
  }),
  http.get(api("/courses/:courseId/format-report"), ({ cookies, params }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    if (params.courseId !== COURSE_ID) return notFound("ไม่พบคอร์ส");
    const totals = structuredClone(db().formatBaseline);
    for (const s of db().sessions.values()) {
      if (s.learnerId !== me.id) continue;
      for (const [qid, choice] of s.answers) {
        const q = questionById.get(qid)!;
        const t = (totals[q.format] ??= { answered: 0, correct: 0 });
        t.answered++;
        if (q.choices.find((c) => c.id === choice)?.correct) t.correct++;
      }
    }
    return json<FormatStat[]>(
      courseGraph.questionFormats.map((f) => {
        const t = totals[f.slug] ?? { answered: 0, correct: 0 };
        return { format: f.slug, formatName: f.name, answered: t.answered, correct: t.correct, accuracy: t.answered ? t.correct / t.answered : 0 };
      }),
    );
  }),
  http.get(api("/courses/:courseId/learning-path"), ({ cookies }) => {
    if (!currentLearner(cookies)) return unauthorized();
    const lp = toLearningPath();
    return lp ? json(lp) : notFound("ยังไม่มีเส้นทางการเรียนที่กำลังทำอยู่");
  }),
  http.post(api("/courses/:courseId/learning-path"), async ({ cookies, request }) => {
    if (!currentLearner(cookies)) return unauthorized();
    const body = (await request.json()) as { rootConceptId?: string; targetConceptId?: string };
    if (!body.rootConceptId || !body.targetConceptId || !conceptById.has(body.rootConceptId) || !conceptById.has(body.targetConceptId)) {
      return error(422, "invalid", "ไม่พบแนวคิดต้นทางหรือปลายทาง");
    }
    const rec = SEED_RECOMMENDATIONS.find((r) => conceptId(r.root) === body.rootConceptId && conceptId(r.target) === body.targetConceptId);
    db().learningPath = {
      id: newId("learning-path"),
      rootConceptId: body.rootConceptId,
      targetConceptId: body.targetConceptId,
      path: rec ? rec.path.map(conceptId) : [...new Set([body.rootConceptId, body.targetConceptId])],
      startedAt: new Date().toISOString(),
      completedAt: null,
    };
    return json(toLearningPath(), { status: 201 });
  }),
  http.delete(api("/courses/:courseId/learning-path"), ({ cookies }) => {
    if (!currentLearner(cookies)) return unauthorized();
    db().learningPath = null;
    return new HttpResponse(null, { status: 204 });
  }),

  // sessions
  http.post(api("/sessions"), async ({ cookies, request }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const body = (await request.json()) as CreateSessionRequest;
    if (body.courseId !== COURSE_ID) return error(422, "invalid", "ไม่พบคอร์ส");
    if (body.kind === "diagnostic" && !body.conceptId) return error(422, "invalid", "ควิซวินิจฉัยต้องระบุแนวคิด");
    const gen = body.generationId ? db().generations.find((g) => g.id === body.generationId && g.learnerId === me.id) : undefined;
    if (body.generationId && (!gen || gen.status !== "finished" || gen.created === 0))
      return error(422, "unknown_generation", "ไม่พบโจทย์ที่สร้าง");
    const mixed = body.mixed === true || (gen !== undefined && gen.conceptId === null);
    if (body.kind === "quiz" && !body.conceptId && !body.topicId && !gen && !mixed) return error(422, "invalid", "ควิซต้องระบุแนวคิดหรือหัวข้อ");
    const now = new Date();
    let questionIds: string[];
    let deadline: string | null = null;
    if (body.kind === "exam") {
      const exam = EXAMS.find((e) => e.id === body.examId);
      if (!exam) return error(422, "invalid", "ไม่พบชุดข้อสอบ");
      questionIds = exam.questionSlugs.map((s) => mockId("question", s));
      deadline = new Date(now.getTime() + exam.timeLimitSeconds * 1000).toISOString();
    } else if (gen) {
      questionIds = gen.questionIds.slice(0, gen.created);
    } else if (mixed) {
      questionIds = [...mockQuestions.filter(servable)]
        .sort(() => Math.random() - 0.5)
        .slice(0, body.questionCount ?? 10)
        .map((q) => q.id);
      if (questionIds.length === 0) return error(422, "no_questions", "ยังไม่มีโจทย์");
    } else {
      questionIds = pickQuestions(body);
    }
    const session: MockSession = {
      id: newId("session"),
      learnerId: me.id,
      kind: body.kind,
      conceptId: body.conceptId ?? gen?.conceptId ?? null,
      topicId: body.topicId ?? null,
      examId: body.examId ?? null,
      mixed,
      questionIds,
      answers: new Map(),
      startedAt: now.toISOString(),
      deadline,
      finishedAt: null,
    };
    db().sessions.set(session.id, session);
    return json<StudySession>(toStudySession(session), { status: 201 });
  }),
  http.get(api("/sessions/:sessionId"), ({ cookies, params }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const s = ownSession(String(params.sessionId), me);
    return s ? json<StudySession>(toStudySession(s)) : notFound("ไม่พบชุดคำถามนี้");
  }),
  http.get(api("/sessions/:sessionId/next"), ({ cookies, params }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const s = ownSession(String(params.sessionId), me);
    if (!s) return notFound("ไม่พบชุดคำถามนี้");
    if (s.finishedAt) return error(410, "finished", "ชุดคำถามนี้จบแล้ว");
    if (isExpired(s)) return error(410, "deadline_passed", "หมดเวลาสอบแล้ว");
    const idx = s.questionIds.findIndex((id) => !s.answers.has(id));
    if (idx < 0) return new HttpResponse(null, { status: 204 });
    const q = questionById.get(s.questionIds[idx])!;
    return json<ServedQuestion>({
      id: q.id,
      stemMd: q.stemMd,
      format: q.format,
      difficulty: q.difficulty,
      position: idx + 1,
      helpAvailable: s.kind === "quiz",
      choices: q.choices.map(({ id, label, bodyMd }) => ({ id, label, bodyMd })),
    });
  }),
  http.post(api("/sessions/:sessionId/answers"), async ({ cookies, params, request }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const s = ownSession(String(params.sessionId), me);
    if (!s) return notFound("ไม่พบชุดคำถามนี้");
    if (s.finishedAt) return error(410, "finished", "ชุดคำถามนี้จบแล้ว");
    if (isExpired(s)) return error(410, "deadline_passed", "หมดเวลาสอบแล้ว");
    const body = (await request.json()) as { questionId: string; choiceId: string };
    const q = questionById.get(body.questionId);
    if (!q || !s.questionIds.includes(q.id)) return error(409, "not_in_session", "โจทย์นี้ไม่อยู่ในชุดคำถาม");
    if (s.answers.has(q.id)) return error(409, "already_answered", "ตอบโจทย์ข้อนี้ไปแล้ว");
    const choice = q.choices.find((c) => c.id === body.choiceId);
    if (!choice) return error(409, "invalid_choice", "ไม่พบตัวเลือกนี้");
    s.answers.set(q.id, choice.id);
    const changes = applyAnswer(q, choice.correct);
    if (s.kind === "exam") return json<AnswerResult>({ recorded: true });
    return json<AnswerResult>({
      recorded: true,
      correct: choice.correct,
      correctChoiceId: q.choices.find((c) => c.correct)!.id,
      explanationMd: q.explanationMd,
      primaryConcept: (() => {
        const pc = conceptBySlug.get(q.primary);
        return pc
          ? { conceptId: pc.id, conceptName: pc.name, topicId: pc.topicId, topicName: topicById.get(pc.topicId)?.name ?? "" }
          : null;
      })(),
      masteryChanges: changes,
    });
  }),
  http.post(api("/sessions/:sessionId/questions/:questionId/help"), async ({ cookies, params, request }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const s = ownSession(String(params.sessionId), me);
    if (!s) return notFound("ไม่พบชุดคำถามนี้");
    if (s.kind !== "quiz") return error(403, "help_not_allowed", "ใช้ติวเตอร์ AI ได้เฉพาะในควิซ");
    if (s.finishedAt) return error(410, "session_finished", "ชุดคำถามนี้จบแล้ว");
    if (!s.questionIds.includes(String(params.questionId))) return error(409, "not_in_session", "โจทย์นี้ไม่อยู่ในชุดคำถาม");
    const body = (await request.json()) as { messages?: { role: string; content: string }[] };
    const turns = body.messages ?? [];
    if (turns.length === 0 || turns.at(-1)?.role !== "user") return error(422, "invalid_messages", "ข้อความไม่ถูกต้อง");
    const n = turns.filter((m) => m.role === "user").length;
    return json<HelpReply>({
      reply: n === 1 ? "ลองดูว่าโจทย์ถามหาอะไร แล้วมีข้อมูลอะไรให้มาบ้าง?" : "ดีมาก! ขั้นต่อไปคุณคิดว่าควรใช้สูตรไหน?",
    });
  }),
  http.post(api("/sessions/:sessionId/finish"), ({ cookies, params }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const s = ownSession(String(params.sessionId), me);
    if (!s) return notFound("ไม่พบชุดคำถามนี้");
    finish(s);
    return json(toResult(s));
  }),
  http.get(api("/sessions/:sessionId/result"), ({ cookies, params }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const s = ownSession(String(params.sessionId), me);
    if (!s) return notFound("ไม่พบชุดคำถามนี้");
    if (!s.finishedAt) return error(409, "not_finished", "ชุดคำถามนี้ยังไม่จบ");
    return json(toResult(s));
  }),

  // questions
  http.post(api("/questions/:questionId/flags"), async ({ cookies, params, request }) => {
    const me = currentLearner(cookies);
    if (!me) return unauthorized();
    const qid = String(params.questionId);
    const answered = [...db().sessions.values()].some((s) => s.learnerId === me.id && s.answers.has(qid));
    if (!answered) return error(403, "not_answered", "แจ้งปัญหาได้เฉพาะโจทย์ที่ตอบแล้ว");
    const body = (await request.json()) as { reason?: string };
    db().flags.push({ id: newId("flag"), questionId: qid, learnerName: me.name, reason: (body.reason ?? "").slice(0, 2000), createdAt: new Date().toISOString(), resolvedAt: null });
    return new HttpResponse(null, { status: 201 });
  }),

  // admin
  http.get(api("/admin/invites"), ({ cookies }) => ownerOnly(cookies) ?? json(db().invites)),
  http.post(api("/admin/invites"), async ({ cookies, request }) => {
    const denied = ownerOnly(cookies);
    if (denied) return denied;
    const body = (await request.json().catch(() => null)) as { courseIds?: string[] } | null;
    const courseIds = [...new Set(body?.courseIds ?? [])];
    if (courseIds.some((id) => id !== COURSE_ID)) return error(422, "unknown_course", "ไม่พบคอร์สที่เลือก");
    const token = newId("invite-token").replace(/-/g, "");
    const now = Date.now();
    const invite: CreatedInvite = {
      id: newId("invite"),
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 7 * 86_400_000).toISOString(),
      usedBy: null,
      courseIds,
      url: `${new URL(request.url).origin}/login?invite=${token}`,
    };
    const { url: _url, ...stored } = invite;
    void _url;
    db().invites.unshift(stored);
    return json(invite, { status: 201 });
  }),
  http.get(api("/admin/learners"), ({ cookies }) =>
    ownerOnly(cookies) ?? json(db().learners.map((l) => ({ ...l, courseIds: l.isOwner ? [] : (l.courseIds ?? []) }))),
  ),
  http.put(api("/admin/learners/:learnerId/courses"), async ({ cookies, params, request }) => {
    const denied = ownerOnly(cookies);
    if (denied) return denied;
    const learner = db().learners.find((l) => l.id === params.learnerId);
    if (!learner) return notFound("ไม่พบผู้เรียน");
    if (learner.isOwner) return error(422, "owner_has_all_courses", "เจ้าของระบบเข้าเรียนได้ทุกคอร์สเสมอ");
    const body = (await request.json()) as { courseIds?: string[] };
    const courseIds = [...new Set(body?.courseIds ?? [])];
    if (courseIds.some((id) => id !== COURSE_ID)) return error(422, "unknown_course", "ไม่พบคอร์สที่เลือก");
    learner.courseIds = courseIds;
    return json<Learner>(learner);
  }),
  http.get(api("/admin/flags"), ({ cookies, request }) => {
    const denied = ownerOnly(cookies);
    if (denied) return denied;
    const open = new URL(request.url).searchParams.get("open") !== "false";
    return json(db().flags.filter((f) => (open ? !f.resolvedAt : true)));
  }),
  http.get(api("/admin/content-requests"), ({ cookies }) => ownerOnly(cookies) ?? json(db().contentRequests)),
  http.post(api("/admin/questions/:questionId/retire"), ({ cookies, params }) => {
    const denied = ownerOnly(cookies);
    if (denied) return denied;
    const qid = String(params.questionId);
    db().retired.add(qid);
    for (const f of db().flags) if (f.questionId === qid && !f.resolvedAt) f.resolvedAt = new Date().toISOString();
    return new HttpResponse(null, { status: 204 });
  }),
];

function ownerOnly(cookies: Record<string, string>) {
  const me = currentLearner(cookies);
  if (!me) return unauthorized();
  if (!me.isOwner) return error(403, "forbidden", "เฉพาะเจ้าของระบบเท่านั้น");
  return null;
}
