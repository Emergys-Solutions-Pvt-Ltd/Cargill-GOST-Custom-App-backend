export interface DbConfig {
  readonly host: string;
  readonly port: string;
  readonly user: string;
  readonly password: string;
  readonly database: string;
  /** TLS to Postgres; on unless DB_SSL=false (local Postgres usually has SSL off). */
  readonly ssl: boolean;
}

export interface AppConfig {
  readonly port: number;
  readonly env: string | undefined;
  readonly db: DbConfig;
  /** Schema holding RBAC tables (app_user, role, department, groups, queue, ...). */
  readonly rbacSchema: string;
  /** "HR" | "GENERIC" */
  readonly appType: string;
  /** Schema holding replicated ticket tables. */
  readonly ticketSchema: string;
  readonly tenantId: string | undefined;
  readonly clientId: string | undefined;
  readonly awsRegion: string | undefined;
  readonly mlopsawsRoleArn: string | undefined;
  readonly awsBucketName: string | undefined;
  readonly corsOrigins: readonly string[];
}

const REQUIRED_ENV = [
  "DB_HOST",
  "DB_PORT",
  "DB_PASSWORD",
  "DB_NAME",
] as const;

type RequiredEnvKey = (typeof REQUIRED_ENV)[number];

const DEFAULT_CORS_ORIGINS = ["https://hr.dev.cglcloud.in"];

const parseList = (value: string | undefined): string[] | undefined => {
  const list = value
    ?.split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return list && list.length > 0 ? list : undefined;
};

const validateEnv = (): AppConfig => {
  const missing: string[] = REQUIRED_ENV.filter((field) => !process.env[field]);

  // Accept DB_USER (docker-compose) or DB_USERNAME (.env).
  const dbUser = process.env.DB_USER || process.env.DB_USERNAME;
  if (!dbUser) missing.push("DB_USER (or DB_USERNAME)");

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  // Safe after the check above.
  const env = process.env as Record<RequiredEnvKey, string> & NodeJS.ProcessEnv;

  const db: DbConfig = Object.freeze({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: dbUser as string,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    ssl: (env.DB_SSL ?? "true").trim().toLowerCase() !== "false",
  });

  return Object.freeze({
    port: Number(env.PORT) || 3000,
    env: env.NODE_ENV,
    db,
    // Optional: fall back to defaults when unset.
    rbacSchema: env.RBAC_SCHEMA || "public",
    appType: env.APP_TYPE || "GENERIC",
    ticketSchema: env.TICKET_SCHEMA || "public",
    tenantId: env.AZURE_AD_TENANT_ID,
    clientId: env.AZURE_AD_CLIENT_ID,
    awsRegion: env.STORAGE_S3_BUCKET_REGION,
    mlopsawsRoleArn: env.STORAGE_S3_BUCKET_ARN,
    awsBucketName: env.STORAGE_S3_BUCKET_NAME,
    corsOrigins: Object.freeze(parseList(env.CORS_ORIGINS) ?? DEFAULT_CORS_ORIGINS),
  });
};

let configInstance: AppConfig | undefined;

/** Lazily validates and returns the frozen app config (after `loadConfig()` has run). */
export const getConfig = (): AppConfig => {
  configInstance ??= validateEnv();
  return configInstance;
};
