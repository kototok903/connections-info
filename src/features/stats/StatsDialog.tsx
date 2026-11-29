import { ChartColumnIcon, RotateCwIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import {
  difficultyLabel,
  formatPercent,
  loadConnectionsStats,
} from "@/features/stats/stats-api";
import { CATEGORY_BACKGROUND_CLASSES } from "@/lib/category-colors";
import { cn } from "@/lib/utils";
import { formatDate } from "#shared/date.js";
import type { ConnectionsStats } from "#shared/types.js";

type StatsDialogProps = {
  date: string;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  triggerClassName?: string;
};

type RequestState =
  | { status: "idle"; data: null; error: null }
  | { status: "loading"; data: null; error: null }
  | { status: "success"; data: ConnectionsStats; error: null }
  | { status: "error"; data: null; error: string };

const MISTAKE_LABELS = ["0", "1", "2", "3", "Lost"] as const;

export function StatsDialog({
  date,
  onOpenChange,
  open: controlledOpen,
  triggerClassName,
}: StatsDialogProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [request, setRequest] = useState<RequestState>({
    status: "idle",
    data: null,
    error: null,
  });
  const open = controlledOpen ?? uncontrolledOpen;

  function handleOpenChange(nextOpen: boolean) {
    setUncontrolledOpen(nextOpen);
    onOpenChange?.(nextOpen);
  }

  useEffect(() => {
    if (!open) {
      return;
    }

    const controller = new AbortController();
    let active = true;
    setRequest({ status: "loading", data: null, error: null });

    void loadConnectionsStats(date, controller.signal)
      .then((data) => {
        if (active) {
          setRequest({ status: "success", data, error: null });
        }
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) {
          return;
        }

        setRequest({
          status: "error",
          data: null,
          error:
            error instanceof Error
              ? error.message
              : "Failed to load statistics.",
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt, date, open]);

  const stats = request.status === "success" ? request.data : null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            size="icon"
            aria-label="Open statistics"
            className={triggerClassName}
          />
        }
      >
        <ChartColumnIcon />
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100svh-2rem)] grid-rows-[auto_minmax(0,1fr)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Statistics</DialogTitle>
          <DialogDescription render={<div />}>
            <span className="block">{formatDate(date)}</span>
            {stats ? (
              <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                Based on {stats.games.toLocaleString("en-US")} games
                {stats.isLive ? <LiveBadge /> : null}
              </span>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-4 min-h-0 overflow-y-auto px-4">
          {request.status === "loading" || request.status === "idle" ? (
            <p role="status" className="text-sm text-muted-foreground">
              Loading statistics...
            </p>
          ) : null}

          {request.status === "error" ? (
            <div className="flex flex-col items-start gap-3">
              <p role="alert" className="text-sm text-destructive">
                {request.error}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAttempt((value) => value + 1)}
              >
                <RotateCwIcon data-icon="inline-start" />
                Try again
              </Button>
            </div>
          ) : null}

          {stats ? <StatsContent stats={stats} /> : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LiveBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-px text-xs font-medium text-foreground">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
      Live
    </span>
  );
}

function StatsContent({ stats }: { stats: ConnectionsStats }) {
  const headline = [
    { value: stats.winRate, label: "solved the puzzle" },
    { value: stats.wrongGuessRate, label: "of guesses were wrong" },
    { value: stats.oneAwayRate, label: "of guesses were one away" },
  ];
  const maxMistakes = Math.max(...stats.mistakes);
  const topFirst = indexOfMax(stats.categories.map(({ first }) => first));
  const topLast = indexOfMax(stats.categories.map(({ last }) => last));

  return (
    <div className="flex flex-col gap-4">
      <dl className="flex flex-col divide-y px-2">
        {headline.map(({ value, label }) => (
          <div
            key={label}
            className="grid grid-cols-[3.5rem_1fr] items-baseline gap-1.5 py-1.5 first:pt-0 last:pb-0"
          >
            <dd className="text-lg font-semibold tracking-tight tabular-nums">
              {formatPercent(value)}
            </dd>
            <dt className="text-sm text-muted-foreground">{label}</dt>
          </div>
        ))}
      </dl>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Mistakes</h3>
        <dl className="grid grid-cols-[3.25rem_1fr] items-center gap-x-2 gap-y-1.5 px-2 text-sm">
          {stats.mistakes.map((share, index) => {
            const isLost = index === MISTAKE_LABELS.length - 1;
            return (
              <div key={MISTAKE_LABELS[index]} className="contents">
                <dt className="text-muted-foreground tabular-nums">
                  {MISTAKE_LABELS[index]}
                </dt>
                <dd
                  className={cn(
                    "flex h-5 min-w-9 items-center justify-end rounded-sm pr-1.5 text-xs font-semibold tabular-nums",
                    isLost
                      ? "bg-tile text-foreground"
                      : "bg-foreground text-background"
                  )}
                  style={{
                    width: `${maxMistakes > 0 ? (share / maxMistakes) * 100 : 0}%`,
                  }}
                >
                  {formatPercent(share)}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Categories</h3>
        <div className="flex flex-col gap-2 px-2">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="w-6 pb-1.5 font-normal">
                  <span className="sr-only">Color</span>
                </th>
                <th className="pb-1.5 text-left font-normal">
                  Difficulty (vs. % of days)
                </th>
                <th className="pb-1.5 text-right font-normal">First</th>
                <th className="pb-1.5 pl-3 text-right font-normal">Last</th>
              </tr>
            </thead>
            <tbody>
              {stats.categories.map((category, index) => (
                <tr key={category.color} className="border-t">
                  <td className="py-1.5">
                    <span
                      className={cn(
                        "block size-3.5 rounded-sm",
                        CATEGORY_BACKGROUND_CLASSES[category.color]
                      )}
                    />
                    <span className="sr-only capitalize">{category.color}</span>
                  </td>
                  <td className="py-1.5">
                    {category.difficulty === null ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <span className="w-8 text-right font-semibold tabular-nums">
                          {Math.round(category.difficulty)}%
                        </span>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs whitespace-nowrap">
                          {difficultyLabel(category.difficulty)}
                        </span>
                      </span>
                    )}
                  </td>
                  <td
                    className={cn(
                      "py-1.5 text-right tabular-nums",
                      index === topFirst && "font-semibold"
                    )}
                  >
                    {formatPercent(category.first)}
                  </td>
                  <td
                    className={cn(
                      "py-1.5 pl-3 text-right tabular-nums",
                      index === topLast && "font-semibold"
                    )}
                  >
                    {formatPercent(category.last)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">
            Difficulty = harder than this % of other days&apos; groups of the
            same color. First / Last = players who solved it first or last.
          </p>
        </div>
      </section>

      <Separator />

      <p className="text-sm text-muted-foreground">
        Data from The New York Times
      </p>
    </div>
  );
}

function indexOfMax(values: number[]): number {
  return values.reduce(
    (best, value, index) => (value > values[best] ? index : best),
    0
  );
}
