import { QuolleError, type QuolleConfig } from "./types";
import { EmailsResource } from "./emails";
import { WebhooksResource } from "./webhooks";
import { DomainsResource } from "./domains";
import { ApiKeysResource } from "./apiKeys";
import { ContactsResource } from "./contacts";
import { SegmentsResource } from "./segments";
import { TopicsResource } from "./topics";
import { PurchasesResource } from "./purchases";
import { OffersResource } from "./offers";
import { SuppressionsResource } from "./suppressions";
import { BlocklistResource } from "./blocklist";
import { CampaignsResource } from "./campaigns";
import { AutomationsResource } from "./automations";
import { TemplatesResource } from "./templates";
import { RequestLogsResource } from "./requestLogs";

export const VERSION = "1.3.0";

/** Query-string values; `undefined` and `null` are left out. */
export type Query = Record<string, string | number | boolean | undefined | null>;

/** Options for {@link Quolle.call}, the request method every resource uses. */
export interface CallOptions {
  /** JSON body. */
  body?: unknown;
  /** Multipart body (file uploads). Takes the place of `body`. */
  form?: FormData;
  query?: Query;
  headers?: Record<string, string>;
  /** `"text"` returns the raw body (e.g. CSV); `"bytes"` a `Uint8Array` (e.g. a PDF). */
  responseType?: "json" | "text" | "bytes";
}

export class Quolle {
  private readonly apiKey: string;
  private readonly timeout: number;
  private readonly maxRetries: number;
  readonly baseURL: string;
  private _idempotencyKey?: string;

  readonly emails: EmailsResource;
  readonly webhooks: WebhooksResource;
  readonly domains: DomainsResource;
  readonly apiKeys: ApiKeysResource;
  /** Contact lists and the contacts on them, including CSV import. */
  readonly contacts: ContactsResource;
  readonly segments: SegmentsResource;
  readonly topics: TopicsResource;
  readonly purchases: PurchasesResource;
  readonly offers: OffersResource;
  readonly suppressions: SuppressionsResource;
  readonly blocklist: BlocklistResource;
  /** Marketing campaigns (the API's `/v1/broadcasts`). */
  readonly campaigns: CampaignsResource;
  readonly automations: AutomationsResource;
  readonly templates: TemplatesResource;
  /** Every request made with your API keys in the last 30 days. */
  readonly requestLogs: RequestLogsResource;

  /**
   * @param apiKeyOrConfig  An API key string, or a config object. If omitted,
   *   the key falls back to the QUOLLE_API_KEY environment variable.
   *
   *   new Quolle("qle_...")
   *   new Quolle({ apiKey: "qle_...", maxRetries: 5 })
   *   new Quolle()                       // uses QUOLLE_API_KEY
   */
  constructor(apiKeyOrConfig?: string | QuolleConfig) {
    const config: QuolleConfig =
      typeof apiKeyOrConfig === "string" ? { apiKey: apiKeyOrConfig } : apiKeyOrConfig ?? {};

    const key = config.apiKey ?? process.env.QUOLLE_API_KEY;
    if (!key) {
      throw new Error(
        "A Quolle API key is required. Pass it to new Quolle(...) or set QUOLLE_API_KEY."
      );
    }
    if (!key.startsWith("qle_")) {
      console.warn("Quolle: API key should start with qle_");
    }

    this.apiKey = key;
    this.baseURL = (config.baseURL ?? process.env.QUOLLE_BASE_URL ?? "https://api.quolle.com").replace(
      /\/+$/,
      ""
    );
    this.timeout = config.timeout ?? 30000;
    this.maxRetries = config.maxRetries ?? 3;

    this.emails = new EmailsResource(this);
    this.webhooks = new WebhooksResource(this);
    this.domains = new DomainsResource(this);
    this.apiKeys = new ApiKeysResource(this);
    this.contacts = new ContactsResource(this);
    this.segments = new SegmentsResource(this);
    this.topics = new TopicsResource(this);
    this.purchases = new PurchasesResource(this);
    this.offers = new OffersResource(this);
    this.suppressions = new SuppressionsResource(this);
    this.blocklist = new BlocklistResource(this);
    this.campaigns = new CampaignsResource(this);
    this.automations = new AutomationsResource(this);
    this.templates = new TemplatesResource(this);
    this.requestLogs = new RequestLogsResource(this);
  }

  /** Set an idempotency key for the NEXT request (legacy; prefer the per-call option). */
  setIdempotencyKey(key: string): this {
    this._idempotencyKey = key;
    return this;
  }

  /** A JSON request to any API path. Kept for code that calls it directly. */
  async request<T>(
    method: string,
    path: string,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    return this.call<T>(method, path, { body, headers: extraHeaders });
  }

  /**
   * A request to any API path, with a query string, a JSON or multipart body,
   * and a JSON or text response. Retries, timeouts and errors work as for
   * every other call.
   */
  async call<T>(method: string, path: string, opts: CallOptions = {}): Promise<T> {
    const { body, form, query, headers: extraHeaders, responseType = "json" } = opts;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      Accept:
        responseType === "text" ? "text/csv, text/plain, */*" : responseType === "bytes" ? "*/*" : "application/json",
      "User-Agent": `quolle-node/${VERSION}`,
      ...extraHeaders,
    };
    // A multipart body sets its own Content-Type, boundary included.
    if (!form) headers["Content-Type"] = "application/json";

    // Consume a stateful idempotency key set via setIdempotencyKey().
    if (this._idempotencyKey && !("Idempotency-Key" in headers)) {
      headers["Idempotency-Key"] = this._idempotencyKey;
      this._idempotencyKey = undefined;
    }

    // Retry safety: a 429 (rate limited — never processed) is always safe to
    // retry. A 5xx/network error is only retried for idempotent methods
    // (GET/DELETE) or when an Idempotency-Key is present, so a POST can't double-send.
    const upper = method.toUpperCase();
    const idempotent = upper === "GET" || upper === "DELETE" || "Idempotency-Key" in headers;
    const payload = form ?? (body !== undefined ? JSON.stringify(body) : undefined);
    const url = `${this.baseURL}${path}${queryString(query)}`;

    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);
      let res: Response;
      try {
        res = await fetch(url, {
          method: upper,
          headers,
          body: payload,
          signal: controller.signal,
        });
      } catch (err) {
        clearTimeout(timeoutId);
        lastError = new QuolleError(`Network error: ${(err as Error).message}`, 0);
        if (attempt < this.maxRetries && idempotent) {
          await sleep(backoffMs(attempt));
          continue;
        }
        throw lastError;
      }
      clearTimeout(timeoutId);

      if (res.ok && responseType === "bytes") return new Uint8Array(await res.arrayBuffer()) as T;
      const text = await res.text();
      if (res.ok && responseType === "text") return text as T;
      let data: Record<string, unknown> = {};
      let isJson = true;
      try {
        data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        isJson = false;
        data = { raw: text.slice(0, 500) };
      }

      if (res.ok) {
        // A 2xx that isn't JSON (a proxy page, a truncated body) is an error,
        // not a success with no fields.
        if (!isJson) throw new QuolleError("Unexpected non-JSON response from the Quolle API", res.status, data);
        return data as T;
      }

      const message = (data.error as string) || (data.message as string) || `HTTP ${res.status}`;
      const { error: _e, code, ...rest } = data;
      lastError = new QuolleError(message, res.status, rest, typeof code === "string" ? code : undefined);

      const retryable =
        (res.status === 429 && !NO_RETRY_CODES.has(typeof code === "string" ? code : "")) ||
        (res.status >= 500 && res.status <= 504 && idempotent);
      const wait = parseRetryAfter(res.headers.get("retry-after"));
      if (attempt < this.maxRetries && retryable && (wait === null || wait <= MAX_RETRY_WAIT_MS)) {
        await sleep(wait ?? backoffMs(attempt));
        continue;
      }
      throw lastError;
    }
    throw lastError ?? new QuolleError("Request failed", 0);
  }
}

// 429s that retrying can't fix: the limit resets at a fixed time (midnight UTC,
// the next billing period), not in seconds. Thrown at once so the caller can
// queue the send instead of blocking in a retry loop.
const NO_RETRY_CODES = new Set(["daily_quota_exceeded", "warmup_limit_exceeded", "monthly_quota_exceeded"]);
// A Retry-After longer than this means "not soon": throw instead of waiting.
const MAX_RETRY_WAIT_MS = 60_000;

// Exponential backoff: 0.5s, 1s, 2s, … capped at 8s, with jitter.
function backoffMs(attempt: number): number {
  return Math.min(500 * 2 ** attempt, 8000) + Math.floor(Math.random() * 250);
}

function parseRetryAfter(header: string | null): number | null {
  if (!header) return null;
  const secs = Number(header);
  if (!Number.isNaN(secs)) return Math.max(0, secs * 1000);
  const when = Date.parse(header);
  if (!Number.isNaN(when)) return Math.max(0, when - Date.now());
  return null;
}

function queryString(query?: Query): string {
  if (!query) return "";
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null) qs.set(k, String(v));
  const s = qs.toString();
  return s ? `?${s}` : "";
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
