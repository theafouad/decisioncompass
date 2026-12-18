/** ETL types shared by the server (connectors, engine) and the client (data platform page). */

export type DbKind = "postgres" | "mysql" | "mssql" | "oracle" | "sqlite";

export const DB_KINDS: { kind: DbKind; label: string; port?: number; note: { ar: string; en: string } }[] = [
  { kind: "postgres", label: "PostgreSQL", port: 5432, note: { ar: "يشمل Supabase وAmazon RDS وAzure", en: "Also Supabase, Amazon RDS, Azure" } },
  { kind: "mysql", label: "MySQL / MariaDB", port: 3306, note: { ar: "يشمل MariaDB وAurora", en: "Also MariaDB, Aurora" } },
  { kind: "mssql", label: "SQL Server", port: 1433, note: { ar: "Microsoft SQL Server وAzure SQL", en: "Microsoft SQL Server, Azure SQL" } },
  { kind: "oracle", label: "Oracle", port: 1521, note: { ar: "Oracle 12c أو أحدث", en: "Oracle 12c or later" } },
  { kind: "sqlite", label: "SQLite", note: { ar: "ملف على الخادم داخل IMPORT_DIR", en: "A file on the server inside IMPORT_DIR" } },
];

export type SslMode = "off" | "require" | "verify";

/** A saved database connection. The password is stored encrypted (or as the name of a server env var). */
export type Connection = {
  id: string;
  name: string;
  kind: DbKind;
  host?: string;
  port?: number;
  database?: string;
  user?: string;
  ssl?: SslMode;
  /** sqlite: path relative to IMPORT_DIR. */
  file?: string;
  /** AES-256-GCM, base64 "iv.tag.data". Never sent to the browser. */
  passwordEnc?: string;
  /** Alternative to a stored password: read it from this server environment variable. */
  passwordEnv?: string;
  createdAt: string;
  updatedAt: string;
  lastTest?: { ok: boolean; at: string; ms: number; message: string };
};

/** What the browser sees. */
export type PublicConnection = Omit<Connection, "passwordEnc"> & { hasPassword: boolean };

export type JoinType = "inner" | "left" | "full";
export type KeyMatch = "exact" | "day" | "month" | "year";

export type ExtractStep = {
  /** Short name used to prefix clashing columns, e.g. "rev". */
  alias: string;
  connectionId: string;
  query: string;
  /** For every source after the first: how it joins the rows so far. */
  join?: { type: JoinType; leftKey: string; rightKey: string; match?: KeyMatch };
};

export type Transform =
  | { op: "select"; columns: { from: string; as?: string }[] }
  | { op: "filter"; column: string; cmp: "=" | "!=" | ">" | ">=" | "<" | "<=" | "contains" | "notEmpty"; value?: string }
  | { op: "derive"; as: string; a: string; fn: "+" | "-" | "*" | "/"; b: string }
  | { op: "cast"; column: string; to: "number" | "date" | "text" }
  | { op: "aggregate"; dateColumn?: string; period?: "day" | "month" | "quarter" | "year"; groupBy?: string[]; measures: { column: string; fn: "sum" | "avg" | "min" | "max" | "count"; as?: string }[] }
  | { op: "sort"; column: string; dir: "asc" | "desc" };

export type Pipeline = {
  id: string;
  name: string;
  description?: string;
  sources: ExtractStep[];
  transforms: Transform[];
  load: { datasetId?: string; datasetName: string; refreshEveryMin: number };
  createdAt: string;
  updatedAt: string;
  lastRun?: { id: string; status: RunStatus; at: string; rows: number };
};

export type RunStatus = "ok" | "error";

export type RunStep = { label: string; rows: number; ms: number; columns?: number };

export type Run = {
  id: string;
  pipelineId: string;
  pipelineName: string;
  trigger: "manual" | "schedule" | "preview";
  status: RunStatus;
  startedAt: string;
  finishedAt: string;
  ms: number;
  rows: number;
  steps: RunStep[];
  datasetId?: string;
  error?: string;
};

export type Row = Record<string, unknown>;
export type SchemaColumn = { schema?: string; table: string; column: string; type: string };
