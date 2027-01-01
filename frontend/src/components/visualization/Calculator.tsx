"use client";

import { Fragment, useState } from "react";
import { btn, cn } from "@/lib/ui";
import { BarChart } from "./BarChart";
import { calcDefaults, compute, display, interpolate, pickMessage } from "./calc-engine";
import { Figure } from "./Figure";
import { Field, GroupHeading, type FieldProps } from "./Field";
import { InlineCode } from "./InlineCode";
import { LineChart } from "./LineChart";
import type { CalcConfig, CalcInput } from "./schema";
import { TONE } from "./tone";

/** Inputs, the numbers computed from them, a chart and what it all means. */
export function Calculator({ config }: { config: CalcConfig }) {
  const [inputs, setInputs] = useState(() => calcDefaults(config));
  const scope = compute(config, inputs);
  const message = pickMessage(config, scope);
  const tiles = config.values.filter((v) => v.label !== undefined);
  const { chart } = config;

  return (
    <div className="grid gap-4 @3xl:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        {config.inputs.map((input, i) => (
          <Fragment key={input.id}>
            {input.group && input.group !== config.inputs[i - 1]?.group && <GroupHeading>{input.group}</GroupHeading>}
            <Field label={input.label} control={control(input, inputs[input.id], display(config, input.id, inputs), (v) => setInputs({ ...inputs, [input.id]: v }))} />
          </Fragment>
        ))}
        <div>
          <button type="button" className={btn.ghost} onClick={() => setInputs(calcDefaults(config))} data-testid="calc-reset">
            รีเซ็ต
          </button>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        {tiles.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 @2xl:grid-cols-3" data-testid="calc-values">
            {tiles.map((v) => (
              <div key={v.id} data-value={v.id}>
                <dt className="text-sm text-slate-600">
                  <InlineCode>{v.label!}</InlineCode>
                </dt>
                <dd className="text-lg font-semibold text-slate-900">{display(config, v.id, scope)}</dd>
              </div>
            ))}
          </dl>
        )}
        {chart?.kind === "line" && <LineChart chart={chart} scope={scope} />}
        {chart?.kind === "bar" && <BarChart chart={chart} scope={scope} />}
        {chart?.kind === "figure" && <Figure chart={chart} scope={scope} text={(s) => interpolate(config, s, scope)} />}
        {message && (
          <p className={cn("rounded-lg border px-3 py-2 text-sm", TONE[message.tone].className)} aria-live="polite" data-testid="calc-message">
            <span aria-hidden="true" className="font-bold">
              {TONE[message.tone].icon}{" "}
            </span>
            <InlineCode>{interpolate(config, message.text, scope)}</InlineCode>
          </p>
        )}
      </div>
    </div>
  );
}

function control(input: CalcInput, value: number, shown: string, set: (v: number) => void): FieldProps["control"] {
  if (input.kind === "toggle") return { kind: "toggle", checked: value === 1, onChange: (v) => set(v ? 1 : 0) };
  if (input.kind === "select") {
    return {
      kind: "select",
      choices: input.options.map((o) => ({ label: o.label, value: String(o.value) })),
      value: String(value),
      onChange: (v) => set(Number(v)),
    };
  }
  return { kind: "range", min: input.min, max: input.max, step: input.step, value, shown, onChange: set };
}
