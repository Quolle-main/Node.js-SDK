import type { Quolle } from "./client";
import type { Automation, AutomationParams, AutomationRun, TestAutomationParams } from "./types";

const enc = encodeURIComponent;

/**
 * Automations (a trigger, then emails, waits and branches), exposed as
 * `client.automations`. Build and test one, then `enable()` it.
 */
export class AutomationsResource {
  constructor(private readonly client: Quolle) {}

  /** Automations that aren't archived, with run counts. */
  async list(): Promise<{ automations: Automation[]; enrolledContacts: number }> {
    return this.client.call("GET", "/v1/automations");
  }

  /** Create an automation. It starts as a draft: `enable()` turns it on. */
  async create(params: AutomationParams): Promise<Automation> {
    return this.client.call("POST", "/v1/automations", { body: params });
  }

  /** An automation and its graph. */
  async get(id: string): Promise<Automation> {
    return this.client.call("GET", `/v1/automations/${enc(id)}`);
  }

  /** Change an automation. Runs in progress finish on the version they started on. */
  async update(id: string, params: Partial<AutomationParams>): Promise<Automation> {
    return this.client.call("PATCH", `/v1/automations/${enc(id)}`, { body: params });
  }

  /**
   * Turn an automation on. For one that starts on an event, `event` is the
   * name to send (`trigger.kind` says what starts it).
   */
  async enable(id: string): Promise<Automation & { event: string | null; trigger: Record<string, unknown> }> {
    return this.client.call("POST", `/v1/automations/${enc(id)}/enable`);
  }

  /** Turn an automation off. Runs already in progress finish. */
  async disable(id: string): Promise<Automation & { inFlightRuns: number; message: string }> {
    return this.client.call("POST", `/v1/automations/${enc(id)}/disable`);
  }

  /** Archive an automation and cancel its live runs. */
  async archive(id: string): Promise<{ id: string; status: "archived"; cancelledRuns: number }> {
    return this.client.call("POST", `/v1/automations/${enc(id)}/archive`);
  }

  /** Copy an automation, as a new draft. */
  async duplicate(id: string): Promise<Automation> {
    return this.client.call("POST", `/v1/automations/${enc(id)}/duplicate`);
  }

  /** Runs of an automation and where each one is (default 50, at most 200). */
  async runs(id: string, params: { status?: string; limit?: number } = {}): Promise<AutomationRun[]> {
    return this.client
      .call<{ runs: AutomationRun[] }>("GET", `/v1/automations/${enc(id)}/runs`, { query: params })
      .then((r) => r.runs);
  }

  /** Results per step: how many reached it, and opens and clicks for emails. */
  async stats(id: string): Promise<Record<string, unknown>> {
    return this.client.call("GET", `/v1/automations/${enc(id)}/stats`);
  }

  /** Run an automation for one contact (by `email` or `contactId`), optionally sending to yourself. */
  async test(id: string, params: TestAutomationParams): Promise<Record<string, unknown>> {
    return this.client.call("POST", `/v1/automations/${enc(id)}/test`, { body: params });
  }

  /** Stop one contact's run. */
  async cancelRun(runId: string): Promise<{ id: string; status: "cancelled" }> {
    return this.client.call("POST", `/v1/automations/runs/${enc(runId)}/cancel`);
  }
}
