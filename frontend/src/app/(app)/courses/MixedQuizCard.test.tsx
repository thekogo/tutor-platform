import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { COURSE_ID } from "@/mocks/db";
import { server } from "@/mocks/node";
import { routerMock } from "@/test/setup";
import { MixedQuizCard } from "./MixedQuizCard";

const pool = (fresh: [number, number]) => ({
  freshCount: fresh[0] + fresh[1],
  activeCount: 30,
  questionGenerationAvailable: true,
  topics: [
    { topicId: "t1", topicName: "ร้อยละ", freshCount: fresh[0], activeCount: 20 },
    { topicId: "t2", topicName: "อัตราส่วน", freshCount: fresh[1], activeCount: 10 },
  ],
});

describe("MixedQuizCard", () => {
  it("starts a Mixed Quiz of the chosen size", async () => {
    const user = userEvent.setup();
    let body: unknown;
    server.use(
      http.get("*/api/courses/:id/practice-pool", () => HttpResponse.json(pool([15, 10]))),
      http.post("*/api/sessions", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: "s-1", kind: "quiz", courseId: COURSE_ID, mixed: true, answeredCount: 0, startedAt: new Date().toISOString() }, { status: 201 });
      }),
    );
    render(<MixedQuizCard courseId={COURSE_ID} />);

    expect(await screen.findByTestId("mixed-pool")).toHaveTextContent("ยังไม่เคยทำ: 25 จาก 30 ข้อ");
    expect(screen.queryByTestId("mixed-low")).toBeNull();
    await user.click(screen.getByTestId("mixed-size-20"));
    await user.click(screen.getByTestId("mixed-start"));
    await waitFor(() => expect(body).toEqual({ kind: "quiz", courseId: COURSE_ID, mixed: true, questionCount: 20 }));
    expect(routerMock.push).toHaveBeenCalled();
  });

  it("points out used-up Topics and offers AI generation across the Course", async () => {
    const user = userEvent.setup();
    localStorage.clear();
    let genPath = "";
    server.use(
      http.get("*/api/courses/:id/practice-pool", () => HttpResponse.json(pool([4, 0]))),
      http.post("*/api/courses/:id/question-generations", ({ request }) => {
        genPath = new URL(request.url).pathname;
        return HttpResponse.json(
          { id: "g-1", courseId: COURSE_ID, conceptId: null, requested: 5, created: 0, attempts: 0, maxAttempts: 10, status: "running", difficulty: "mixed", language: "en", startedAt: new Date().toISOString() },
          { status: 202 },
        );
      }),
    );
    render(<MixedQuizCard courseId={COURSE_ID} />);

    expect(await screen.findByTestId("mixed-low")).toHaveTextContent("เหลือไม่ถึง 10 ข้อ");
    expect(screen.getByTestId("mixed-used-up")).toHaveTextContent("อัตราส่วน");

    const gen = screen.getByTestId("generate-questions");
    expect(within(gen).getByRole("heading", { level: 3 })).toHaveTextContent("สร้างโจทย์เพิ่มด้วย AI");
    await user.click(within(gen).getByTestId("generate-start"));
    expect(await screen.findByTestId("generate-created")).toHaveTextContent("0/5");
    expect(genPath).toBe(`/api/courses/${COURSE_ID}/question-generations`);
  });
});
