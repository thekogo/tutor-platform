"use client";

import { Fragment, useState } from "react";
import { cn } from "@/lib/ui";
import { Choices } from "./Choices";
import { InlineCode } from "./InlineCode";
import type { OptionConfig } from "./schema";

type Option = OptionConfig["options"][number];
type Node = NonNullable<Option["diagram"]>[number];

/** Pick an option; its code, diagram and points replace the previous one's. */
export function OptionSwitcher({ config }: { config: OptionConfig }) {
  const [picked, setPicked] = useState(0);
  const o = config.options[picked];
  return (
    <div className="flex flex-col gap-4">
      <Choices labels={config.options.map((x) => x.label)} picked={picked} onPick={setPicked} />
      <div className="flex flex-col gap-4" aria-live="polite" data-testid="option-detail">
        {o.code && <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">{o.code.replace(/\n$/, "")}</pre>}
        {o.diagram && <Chain nodes={o.diagram} />}
        {o.points && (
          <dl className="grid gap-3 text-sm @2xl:grid-cols-3">
            {o.points.map((p) => (
              <div key={p.label}>
                <dt className="font-semibold text-slate-900">{p.label}</dt>
                <dd className="text-slate-700">
                  <InlineCode>{p.text}</InlineCode>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}

const arrow = (
  <span aria-hidden="true" className="shrink-0 rotate-90 self-center text-slate-500 @2xl:rotate-0">
    →
  </span>
);
const line = "flex flex-col gap-2 @2xl:flex-row @2xl:items-center";

/** Nodes joined by arrows, downwards when narrow; grouped runs share a dashed box. */
function Chain({ nodes }: { nodes: Node[] }) {
  const runs: { group?: string; nodes: Node[] }[] = [];
  for (const n of nodes) {
    const prev = runs[runs.length - 1];
    if (prev && n.group !== undefined && prev.group === n.group) prev.nodes.push(n);
    else runs.push({ group: n.group, nodes: [n] });
  }
  return (
    <div className={line}>
      {runs.map((r, i) => (
        <Fragment key={i}>
          {i > 0 && arrow}
          {r.group === undefined ? (
            <ChainNode node={r.nodes[0]} />
          ) : (
            <div className="flex flex-col gap-1 rounded-lg border-2 border-dashed border-slate-400 p-2" style={{ flex: r.nodes.length }}>
              <div className="text-xs font-semibold text-slate-600">{r.group}</div>
              <div className={line}>
                {r.nodes.map((n, j) => (
                  <Fragment key={j}>
                    {j > 0 && arrow}
                    <ChainNode node={n} />
                  </Fragment>
                ))}
              </div>
            </div>
          )}
        </Fragment>
      ))}
    </div>
  );
}

function ChainNode({ node }: { node: Node }) {
  return (
    <div
      className={cn(
        "min-w-0 flex-1 rounded-lg border-2 px-3 py-2 text-center text-xs",
        node.highlight ? "border-blue-700 bg-blue-50 text-blue-900" : "border-slate-300 bg-white text-slate-700",
      )}
    >
      <div className="text-sm font-semibold">{node.label}</div>
      {node.note && <InlineCode>{node.note}</InlineCode>}
    </div>
  );
}
