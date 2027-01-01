import type { FlowResult } from "./schema";

/** How an outcome looks: never by colour alone. */
export const TONE: Record<FlowResult["tone"], { icon: string; className: string }> = {
  ok: { icon: "✓", className: "border-green-300 bg-green-50 text-green-900" },
  info: { icon: "→", className: "border-blue-300 bg-blue-50 text-blue-900" },
  error: { icon: "✗", className: "border-red-300 bg-red-50 text-red-900" },
};
