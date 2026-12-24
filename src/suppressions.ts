import type { Quolle } from "./client";
import type { Suppression, SuppressionPage, ListSuppressionsParams, BatchSuppressResult, BatchUnsuppressResult } from "./types";

/** Addresses Quolle won't mail, exposed as `client.suppressions`. */
export class SuppressionsResource {
  constructor(private readonly client: Quolle) {}

  /** One page of suppressed addresses (default 50, at most 100); pass `nextCursor` as `cursor` for the next. */
  async list(params: ListSuppressionsParams = {}): Promise<SuppressionPage> {
    return this.client.call("GET", "/v1/suppressions", { query: { ...params } });
  }

  /** Stop mailing an address. */
  async create(email: string): Promise<Pick<Suppression, "email" | "reason" | "createdAt">> {
    return this.client.call("POST", "/v1/suppressions", { body: { email } });
  }

  /**
   * Suppress up to 100 addresses at once. One already suppressed keeps its
   * reason: a bounce or complaint isn't turned into a removable manual entry.
   */
  async createMany(emails: string[]): Promise<BatchSuppressResult> {
    return this.client.call("POST", "/v1/suppressions/batch", { body: { emails } });
  }

  /**
   * Remove up to 100 addresses, each by the same rules as `remove`. Each
   * succeeds or fails on its own: `removed` and `failed` (with the reason).
   */
  async removeMany(emails: string[]): Promise<BatchUnsuppressResult> {
    return this.client.call("POST", "/v1/suppressions/batch/remove", { body: { emails } });
  }

  /**
   * Mail an address again. Refused for complaints and unsubscribes (only the
   * recipient can undo those) and limited for bounces.
   */
  async remove(email: string): Promise<{ email: string; removed: boolean }> {
    return this.client.call("DELETE", `/v1/suppressions/${encodeURIComponent(email)}`);
  }
}
