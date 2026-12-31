import type { Category } from "../../shared/schema.js";
import type { CategoryRules } from "./config.js";

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Keyword-based categories. Deterministic and explainable; no AI involved. */
export function categorise(
  input: { fullName: string; description: string | null; language: string | null; topics?: string[] },
  rules: CategoryRules,
): Category[] {
  const haystack = [
    input.fullName.replace(/[\/_-]/g, " "),
    input.description ?? "",
    (input.topics ?? []).join(" ").replace(/-/g, " "),
    (input.topics ?? []).join(" "),
  ]
    .join(" ")
    .toLowerCase();
  // Creative phrases must occur in one field, never in an owner or across topics.
  const name = input.fullName.slice(input.fullName.lastIndexOf("/") + 1);
  const creativeFields = [name, input.description ?? "", ...(input.topics ?? [])]
    .map((s) => s.toLowerCase().replace(/[-_\s]+/g, " "))
    .join("\n");
  const fields: Partial<Record<Category, string>> = {
    game: creativeFields.replace(/\b(?:game chang(?:ers?|ing)|unity catalog)\b/g, ""),
    video: creativeFields,
    music: creativeFields.replace(/\b(?:speech|voice) synth(?:esi[sz]er)?\b/g, ""),
  };
  const out: Category[] = [];
  for (const [cat, words] of Object.entries(rules) as [Category, string[]][]) {
    if (!Array.isArray(words)) continue;
    const text = fields[cat] ?? haystack;
    if (words.some((w) => new RegExp(`(^|[^a-z0-9])${escapeRe(w.toLowerCase())}([^a-z0-9]|$)`).test(text))) out.push(cat);
  }
  // Language is a weak signal for web development only.
  if (!out.includes("webdev") && ["TypeScript", "JavaScript", "HTML", "CSS", "Vue", "Svelte", "Astro"].includes(input.language ?? "")) {
    out.push("webdev");
  }
  return out.length ? out : ["other"];
}
