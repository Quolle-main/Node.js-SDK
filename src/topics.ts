import type { Quolle } from "./client";
import type { Topic, TopicOptOuts } from "./types";

const enc = encodeURIComponent;

/**
 * Subscription topics, exposed as `client.topics`: kinds of mail (product
 * news, offers) a contact can opt out of one at a time.
 */
export class TopicsResource {
  constructor(private readonly client: Quolle) {}

  async list(params: { includeArchived?: boolean } = {}): Promise<Topic[]> {
    return this.client
      .call<{ topics: Topic[] }>("GET", "/v1/topics", { query: params })
      .then((r) => r.topics);
  }

  async create(params: { name: string; position?: number }): Promise<{ id: string; name: string; message: string }> {
    return this.client.call("POST", "/v1/topics", { body: params });
  }

  /** Rename, reorder, or archive (`archived: true`) a topic. */
  async update(
    id: string,
    params: { name?: string; position?: number; archived?: boolean }
  ): Promise<{ id: string; name: string; message: string }> {
    return this.client.call("PATCH", `/v1/topics/${enc(id)}`, { body: params });
  }

  /** Archive a topic. Its opt-outs are kept. */
  async remove(id: string): Promise<{ message: string }> {
    return this.client.call("DELETE", `/v1/topics/${enc(id)}`);
  }

  /** Who opted out of this topic. */
  async optOuts(id: string): Promise<TopicOptOuts> {
    return this.client.call("GET", `/v1/topics/${enc(id)}/opt-outs`);
  }
}
