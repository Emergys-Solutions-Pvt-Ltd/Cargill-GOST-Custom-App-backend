import type { RequestHandler } from "express";
import type { ObjectSchema, ValidationErrorItem, ValidationOptions } from "joi";
import { MESSAGES } from "../constants/message.constants.js";

type ValidationTarget = "body" | "query" | "params";

/**
 * Joi validation options applied globally across all schemas.
 * - abortEarly: false  → collect ALL errors, not just first
 * - stripUnknown: true → silently drop any key not in schema (body + query)
 * - convert: true      → coerce types (string "1" → number 1, etc.)
 */
const JOI_OPTIONS: ValidationOptions = {
  abortEarly: false,
  stripUnknown: true,
  convert: true,
};

/**
 * Formats Joi error details into a field-keyed object.
 * e.g. { email: "email is required", age: "age must be a number" }
 */
const formatErrors = (details: ValidationErrorItem[]): Record<string, string> =>
  details.reduce<Record<string, string>>((acc, { path, message }) => {
    acc[path.join(".")] = message.replace(/['"]/g, ""); // strip Joi quote decorators
    return acc;
  }, {});

/**
 * Paths ("ticketId", "team.0") of every string in a validated body that contains the NUL
 * character (\u0000). Postgres text cannot store it, so such input would otherwise reach SQL and
 * fail with a 500. Walks the value with a stack, so deep nesting cannot overflow the call stack.
 */
const findNulPaths = (value: unknown): string[] => {
  const found: string[] = [];
  const stack: Array<[unknown, string]> = [[value, ""]];
  for (let next = stack.pop(); next; next = stack.pop()) {
    const [item, path] = next;
    if (typeof item === "string") {
      if (item.includes("\u0000")) found.push(path || "value");
    } else if (Array.isArray(item)) {
      item.forEach((child, i) => stack.push([child, path ? `${path}.${i}` : String(i)]));
    } else if (item !== null && typeof item === "object") {
      for (const [key, child] of Object.entries(item)) {
        stack.push([child, path ? `${path}.${key}` : key]);
      }
    }
  }
  return found.sort();
};

/**
 * Factory — returns Express middleware that validates `req[target]` against `schema`
 * and replaces it with the stripped + coerced value.
 *
 * @example
 * router.post("/", validate(createTicketSchema), createTicket);
 */
export const validate = (
  schema: ObjectSchema,
  target: ValidationTarget = "body",
): RequestHandler => {
  return (req, res, next) => {
    // No parsed body (e.g. Content-Type is not application/json) → validate as {} so required
    // fields fail with 422 instead of Joi accepting `undefined` and the handler crashing.
    const { error, value } = schema.validate(req[target] ?? {}, JOI_OPTIONS);

    if (error) {
      res.status(MESSAGES.validationError.statusCode).json({
        success: MESSAGES.validationError.statusFlag,
        message: MESSAGES.validationError.messageText,
        errors: formatErrors(error.details),
      });
      return;
    }

    const nulPaths = findNulPaths(value);
    if (nulPaths.length > 0) {
      res.status(MESSAGES.validationError.statusCode).json({
        success: MESSAGES.validationError.statusFlag,
        message: MESSAGES.validationError.messageText,
        errors: Object.fromEntries(
          nulPaths.map((path) => [path, `${path} must not contain a NUL character`]),
        ),
      });
      return;
    }

    // Express 5 defines req.query as a getter-only property, so use defineProperty.
    Object.defineProperty(req, target, {
      value,
      writable: true,
      enumerable: true,
      configurable: true,
    });

    next();
  };
};
