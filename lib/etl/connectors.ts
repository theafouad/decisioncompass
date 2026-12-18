/**
 * Database connectors for the ETL engine. Server-only.
 * Drivers load on first use, so a deployment that never connects to Oracle never loads oracledb.
 * Every pipeline query passes the read-only guard and, where the database supports it, runs inside a
 * read-only transaction with a statement timeout and a row cap.
 */
import { lookup } from "dns/promises";
import net from "net";
import path from "path";
import { isPrivate } from "../datasets/fetch-url";
import { decrypt, passwordFromEnv } from "./secrets";
import { assertReadOnly } from "./sql-guard";
import type { Connection, Row, SchemaColumn } from "./types";

export const ETL_LIMITS = {
  maxRows: Number(process.env.ETL_MAX_ROWS || 200_000),
  timeoutMs: Number(process.env.ETL_QUERY_TIMEOUT_MS || 60_000),
  connectMs: 15_000,
};

export type QueryResult = { columns: string[]; rows: Row[]; truncated: boolean };

type Driver = {
  run(sql: string, limit: number): Promise<QueryResult>;
  schema(): Promise<SchemaColumn[]>;
  close(): Promise<void>;
};

function password(c: Connection) {
  if (c.passwordEnv) return passwordFromEnv(c.passwordEnv);
  if (c.passwordEnc) return decrypt(c.passwordEnc);
  return undefined;
}

/** Databases on the internal network are common for a ministry, but cloud deployments must opt in. */
async function assertHostAllowed(host: string) {
  if (!host) throw new Error("Enter the database server address.");
  if (!/^[A-Za-z0-9.\-:\[\]_]+$/.test(host)) throw new Error("The server address has characters that are not allowed.");
  const h = host.replace(/^\[|\]$/g, "");
  const addrs = net.isIP(h)
    ? [{ address: h }]
    : await lookup(h, { all: true }).catch(() => {
        throw new Error(`Could not find the server "${h}".`);
      });
  // Cloud metadata endpoints (169.254.x.x, fe80::) are never a database, whatever the network setting.
  if (addrs.some((a) => /^169\.254\.|^fe80:|^fd00:ec2:/i.test(a.address.replace(/^::ffff:/, "")))) throw new Error("That address is not allowed.");
  if (process.env.ALLOW_PRIVATE_DB === "1" || process.env.ALLOW_PRIVATE_IMPORTS === "1") return;
  if (!addrs.length || addrs.some((a) => isPrivate(a.address)))
    throw new Error("This server is on a private network. Set ALLOW_PRIVATE_DB=1 on the app server to allow on-premise databases.");
}

/** Normalise driver values so rows serialise cleanly and dates from every database compare equal. */
function cell(v: unknown): unknown {
  if (v === null || v === undefined) return null;
  if (typeof v === "bigint") return Number(v);
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return null;
    const iso = v.toISOString();
    return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso;
  }
  if (Buffer.isBuffer(v) || v instanceof Uint8Array) return `[binary ${v.length} bytes]`;
  if (typeof v === "object") return JSON.stringify(v);
  return v;
}

function normRows(rows: Row[], limit: number): QueryResult {
  const truncated = rows.length > limit;
  const out = (truncated ? rows.slice(0, limit) : rows).map((r) => {
    const o: Row = {};
    for (const k of Object.keys(r)) o[k] = cell(r[k]);
    return o;
  });
  return { columns: rows[0] ? Object.keys(rows[0]) : [], rows: out, truncated };
}

/** Wrap a guarded query so the database itself stops after limit+1 rows. */
const capped = (q: string, limit: number) => `SELECT * FROM (\n${q}\n) dc_q LIMIT ${limit + 1}`;

const sslOpt = (c: Connection) => (c.ssl === "verify" ? { rejectUnauthorized: true } : c.ssl === "require" ? { rejectUnauthorized: false } : undefined);

async function postgres(c: Connection): Promise<Driver> {
  await assertHostAllowed(c.host ?? "");
  const pg = (await import("pg")).default;
  // Dates and timestamps stay as text (no time-zone shifts); numeric/bigint become numbers.
  const TEXT = new Set([1082, 1083, 1114, 1184, 1266]);
  const NUM = new Set([20, 1700]);
  const client = new pg.Client({
    host: c.host,
    port: c.port || 5432,
    database: c.database,
    user: c.user,
    password: password(c),
    ssl: sslOpt(c),
    connectionTimeoutMillis: ETL_LIMITS.connectMs,
    statement_timeout: ETL_LIMITS.timeoutMs,
    application_name: "decisioncompass-etl",
    types: {
      getTypeParser: ((oid: number, fmt?: "text" | "binary") =>
        TEXT.has(oid) ? (v: string) => v : NUM.has(oid) ? (v: string) => Number(v) : pg.types.getTypeParser(oid, fmt)) as typeof pg.types.getTypeParser,
    },
  });
  await client.connect();
  return {
    async run(sql, limit) {
      await client.query("BEGIN READ ONLY");
      try {
        const r = await client.query({ text: capped(sql, limit) });
        return normRows(r.rows, limit);
      } finally {
        await client.query("ROLLBACK").catch(() => {});
      }
    },
    async schema() {
      const r = await client.query(
        `SELECT table_schema, table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema NOT IN ('pg_catalog','information_schema') AND table_schema NOT LIKE 'pg_%'
         ORDER BY table_schema, table_name, ordinal_position LIMIT 3000`,
      );
      return r.rows.map((x) => ({ schema: x.table_schema, table: x.table_name, column: x.column_name, type: x.data_type }));
    },
    close: () => client.end(),
  };
}

async function mysql(c: Connection): Promise<Driver> {
  await assertHostAllowed(c.host ?? "");
  const m = await import("mysql2/promise");
  const conn = await m.createConnection({
    host: c.host,
    port: c.port || 3306,
    database: c.database,
    user: c.user,
    password: password(c),
    ssl: sslOpt(c),
    connectTimeout: ETL_LIMITS.connectMs,
    dateStrings: true,
    decimalNumbers: true,
    supportBigNumbers: true,
    bigNumberStrings: false,
    multipleStatements: false,
  });
  return {
    async run(sql, limit) {
      await conn.query("START TRANSACTION READ ONLY");
      try {
        const [rows] = await conn.query({ sql: capped(sql, limit), timeout: ETL_LIMITS.timeoutMs });
        return normRows(rows as Row[], limit);
      } finally {
        await conn.query("ROLLBACK").catch(() => {});
      }
    },
    async schema() {
      const [rows] = await conn.query(
        `SELECT table_schema AS s, table_name AS t, column_name AS c, data_type AS d FROM information_schema.columns
         WHERE table_schema = DATABASE() ORDER BY table_name, ordinal_position LIMIT 3000`,
      );
      return (rows as Row[]).map((x) => ({ schema: String(x.s), table: String(x.t), column: String(x.c), type: String(x.d) }));
    },
    close: () => conn.end(),
  };
}

async function mssql(c: Connection): Promise<Driver> {
  await assertHostAllowed(c.host ?? "");
  const sql = (await import("mssql")).default;
  const pool = await new sql.ConnectionPool({
    server: c.host!,
    port: c.port || 1433,
    database: c.database,
    user: c.user,
    password: password(c),
    connectionTimeout: ETL_LIMITS.connectMs,
    requestTimeout: ETL_LIMITS.timeoutMs,
    options: { encrypt: c.ssl !== "off", trustServerCertificate: c.ssl !== "verify" },
    pool: { max: 1 },
  }).connect();
  return {
    async run(q, limit) {
      // SQL Server has no read-only transaction; the guard and a SELECT-only login protect the source.
      // SET ROWCOUNT caps rows without wrapping, which keeps WITH queries valid.
      const r = await pool.request().batch(`SET ROWCOUNT ${limit + 1};\n${q}\n;SET ROWCOUNT 0;`);
      return normRows((r.recordset ?? []) as Row[], limit);
    },
    async schema() {
      const r = await pool.request().query(
        `SELECT TOP 3000 TABLE_SCHEMA s, TABLE_NAME t, COLUMN_NAME c, DATA_TYPE d FROM INFORMATION_SCHEMA.COLUMNS ORDER BY TABLE_SCHEMA, TABLE_NAME, ORDINAL_POSITION`,
      );
      return (r.recordset as Row[]).map((x) => ({ schema: String(x.s), table: String(x.t), column: String(x.c), type: String(x.d) }));
    },
    close: () => pool.close(),
  };
}

async function oracle(c: Connection): Promise<Driver> {
  await assertHostAllowed(c.host ?? "");
  const ora = (await import("oracledb")).default;
  // Thin mode: pure JavaScript, no Oracle Client libraries needed.
  const conn = await ora.getConnection({
    user: c.user,
    password: password(c),
    connectString: `${c.host}:${c.port || 1521}/${c.database}`,
    connectTimeout: ETL_LIMITS.connectMs / 1000,
  });
  conn.callTimeout = ETL_LIMITS.timeoutMs;
  return {
    async run(q, limit) {
      await conn.execute("SET TRANSACTION READ ONLY");
      try {
        const r = await conn.execute(`SELECT * FROM (\n${q}\n) FETCH FIRST ${limit + 1} ROWS ONLY`, [], { outFormat: ora.OUT_FORMAT_OBJECT });
        return normRows((r.rows ?? []) as Row[], limit);
      } finally {
        await conn.rollback().catch(() => {});
      }
    },
    async schema() {
      const r = await conn.execute(
        `SELECT table_name t, column_name c, data_type d FROM user_tab_columns ORDER BY table_name, column_id FETCH FIRST 3000 ROWS ONLY`,
        [],
        { outFormat: ora.OUT_FORMAT_OBJECT },
      );
      return ((r.rows ?? []) as Row[]).map((x) => ({ table: String(x.T), column: String(x.C), type: String(x.D) }));
    },
    close: () => conn.close(),
  };
}

async function sqlite(c: Connection): Promise<Driver> {
  const dir = process.env.IMPORT_DIR ? path.resolve(/*turbopackIgnore: true*/ process.env.IMPORT_DIR) : null;
  if (!dir) throw new Error("SQLite files are read from IMPORT_DIR. Set IMPORT_DIR to a folder on the server.");
  const full = path.resolve(dir, c.file ?? "");
  if (!full.startsWith(dir + path.sep)) throw new Error("That file is outside IMPORT_DIR.");
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(full, { readOnly: true });
  return {
    async run(q, limit) {
      return normRows(db.prepare(capped(q, limit)).all() as Row[], limit);
    },
    async schema() {
      const rows = db
        .prepare(
          `SELECT m.name AS t, p.name AS c, p.type AS d FROM sqlite_master m JOIN pragma_table_info(m.name) p
           WHERE m.type IN ('table','view') AND m.name NOT LIKE 'sqlite_%' ORDER BY m.name, p.cid LIMIT 3000`,
        )
        .all() as Row[];
      return rows.map((x) => ({ table: String(x.t), column: String(x.c), type: String(x.d || "any") }));
    },
    async close() {
      db.close();
    },
  };
}

const OPEN: Record<Connection["kind"], (c: Connection) => Promise<Driver>> = { postgres, mysql, mssql, oracle, sqlite };

/** Open a connection, run fn, always close. Driver errors come back as plain messages without the password. */
export async function withDriver<T>(c: Connection, fn: (d: Driver) => Promise<T>): Promise<T> {
  let d: Driver | null = null;
  try {
    d = await OPEN[c.kind](c);
    return await fn(d);
  } catch (e) {
    throw new Error(friendly(e, c));
  } finally {
    await d?.close().catch(() => {});
  }
}

function friendly(e: unknown, c: Connection): string {
  let m = e instanceof Error ? e.message : String(e);
  const pw = (() => {
    try {
      return password(c);
    } catch {
      return undefined;
    }
  })();
  if (pw) m = m.split(pw).join("•••");
  if (/ECONNREFUSED/.test(m)) return `The server refused the connection (${c.host}:${c.port ?? ""}). Check the address, port and firewall.`;
  if (/ETIMEDOUT|timeout/i.test(m) && /connect/i.test(m)) return "The database did not answer in time. Check the address and that the app server can reach it.";
  if (/ENOTFOUND|EAI_AGAIN/.test(m)) return `Could not find the server "${c.host}".`;
  return m.slice(0, 400);
}

export async function runQuery(c: Connection, sql: string, limit = ETL_LIMITS.maxRows): Promise<QueryResult> {
  const q = assertReadOnly(sql);
  const n = Math.max(1, Math.min(limit, ETL_LIMITS.maxRows));
  return withDriver(c, (d) => d.run(q, n));
}

export async function testConnection(c: Connection) {
  const t0 = Date.now();
  try {
    const probe = c.kind === "oracle" ? "SELECT 1 AS ok FROM dual" : "SELECT 1 AS ok";
    await withDriver(c, (d) => d.run(probe, 1));
    return { ok: true, ms: Date.now() - t0, message: "Connected (read-only check passed)" };
  } catch (e) {
    return { ok: false, ms: Date.now() - t0, message: e instanceof Error ? e.message : String(e) };
  }
}

export const browseSchema = (c: Connection) => withDriver(c, (d) => d.schema());
