import type { Quolle } from "./client";
import type { RequestLog, RequestLogPage, RequestLogParams } from "./types";

/**
 * The API request log, exposed as `client.requestLogs`: every request made with
 * one of your keys in the last 30 days, with its status, timing, and for an
 * error the code and message returned. Bodies aren't recorded. Needs a
 * full-access key.
 */
export class RequestLogsResource {
  constructor(private readonly client: Quolle) {}

  /** Newest first (50 by default, up to 100), cursor paged. */
  async list(params: RequestLogParams = {}): Promise<RequestLogPage> {
    return this.client.call("GET", "/v1/request-logs", { query: { ...params } });
  }

  async get(id: string): Promise<RequestLog> {
    return this.client.call<{ log: RequestLog }>("GET", `/v1/request-logs/${encodeURIComponent(id)}`).then((r) => r.log);
  }
}
