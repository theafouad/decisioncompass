/** Minimal typings for the ETL drivers that ship without them (the Node 22 built-in and oracledb). */
declare module "node:sqlite" {
  export class DatabaseSync {
    constructor(path: string, options?: { readOnly?: boolean; open?: boolean });
    prepare(sql: string): { all(...params: unknown[]): unknown[] };
    close(): void;
  }
}

declare module "oracledb" {
  type Result = { rows?: unknown[] };
  type Conn = {
    callTimeout: number;
    execute(sql: string, binds?: unknown[], opts?: { outFormat?: number }): Promise<Result>;
    rollback(): Promise<void>;
    close(): Promise<void>;
  };
  const oracledb: {
    OUT_FORMAT_OBJECT: number;
    getConnection(cfg: { user?: string; password?: string; connectString: string; connectTimeout?: number }): Promise<Conn>;
  };
  export default oracledb;
}
