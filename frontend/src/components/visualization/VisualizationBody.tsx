"use client";

import { useMemo, type ReactNode } from "react";
import { AnnotatedCode } from "./AnnotatedCode";
import { AnnotatedPassage } from "./AnnotatedPassage";
import { Calculator } from "./Calculator";
import { FlowSimulator } from "./FlowSimulator";
import { OptionSwitcher } from "./OptionSwitcher";
import { visualizationSchema } from "./schema";

/** Picks the component for a block's type. A new type is added here and in schema.ts. */
export default function VisualizationBody({ raw, fallback }: { raw: unknown; fallback: ReactNode }) {
  const parsed = useMemo(() => visualizationSchema.safeParse(raw), [raw]);
  if (!parsed.success) return fallback;
  const v = parsed.data;
  switch (v.type) {
    case "flow-simulator":
      return <FlowSimulator config={v.config} />;
    case "annotated-code":
      return <AnnotatedCode config={v.config} />;
    case "option-switcher":
      return <OptionSwitcher config={v.config} />;
    case "calculator":
      return <Calculator config={v.config} />;
    case "annotated-passage":
      return <AnnotatedPassage config={v.config} />;
  }
}
