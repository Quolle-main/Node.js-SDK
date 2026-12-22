import type { Quolle } from "./client";
import type { Segment, SegmentRule } from "./types";

const enc = encodeURIComponent;

/** Saved audience rules, exposed as `client.segments`. Use one in a campaign with `segmentId`. */
export class SegmentsResource {
  constructor(private readonly client: Quolle) {}

  /** Every segment, with how many contacts it matches now. */
  async list(): Promise<Segment[]> {
    return this.client.call<{ segments: Segment[] }>("GET", "/v1/segments").then((r) => r.segments);
  }

  async create(params: { name: string; rule: SegmentRule }): Promise<Segment> {
    return this.client.call("POST", "/v1/segments", { body: params });
  }

  async update(id: string, params: { name: string; rule: SegmentRule }): Promise<Segment> {
    return this.client.call("PUT", `/v1/segments/${enc(id)}`, { body: params });
  }

  async remove(id: string): Promise<{ deleted: boolean }> {
    return this.client.call("DELETE", `/v1/segments/${enc(id)}`);
  }

  /** The fields a rule can test, including your contacts' custom fields. */
  async fields(): Promise<Record<string, unknown>> {
    return this.client.call("GET", "/v1/segments/fields");
  }

  /** How many contacts a rule would match, without saving it. */
  async preview(rule: SegmentRule): Promise<{ total: number; sample: string[] }> {
    return this.client.call("POST", "/v1/segments/preview", { body: { rule } });
  }

  /** The contacts a segment matches now (default 100, at most 500). */
  async contacts(
    id: string,
    params: { limit?: number } = {}
  ): Promise<{ total: number; contacts: { id: string; email: string; firstName: string | null; lastName: string | null }[] }> {
    return this.client.call("GET", `/v1/segments/${enc(id)}/contacts`, { query: params });
  }
}
