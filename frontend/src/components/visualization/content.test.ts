// @vitest-environment node
/**
 * Checks every authored Visualization in content/<course>/visualizations/ with
 * the same schema and engine the browser uses, including its expected cases.
 */
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parse, parseAllDocuments } from "yaml";
import { checkAuthored } from "./check";
import { visualizationSchema } from "./schema";

const root = path.resolve(process.cwd(), "../content");
const files = globSync("*/visualizations/*.yaml", { cwd: root });

describe("authored Visualizations", () => {
  it("are found", () => expect(files.length).toBeGreaterThan(0));

  it.each(files)("%s is valid", (file) => {
    const raw = parse(readFileSync(path.join(root, file), "utf8"));
    expect(checkAuthored(raw)).toEqual([]);
    delete raw.cases;
    const v = visualizationSchema.parse(raw);
    if (v.type !== "annotated-code") return;
    // YAML shown to Learners must itself be valid once its blocks are joined.
    for (const tab of v.config.tabs.filter((t) => t.language === "yaml")) {
      const code = tab.blocks.map((b) => b.code.replace(/\n$/, "")).join("\n");
      expect(parseAllDocuments(code).flatMap((d) => d.errors), tab.label).toEqual([]);
    }
  });
});
