import type { Quolle } from "./client";
import type { BlocklistEntry } from "./types";

/** Addresses and domains you never want to mail, exposed as `client.blocklist`. */
export class BlocklistResource {
  constructor(private readonly client: Quolle) {}

  async list(): Promise<{ data: BlocklistEntry[]; limit: number }> {
    return this.client.call("GET", "/v1/blocklist");
  }

  /** Block an address (`a@b.com`) or a whole domain (`b.com`). */
  async create(pattern: string): Promise<BlocklistEntry> {
    return this.client.call("POST", "/v1/blocklist", { body: { pattern } });
  }

  async remove(id: string): Promise<{ id: string; deleted: boolean }> {
    return this.client.call("DELETE", `/v1/blocklist/${encodeURIComponent(id)}`);
  }
}
