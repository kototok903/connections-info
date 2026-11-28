import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  difficultyLabel,
  formatPercent,
} from "@/features/connections/stats-api";
import { cacheHeaderFor, GET, parseNytStats } from "#api/stats.js";

const nytStats: unknown = JSON.parse(
  readFileSync(
    join(process.cwd(), "test/fixtures/nyt-stats-2026-11-26.json"),
    "utf8"
  )
);

describe("Connections statistics", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("summarizes the NYT statistics file", () => {
    const stats = parseNytStats(nytStats, "2026-11-26", "2026-11-28");

    expect(stats.date).toBe("2026-11-26");
    expect(stats.games).toBe(1_000_000);
    expect(stats.isLive).toBe(false);
    expect(formatPercent(stats.winRate)).toBe("72%");
    expect(formatPercent(stats.wrongGuessRate)).toBe("37%");
    expect(formatPercent(stats.oneAwayRate)).toBe("19%");
    expect(stats.mistakes.map(formatPercent)).toEqual([
      "26%",
      "20%",
      "16%",
      "11%",
      "28%",
    ]);
    expect(stats.categories).toEqual([
      { color: "yellow", difficulty: 60, first: 0.208308, last: 0.039709 },
      { color: "green", difficulty: 9, first: 0.329596, last: 0.026217 },
      { color: "blue", difficulty: 60, first: 0.011589, last: 0.582281 },
      { color: "purple", difficulty: 47, first: 0.173455, last: 0.074742 },
    ]);
  });

  it("marks today and later as live", () => {
    expect(parseNytStats(nytStats, "2026-11-28", "2026-11-28").isLive).toBe(
      true
    );
    expect(parseNytStats(nytStats, "2026-11-29", "2026-11-28").isLive).toBe(
      true
    );
  });

  it("tolerates missing and null fields", () => {
    const stats = parseNytStats(
      { complete: 10, success: 4, firstColor: { "0": null } },
      "2026-11-26",
      "2026-11-28"
    );

    expect(stats.winRate).toBe(0.4);
    expect(stats.wrongGuessRate).toBe(0);
    expect(stats.categories[0]).toEqual({
      color: "yellow",
      difficulty: null,
      first: 0,
      last: 0,
    });
  });

  it("rejects a file without any games", () => {
    expect(() => parseNytStats({ complete: 0 }, "2026-11-26")).toThrow(
      "No statistics for 2026-11-26."
    );
  });

  it("caches finished days much longer than live days", () => {
    expect(cacheHeaderFor("2026-11-27", "2026-11-28")).toContain(
      "s-maxage=2592000"
    );
    expect(cacheHeaderFor("2026-11-28", "2026-11-28")).toContain(
      "s-maxage=600"
    );
  });

  it("returns 404 before statistics were published", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(
      new Request("http://localhost/api/stats?date=2024-06-14")
    );

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 404 when NYT has no file for the date", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(new Response("<!DOCTYPE html>", { status: 404 }))
    );

    const response = await GET(
      new Request("http://localhost/api/stats?date=2024-07-01")
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("labels difficulty percentiles", () => {
    expect(difficultyLabel(9)).toBe("Much easier");
    expect(difficultyLabel(20)).toBe("Much easier");
    expect(difficultyLabel(21)).toBe("Easier");
    expect(difficultyLabel(47)).toBe("Typical");
    expect(difficultyLabel(60)).toBe("Typical");
    expect(difficultyLabel(75)).toBe("Harder");
    expect(difficultyLabel(81)).toBe("Much harder");
  });
});
