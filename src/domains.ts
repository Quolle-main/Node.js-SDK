import type { Quolle } from "./client";
import type { Domain, CreateDomainResult } from "./types";

const enc = encodeURIComponent;

/** Sending domains, exposed as `client.domains`. Needs a full-access API key. */
export class DomainsResource {
  constructor(private readonly client: Quolle) {}

  /** Every sending domain on the account, with verification and warm-up state. */
  async list(): Promise<Domain[]> {
    return this.client.request<{ domains: Domain[] }>("GET", "/v1/domains").then((r) => r.domains);
  }

  /** Add a sending domain (e.g. `mail.example.com`). Returns the DNS records to publish. */
  async create(domain: string): Promise<CreateDomainResult> {
    return this.client.request("POST", "/v1/domains", { domain });
  }

  /** One domain by id. */
  async get(id: string): Promise<Domain> {
    return this.client.request<{ domain: Domain }>("GET", `/v1/domains/${enc(id)}`).then((r) => r.domain);
  }

  /**
   * The DNS records to publish for a domain. With `{ check: true }` each record
   * also carries its DNS `status` (ok, missing or wrong) and the value `found`.
   * While another account holds the domain, the answer has a `claim` note.
   */
  async records(id: string, params: { check?: boolean } = {}): Promise<Record<string, unknown>> {
    return this.client.call("GET", `/v1/domains/${enc(id)}/records`, { query: params.check ? { check: "true" } : undefined });
  }

  /** Check DNS again now, instead of waiting for the next automatic check. */
  async verify(id: string): Promise<Record<string, unknown>> {
    return this.client.request("POST", `/v1/domains/${enc(id)}/recheck`);
  }

  /** Verification state of one domain, without checking DNS again. */
  async status(id: string): Promise<Record<string, unknown>> {
    return this.client.request("GET", `/v1/domains/${enc(id)}/status`);
  }

  /** Turn open and click tracking on or off for mail from this domain. */
  async setTracking(id: string, enabled: boolean): Promise<Record<string, unknown>> {
    return this.client.request("PATCH", `/v1/domains/${enc(id)}/tracking`, { enabled });
  }

  /**
   * Serve tracked links from your own subdomain (e.g. `links.acme.com`)
   * instead of Quolle's. Returns the CNAME to publish; then `verifyTrackingDomain()`.
   */
  async setTrackingDomain(id: string, trackingDomain: string): Promise<Record<string, unknown>> {
    return this.client.request("PUT", `/v1/domains/${enc(id)}/tracking-domain`, { trackingDomain });
  }

  /** Check the tracking domain's DNS now. */
  async verifyTrackingDomain(id: string): Promise<Record<string, unknown>> {
    return this.client.request("POST", `/v1/domains/${enc(id)}/tracking-domain/verify`);
  }

  /** Go back to Quolle's own tracking domain. */
  async removeTrackingDomain(id: string): Promise<Record<string, unknown>> {
    return this.client.request("DELETE", `/v1/domains/${enc(id)}/tracking-domain`);
  }

  /** Email the DNS records to whoever manages DNS, with an optional note. */
  async shareRecords(id: string, params: { email: string; message?: string }): Promise<Record<string, unknown>> {
    return this.client.request("POST", `/v1/domains/${enc(id)}/share-records`, params);
  }

  /** Remove a domain. Mail can no longer be sent from it. */
  async remove(id: string): Promise<{ message: string }> {
    return this.client.request("DELETE", `/v1/domains/${enc(id)}`);
  }
}
