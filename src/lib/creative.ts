import type { Category, FeedHistoryDay, FeedRepo } from "../../shared/schema.js";

export const INTERESTS = ["game", "video", "music"] as const satisfies readonly Category[];
export type Interest = (typeof INTERESTS)[number];

interface Filters {
  interest: Interest | null;
  cats: Category[];
  lang: string;
  onlyNew: boolean;
  onlyRule: boolean;
  q: string;
}

export function filterToday(repos: FeedRepo[], { interest, cats, lang, onlyNew, onlyRule, q }: Filters) {
  const needle = q.trim().toLowerCase();
  const matches = repos.filter(
    (r) =>
      (!interest || r.categories.includes(interest)) &&
      (cats.length === 0 || r.categories.some((c) => cats.includes(c))) &&
      (lang === "all" || r.language === lang) &&
      (!onlyNew || r.comparison?.appearance === "new") &&
      (!onlyRule || r.digestPick) &&
      (!needle || r.fullName.toLowerCase().includes(needle) || (r.description ?? "").toLowerCase().includes(needle)),
  );
  const narrowed = cats.length > 0 || lang !== "all" || onlyNew || onlyRule || !!needle;
  return {
    matches,
    filtersOn: !!interest || narrowed || q !== "",
    recentInterest: !narrowed && !matches.length ? interest : null,
  };
}

/** The history feed is newest first. Keep only the latest matching observation per repository. */
export function recentMatches(days: FeedHistoryDay[], interest: Interest, before: string, origin: FeedHistoryDay["origin"]) {
  const earlier = days.filter((d) => d.date < before && d.origin === origin);
  if (!earlier.length) return null;
  const seen = new Set<string>();
  const matches = [];
  for (const { date, collectedAt, top } of earlier) {
    for (const { categories, fullName, language } of top) {
      const key = fullName.toLowerCase();
      if (seen.has(key) || !categories.includes(interest)) continue;
      seen.add(key);
      matches.push({ fullName, language, date, collectedAt });
      if (matches.length === 8) return matches;
    }
  }
  return matches;
}
