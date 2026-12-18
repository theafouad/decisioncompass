/** Password encryption for saved connections (AES-256-GCM keyed by ETL_SECRET). Server-only. */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

function key() {
  const s = process.env.ETL_SECRET;
  if (!s || s.length < 16) return null;
  return createHash("sha256").update(s).digest();
}

export const canEncrypt = () => key() !== null;

export function encrypt(plain: string): string {
  const k = key();
  if (!k) throw new Error("Set ETL_SECRET (16+ characters) on the server to save passwords, or use a password environment variable instead.");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}

export function decrypt(enc: string): string {
  const k = key();
  if (!k) throw new Error("ETL_SECRET is not set on the server, so the saved password cannot be read.");
  const [iv, tag, data] = enc.split(".").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", k, iv);
  d.setAuthTag(tag);
  try {
    return Buffer.concat([d.update(data), d.final()]).toString("utf8");
  } catch {
    throw new Error("The saved password cannot be read (ETL_SECRET changed?). Enter the password again.");
  }
}

const ENV_NAME = /^[A-Z][A-Z0-9_]{1,63}$/;
/** Env vars that must never be handed to a database server as a password. */
const BLOCKED = /^(SUPABASE_|ETL_SECRET|DATA_ADMIN_TOKEN|VERCEL|AWS_SECRET|NODE_|PATH$|HOME$)/;

export function passwordFromEnv(name: string): string {
  if (!ENV_NAME.test(name) || BLOCKED.test(name)) throw new Error("That environment variable name is not allowed for passwords. Use a name such as DB_TREASURY_PASSWORD.");
  const v = process.env[name];
  if (v === undefined) throw new Error(`The server environment variable ${name} is not set.`);
  return v;
}

export const validEnvName = (name: string) => ENV_NAME.test(name) && !BLOCKED.test(name);
