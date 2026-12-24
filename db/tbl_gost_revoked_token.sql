-- GOST-298: logout with token invalidation.
--
-- Azure AD access tokens cannot be revoked at Microsoft by this API, so POST /api/auth/logout
-- stores the SHA-256 hash of the caller's token here and authenticateJwt refuses any token
-- listed until its own expiry. The raw token is never stored.
--
-- Run once per environment, in the schema set by GOST_SCHEMA (default: gost).
-- Rows whose col_expires_at has passed are useless; the API deletes them on each logout.

CREATE TABLE IF NOT EXISTS gost.tbl_gost_revoked_token (
    col_token_hash  CHAR(64)     PRIMARY KEY,               -- SHA-256 (hex) of the bearer token
    col_email       VARCHAR(255) NOT NULL,                  -- user who logged out (unique_name claim)
    col_expires_at  TIMESTAMPTZ  NOT NULL,                  -- the token's exp claim
    col_revoked_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()     -- when logout was called
);

CREATE INDEX IF NOT EXISTS idx_gost_revoked_token_expires_at
    ON gost.tbl_gost_revoked_token (col_expires_at);
