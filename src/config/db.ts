import pg from "pg";
import { getConfig } from "./env.config.js";
import logger from "../utils/logger.js";

const { Pool, types } = pg;

// TIMESTAMP WITHOUT TIME ZONE (OID 1114) — interpret stored values as UTC.
types.setTypeParser(1114, (value: string) => new Date(`${value}Z`));

let pool: pg.Pool | undefined;

// Errors that mean the connection itself died (e.g. the Supabase pooler closed it), not that the SQL was wrong.
const CONNECTION_ERROR_CODES = new Set(["ECONNRESET", "EPIPE", "ETIMEDOUT", "57P01", "08003", "08006"]);
const CONNECTION_ERROR_TEXT = /Connection terminated|connection error and is not queryable/i;

const isConnectionError = (err: unknown): boolean => {
  const e = err as { code?: string; message?: string } | undefined;
  return CONNECTION_ERROR_CODES.has(e?.code ?? "") || CONNECTION_ERROR_TEXT.test(e?.message ?? "");
};

// Only plain reads are retried: a write may already have run before the connection dropped.
const isReadOnlySql = (queryArg: unknown): boolean => {
  const sql =
    typeof queryArg === "string" ? queryArg : ((queryArg as { text?: string } | undefined)?.text ?? "");
  return (
    /^\s*(select|with)\b/i.test(sql) &&
    !/\b(insert\s+into|update\s+[\w."$]+\s+set|delete\s+from)\b/i.test(sql)
  );
};

/** Lazy-init: pool is created on first call, after loadConfig() has run. */
export const getPool = (): pg.Pool => {
  if (!pool) {
    const config = getConfig();
    const newPool = new Pool({
      host: config.db.host,
      port: Number(config.db.port),
      user: config.db.user,
      password: config.db.password,
      database: config.db.database,
      ssl: config.db.ssl ? { rejectUnauthorized: false } : false,
      // Keep idle connections open for a while: opening a new one to the remote DB takes seconds.
      idleTimeoutMillis: config.db.idleTimeoutMs,
      // Fail instead of hanging forever when no connection can be made.
      connectionTimeoutMillis: config.db.connectTimeoutMs,
      // TCP keep-alive stops idle-connection killers (NAT, load balancers) from dropping sockets silently.
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
    });

    // An idle client died. pg has already removed it from the pool; the next query opens a new one.
    newPool.on("error", (err) => {
      logger.warn({ err }, "Idle DB client error — connection discarded");
    });

    // Retry a read once on a new connection if the connection dropped mid-query.
    const rawQuery = newPool.query.bind(newPool) as (...args: unknown[]) => Promise<unknown>;
    newPool.query = (async (...args: unknown[]) => {
      try {
        return await rawQuery(...args);
      } catch (err) {
        if (!isConnectionError(err) || !isReadOnlySql(args[0])) throw err;
        logger.warn({ err }, "DB connection dropped during a read — retrying once");
        return rawQuery(...args);
      }
    }) as typeof newPool.query;

    pool = newPool;
  }
  return pool;
};

export const checkConnection = async (): Promise<void> => {
  try {
    logger.info("Connecting to database...");
    const client = await getPool().connect();
    logger.info("Database connected successfully.");
    client.release();
  } catch (err) {
    logger.error({ err }, "Failed to connect to database");
  }
};

/** Gracefully drains the pool (used on shutdown). */
export const closePool = async (): Promise<void> => {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
};

export default getPool;
