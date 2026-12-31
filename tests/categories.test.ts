import { describe, expect, it } from "vitest";
import { categorise } from "../collector/src/categorise.js";
import { loadConfigs } from "../collector/src/config.js";
import { buildFeed } from "../collector/src/feed.js";
import { writeSnapshot } from "../collector/src/store.js";
import { collectorConfig, notificationConfig, repo, snap, tmpPaths } from "./helpers.js";

const { categories } = await loadConfigs();
const tags = (description: string | null, topics?: string[], fullName = "org/project", language: string | null = null) =>
  categorise({ fullName, description, language, topics }, categories);

describe("creative category rules", () => {
  it.each([
    ["game", ["Arcade games", "Godot", "game-engine", "gaming", "sprite_sheet", "unity3d", "Minecraft", "Phaser", "2D platformer"]],
    ["video", [
      "video_EDITOR", "text-to-video", "video rendering", "screen recorder", "motion graphics", "video clipping", "dubbing", "auto captions",
      "video production", "video restoration", "filmmaking", "YouTube Shorts creation", "OBS Studio", "AI clipping", "auto subtitles", "Kdenlive", "DaVinci Resolve",
    ]],
    ["music", [
      "Music streaming", "AI song generator", "DJ", "piano", "MIDI", "DAW", "VST3", "MusicXML", "music discovery", "music player",
      "Rekordbox", "Mixxx", "beatmatching", "lyrics", "drum machine", "stem separation", "audio plugins", "Ableton",
    ]],
  ] as const)("matches %s terms independently", (category, examples) => {
    for (const example of examples) expect(tags(example), example).toContain(category);
  });

  it("keeps overlapping technical and creative tags from distinct fields", () => {
    expect(tags(null, ["Unity"])).toEqual(["game"]);
    expect(tags("AI for games", ["ViDeO-GeNeration"], "team/midi_tools", "TypeScript"))
      .toEqual(["ai", "game", "video", "music", "webdev"]);
  });

  it("excludes owners and phrases that straddle fields or topics", () => {
    // Unlike the new interests, the original technical rules still include the owner.
    expect(tags(null, [], "game-music-video-editor/tool")).toEqual(["devtools"]);
    expect(tags("editing video", ["generation", "screen", "recorder"], "ai/video")).toEqual(["ai"]);
  });

  it.each([
    "Unity Catalog is a game-changer for data", "game_changing results", "endgame and gamely", "amusic midis DJeep",
    "video player and viewer", "download videos", "video analysis", "search social videos", "AI video downloader", "video streaming", "YouTube Shorts viewer",
    "speech synthesizer for streaming audio", "AI voice cloning and speech generation", "audio streaming server",
  ])("does not classify %s as creative", (description) => {
    expect(tags(description).filter((c) => ["game", "video", "music"].includes(c))).toEqual([]);
  });

  it("preserves fallback and weak language matching with missing metadata", () => {
    expect(tags(null)).toEqual(["other"]);
    expect(tags(null, [], "team/tool", "CSS")).toEqual(["webdev"]);
    expect(tags("React", [], "team/tool", "JavaScript")).toEqual(["webdev"]);
    expect(tags(null, ["unity-catalog"], "org/game-changer")).toEqual(["other"]);
  });

  it("applies the same rules to latest and older snapshots without expanding digest eligibility", async () => {
    const paths = await tmpPaths();
    const projects = [
      repo("a/sprite", { description: "2D game art", language: null }),
      repo("b/frames", { description: "AI video editor", language: null }),
      repo("c/player", { description: "Multiroom music", language: null }),
    ];
    for (const date of ["2026-12-29", "2026-12-30"]) await writeSnapshot(paths, snap(date, projects));
    const built = await buildFeed({ paths, collector: collectorConfig, notifications: notificationConfig, categories });
    const expected = [["game"], ["ai", "devtools", "video"], ["music"]];
    expect(built?.latest.repos.map((r) => r.categories)).toEqual(expected);
    expect(built?.latest.repos.map((r) => r.digestPick)).toEqual([false, true, false]);
    expect(built?.history.days.map((d) => d.top.map((r) => r.categories))).toEqual([expected, expected]);
  });
});
