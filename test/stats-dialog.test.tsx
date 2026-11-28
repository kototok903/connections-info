import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StatsDialog } from "@/features/connections/StatsDialog";
import type { ConnectionsStats } from "#shared/types.js";

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);

const stats: ConnectionsStats = {
  categories: [
    { color: "yellow", difficulty: 60, first: 0.21, last: 0.04 },
    { color: "green", difficulty: 9, first: 0.33, last: 0.03 },
    { color: "blue", difficulty: 60, first: 0.01, last: 0.58 },
    { color: "purple", difficulty: 47, first: 0.17, last: 0.08 },
  ],
  date: "2026-11-26",
  games: 1_000_000,
  isLive: false,
  mistakes: [0.26, 0.2, 0.16, 0.11, 0.28],
  oneAwayRate: 0.195,
  winRate: 0.72,
  wrongGuessRate: 0.37,
};

describe("StatsDialog", () => {
  beforeEach(() => {
    fetchMock.mockReset();
  });

  it("loads statistics only after opening", async () => {
    fetchMock.mockResolvedValue(Response.json(stats));

    render(<StatsDialog date="2026-11-26" />);
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Open statistics" }));

    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText("solved the puzzle")
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.objectContaining({ search: "?date=2026-11-26&schema=1" }),
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
    expect(within(dialog).getByText("72%")).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Based on 1,000,000 games/)
    ).toBeInTheDocument();
    expect(within(dialog).queryByText("Live")).not.toBeInTheDocument();
    expect(within(dialog).getByText("Much easier")).toBeInTheDocument();
    expect(within(dialog).getAllByText("Typical")).toHaveLength(3);
    expect(
      within(dialog).getByText("Data from The New York Times")
    ).toBeInTheDocument();
  });

  it("shows a live badge for days still in progress", async () => {
    fetchMock.mockResolvedValue(Response.json({ ...stats, isLive: true }));

    render(<StatsDialog date="2026-11-26" />);
    fireEvent.click(screen.getByRole("button", { name: "Open statistics" }));

    expect(await screen.findByText("Live")).toBeInTheDocument();
  });

  it("shows an error and retries", async () => {
    fetchMock
      .mockResolvedValueOnce(
        Response.json(
          { error: "No statistics for 2026-11-26." },
          { status: 404 }
        )
      )
      .mockResolvedValueOnce(Response.json(stats));

    render(<StatsDialog date="2026-11-26" />);
    fireEvent.click(screen.getByRole("button", { name: "Open statistics" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No statistics for 2026-11-26."
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("solved the puzzle")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
