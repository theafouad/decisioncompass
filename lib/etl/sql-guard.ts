/**
 * Read-only SQL guard. Pipelines may only run a single SELECT (or WITH … SELECT).
 * This is one of three layers: the drivers also open read-only transactions where the database supports it,
 * and connections should use a database user that only has SELECT rights.
 */

const FORBIDDEN = [
  "insert", "update", "delete", "merge", "upsert", "drop", "alter", "create", "truncate", "rename",
  "grant", "revoke", "deny", "exec", "execute", "call", "do", "copy", "into", "lock", "unlock", "vacuum", "analyze",
  "attach", "detach", "pragma", "set", "reset", "begin", "commit", "rollback", "savepoint", "release", "declare",
  "prepare", "deallocate", "listen", "notify", "load", "handler", "shutdown", "kill", "backup", "restore", "dbcc",
  "openrowset", "opendatasource", "openquery", "xp_cmdshell", "sp_executesql", "bulk", "outfile", "dumpfile",
  "load_file", "pg_read_file", "pg_read_binary_file", "pg_ls_dir", "pg_sleep", "pg_terminate_backend", "lo_import",
  "lo_export", "dblink", "dblink_exec", "sleep", "benchmark", "utl_http", "utl_file", "dbms_", "sys_exec", "for update",
];

/** Blank out comments, string literals and quoted identifiers so keywords inside them are ignored. */
export function stripSql(sql: string): string {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    const n = sql[i + 1];
    if (c === "-" && n === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      out += " ";
    } else if (c === "/" && n === "*") {
      const end = sql.indexOf("*/", i + 2);
      i = end < 0 ? sql.length : end + 2;
      out += " ";
    } else if (c === "'" || c === '"' || c === "`" || c === "[") {
      const close = c === "[" ? "]" : c;
      i++;
      while (i < sql.length) {
        if (sql[i] === close) {
          if (sql[i + 1] === close) i += 2;
          else break;
        } else i++;
      }
      i++;
      out += c === "'" ? "''" : "x";
    } else if (c === "$" && /[A-Za-z_$]/.test(n ?? "")) {
      // Postgres dollar quoting: $tag$ … $tag$ (or $$ … $$).
      const m = /^\$[A-Za-z_]*\$/.exec(sql.slice(i));
      if (m) {
        const end = sql.indexOf(m[0], i + m[0].length);
        i = end < 0 ? sql.length : end + m[0].length;
        out += "''";
      } else {
        out += c;
        i++;
      }
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

export function assertReadOnly(sql: string): string {
  const q = sql.trim().replace(/;\s*$/, "");
  if (!q) throw new Error("Write a SELECT query.");
  if (q.length > 20_000) throw new Error("The query is too long (20,000 characters at most).");
  const bare = stripSql(q).toLowerCase();
  if (bare.includes(";")) throw new Error("Only one statement is allowed (remove the extra ';').");
  if (!/^\s*\(?\s*(select|with)\b/.test(bare)) throw new Error("Only SELECT queries (or WITH … SELECT) are allowed. Pipelines never change the source database.");
  const words = bare.replace(/\s+/g, " ");
  for (const w of FORBIDDEN) {
    const re = w.endsWith("_") ? new RegExp(`\\b${w}`) : new RegExp(`\\b${w.replace(" ", "\\s+")}\\b`);
    if (re.test(words)) throw new Error(`The keyword "${w.toUpperCase()}" is not allowed in a read-only query.`);
  }
  return q;
}
