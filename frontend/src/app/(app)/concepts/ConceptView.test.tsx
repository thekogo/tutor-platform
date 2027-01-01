import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { COURSE_ID, conceptId } from "@/mocks/db";
import { server } from "@/mocks/node";
import { ConceptView } from "./ConceptView";

const id = vi.hoisted(() => ({ current: "" }));
vi.mock("@/lib/use-id-param", () => ({ useIdParam: () => id.current }));

describe("ConceptView — Tutor Chat", () => {
  it("lets the Learner ask the tutor about the Concept", async () => {
    id.current = conceptId("percent-of");
    const user = userEvent.setup();
    let sent: unknown;
    server.use(
      http.post("*/api/concepts/:id/help", async ({ params, request }) => {
        expect(params.id).toBe(id.current);
        sent = await request.json();
        return HttpResponse.json({ reply: "เปอร์เซ็นต์คือ **ส่วนต่อร้อย**" });
      }),
    );
    render(<ConceptView />);

    await user.click(await screen.findByTestId("tutor-chat-open"));
    await user.type(screen.getByTestId("tutor-chat-input"), "ขอตัวอย่างเพิ่ม{Enter}");

    expect(await screen.findByTestId("tutor-chat-reply")).toHaveTextContent("เปอร์เซ็นต์คือ ส่วนต่อร้อย");
    expect(sent).toEqual({ messages: [{ role: "user", content: "ขอตัวอย่างเพิ่ม" }] });

    // "New chat" clears the conversation; the next message is sent without the old history.
    await user.click(screen.getByTestId("tutor-chat-new"));
    expect(screen.queryByTestId("tutor-chat-reply")).toBeNull();
    expect(screen.queryByTestId("tutor-chat-new")).toBeNull();
    const input = screen.getByTestId("tutor-chat-input");
    expect(input).toHaveFocus();
    await user.type(input, "อีกเรื่อง{Enter}");
    await screen.findByTestId("tutor-chat-reply");
    expect(sent).toEqual({ messages: [{ role: "user", content: "อีกเรื่อง" }] });
  });

  it("expands to a large dialog and back without losing the conversation", async () => {
    id.current = conceptId("percent-of");
    const user = userEvent.setup();
    server.use(http.post("*/api/concepts/:id/help", () => HttpResponse.json({ reply: "คำอธิบาย" })));
    render(<ConceptView />);
    await user.click(await screen.findByTestId("tutor-chat-open"));
    await user.type(screen.getByTestId("tutor-chat-input"), "ถาม{Enter}");
    await screen.findByTestId("tutor-chat-reply");

    await user.click(screen.getByTestId("tutor-chat-expand"));
    const dialog = screen.getByRole("dialog", { name: /ติวเตอร์ AI/ });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByTestId("tutor-chat-reply")).toHaveTextContent("คำอธิบาย");
    expect(screen.getByTestId("tutor-chat-input")).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByTestId("tutor-chat-reply")).toHaveTextContent("คำอธิบาย");
    expect(document.body.style.overflow).toBe("");

    // Clicking the backdrop shrinks too; clicking inside the dialog does not.
    await user.click(screen.getByTestId("tutor-chat-expand"));
    await user.click(screen.getByTestId("tutor-chat-reply"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(screen.getByTestId("tutor-chat-backdrop"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("drops a reply that arrives after starting a new chat", async () => {
    id.current = conceptId("percent-of");
    const user = userEvent.setup();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    server.use(
      http.post("*/api/concepts/:id/help", async () => {
        await gate;
        return HttpResponse.json({ reply: "คำตอบเก่า" });
      }),
    );
    render(<ConceptView />);
    await user.click(await screen.findByTestId("tutor-chat-open"));
    await user.type(screen.getByTestId("tutor-chat-input"), "ถาม{Enter}");
    await user.click(await screen.findByTestId("tutor-chat-new"));
    release();
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText("คำตอบเก่า")).toBeNull();
    expect(screen.queryByTestId("tutor-chat-user")).toBeNull();
  });

  it("is hidden when the server does not offer it", async () => {
    id.current = conceptId("percent-of");
    server.use(
      http.get("*/api/concepts/:id", () =>
        HttpResponse.json({
          id: id.current,
          slug: "percent-of",
          name: "ร้อยละของจำนวน",
          topicId: "t",
          prerequisiteIds: [],
          courseId: COURSE_ID,
          dependentIds: [],
          mastery: { conceptId: id.current, score: 0, evidence: 0, level: "unassessed" },
          helpAvailable: false,
        }),
      ),
    );
    render(<ConceptView />);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByTestId("tutor-chat-open")).toBeNull();
  });
});

describe("ConceptView — FAQ", () => {
  it("summarizes the chat into the Learner's FAQ under the Lesson, and deletes it", async () => {
    id.current = conceptId("percent-of");
    const user = userEvent.setup();
    let sent: unknown;
    server.events.on("request:start", ({ request }) => {
      if (request.method === "POST" && request.url.endsWith("/faq")) void request.clone().json().then((b) => (sent = b));
    });
    server.use(http.post("*/api/concepts/:id/help", () => HttpResponse.json({ reply: "หาร **ส่วน** ด้วย **ทั้งหมด**" })));
    render(<ConceptView />);

    const section = await screen.findByTestId("faq-section");
    await waitFor(() => expect(section).toHaveTextContent("ยังไม่มี"));
    await user.click(screen.getByTestId("tutor-chat-open"));
    // Nothing to summarize before the tutor has replied.
    expect(screen.queryByTestId("tutor-chat-add-faq")).toBeNull();
    await user.type(screen.getByTestId("tutor-chat-input"), "คิดร้อยละยังไง{Enter}");
    await screen.findByTestId("tutor-chat-reply");

    await user.click(screen.getByTestId("tutor-chat-add-faq"));
    expect(await screen.findByTestId("faq-entry")).toHaveTextContent("คิดร้อยละยังไง");
    server.events.removeAllListeners();
    expect(sent).toEqual({
      messages: [
        { role: "user", content: "คิดร้อยละยังไง" },
        { role: "assistant", content: "หาร **ส่วน** ด้วย **ทั้งหมด**" },
      ],
    });
    // Saved once for this conversation.
    expect(screen.getByTestId("tutor-chat-add-faq")).toBeDisabled();
    expect(screen.getByTestId("tutor-chat-add-faq")).toHaveTextContent("แล้ว");

    await user.click(screen.getByText("คิดร้อยละยังไง", { selector: "summary *" }));
    await user.click(screen.getByTestId("faq-delete"));
    await user.click(screen.getByTestId("faq-delete-confirm"));
    await waitFor(() => expect(screen.queryByTestId("faq-entry")).toBeNull());
  });

  it("shows an error and keeps the chat when summarizing fails", async () => {
    id.current = conceptId("percent-of");
    const user = userEvent.setup();
    server.use(
      http.post("*/api/concepts/:id/help", () => HttpResponse.json({ reply: "คำอธิบาย" })),
      http.post("*/api/concepts/:id/faq", () =>
        HttpResponse.json({ code: "help_rate_limited", message: "ใช้ครบแล้ว" }, { status: 429 }),
      ),
    );
    render(<ConceptView />);
    await user.click(await screen.findByTestId("tutor-chat-open"));
    await user.type(screen.getByTestId("tutor-chat-input"), "ถาม{Enter}");
    await screen.findByTestId("tutor-chat-reply");

    await user.click(screen.getByTestId("tutor-chat-add-faq"));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByTestId("tutor-chat-add-faq")).toBeEnabled();
    expect(screen.getByTestId("tutor-chat-reply")).toHaveTextContent("คำอธิบาย");
    expect(screen.queryByTestId("faq-entry")).toBeNull();
  });
});

describe("ConceptView — Generate Questions", () => {
  it("generates Questions, shows progress, then starts a Quiz on exactly them", async () => {
    id.current = conceptId("percent-of");
    localStorage.clear();
    const user = userEvent.setup();
    const base = {
      id: "gen-1",
      conceptId: id.current,
      requested: 3,
      maxAttempts: 6,
      difficulty: "mixed",
      language: "en",
      startedAt: new Date().toISOString(),
    };
    let polls = 0;
    let started: unknown;
    let sessionBody: unknown;
    server.use(
      http.post("*/api/concepts/:id/question-generations", async ({ request }) => {
        started = await request.json();
        return HttpResponse.json({ ...base, created: 0, attempts: 0, status: "running", stopReason: null, finishedAt: null }, { status: 202 });
      }),
      http.get("*/api/question-generations/:gid", () => {
        polls++;
        return HttpResponse.json({
          ...base,
          created: 2,
          attempts: 6,
          status: "finished",
          stopReason: "attempts_exhausted",
          finishedAt: new Date().toISOString(),
        });
      }),
      http.post("*/api/sessions", async ({ request }) => {
        sessionBody = await request.json();
        return HttpResponse.json(
          { id: "s-1", kind: "quiz", courseId: COURSE_ID, answeredCount: 0, startedAt: new Date().toISOString() },
          { status: 201 },
        );
      }),
    );
    render(<ConceptView />);

    const count = await screen.findByTestId("generate-count");
    await user.clear(count);
    await user.type(count, "3");
    await user.click(screen.getByTestId("generate-start"));
    expect(started).toEqual({ count: 3, difficulty: "mixed", language: "en" });
    expect(await screen.findByTestId("generate-created")).toHaveTextContent("0/3");

    // After one poll it is finished, short of the request, with the reason.
    const done = await screen.findByTestId("generate-done", {}, { timeout: 4000 });
    expect(polls).toBe(1);
    expect(done).toHaveTextContent("ได้โจทย์ใหม่ 2 ข้อ จากที่ขอ 3 ข้อ");
    expect(done).toHaveTextContent("ไม่ผ่านการตรวจ");
    expect(localStorage.getItem(`tp:qgen:${id.current}`)).toBe("gen-1");

    await user.click(screen.getByTestId("generate-quiz"));
    await waitFor(() => expect(sessionBody).toEqual({ kind: "quiz", courseId: COURSE_ID, generationId: "gen-1" }));

    // "Generate again" forgets the finished generation.
    await user.click(screen.getByTestId("generate-again"));
    expect(screen.getByTestId("generate-start")).toBeInTheDocument();
    expect(localStorage.getItem(`tp:qgen:${id.current}`)).toBeNull();
  });

  it("shows why a generation could not start", async () => {
    id.current = conceptId("percent-of");
    localStorage.clear();
    const user = userEvent.setup();
    server.use(
      http.post("*/api/concepts/:id/question-generations", () =>
        HttpResponse.json({ code: "generation_running", message: "busy" }, { status: 409 }),
      ),
    );
    render(<ConceptView />);
    await user.click(await screen.findByTestId("generate-start"));
    expect(await screen.findByRole("alert")).toHaveTextContent("รอให้เสร็จก่อน");
  });
});
