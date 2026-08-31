import type { ZodError } from "zod";

export const PRACTICE_SCHEMA_VERSION = 1;
export const SUPPORTED_PRACTICE_SCHEMA_VERSIONS = [1] as const;

export const PRACTICE_QUERY_PARAM = "practice";
export const DAU_PRACTICE_RESULT_TYPE = "dau:practice-result";
export const CHUDBOX_PRACTICE_RESULT_TYPE = "chudbox:practice-result";
export const SOURCE_APP_DAU = "dead-air-university";

export type PracticeParseCode =
  | "malformed"
  | "unsupported-version"
  | "invalid"
  | "mismatch"
  | "origin"
  | "duplicate"
  | "stale"
  | "cancelled"
  | "expired"
  | "no-session";

export type PracticeParseOk<T> = { ok: true; data: T };
export type PracticeParseErr = { ok: false; code: PracticeParseCode; message: string };
export type PracticeParseResult<T> = PracticeParseOk<T> | PracticeParseErr;

export function ok<T>(data: T): PracticeParseOk<T> {
  return { ok: true, data };
}

export function err(code: PracticeParseCode, message: string): PracticeParseErr {
  return { ok: false, code, message };
}

export function isSupportedSchemaVersion(version: unknown): version is typeof PRACTICE_SCHEMA_VERSION {
  return version === PRACTICE_SCHEMA_VERSION;
}

export function peekSchemaVersion(value: unknown): unknown {
  if (value && typeof value === "object" && "schemaVersion" in value) {
    return (value as { schemaVersion: unknown }).schemaVersion;
  }
  return undefined;
}

export function versionGate(value: unknown): PracticeParseErr | null {
  const version = peekSchemaVersion(value);
  if (version === undefined) return null;
  if (!isSupportedSchemaVersion(version)) {
    return err(
      "unsupported-version",
      `Unsupported practice schemaVersion ${String(version)}. Supported: ${SUPPORTED_PRACTICE_SCHEMA_VERSIONS.join(", ")}.`,
    );
  }
  return null;
}

export function formatZodError(error: ZodError): string {
  const first = error.issues[0];
  const path = first?.path?.length ? first.path.join(".") : "root";
  return `${path}: ${first?.message ?? "invalid"}`;
}
