export const CONNECTION_COLORS = ["yellow", "green", "blue", "purple"] as const;

export type ConnectionColor = (typeof CONNECTION_COLORS)[number];

export type ConnectionsWord = {
  position: number;
  word: string;
};

export type ConnectionsCategory = {
  color: ConnectionColor;
  title: string;
  words: ConnectionsWord[];
};

export type ConnectionsPuzzle = {
  categories: ConnectionsCategory[];
  date: string;
  editor: string | null;
  id: number | null;
};

export type ConnectionsHint = {
  color: ConnectionColor;
  text: string;
};

export type ConnectionsHints = {
  companionUrl: string;
  date: string;
  hints: ConnectionsHint[];
  mashableUrl: string;
};

export const LINK_SOURCE_IDS = [
  "google",
  "google-no-ai",
  "google-meaning",
  "duckduckgo",
  "duckduckgo-no-ai",
  "duckduckgo-meaning",
  "dictionary-mw",
  "dictionary-cambridge",
  "dictionary-dictcom",
  "dictionary-urban",
  "thesaurus",
  "wikipedia",
  "wiktionary",
  "rhymezone",
  "translate-ru",
  "translate-uk",
] as const;

export type LinkSourceId = (typeof LINK_SOURCE_IDS)[number];

export type WordLink = {
  sourceId: LinkSourceId;
  label: string;
  href: string;
};

export type ConnectionsCategoryStats = {
  color: ConnectionColor;
  /** Percentile vs. other days' groups of the same color; higher is harder. */
  difficulty: number | null;
  /** Share of games that solved this group first. */
  first: number;
  /** Share of games that solved this group last. */
  last: number;
};

export type ConnectionsStats = {
  categories: ConnectionsCategoryStats[];
  date: string;
  games: number;
  isLive: boolean;
  /** Share of games by mistakes made: 0, 1, 2, 3, then lost. */
  mistakes: [number, number, number, number, number];
  oneAwayRate: number;
  winRate: number;
  wrongGuessRate: number;
};
