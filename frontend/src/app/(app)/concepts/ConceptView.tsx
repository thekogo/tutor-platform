"use client";

import Link from "next/link";
import { useState } from "react";
import { Markdown } from "@/components/Markdown";
import { MasteryChip } from "@/components/MasteryChip";
import { StartSessionButton } from "@/components/StartSessionButton";
import { EmptyState } from "@/components/StateViews";
import { TutorChat } from "@/components/TutorChat";
import { GenerateQuestions } from "@/components/GenerateQuestions";
import { NotFoundView } from "@/components/ErrorViews";
import { Loaded } from "@/components/Loaded";
import { api, errorMessage, unwrap } from "@/lib/api/client";
import { getCourse, getCourseGraph, getMastery } from "@/lib/api/queries";
import { useLoad } from "@/lib/api/use-load";
import type { ConceptRef, FaqEntry, HelpMessage } from "@/lib/api/types";
import { routes } from "@/lib/routes";
import { T } from "@/lib/terms";
import { useIdParam } from "@/lib/use-id-param";
import { btn, card, cn } from "@/lib/ui";

async function loadConcept(id: string) {
  const concept = await api().GET("/concepts/{conceptId}", { params: { path: { conceptId: id } } }).then(unwrap);
  const [course, graph, mastery] = await Promise.all([
    getCourse(concept.courseId),
    getCourseGraph(concept.courseId),
    getMastery(concept.courseId),
  ]);
  return { concept, course, graph, mastery };
}

export function ConceptView() {
  const id = useIdParam();
  const state = useLoad(id && `concept:${id}`, () => loadConcept(id!));
  if (!id) return <NotFoundView />;
  return <Loaded state={state}>{(d) => <ConceptPage {...d} />}</Loaded>;
}

function ConceptPage({ concept, course, graph, mastery }: Awaited<ReturnType<typeof loadConcept>>) {
  const levelOf = new Map(mastery.map((m) => [m.conceptId, m.level]));
  const nameOf = new Map(graph.concepts.map((c) => [c.id, c.name]));
  const toRef = (cid: string): ConceptRef => ({ id: cid, name: nameOf.get(cid) ?? "แนวคิด", level: levelOf.get(cid) });
  const prereqs = concept.prerequisiteIds.map(toRef);
  const dependents = concept.dependentIds.map(toRef);
  const canQuiz = (concept.activeQuestionCount ?? 1) > 0;
  const faq = useLoad(`faq:${concept.id}`, () =>
    api().GET("/concepts/{conceptId}/faq", { params: { path: { conceptId: concept.id } } }).then(unwrap),
  );
  async function addToFaq(messages: HelpMessage[]) {
    const res = await api().POST("/concepts/{conceptId}/faq", { params: { path: { conceptId: concept.id } }, body: { messages } });
    if (res.data) faq.reload();
    return res;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <article className="min-w-0">
        <p className="text-sm text-slate-600">
          <Link href={routes.course(course.id)} className="text-blue-800 hover:underline">
            {course.name}
          </Link>
          <span aria-hidden="true"> / </span>
          {T.topic}: {concept.topicName ?? "-"}
        </p>
        <h1 className="mt-1 text-2xl font-bold">{concept.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate-700">{T.masteryLevel}ของคุณ:</span>
          <MasteryChip level={concept.mastery.level} score={concept.mastery.score} size="md" />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {canQuiz ? (
            <StartSessionButton request={{ kind: "quiz", courseId: course.id, conceptId: concept.id }} testId="start-quiz">
              เริ่ม{T.quiz}เรื่องนี้
            </StartSessionButton>
          ) : (
            <p className="text-sm text-slate-600">ยังไม่มี{T.question}สำหรับ{T.concept}นี้ (แจ้งผู้ดูแลเนื้อหาแล้ว)</p>
          )}
          <Link href={routes.courseMap(course.id)} className={btn.secondary}>
            ดูบน{T.masteryMap}
          </Link>
        </div>

        <section className={cn(card, "mt-6")} aria-labelledby="lesson-h">
          <h2 id="lesson-h" className="mb-2 text-lg font-semibold">
            {T.lesson}
          </h2>
          {concept.lessonMd ? (
            <Markdown lesson>{concept.lessonMd}</Markdown>
          ) : (
            <EmptyState title={`ยังไม่มี${T.lesson}สำหรับเรื่องนี้`}>ลองทำ{T.quiz}เพื่อฝึกไปก่อน แล้วอ่านคำอธิบายเฉลยหลังตอบแต่ละข้อ</EmptyState>
          )}
        </section>

        {concept.questionGenerationAvailable && <GenerateQuestions conceptId={concept.id} courseId={course.id} />}

        {(concept.helpAvailable || (faq.status === "ok" && faq.data.length > 0)) && (
          <FaqSection state={faq} onDeleted={faq.reload} />
        )}
      </article>

      <aside className="flex flex-col gap-4">
        <ConceptList title={T.prerequisite} empty="ไม่มี — เรื่องนี้เป็นเรื่องพื้นฐาน" items={prereqs} />
        <ConceptList title={T.dependents} empty="ยังไม่มีเรื่องที่ต่อยอด" items={dependents} />
        {concept.helpAvailable && (
          <TutorChat
            key={concept.id}
            prominent
            openLabel={`ถาม${T.tutorChat}เรื่องนี้`}
            intro={`ถามเพิ่มเติมเกี่ยวกับ${T.lesson}นี้ได้เลย เช่น ขอคำอธิบายอีกแบบ ขอตัวอย่าง หรือโจทย์ฝึก`}
            placeholder="เช่น ช่วยอธิบายอีกแบบ หรือขอตัวอย่างเพิ่ม"
            addToFaq={addToFaq}
            ask={(messages) =>
              api().POST("/concepts/{conceptId}/help", { params: { path: { conceptId: concept.id } }, body: { messages } })
            }
          />
        )}
      </aside>
    </div>
  );
}

function ConceptList({ title, items, empty }: { title: string; items: ConceptRef[]; empty: string }) {
  return (
    <section className={card} aria-label={title}>
      <h2 className="mb-2 font-semibold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-slate-600">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 text-sm">
              <Link href={routes.concept(c.id)} className="text-blue-800 hover:underline">
                {c.name}
              </Link>
              <MasteryChip level={c.level ?? "unassessed"} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The Learner's own FAQ Entries on this Concept, each summarized by the AI from one Tutor Chat. */
function FaqSection({ state, onDeleted }: { state: ReturnType<typeof useLoad<FaqEntry[]>>; onDeleted: () => void }) {
  return (
    <section className={cn(card, "mt-6")} aria-labelledby="faq-h" data-testid="faq-section">
      <h2 id="faq-h" className="text-lg font-semibold">
        {T.faq}
      </h2>
      <p className="mb-3 text-sm text-slate-600">เห็นเฉพาะคุณ — สรุปจากแชทกับ{T.tutorChat} ไว้ทบทวนภายหลัง</p>
      {state.status === "loading" && <p className="text-sm text-slate-500">กำลังโหลด…</p>}
      {state.status === "error" && (
        <p role="alert" className="text-sm text-red-700">
          {errorMessage(state.error, "โหลด FAQ ไม่ได้")}
        </p>
      )}
      {state.status === "ok" &&
        (state.data.length === 0 ? (
          <p className="text-sm text-slate-600">
            ยังไม่มี — ถาม{T.tutorChat}แล้วกด “📌 เพิ่มลง FAQ” ในกล่องแชท เพื่อเก็บสรุปคำถาม-คำตอบไว้ที่นี่
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {state.data.map((e) => (
              <FaqItem key={e.id} entry={e} onDeleted={onDeleted} />
            ))}
          </ul>
        ))}
    </section>
  );
}

function FaqItem({ entry, onDeleted }: { entry: FaqEntry; onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setErr(null);
    const { error } = await api().DELETE("/faq/{faqEntryId}", { params: { path: { faqEntryId: entry.id } } });
    setBusy(false);
    if (error) {
      setErr(errorMessage(error, "ลบไม่ได้ กรุณาลองใหม่"));
      return;
    }
    onDeleted();
  }

  return (
    <li className="rounded-lg border border-slate-200" data-testid="faq-entry">
      <details>
        <summary className="cursor-pointer px-3 py-2 font-medium text-slate-900">
          <span className="inline-block align-top [&_p]:inline">
            <Markdown>{entry.questionMd}</Markdown>
          </span>
        </summary>
        <div className="border-t border-slate-100 px-3 py-2">
          <Markdown>{entry.answerMd}</Markdown>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleDateString("th-TH", { dateStyle: "medium" })}</time>
            {confirming ? (
              <span className="flex gap-1">
                <button type="button" className={btn.ghost} onClick={() => void remove()} disabled={busy} data-testid="faq-delete-confirm">
                  ยืนยันลบ
                </button>
                <button type="button" className={btn.ghost} onClick={() => setConfirming(false)} disabled={busy}>
                  ยกเลิก
                </button>
              </span>
            ) : (
              <button type="button" className={btn.ghost} onClick={() => setConfirming(true)} data-testid="faq-delete">
                ลบ
              </button>
            )}
          </div>
          {err && (
            <p role="alert" className="text-sm text-red-700">
              {err}
            </p>
          )}
        </div>
      </details>
    </li>
  );
}
