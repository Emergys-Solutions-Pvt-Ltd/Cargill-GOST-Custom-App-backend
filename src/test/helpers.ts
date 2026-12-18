import type { NextFunction, Request, Response } from "express";
import type { QueryResult, QueryResultRow } from "pg";
import { vi } from "vitest";

/** Fake pg result with the given rows. */
export const queryResult = <T extends QueryResultRow>(rows: T[]): QueryResult<T> => ({
  rows,
  rowCount: rows.length,
  command: "SELECT",
  oid: 0,
  fields: [],
});

/** A minimal Express request: only what the code under test reads. */
export const mockReq = (overrides: Partial<Request> = {}): Request =>
  ({ body: {}, query: {}, params: {}, headers: {}, ...overrides }) as Request;

export interface MockResponse {
  res: Response;
  status: ReturnType<typeof vi.fn>;
  json: ReturnType<typeof vi.fn>;
  sendResponse: ReturnType<typeof vi.fn>;
}

/** A fake Express response whose status/json/sendResponse are spies that return the response. */
export const mockRes = (): MockResponse => {
  const res = {} as Response;
  const status = vi.fn(() => res);
  const json = vi.fn(() => res);
  const sendResponse = vi.fn(() => res);
  Object.assign(res, { status, json, sendResponse });
  return { res, status, json, sendResponse };
};

export const mockNext = (): NextFunction & ReturnType<typeof vi.fn> =>
  vi.fn() as NextFunction & ReturnType<typeof vi.fn>;

/** Waits until every pending promise callback has run (async handlers wrapped by asyncWrapper). */
export const flushPromises = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

/** A pg error with a code (and optional constraint), like the ones pg throws. */
export const pgError = (code: string, constraint?: string): Error =>
  Object.assign(new Error(`pg error ${code}`), { code, constraint });
