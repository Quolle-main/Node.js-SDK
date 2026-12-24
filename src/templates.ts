import type { Quolle } from "./client";
import type {
  Template,
  CreateTemplateParams,
  UpdateTemplateParams,
  TemplateVersion,
  DateRange,
} from "./types";

const enc = encodeURIComponent;

/**
 * Email templates, exposed as `client.templates`. Send with one by passing its
 * slug: `emails.send({ template: "welcome", variables: { … } })`.
 */
export class TemplatesResource {
  constructor(private readonly client: Quolle) {}

  /** Every template, without the bodies (use `get()` for those). */
  async list(): Promise<Template[]> {
    return this.client.call<{ templates: Template[] }>("GET", "/v1/templates").then((r) => r.templates);
  }

  /** Create a template. Its Handlebars is checked now, so a broken one can't reach a send. */
  async create(params: CreateTemplateParams): Promise<Template> {
    return this.client
      .call<{ template: Template }>("POST", "/v1/templates", { body: params })
      .then((r) => r.template);
  }

  async get(id: string): Promise<Template> {
    return this.client.call<{ template: Template }>("GET", `/v1/templates/${enc(id)}`).then((r) => r.template);
  }

  /** Change a template. Each save keeps the previous version (`versions()`). */
  async update(id: string, params: UpdateTemplateParams): Promise<Template> {
    return this.client
      .call<{ template: Template }>("PUT", `/v1/templates/${enc(id)}`, { body: params })
      .then((r) => r.template);
  }

  async remove(id: string): Promise<{ message: string }> {
    return this.client.call("DELETE", `/v1/templates/${enc(id)}`);
  }

  /** Publish a draft: it becomes sendable. Changes nothing else, and writes no version. */
  async publish(id: string): Promise<Template> {
    return this.client.call<{ template: Template }>("POST", `/v1/templates/${encodeURIComponent(id)}/publish`).then((r) => r.template);
  }

  /**
   * Copy a template to change without touching the original. The copy is a
   * draft with its own history; `slug` defaults to the original's plus
   * `-copy` (then `-copy-2`, …), `name` to the original's plus "(copy)".
   */
  async duplicate(id: string, params: { slug?: string; name?: string } = {}): Promise<Template> {
    return this.client
      .call<{ template: Template }>("POST", `/v1/templates/${encodeURIComponent(id)}/duplicate`, { body: params })
      .then((r) => r.template);
  }

  /** Version history, newest first. */
  async versions(id: string): Promise<TemplateVersion[]> {
    return this.client
      .call<{ versions: TemplateVersion[] }>("GET", `/v1/templates/${enc(id)}/versions`)
      .then((r) => r.versions);
  }

  /** One past version, with its body. */
  async version(id: string, versionId: string): Promise<TemplateVersion> {
    return this.client
      .call<{ version: TemplateVersion }>("GET", `/v1/templates/${enc(id)}/versions/${enc(versionId)}`)
      .then((r) => r.version);
  }

  /** How mail sent with this template performed. */
  async stats(id: string, range: DateRange = {}): Promise<Record<string, unknown>> {
    return this.client.call("GET", `/v1/templates/${enc(id)}/stats`, { query: { ...range } });
  }

  /** The same figures over time. */
  async timeseries(id: string, range: DateRange = {}): Promise<Record<string, unknown>> {
    return this.client.call("GET", `/v1/templates/${enc(id)}/stats/timeseries`, { query: { ...range } });
  }
}
