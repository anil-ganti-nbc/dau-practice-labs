import { parsePracticeRequest, type PracticeRequest } from "./request";
import {
  parseAndMatchPracticeResult,
  parsePracticeResult,
  type PracticeResult,
  type PracticeResultExpectation,
} from "./result";
import {
  CHUDBOX_PRACTICE_RESULT_TYPE,
  DAU_PRACTICE_RESULT_TYPE,
  PRACTICE_QUERY_PARAM,
  err,
  ok,
  type PracticeParseResult,
} from "./versions";

export function encodeJsonUrlSafe(value: unknown): string {
  const json = JSON.stringify(value);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeJsonUrlSafe(encoded: string): PracticeParseResult<unknown> {
  if (typeof encoded !== "string" || encoded.trim().length === 0) {
    return err("malformed", "Practice payload is empty.");
  }
  try {
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return ok(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return err("malformed", "Payload is not URL-safe Base64 JSON.");
  }
}

export function encodePracticeRequest(input: unknown): PracticeParseResult<string> {
  const parsed = parsePracticeRequest(input);
  if (!parsed.ok) return parsed;
  return ok(encodeJsonUrlSafe(parsed.data));
}

export function decodePracticeRequest(encoded: string): PracticeParseResult<PracticeRequest> {
  const decoded = decodeJsonUrlSafe(encoded);
  if (!decoded.ok) return decoded;
  return parsePracticeRequest(decoded.data);
}

export function readPracticeParam(search: string | URLSearchParams): string | null {
  const params =
    typeof search === "string"
      ? new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
      : search;
  const value = params.get(PRACTICE_QUERY_PARAM);
  return value && value.length > 0 ? value : null;
}

export function decodePracticeSearch(search: string | URLSearchParams): PracticeParseResult<PracticeRequest> {
  const encoded = readPracticeParam(search);
  if (!encoded) return err("malformed", `Missing ?${PRACTICE_QUERY_PARAM}= payload.`);
  return decodePracticeRequest(encoded);
}

export function appendPracticeQuery(baseUrl: string, encoded: string): string {
  const hashIndex = baseUrl.indexOf("#");
  const withoutHash = hashIndex >= 0 ? baseUrl.slice(0, hashIndex) : baseUrl;
  const hash = hashIndex >= 0 ? baseUrl.slice(hashIndex) : "";
  const join = withoutHash.includes("?") ? "&" : "?";
  return `${withoutHash}${join}${PRACTICE_QUERY_PARAM}=${encoded}${hash}`;
}

export function createPracticeResultMessage(result: PracticeResult): {
  type: typeof DAU_PRACTICE_RESULT_TYPE;
  result: PracticeResult;
} {
  return { type: DAU_PRACTICE_RESULT_TYPE, result };
}

export interface IncomingMessageOptions extends PracticeResultExpectation {
  origin?: string;
  allowedOrigins?: string[] | "*";
}

export interface IncomingPracticeMessage {
  type: typeof DAU_PRACTICE_RESULT_TYPE | typeof CHUDBOX_PRACTICE_RESULT_TYPE;
  result: PracticeResult;
  adaptedFrom?: "chudbox" | "handbook";
}

function originsAreWildcard(allowed: string[] | "*"): boolean {
  return allowed === "*" || (Array.isArray(allowed) && allowed.includes("*"));
}

export function checkOrigin(options: IncomingMessageOptions): PracticeParseResult<true> {
  if (!options.allowedOrigins) return ok(true);
  if (originsAreWildcard(options.allowedOrigins)) {
    return err("origin", "Wildcard origins are not allowed.");
  }
  if (!options.origin) return err("origin", "Message origin is missing.");
  if (!options.allowedOrigins.includes(options.origin)) {
    return err("origin", `Message origin ${options.origin} is not allowed.`);
  }
  return ok(true);
}

export function parseIncomingPracticeMessage(
  data: unknown,
  options: IncomingMessageOptions = {},
): PracticeParseResult<IncomingPracticeMessage> {
  const originCheck = checkOrigin(options);
  if (!originCheck.ok) return originCheck;
  if (!data || typeof data !== "object" || !("type" in data)) {
    return err("malformed", "Message is not a practice-result envelope.");
  }
  const type = (data as { type: unknown }).type;
  const rawResult = (data as { result?: unknown }).result;
  if (type === DAU_PRACTICE_RESULT_TYPE) {
    const parsed = parseAndMatchPracticeResult(rawResult, options);
    if (!parsed.ok) return parsed;
    return ok({ type, result: parsed.data });
  }
  if (type === CHUDBOX_PRACTICE_RESULT_TYPE) {
    return err(
      "invalid",
      "Received chudbox:practice-result. Adapt it with adaptChudboxResultMessage before applying the DAU envelope.",
    );
  }
  return err("malformed", `Unknown practice message type ${String(type)}.`);
}

export function encodePracticeResult(input: unknown): PracticeParseResult<string> {
  const parsed = parsePracticeResult(input);
  if (!parsed.ok) return parsed;
  return ok(encodeJsonUrlSafe(parsed.data));
}

export function decodePracticeResult(encoded: string): PracticeParseResult<PracticeResult> {
  const decoded = decodeJsonUrlSafe(encoded);
  if (!decoded.ok) return decoded;
  return parsePracticeResult(decoded.data);
}
