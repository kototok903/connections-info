import { todayInNewYork, validatePuzzleDate } from "#shared/date.js";
import { CONNECTION_COLORS, type ConnectionsStats } from "#shared/types.js";
import { isRecord } from "#shared/utils.js";

export const EARLIEST_STATS_DATE = "2024-06-15";

const NYT_STATS_ENDPOINT =
  "https://static01.nyt.com/newsgraphics/2024/connections-bot/game";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const requestedDate = url.searchParams.get("date")?.trim();
  const date = requestedDate || todayInNewYork();
  const dateError = validatePuzzleDate(date);

  if (dateError) {
    return jsonResponse({ error: dateError }, 400, "no-store");
  }

  if (date < EARLIEST_STATS_DATE) {
    return jsonResponse(
      { error: `Statistics are available from ${EARLIEST_STATS_DATE}.` },
      404,
      "no-store"
    );
  }

  try {
    const stats = await fetchConnectionsStats(date);
    return jsonResponse(stats, 200, cacheHeaderFor(date));
  } catch (error) {
    const isNotFound = error instanceof StatsNotFoundError;
    return jsonResponse(
      {
        error:
          error instanceof Error ? error.message : "Failed to load statistics.",
      },
      isNotFound ? 404 : 502,
      "no-store"
    );
  }
}

export async function fetchConnectionsStats(
  date: string
): Promise<ConnectionsStats> {
  const response = await fetch(`${NYT_STATS_ENDPOINT}/${date}-summary.json`, {
    headers: {
      Accept: "application/json",
      "User-Agent": "connections-info/0.1",
    },
    signal: AbortSignal.timeout(8_000),
  });

  if (response.status === 403 || response.status === 404) {
    throw new StatsNotFoundError(date);
  }

  if (!response.ok) {
    throw new Error(`NYT returned ${response.status} for ${date} statistics.`);
  }

  let data: unknown;
  try {
    data = (await response.json()) as unknown;
  } catch {
    throw new StatsNotFoundError(date);
  }

  return parseNytStats(data, date);
}

export function parseNytStats(
  data: unknown,
  date: string,
  today = todayInNewYork()
): ConnectionsStats {
  if (!isRecord(data)) {
    throw new Error("NYT statistics were not an object.");
  }

  const games = count(data.complete);
  if (games === 0) {
    throw new StatsNotFoundError(date);
  }

  const mistakes = record(data.mistakes);
  const found = record(data.found);
  const firstColor = record(data.firstColor);
  const lastColor = record(data.lastColor);
  const percentiles = record(data.categoryPercentiles);

  const wrongGuesses = count(data.mistakenGuessesCount);
  const correctGuesses = CONNECTION_COLORS.reduce(
    (total, _, index) => total + count(found[String(index)]),
    0
  );
  const totalGuesses = wrongGuesses + correctGuesses;
  const shareOfGames = (value: unknown) => count(value) / games;
  const shareOfGuesses = (value: unknown) =>
    totalGuesses === 0 ? 0 : count(value) / totalGuesses;

  return {
    categories: CONNECTION_COLORS.map((color, index) => {
      const difficulty = percentiles[color];
      return {
        color,
        difficulty:
          typeof difficulty === "number" && Number.isFinite(difficulty)
            ? difficulty
            : null,
        first: shareOfGames(firstColor[String(index)]),
        last: shareOfGames(lastColor[String(index)]),
      };
    }),
    date,
    games,
    isLive: date >= today,
    mistakes: [
      shareOfGames(mistakes["0"]),
      shareOfGames(mistakes["1"]),
      shareOfGames(mistakes["2"]),
      shareOfGames(mistakes["3"]),
      shareOfGames(mistakes["4"]),
    ],
    oneAwayRate: shareOfGuesses(data.oneAwayGuessesCount),
    winRate: shareOfGames(data.success),
    wrongGuessRate: shareOfGuesses(wrongGuesses),
  };
}

export function cacheHeaderFor(date: string, today = todayInNewYork()): string {
  // NYT stops updating a day's file shortly before midnight Eastern Time.
  if (date < today) {
    return "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800";
  }

  // Live days update roughly hourly upstream.
  return "public, max-age=60, s-maxage=600, stale-while-revalidate=3600";
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : 0;
}

function record(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

class StatsNotFoundError extends Error {
  constructor(date: string) {
    super(`No statistics for ${date}.`);
    this.name = "StatsNotFoundError";
  }
}

function jsonResponse(body: unknown, status: number, cache: string): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": cache,
      "Vercel-CDN-Cache-Control": cache,
    },
  });
}
