"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/ui";
import { matches, type Run, type Values } from "./flow-engine";
import { InlineCode } from "./InlineCode";
import type { FlowConfig } from "./schema";

const HOP_MS = 600;
/** Narrower than this per node and the diagram scrolls sideways instead. */
const NODE_REM = 5.75;

type Box = { x: number; top: number; bottom: number };

function curve(a: Box, b: Box): string {
  const mid = (a.bottom + b.top) / 2;
  return `M${a.x} ${a.bottom}C${a.x} ${mid} ${b.x} ${mid} ${b.x} ${b.top}`;
}

/**
 * Nodes in author-placed rows with the run drawn over them. Decorative for
 * screen readers: the result and steps say the same in words.
 */
export function FlowDiagram({ config, values, run, play }: { config: FlowConfig; values: Values; run: Run | null; play: number }) {
  const root = useRef<HTMLDivElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  const [boxes, setBoxes] = useState<Record<string, Box>>({});

  // Edges need the nodes' measured places; measure again whenever the size changes.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => {
      const o = el.getBoundingClientRect();
      const next: Record<string, Box> = {};
      for (const n of el.querySelectorAll<HTMLElement>("[data-node]")) {
        const r = n.getBoundingClientRect();
        next[n.dataset.node!] = { x: r.left - o.left + r.width / 2, top: r.top - o.top, bottom: r.bottom - o.top };
      }
      setBoxes(next);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [config]);

  // On a narrow screen, bring the end of a new run into view. Not on first
  // render: that would move the diagram before the Learner touched it.
  const firstRun = useRef(run);
  useEffect(() => {
    const el = root.current;
    const scroller = el?.parentElement;
    if (!el || !scroller || !run || run === firstRun.current) return;
    const end = run.result.at ?? run.path[run.path.length - 1];
    const node = el.querySelector<HTMLElement>(`[data-node="${end}"]`);
    if (!node) return;
    const a = node.getBoundingClientRect();
    const b = scroller.getBoundingClientRect();
    scroller.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
  }, [run]);

  // A dot travels the path on each send.
  const latest = useRef({ run, boxes });
  useEffect(() => {
    latest.current = { run, boxes };
  });
  useEffect(() => {
    const c = dot.current;
    const { run, boxes } = latest.current;
    if (!play || !c || !run || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const hops = run.path.slice(1).flatMap((to, i) => {
      const a = boxes[run.path[i]];
      const b = boxes[to];
      if (!a || !b) return [];
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", curve(a, b));
      return [p];
    });
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.max(0, now - start) / HOP_MS;
      const hop = hops[Math.floor(t)];
      if (!hop) {
        c.style.visibility = "hidden";
        return;
      }
      const at = hop.getPointAtLength(hop.getTotalLength() * (t % 1));
      c.setAttribute("cx", String(at.x));
      c.setAttribute("cy", String(at.y));
      c.style.visibility = "visible";
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      c.style.visibility = "hidden";
    };
  }, [play]);

  const visited = new Set(run?.path);
  const travelled = new Set(run?.path.slice(1).map((to, i) => `${run.path[i]}>${to}`));
  const edges = config.edges
    .map((e) => {
      const [from, to] = Array.isArray(e) ? e : [e.from, e.to];
      return { from, to, on: travelled.has(`${from}>${to}`), broken: !Array.isArray(e) && matches(e.brokenWhen, values) };
    })
    .sort((a, b) => Number(a.on) - Number(b.on)); // the run on top
  const widest = Math.max(...config.rows.map((r) => r.length));

  return (
    <div className="overflow-x-auto" aria-hidden="true" data-testid="flow-diagram">
      <div ref={root} className="relative flex h-full flex-col justify-between gap-10 py-1" style={{ minWidth: `${widest * NODE_REM}rem` }}>
        <svg className="pointer-events-none absolute inset-0 size-full">
          {edges.map((e) => {
            const a = boxes[e.from];
            const b = boxes[e.to];
            if (!a || !b) return null;
            return (
              <path
                key={`${e.from}>${e.to}`}
                d={curve(a, b)}
                fill="none"
                className={e.on ? "stroke-blue-700" : "stroke-slate-400"}
                strokeWidth={e.on ? 4 : 1.5}
                strokeDasharray={e.broken ? "4 6" : undefined}
              />
            );
          })}
          <circle ref={dot} r={7} className="fill-white stroke-blue-700" strokeWidth={4} style={{ visibility: "hidden" }} />
        </svg>
        {config.rows.map((row, i) => (
          <div key={i} className="relative flex justify-center gap-2">
            {row.map((n) => {
              const bad = run?.result.at === n.id;
              const on = visited.has(n.id) && !bad;
              return (
                <div
                  key={n.id}
                  data-node={n.id}
                  data-state={bad ? "problem" : on ? "visited" : undefined}
                  className={cn(
                    "min-w-0 max-w-60 flex-1 rounded-lg border-2 px-2 py-2 text-center text-xs leading-snug",
                    bad && "border-dashed border-red-700 bg-red-50 text-red-900",
                    on && "border-blue-700 bg-blue-50 text-blue-900",
                    !bad && !on && "border-slate-300 bg-white text-slate-700",
                  )}
                >
                  <div className="break-words font-mono text-sm font-semibold">
                    {bad && "✗ "}
                    {n.label}
                  </div>
                  {n.note && <InlineCode>{n.note}</InlineCode>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
