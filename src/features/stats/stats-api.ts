import { CONNECTION_COLORS, type ConnectionsStats } from "#shared/types.js";
import { isRecord } from "#shared/utils.js";

const STATS_API_SCHEMA_VERSION = "1";

export async function loadConnectionsStats(
  date: string,
  signal?: AbortSignal
): Promise<ConnectionsStats> {
  const url = new URL("/api/stats", window.location.origin);
  url.searchParams.set("date", date);
  url.searchParams.set("schema", STATS_API_SCHEMA_VERSION);

  const response = await fetch(url, { signal });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    const message =
      isRecord(data) && typeof data.error === "string"
        ? data.error
        : "Failed to load statistics.";
    throw new Error(message);
  }

  if (!isConnectionsStats(data)) {
    throw new Error("The statistics response was not in the expected format.");
  }

  return data;
}

export type DifficultyLabel =
  "Much easier" | "Easier" | "Typical" | "Harder" | "Much harder";

export function difficultyLabel(percentile: number): DifficultyLabel {
  if (percentile <= 20) return "Much easier";
  if (percentile <= 40) return "Easier";
  if (percentile <= 60) return "Typical";
  if (percentile <= 80) return "Harder";
  return "Much harder";
}

export function formatPercent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

async function readJsonResponse(response: Response): Promise<unknown> {
  const text = await response.text();

  try {
    return JSON.parse(text) as unknown;
  } catch {
    const preview = text.trim().slice(0, 160) || response.statusText;
    throw new Error(`Statistics API returned ${response.status}: ${preview}`);
  }
}

function isShare(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isConnectionsStats(value: unknown): value is ConnectionsStats {
  return (
    isRecord(value) &&
    typeof value.date === "string" &&
    typeof value.games === "number" &&
    typeof value.isLive === "boolean" &&
    isShare(value.winRate) &&
    isShare(value.wrongGuessRate) &&
    isShare(value.oneAwayRate) &&
    Array.isArray(value.mistakes) &&
    value.mistakes.length === 5 &&
    value.mistakes.every(isShare) &&
    Array.isArray(value.categories) &&
    value.categories.length === CONNECTION_COLORS.length &&
    value.categories.every(
      (category, index) =>
        isRecord(category) &&
        category.color === CONNECTION_COLORS[index] &&
        (category.difficulty === null || isShare(category.difficulty)) &&
        isShare(category.first) &&
        isShare(category.last)
    )
  );
}
