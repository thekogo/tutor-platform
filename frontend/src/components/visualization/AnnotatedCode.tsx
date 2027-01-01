"use client";

import { useEffect, useState } from "react";
import { btn, cn } from "@/lib/ui";
import { Choices } from "./Choices";
import { InlineCode } from "./InlineCode";
import type { CodeConfig } from "./schema";

/** Code in tabs, each block beside its note; highlighted blocks are the ones to look at. */
export function AnnotatedCode({ config }: { config: CodeConfig }) {
  const [tab, setTab] = useState(0);
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);
  const { blocks } = config.tabs[tab];

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${blocks.map((b) => b.code.replace(/\n$/, "")).join("\n")}\n`);
      setCopied("ok");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <div className="flex flex-col items-start gap-3">
      {config.tabs.length > 1 && (
        <Choices
          labels={config.tabs.map((t) => t.label)}
          picked={tab}
          onPick={(i) => {
            setTab(i);
            setCopied(null);
          }}
        />
      )}
      <div className="w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-50 py-2" data-testid="annotated-code">
        {blocks.map((b, i) => (
          <div
            key={`${tab}-${i}`}
            className={cn(
              "grid gap-x-4 border-l-4 px-3 py-0.5 @2xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]",
              b.highlight ? "border-blue-700 bg-blue-50" : "border-transparent",
            )}
          >
            <pre className="overflow-x-auto text-sm leading-relaxed">{b.code.replace(/\n$/, "")}</pre>
            {b.note && (
              <p className="pb-2 text-sm text-slate-700 @2xl:pb-0">
                <InlineCode>{b.note}</InlineCode>
              </p>
            )}
          </div>
        ))}
      </div>
      <button type="button" className={btn.secondary} onClick={() => void copy()} data-testid="copy-code">
        <span aria-live="polite">{copied === "ok" ? "✓ คัดลอกแล้ว" : copied === "failed" ? "คัดลอกไม่ได้ ให้เลือกข้อความเอง" : "คัดลอก"}</span>
      </button>
    </div>
  );
}
