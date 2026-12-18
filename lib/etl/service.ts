/** Validation and persistence for ETL connections and pipelines. Server-only. */
import { deleteDoc, getDoc, listDocs, newId, putDoc } from "./docstore";
import { encrypt, validEnvName } from "./secrets";
import { validatePipeline } from "./engine";
import { DB_KINDS, type Connection, type Pipeline, type PublicConnection, type Transform } from "./types";

export function toPublic(c: Connection): PublicConnection {
  const { passwordEnc, ...rest } = c;
  return { ...rest, hasPassword: !!passwordEnc || !!c.passwordEnv };
}

export type ConnectionInput = Partial<Omit<Connection, "passwordEnc" | "createdAt" | "updatedAt" | "lastTest">> & { password?: string };

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);

export function buildConnection(input: ConnectionInput, prev?: Connection | null): Connection {
  const kind = input.kind ?? prev?.kind;
  if (!kind || !DB_KINDS.some((k) => k.kind === kind)) throw new Error("Choose the database type.");
  const now = new Date().toISOString();
  const c: Connection = {
    id: prev?.id ?? newId("db"),
    name: str(input.name, 80) || prev?.name || "",
    kind,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
    lastTest: prev?.lastTest,
  };
  if (!c.name) throw new Error("Give the connection a name.");
  if (kind === "sqlite") {
    c.file = str(input.file, 300) ?? prev?.file;
    if (!c.file) throw new Error("Enter the SQLite file path (relative to IMPORT_DIR).");
    return c;
  }
  c.host = str(input.host) ?? prev?.host;
  c.port = input.port ? Number(input.port) : prev?.port;
  c.database = str(input.database) ?? prev?.database;
  c.user = str(input.user, 120) ?? prev?.user;
  c.ssl = (["off", "require", "verify"] as const).find((s) => s === input.ssl) ?? prev?.ssl ?? "require";
  if (!c.host) throw new Error("Enter the server address.");
  if (c.port !== undefined && (!Number.isInteger(c.port) || c.port < 1 || c.port > 65535)) throw new Error("The port must be a number from 1 to 65535.");
  if (!c.user) throw new Error("Enter the database user (a read-only user is best).");
  if (!c.database && kind !== "mysql") throw new Error(kind === "oracle" ? "Enter the service name." : "Enter the database name.");
  const env = str(input.passwordEnv, 64);
  if (env) {
    if (!validEnvName(env)) throw new Error("Use an environment variable name such as DB_TREASURY_PASSWORD.");
    c.passwordEnv = env;
  } else if (input.password) {
    c.passwordEnc = encrypt(input.password);
  } else {
    // Editing without a new password keeps the saved one.
    c.passwordEnc = prev?.passwordEnc;
    c.passwordEnv = prev?.passwordEnv;
  }
  return c;
}

export const listConnections = async () => (await listDocs<Connection>("etl_connections")).map(toPublic).sort((a, b) => a.name.localeCompare(b.name));
export const getConnection = (id: string) => getDoc<Connection>("etl_connections", id);
export const saveConnection = (c: Connection) => putDoc("etl_connections", c);

export async function deleteConnection(id: string) {
  const used = (await listDocs<Pipeline>("etl_pipelines")).filter((p) => p.sources.some((s) => s.connectionId === id));
  if (used.length) throw new Error(`This connection is used by: ${used.map((p) => p.name).join(", ")}. Remove it from those pipelines first.`);
  await deleteDoc("etl_connections", id);
}

const OPS = new Set<Transform["op"]>(["select", "filter", "derive", "cast", "aggregate", "sort"]);

export function buildPipeline(input: Partial<Pipeline>, prev?: Pipeline | null): Pipeline {
  const now = new Date().toISOString();
  const p: Pipeline = {
    id: prev?.id ?? newId("etl"),
    name: str(input.name, 100) ?? prev?.name ?? "",
    description: str(input.description, 400) ?? prev?.description,
    sources: (input.sources ?? prev?.sources ?? []).map((s, i) => ({
      alias: String(s.alias ?? "").trim().toLowerCase(),
      connectionId: String(s.connectionId ?? ""),
      query: String(s.query ?? "").slice(0, 20_000),
      join:
        i === 0 || !s.join
          ? undefined
          : {
              type: (["inner", "left", "full"] as const).find((t) => t === s.join!.type) ?? "left",
              leftKey: String(s.join.leftKey ?? "").trim(),
              rightKey: String(s.join.rightKey ?? "").trim(),
              match: (["exact", "day", "month", "year"] as const).find((m) => m === s.join!.match) ?? "exact",
            },
    })),
    transforms: (input.transforms ?? prev?.transforms ?? []).filter((t) => t && OPS.has(t.op)),
    load: {
      datasetId: prev?.load.datasetId,
      datasetName: str(input.load?.datasetName, 100) || prev?.load.datasetName || str(input.name, 100) || "",
      refreshEveryMin: Math.max(0, Math.min(10_080, Math.round(Number(input.load?.refreshEveryMin ?? prev?.load.refreshEveryMin ?? 0)) || 0)),
    },
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
    lastRun: prev?.lastRun,
  };
  validatePipeline(p);
  return p;
}

export async function savePipeline(p: Pipeline) {
  for (const s of p.sources) if (!(await getConnection(s.connectionId))) throw new Error(`Source "${s.alias}": that connection does not exist.`);
  await putDoc("etl_pipelines", p);
  // Keep the loaded dataset's name and schedule in step with the pipeline.
  if (p.load.datasetId) {
    const { getDataset, saveDataset, invalidateList } = await import("../datasets/store");
    const ds = await getDataset(p.load.datasetId);
    if (ds && (ds.name !== p.load.datasetName || ds.refreshEveryMin !== p.load.refreshEveryMin)) {
      await saveDataset({ ...ds, name: p.load.datasetName, refreshEveryMin: p.load.refreshEveryMin });
      invalidateList();
    }
  }
}

export const listPipelines = () => listDocs<Pipeline>("etl_pipelines");
export const getPipeline = (id: string) => getDoc<Pipeline>("etl_pipelines", id);
export const deletePipeline = (id: string) => deleteDoc("etl_pipelines", id);
