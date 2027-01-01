import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { COURSE_ID } from "@/mocks/db";
import { server } from "@/mocks/node";
import { GenerateQuestions } from "./GenerateQuestions";

const generation = (over: Record<string, unknown> = {}) => ({
  id: "gen-1",
  courseId: COURSE_ID,
  conceptId: null,
  requested: 5,
  created: 0,
  attempts: 0,
  maxAttempts: 10,
  status: "running",
  difficulty: "mixed",
  language: "en",
  stopReason: null,
  startedAt: new Date().toISOString(),
  finishedAt: null,
  ...over,
});

describe("GenerateQuestions difficulty", () => {
  it("POSTs the picked ยาก (hard) and shows the level while running", async () => {
    localStorage.clear();
    const user = userEvent.setup();
    let body: unknown;
    server.use(
      http.post("*/api/courses/:courseId/question-generations", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(generation({ difficulty: "hard" }), { status: 202 });
      }),
    );
    render(<GenerateQuestions courseId={COURSE_ID} />);

    await user.click(screen.getByTestId("generate-difficulty-hard"));
    await user.click(screen.getByTestId("generate-start"));
    expect(await screen.findByTestId("generate-created")).toHaveTextContent("0/5");
    expect(body).toEqual({ count: 5, difficulty: "hard", language: "en" });
    expect(screen.getByTestId("generate-questions")).toHaveTextContent("ระดับยาก");
  });

  it("defaults to สุ่ม (mixed) and English", async () => {
    localStorage.clear();
    const user = userEvent.setup();
    let body: unknown;
    server.use(
      http.post("*/api/courses/:courseId/question-generations", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(generation(), { status: 202 });
      }),
    );
    render(<GenerateQuestions courseId={COURSE_ID} />);

    expect(screen.getByTestId("generate-difficulty-mixed")).toBeChecked();
    expect(screen.getByTestId("generate-language-en")).toBeChecked();
    await user.click(screen.getByTestId("generate-start"));
    expect(await screen.findByTestId("generate-created")).toHaveTextContent("0/5");
    expect(body).toEqual({ count: 5, difficulty: "mixed", language: "en" });
  });

  it("shows the level in the finished view", async () => {
    localStorage.setItem(`tp:qgen:course:${COURSE_ID}`, "gen-9");
    server.use(
      http.get("*/api/question-generations/:gid", () =>
        HttpResponse.json(
          generation({ id: "gen-9", status: "finished", created: 5, difficulty: "hard", finishedAt: new Date().toISOString() }),
        ),
      ),
    );
    render(<GenerateQuestions courseId={COURSE_ID} />);

    const done = await screen.findByTestId("generate-done");
    expect(done).toHaveTextContent("ได้โจทย์ใหม่ 5 ข้อ");
    expect(done).toHaveTextContent("ระดับยาก");
  });

  it("shows คละระดับ (not ระดับสุ่ม) for a finished mixed generation", async () => {
    localStorage.setItem(`tp:qgen:course:${COURSE_ID}`, "gen-8");
    server.use(
      http.get("*/api/question-generations/:gid", () =>
        HttpResponse.json(
          generation({ id: "gen-8", status: "finished", created: 5, difficulty: "mixed", finishedAt: new Date().toISOString() }),
        ),
      ),
    );
    render(<GenerateQuestions courseId={COURSE_ID} />);

    const done = await screen.findByTestId("generate-done");
    expect(done).toHaveTextContent("คละระดับ");
    expect(done).not.toHaveTextContent("ระดับสุ่ม");
  });
});

describe("GenerateQuestions language", () => {
  it("POSTs the picked ไทย (th) and shows it while running", async () => {
    localStorage.clear();
    const user = userEvent.setup();
    let body: unknown;
    server.use(
      http.post("*/api/courses/:courseId/question-generations", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(generation({ language: "th" }), { status: 202 });
      }),
    );
    render(<GenerateQuestions courseId={COURSE_ID} />);

    await user.click(screen.getByTestId("generate-language-th"));
    await user.click(screen.getByTestId("generate-difficulty-hard"));
    await user.click(screen.getByTestId("generate-start"));
    expect(await screen.findByTestId("generate-created")).toHaveTextContent("0/5");
    expect(body).toEqual({ count: 5, difficulty: "hard", language: "th" });
    expect(screen.getByTestId("generate-questions")).toHaveTextContent("ภาษาไทย");
    expect(localStorage.getItem("tp:qgen:language")).toBe("th");
  });

  it("preselects the stored language", async () => {
    localStorage.clear();
    localStorage.setItem("tp:qgen:language", "th");
    render(<GenerateQuestions courseId={COURSE_ID} />);

    expect(await screen.findByTestId("generate-language-th")).toBeChecked();
    expect(screen.getByTestId("generate-language-en")).not.toBeChecked();
  });

  it("falls back to English on an invalid stored language", async () => {
    localStorage.clear();
    localStorage.setItem("tp:qgen:language", "jp");
    render(<GenerateQuestions courseId={COURSE_ID} />);

    expect(await screen.findByTestId("generate-language-en")).toBeChecked();
    expect(screen.getByTestId("generate-language-th")).not.toBeChecked();
  });
});

describe("GenerateQuestions polling", () => {
  it("keeps polling after a failed poll", async () => {
    localStorage.setItem(`tp:qgen:course:${COURSE_ID}`, "gen-1");
    let calls = 0;
    server.use(
      http.get("*/api/question-generations/:gid", () => {
        calls++;
        if (calls === 1) return HttpResponse.json(generation());
        if (calls === 2) return HttpResponse.json({ code: "internal", message: "boom" }, { status: 500 });
        if (calls === 3) return HttpResponse.error();
        return HttpResponse.json(generation({ status: "finished", created: 5, finishedAt: new Date().toISOString() }));
      }),
    );
    render(<GenerateQuestions courseId={COURSE_ID} />);

    expect(await screen.findByTestId("generate-done", undefined, { timeout: 9000 })).toHaveTextContent("5");
  }, 12_000);
});
