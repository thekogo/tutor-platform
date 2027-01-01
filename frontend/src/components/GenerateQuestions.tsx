"use client";

import { useEffect, useRef, useState } from "react";
import { StartSessionButton } from "@/components/StartSessionButton";
import { api, errorMessage } from "@/lib/api/client";
import type { ApiError, GenerationDifficulty, GenerationLanguage, QuestionGeneration } from "@/lib/api/types";
import { DIFFICULTY_LABEL, LANGUAGE_LABEL, T } from "@/lib/terms";
import { btn, card, cn } from "@/lib/ui";

const MAX_COUNT = 10;
const POLL_MS = 2000;

/** The choices in the order they are offered: ง่าย, ปานกลาง, ยาก, สุ่ม. */
const DIFFICULTIES: GenerationDifficulty[] = ["easy", "medium", "hard", "mixed"];

/** The choices in the order they are offered: ไทย, English. */
const LANGUAGES: GenerationLanguage[] = ["th", "en"];

/** Remembers the Learner's last language choice on this device. */
const LANGUAGE_KEY = "tp:qgen:language";

const LANGUAGE_NOTE: Record<GenerationLanguage, string> = { th: "ภาษาไทย", en: "ภาษาอังกฤษ" };

const STOP_REASON: Record<NonNullable<QuestionGeneration["stopReason"]>, string> = {
  attempts_exhausted: "บางข้อไม่ผ่านการตรวจคำตอบ จึงถูกตัดทิ้ง",
  rate_limited: `ใช้${T.tutorChat}ครบโควตาของชั่วโมงนี้แล้ว`,
  model_failed: "ระบบ AI ขัดข้อง กรุณาลองใหม่ภายหลัง",
  interrupted: "ระบบรีสตาร์ทระหว่างสร้าง กรุณาลองใหม่",
};

const START_ERROR: Record<string, string> = {
  generation_running: `กำลัง${T.generateQuestions}ชุดก่อนอยู่ รอให้เสร็จก่อน`,
  help_rate_limited: `ใช้${T.tutorChat}ครบโควตาของชั่วโมงนี้แล้ว กรุณาลองใหม่ภายหลัง`,
  generation_disabled: `ยังไม่ได้เปิดใช้การ${T.generateQuestions}`,
};

/** The requested count, 1..MAX_COUNT, from what the Learner typed. */
function clampCount(text: string): number {
  const n = Math.trunc(Number(text));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, MAX_COUNT) : 1;
}

/** The " · …" notes after the running/finished status lines: the difficulty
 * choice (mixed is คละระดับ, not ระดับสุ่ม), then the language. */
function statusNote(d: GenerationDifficulty | undefined, lang: GenerationLanguage | undefined): string | undefined {
  if (!d && !lang) return undefined;
  const notes: string[] = [];
  if (d) notes.push(d === "mixed" ? "คละระดับ" : `ระดับ${DIFFICULTY_LABEL[d]}`);
  if (lang) notes.push(LANGUAGE_NOTE[lang]);
  return ` · ${notes.join(" · ")}`;
}

/** Remembers the running/last generation per target so a reload resumes it. */
const storageKey = (target: string) => `tp:qgen:${target}`;

type Props = {
  courseId: string;
  /** Generate on this Concept; omitted = spread over the Course's Topics (for a Mixed Quiz). */
  conceptId?: string;
  /** Called once a generation finishes (e.g. to refresh pool counts). */
  onFinished?: () => void;
  /** Rendered inside another card: no card frame, smaller heading. */
  embedded?: boolean;
};

/**
 * "Generate Questions": the Learner asks the AI for N more Questions, on one
 * Concept or spread over the Course. A writer model drafts each one; an
 * independent verifier answers it without the key; only matching Questions are
 * kept (as Active, shared). When done, the Learner can start a Quiz made of
 * exactly the new Questions (a Mixed Quiz for a Course-wide generation).
 */
export function GenerateQuestions({ courseId, conceptId, onFinished, embedded }: Props) {
  const target = conceptId ?? `course:${courseId}`;
  const Title = embedded ? "h3" : "h2";
  const finished = useRef(onFinished);
  useEffect(() => {
    finished.current = onFinished;
  }, [onFinished]);
  const [countText, setCountText] = useState("5");
  const count = clampCount(countText);
  const [difficulty, setDifficulty] = useState<GenerationDifficulty>("mixed");
  const [language, setLanguage] = useState<GenerationLanguage>("en");
  const [gen, setGen] = useState<QuestionGeneration | null>(null);
  const [starting, setStarting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // The Learner's last language choice on this device; invalid stored values
  // are ignored. Read after hydration so the server HTML matches.
  useEffect(() => {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one localStorage read on mount
    if (saved === "th" || saved === "en") setLanguage(saved);
  }, []);

  function pickLanguage(lang: GenerationLanguage) {
    setLanguage(lang);
    localStorage.setItem(LANGUAGE_KEY, lang);
  }

  // Resume a generation started earlier on this device.
  useEffect(() => {
    const id = localStorage.getItem(storageKey(target));
    if (!id) return;
    let live = true;
    void api()
      .GET("/question-generations/{generationId}", { params: { path: { generationId: id } } })
      .then(({ data }) => {
        if (!live) return;
        if (data) setGen(data);
        else localStorage.removeItem(storageKey(target));
      });
    return () => {
      live = false;
    };
  }, [target]);

  // Poll while running.
  const runningId = gen?.status === "running" ? gen.id : null;
  useEffect(() => {
    if (!runningId) return;
    let live = true;
    const t = setTimeout(async () => {
      const data = await api()
        .GET("/question-generations/{generationId}", { params: { path: { generationId: runningId } } })
        .then((r) => r.data)
        .catch(() => undefined); // network error
      if (!live) return;
      if (!data) {
        // One failed poll must not end polling: a new object re-runs this effect.
        setGen((g) => g && { ...g });
        return;
      }
      setGen(data);
      if (data.status === "finished") finished.current?.();
    }, POLL_MS);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [runningId, gen]);

  async function start() {
    setStarting(true);
    setErr(null);
    const { data, error } = conceptId
      ? await api().POST("/concepts/{conceptId}/question-generations", {
          params: { path: { conceptId } },
          body: { count, difficulty, language },
        })
      : await api().POST("/courses/{courseId}/question-generations", {
          params: { path: { courseId } },
          body: { count, difficulty, language },
        });
    setStarting(false);
    if (data) {
      localStorage.setItem(storageKey(target), data.id);
      setGen(data);
      return;
    }
    const code = (error as ApiError | undefined)?.code;
    setErr((code && START_ERROR[code]) || errorMessage(error, `${T.generateQuestions}ไม่สำเร็จ กรุณาลองใหม่`));
  }

  function reset() {
    localStorage.removeItem(storageKey(target));
    setGen(null);
  }

  return (
    <section
      className={embedded ? "mt-4 border-t border-slate-200 pt-4" : cn(card, "mt-6")}
      aria-labelledby={`gen-h-${target}`}
      data-testid="generate-questions"
    >
      <Title id={`gen-h-${target}`} className={embedded ? "font-semibold" : "text-lg font-semibold"}>
        ✨ {T.generateQuestions}
        {!conceptId && "ด้วย AI"}
      </Title>
      <p className="mb-3 text-sm text-slate-600">
        {conceptId
          ? `ให้ AI เขียน${T.question}ใหม่จาก${T.lesson}นี้`
          : `ให้ AI เขียน${T.question}ใหม่กระจายหลาย${T.topic} โดยเริ่มจาก${T.topic}ที่คุณทำครบแล้วหรือเหลือ${T.question}น้อยที่สุด`}{" "}
        แล้วให้ AI อีกตัวลองทำโดยไม่เห็นเฉลย — เก็บไว้เฉพาะข้อที่คำตอบตรงกัน
      </p>

      {!gen && (
        <div className="flex flex-wrap items-end gap-2">
          <SegmentedRadio
            legend="ความยาก"
            name={`generate-difficulty-${target}`}
            testId="generate-difficulty"
            options={DIFFICULTIES}
            labels={DIFFICULTY_LABEL}
            value={difficulty}
            onChange={setDifficulty}
          />
          <SegmentedRadio
            legend="ภาษาของโจทย์"
            name={`generate-language-${target}`}
            testId="generate-language"
            options={LANGUAGES}
            labels={LANGUAGE_LABEL}
            value={language}
            onChange={pickLanguage}
          />
          <label className="flex flex-col gap-1 text-sm text-slate-700">
            จำนวนข้อ
            <input
              type="number"
              min={1}
              max={MAX_COUNT}
              value={countText}
              onChange={(e) => setCountText(e.target.value)}
              onBlur={() => setCountText(String(count))}
              className="w-24 rounded-lg border border-slate-300 px-3 py-2"
              data-testid="generate-count"
            />
          </label>
          <button type="button" className={btn.secondary} onClick={() => void start()} disabled={starting} aria-busy={starting} data-testid="generate-start">
            {starting ? "กำลังเริ่ม…" : `สร้าง${T.question}`}
          </button>
        </div>
      )}

      {gen?.status === "running" && <Progress gen={gen} />}

      {gen?.status === "finished" && (
        <div className="flex flex-col gap-2" data-testid="generate-done">
          {gen.created > 0 ? (
            <p className="text-sm text-slate-800">
              ได้{T.question}ใหม่ <strong>{gen.created}</strong> ข้อ
              {gen.created < gen.requested && ` จากที่ขอ ${gen.requested} ข้อ`}
              {statusNote(gen.difficulty, gen.language)}
            </p>
          ) : (
            <p role="alert" className="text-sm text-red-700">
              {T.generateQuestions}ไม่สำเร็จ
            </p>
          )}
          {gen.stopReason && <p className="text-sm text-slate-600">{STOP_REASON[gen.stopReason]}</p>}
          <div className="flex flex-wrap gap-2">
            {gen.created > 0 && (
              <StartSessionButton request={{ kind: "quiz", courseId, generationId: gen.id }} testId="generate-quiz">
                เริ่ม{conceptId ? T.quiz : T.mixedQuiz}จาก{T.question}ใหม่
              </StartSessionButton>
            )}
            <button type="button" className={btn.ghost} onClick={reset} data-testid="generate-again">
              สร้างอีกชุด
            </button>
          </div>
        </div>
      )}

      {err && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {err}
        </p>
      )}
    </section>
  );
}

function Progress({ gen }: { gen: QuestionGeneration }) {
  return (
    <div className="flex flex-col gap-2" aria-live="polite">
      <p className="text-sm text-slate-800">
        กำลังสร้างและตรวจ{T.question}… ผ่านการตรวจแล้ว{" "}
        <strong data-testid="generate-created">
          {gen.created}/{gen.requested}
        </strong>{" "}
        ข้อ
        {statusNote(gen.difficulty, gen.language)}
      </p>
      <progress className="h-2 w-full" max={gen.requested} value={gen.created} aria-label={`ผ่านการตรวจแล้ว ${gen.created} จาก ${gen.requested} ข้อ`} />
      <p className="text-xs text-slate-500">
        เขียนไปแล้ว {gen.attempts} ข้อ (ข้อที่ไม่ผ่านการตรวจจะถูกตัดทิ้งและเขียนใหม่) · ใช้เวลาประมาณข้อละครึ่งนาที ออกจากหน้านี้ได้ ระบบจะสร้างต่อ และ{T.question}ใหม่จะอยู่ใน{T.quiz}เรื่องนี้ด้วย
      </p>
    </div>
  );
}

/** One segmented radio fieldset (the picked option is highlighted); shared by
 * the difficulty and language choices. */
function SegmentedRadio<V extends string>({
  legend,
  name,
  testId,
  options,
  labels,
  value,
  onChange,
}: {
  legend: string;
  /** Unique per fieldset and per GenerateQuestions instance on the page. */
  name: string;
  testId: string;
  options: readonly V[];
  labels: Record<V, string>;
  value: V;
  onChange: (value: V) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-1 text-sm text-slate-700" data-testid={testId}>
      <legend className="mb-1">{legend}</legend>
      <div className="flex flex-wrap gap-1">
        {options.map((v) => (
          <label
            key={v}
            className={cn(
              "cursor-pointer rounded-lg border px-3 py-1.5 focus-within:outline focus-within:outline-2 focus-within:outline-blue-700",
              value === v ? "border-blue-700 bg-blue-50 font-semibold text-blue-800" : "border-slate-300 bg-white",
            )}
          >
            <input
              type="radio"
              name={name}
              value={v}
              checked={value === v}
              onChange={() => onChange(v)}
              className="sr-only"
              data-testid={`${testId}-${v}`}
            />
            {labels[v]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
