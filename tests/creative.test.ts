import { describe, expect, it } from "vitest";
import type { Category, FeedHistoryDay, FeedRepo } from "../shared/schema.js";
import { filterToday, recentMatches } from "../src/lib/creative.js";
import { repo } from "./helpers.js";

function project(fullName: string, categories: Category[]): FeedRepo {
  return {
    ...repo(fullName), categories, topics: [], license: null, homepage: null, archived: null,
    comparison: null, summary: null, digestPick: false,
  };
}

describe("Today filters", () => {
  const game = project("org/arcade", ["game", "ai"]);
  const video = project("org/frames", ["video", "ai", "devtools"]);
  const music = project("org/synth", ["music"]);
  const repos = [game, video, music];
  const defaults = { interest: null, cats: [], lang: "all", onlyNew: false, onlyRule: false, q: "" };

  it("starts with all repositories and never suggests history by default", () => {
    expect(filterToday(repos, defaults)).toEqual({ matches: repos, filtersOn: false, recentInterest: null });
    expect(filterToday([], defaults).recentInterest).toBeNull();
  });

  it("combines one interest with any selected technical category", () => {
    const filters = { ...defaults, cats: ["devtools", "ai"] as Category[] };
    expect(filterToday(repos, filters).matches).toEqual([game, video]);
    expect(filterToday(repos, { ...filters, interest: "game" }).matches).toEqual([game]);
    expect(filterToday(repos, { ...filters, interest: "video", q: " FRAMES " }).matches).toEqual([video]);
    expect(filterToday(repos, { ...filters, interest: "music" }).matches).toEqual([]);
  });

  it("offers earlier matches only when the interest alone has zero current results", () => {
    const filters = { ...defaults, interest: "game" as const };
    expect(filterToday(repos, filters).recentInterest).toBeNull();
    expect(filterToday([video], filters)).toEqual({ matches: [], filtersOn: true, recentInterest: "game" });
    for (const extra of [{ cats: ["security" as const] }, { q: "frames" }, { lang: "Rust" }, { onlyNew: true }, { onlyRule: true }]) {
      expect(filterToday(repos, { ...filters, ...extra })).toEqual({ matches: [], filtersOn: true, recentInterest: null });
    }
  });
});

function day(date: string, projects: FeedRepo[], origin: FeedHistoryDay["origin"] = "live"): FeedHistoryDay {
  return {
    date, collectedAt: `${date}T06:00:00Z`, origin, repoCount: projects.length,
    previousDate: null, spanHours: null, spansMultipleDays: false, missingDates: [], newCount: null,
    top: projects.map((r) => ({ ...r, netStarGrowth: null, appearance: "unknown" })),
  };
}

describe("earlier matches", () => {
  const latest = "2026-12-30";
  const clip = project("Org/Clip", ["video", "ai"]);
  const earlier = day("2026-12-28", [clip]);

  it("excludes current, future, other-origin and unrelated results, keeping newest casing and date only", () => {
    const days = [
      day("2026-12-31", [project("org/future", ["video"])]),
      day(latest, [project("org/current", ["video"])]),
      day("2026-12-29", [project("org/sample", ["video"])], "fixture"),
      earlier,
      day("2026-12-26", [project("org/clip", ["video"]), project("org/other", ["game"])]),
    ];
    expect(recentMatches(days, "video", latest, "live")).toEqual([
      { fullName: "Org/Clip", language: "TypeScript", date: earlier.date, collectedAt: earlier.collectedAt },
    ]);
  });

  it("distinguishes missing history from snapshots without matches", () => {
    expect(recentMatches([], "music", latest, "live")).toBeNull();
    expect(recentMatches([earlier], "video", latest, "fixture")).toBeNull();
    expect(recentMatches([earlier], "music", latest, "live")).toEqual([]);
  });

  it("caps the list at eight unique projects, keeping feed order and null languages", () => {
    const clips = Array.from({ length: 10 }, (_, i) => project(`org/clip-${i}`, ["video"]));
    const results = recentMatches([earlier, day("2026-12-27", [clip, ...clips.map((r) => ({ ...r, language: null }))])], "video", latest, "live");
    expect(results).toHaveLength(8);
    expect(results?.at(-1)).toMatchObject({ fullName: "org/clip-6", language: null });
  });
});
