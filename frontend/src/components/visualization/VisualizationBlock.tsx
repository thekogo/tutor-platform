"use client";

import { Component, lazy, Suspense, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { btn, cn } from "@/lib/ui";

// Loaded only when a Lesson has a Visualization.
const VisualizationBody = lazy(() => import("./VisualizationBody"));

const FOCUSABLE = 'button:not([disabled]), select, input, a[href], [tabindex="0"]';

/** The block's JSON with its title and description, when it has them. */
function parse(source: string): { raw: unknown; title?: string; description?: string } {
  try {
    const raw: unknown = JSON.parse(source);
    const { title, description } = (raw ?? {}) as Record<string, unknown>;
    return {
      raw,
      title: typeof title === "string" ? title : undefined,
      description: typeof description === "string" ? description : undefined,
    };
  } catch {
    return { raw: null };
  }
}

/**
 * A Visualization inside a Lesson. Always shows the title and description; the
 * figure follows once its code has loaded. A block that is invalid, of a type
 * this version does not know, or that crashes shows a note instead, so it never
 * takes the Lesson down with it.
 */
export function VisualizationBlock({ source }: { source: string }) {
  const { raw, title, description } = parse(source);
  const [expanded, setExpanded] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  // While expanded: Escape shrinks back, Tab stays inside, the page behind does not scroll.
  useEffect(() => {
    if (!expanded) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setExpanded(false);
      if (e.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = items[0];
      const last = items[items.length - 1];
      const inside = panel.current.contains(document.activeElement);
      if (e.shiftKey && (!inside || document.activeElement === first)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
        e.preventDefault();
        first?.focus();
      }
    }
    const button = toggle.current;
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      button?.focus();
    };
  }, [expanded]);

  const unavailable = <p className="text-sm text-slate-600">แสดงภาพโต้ตอบนี้ไม่ได้</p>;

  // The same elements in both states, so the figure keeps its state when expanded.
  return (
    <div
      className={cn("viz", expanded ? "fixed inset-0 z-50 bg-black/50 p-2 sm:p-4" : "my-4")}
      onClick={(e) => e.target === e.currentTarget && setExpanded(false)}
      data-testid="visualization"
    >
      <div
        ref={panel}
        role={expanded ? "dialog" : "group"}
        aria-modal={expanded || undefined}
        aria-labelledby={titleId}
        className={cn(
          "@container flex flex-col gap-4 rounded-xl border border-blue-200 bg-white p-4",
          expanded && "mx-auto h-full max-w-7xl overflow-y-auto shadow-xl sm:p-6",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div id={titleId} className="min-w-0 pt-1.5 font-semibold text-slate-900">
            {title ?? "ภาพโต้ตอบ"}
          </div>
          <button ref={toggle} type="button" className={cn(btn.ghost, "shrink-0")} onClick={() => setExpanded(!expanded)} data-testid="visualization-expand">
            {expanded ? "↙ ย่อ" : "⤢ เต็มจอ"}
          </button>
        </div>
        {description && <p className="-mt-3 text-sm text-slate-600">{description}</p>}
        <Boundary fallback={unavailable}>
          <Suspense fallback={<p className="text-sm text-slate-500">กำลังโหลด…</p>}>
            <VisualizationBody raw={raw} fallback={unavailable} />
          </Suspense>
        </Boundary>
      </div>
    </div>
  );
}

class Boundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
