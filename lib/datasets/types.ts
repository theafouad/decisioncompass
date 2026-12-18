/** Dataset types shared by the server (import, storage) and the client (data + analytics tabs). */
import type { L } from "../i18n";

export type Format = "csv" | "tsv" | "json" | "ndjson";
export type SourceKind = "upload" | "url" | "file" | "fred" | "worldbank" | "etl";

export type DatasetSource = {
  kind: SourceKind;
  /** url: the address as entered; file: path relative to IMPORT_DIR; fred/worldbank: the series code; etl: the pipeline id. */
  ref?: string;
  country?: string;
  format?: Format;
  fileName?: string;
};

export type ColumnType = "date" | "number" | "text";
export type Column = {
  name: string;
  type: ColumnType;
  filled: number;
  /** Numeric columns only (streaming Welford statistics over every row). */
  stats?: { min: number; max: number; mean: number; std: number };
};

/** One point per date: the mean, sum and count of every row that fell on that date. */
export type SeriesPoint = { date: string; mean: number; sum: number; n: number };
export type DataSeries = { key: string; name: string; column: string; group?: string; points: SeriesPoint[] };

export type DatasetMeta = {
  id: string;
  name: string;
  description?: string;
  category?: "global" | "local" | "custom";
  source: DatasetSource;
  status: "ready" | "error";
  error?: string;
  columns: Column[];
  dateColumn?: string;
  groupColumn?: string;
  rowCount: number;
  truncated: boolean;
  bytes: number;
  seriesCount: number;
  firstDate?: string;
  lastDate?: string;
  createdAt: string;
  refreshedAt: string;
  /** Re-import automatically every N minutes (0 or missing = never). */
  refreshEveryMin?: number;
};

export type Dataset = DatasetMeta & { series: DataSeries[]; preview: Record<string, string>[] };

export type CatalogItem = {
  id: string;
  kind: "fred" | "worldbank";
  ref: string;
  country?: string;
  name: L;
  description: L;
  category: "global" | "local";
  refreshEveryMin: number;
  starter?: boolean;
};
