"use client";

import { useState } from "react";
import { GenerateQuestions } from "@/components/GenerateQuestions";
import { StartSessionButton } from "@/components/StartSessionButton";
import { api, errorMessage, unwrap } from "@/lib/api/client";
import { useLoad } from "@/lib/api/use-load";
import { T } from "@/lib/terms";
import { card, cn } from "@/lib/ui";

const SIZES = [10, 20, 30] as const;

/**
 * Mixed Quiz on the Course page: random Questions from across the Topics, with
 * the Topic hidden until each Answer, so the Learner practises recognising
 * what a Question is about. Shows how many unanswered Questions are left (and
 * which Topics are used up) and, when the pool runs low, offers to have the AI
 * generate more spread over the Topics.
 */
export function MixedQuizCard({ courseId }: { courseId: string }) {
  const [size, setSize] = useState<(typeof SIZES)[number]>(10);
  const pool = useLoad(`practice-pool:${courseId}`, () =>
    api().GET("/courses/{courseId}/practice-pool", { params: { path: { courseId } } }).then(unwrap),
  );

  const p = pool.status === "ok" ? pool.data : null;
  const usedUp = p?.topics.filter((t) => t.activeCount > 0 && t.freshCount === 0) ?? [];
  const empty = p?.topics.filter((t) => t.activeCount === 0) ?? [];
  const low = p !== null && p.freshCount < size;

  return (
    <section className={card} aria-labelledby="mixed-h" data-testid="mixed-quiz">
      <h2 id="mixed-h" className="text-lg font-semibold">
        🔀 {T.mixedQuiz}
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        สุ่ม{T.question}จากหลาย{T.topic}ปนกัน โดยไม่บอกว่าเป็นเรื่องอะไรจนกว่าจะตอบ — ฝึกวิเคราะห์เองว่า{T.question}ถามเรื่องไหน
        เหมือนตอนสอบจริง เฉลยและ{T.topic}จะแสดงหลังตอบแต่ละข้อ
      </p>

      <div className="mt-3 flex flex-wrap items-end gap-3">
        <fieldset className="flex flex-col gap-1 text-sm text-slate-700">
          <legend className="mb-1">จำนวนข้อ</legend>
          <div className="flex gap-1">
            {SIZES.map((n) => (
              <label
                key={n}
                className={cn(
                  "cursor-pointer rounded-lg border px-3 py-1.5",
                  size === n ? "border-blue-700 bg-blue-50 font-semibold text-blue-800" : "border-slate-300 bg-white",
                )}
              >
                <input type="radio" name="mixed-size" value={n} checked={size === n} onChange={() => setSize(n)} className="sr-only" data-testid={`mixed-size-${n}`} />
                {n}
              </label>
            ))}
          </div>
        </fieldset>
        <StartSessionButton request={{ kind: "quiz", courseId, mixed: true, questionCount: size }} testId="mixed-start">
          เริ่ม{T.mixedQuiz}
        </StartSessionButton>
      </div>

      {pool.status === "error" && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {errorMessage(pool.error, "โหลดจำนวนโจทย์ไม่ได้")}
        </p>
      )}
      {p && (
        <div className="mt-3 text-sm text-slate-700" data-testid="mixed-pool">
          <p>
            {T.question}ที่ยังไม่เคยทำ: <strong>{p.freshCount}</strong> จาก {p.activeCount} ข้อ
          </p>
          {low && (
            <p className="mt-1 text-amber-800" data-testid="mixed-low">
              {p.freshCount === 0
                ? `ทำครบทุกข้อแล้ว — ${T.mixedQuiz}จะสุ่มข้อที่เคยทำมาให้ทบทวน`
                : `${T.question}ใหม่เหลือไม่ถึง ${size} ข้อ — จะมีข้อที่เคยทำปนมาด้วย`}
            </p>
          )}
          {usedUp.length > 0 && (
            <p className="mt-1" data-testid="mixed-used-up">
              {T.topic}ที่ทำครบแล้ว: {usedUp.map((t) => t.topicName).join(", ")}
            </p>
          )}
          {empty.length > 0 && (
            <p className="mt-1 text-slate-500">
              ยังไม่มี{T.question}: {empty.map((t) => t.topicName).join(", ")}
            </p>
          )}
        </div>
      )}

      {p?.questionGenerationAvailable && <GenerateQuestions courseId={courseId} embedded onFinished={pool.reload} />}
    </section>
  );
}
