import type { Quolle } from "./client";
import type {
  CampaignParams,
  CreateCampaignParams,
  CreateCampaignResult,
  CampaignSummary,
  Campaign,
  CampaignPreflight,
  CampaignAudiencePreview,
  ListRecipientsParams,
  RecipientPage,
  RecipientFilter,
  MarketingPlanUsage,
  CampaignLinks,
  TemplateForCampaign,
  CampaignPage,
  CursorParams,
  DraftParams,
  CampaignDraft,
  SendDraftResult,
} from "./types";

const enc = encodeURIComponent;

/**
 * Marketing campaigns to a contact list, exposed as `client.campaigns`. (The
 * API calls them broadcasts: these are the `/v1/broadcasts` routes.) Needs a
 * marketing plan and an approved account.
 */
export class CampaignsResource {
  constructor(private readonly client: Quolle) {}

  /** Campaigns, newest first, with delivery and engagement counts (50 by default; see `listPage`). */
  async list(params: CursorParams = {}): Promise<CampaignSummary[]> {
    return this.listPage(params).then((r) => r.broadcasts);
  }

  /**
   * One page of campaigns with `has_more`: `limit` up to 100, then `after` the
   * last id for the next page.
   */
  async listPage(params: CursorParams = {}): Promise<CampaignPage> {
    return this.client.call("GET", "/v1/broadcasts", { query: { ...params } });
  }

  // ── Drafts ────────────────────────────────────────────────────────────────

  /**
   * Save a campaign without sending it. Every field is optional; send it later
   * with `sendDraft`. Read it back with `get(id)`: a draft carries `draft`.
   */
  async createDraft(params: DraftParams = {}, options: { idempotencyKey?: string } = {}): Promise<CampaignDraft> {
    return this.client
      .call<{ draft: CampaignDraft }>("POST", "/v1/broadcasts/drafts", {
        body: params,
        headers: options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : undefined,
      })
      .then((r) => r.draft);
  }

  /** Change a draft: only the fields given; `null` clears one. 409 once it isn't a draft. */
  async updateDraft(id: string, params: DraftParams): Promise<CampaignDraft> {
    return this.client.call<{ draft: CampaignDraft }>("PATCH", `/v1/broadcasts/${enc(id)}`, { body: params }).then((r) => r.draft);
  }

  /** Copy any campaign, sent or not, into a new draft with no recipients or results. */
  async duplicate(id: string): Promise<CampaignDraft> {
    return this.client.call<{ draft: CampaignDraft }>("POST", `/v1/broadcasts/${enc(id)}/duplicate`).then((r) => r.draft);
  }

  /** Delete a draft. A campaign that was scheduled or sent keeps its history (409); cancel it instead. */
  async deleteDraft(id: string): Promise<{ id: string; deleted: true }> {
    return this.client.call("DELETE", `/v1/broadcasts/${enc(id)}`);
  }

  /**
   * Send a draft now, or at `scheduledAt`. It goes through the same checks as
   * `create`; an incomplete draft gets 400 with `fields` naming what's missing
   * and stays a draft. Pass `idempotencyKey` so a retry can't send it twice.
   */
  async sendDraft(
    id: string,
    params: { scheduledAt?: string | Date } = {},
    options: { idempotencyKey?: string } = {}
  ): Promise<SendDraftResult> {
    const scheduledAt = params.scheduledAt instanceof Date ? params.scheduledAt.toISOString() : params.scheduledAt;
    return this.client.call("POST", `/v1/broadcasts/${enc(id)}/send`, {
      body: scheduledAt ? { scheduledAt } : {},
      headers: options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : undefined,
    });
  }

  /**
   * Send a campaign now, or at `scheduledAt`. Unsubscribed, bounced and
   * complained addresses (and topic opt-outs) are left out automatically.
   * Pass `idempotencyKey` so a retried call can't send it twice.
   */
  async create(params: CreateCampaignParams, options: { idempotencyKey?: string } = {}): Promise<CreateCampaignResult> {
    return this.client.call("POST", "/v1/broadcasts", {
      body: params,
      headers: options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : undefined,
    });
  }

  /** One campaign with its stats, dispatch outcome and per-recipient activity. */
  async get(id: string): Promise<Campaign> {
    return this.client.call("GET", `/v1/broadcasts/${enc(id)}`);
  }

  /** Cancel a draft, scheduled, sending or held campaign. `stopped` is how many won't be mailed. */
  async cancel(id: string): Promise<{ message: string; stopped?: number }> {
    return this.client.call("POST", `/v1/broadcasts/${enc(id)}/cancel`);
  }

  /**
   * Send the rest of a campaign your account stopped part-way (`hold.resumable`
   * is true): once the plan is paid, upgraded, or the domain verifies again.
   * The plan, limits and domain are checked again for everyone still waiting;
   * if one still stands it throws with that reason (e.g. `subscription_past_due`).
   * A campaign Quolle held throws 403: contact support, or cancel it.
   */
  async resume(id: string): Promise<{ message: string; remaining: number }> {
    return this.client.call("POST", `/v1/broadcasts/${enc(id)}/resume`);
  }

  /** Which links readers clicked, most clicked first, named by their words in the campaign. */
  async links(id: string): Promise<CampaignLinks> {
    return this.client.call("GET", `/v1/broadcasts/${enc(id)}/links`);
  }

  /**
   * The campaign report as file bytes: results, clicks per link and timing as
   * a PDF, or as an Excel workbook (`format: "xlsx"`) that adds every
   * recipient (up to 50,000). Times in `tz` (IANA, default Africa/Lagos).
   * Limited to 30 reports an hour per account.
   *
   *   fs.writeFileSync("report.pdf", await quolle.campaigns.report(id));
   */
  async report(id: string, params: { format?: "pdf" | "xlsx"; tz?: string } = {}): Promise<Uint8Array> {
    return this.client.call("GET", `/v1/broadcasts/${enc(id)}/report`, { query: params, responseType: "bytes" });
  }

  /**
   * A saved template's subject and HTML (layout included), to start a
   * campaign from. Pass its `templateId` to `create` to record where it came from.
   */
  async fromTemplate(templateId: string): Promise<TemplateForCampaign> {
    return this.client.call("GET", `/v1/broadcasts/from-template/${enc(templateId)}`);
  }

  /** Check a campaign before sending: unverified From domain, unknown merge tags, and so on. */
  async preflight(params: CampaignParams): Promise<CampaignPreflight> {
    return this.client.call("POST", "/v1/broadcasts/preflight", { body: params });
  }

  /** How many people a campaign would actually reach, after exclusions. */
  async preview(params: { listId: string; topicId?: string | null; segmentId?: string | null }): Promise<CampaignAudiencePreview> {
    return this.client.call("POST", "/v1/broadcasts/preview", { body: params });
  }

  /** Send one test copy to `to` (an address on your account or team). */
  async test(params: CampaignParams & { to: string }): Promise<{ id: string; message: string }> {
    return this.client.call("POST", "/v1/broadcasts/test", { body: params });
  }

  /** A campaign's recipients, filtered and paged (default 100, at most 500). */
  async recipients(id: string, params: ListRecipientsParams = {}): Promise<RecipientPage> {
    return this.client.call("GET", `/v1/broadcasts/${enc(id)}/recipients`, { query: { ...params } });
  }

  /** One recipient's activity on a campaign. */
  async recipient(id: string, recipientId: string): Promise<Record<string, unknown>> {
    return this.client.call("GET", `/v1/broadcasts/${enc(id)}/recipients/${enc(recipientId)}`);
  }

  /** A campaign's recipients as CSV text, e.g. `filter: "not_opened"` for a resend list. */
  async exportRecipients(id: string, params: { filter?: RecipientFilter } = {}): Promise<string> {
    return this.client.call("GET", `/v1/broadcasts/${enc(id)}/recipients/export`, {
      query: params,
      responseType: "text",
    });
  }

  /** When your marketing mail gets opened, by day and hour, to choose a send time. */
  async sendTimeInsights(
    params: { campaignId?: string; days?: number; tz?: string } = {}
  ): Promise<Record<string, unknown>> {
    return this.client.call("GET", "/v1/broadcasts/insights/send-time", { query: params });
  }

  /** Marketing plan, contact and monthly send usage. */
  async planUsage(): Promise<MarketingPlanUsage> {
    return this.client.call("GET", "/v1/broadcasts/plan/usage");
  }
}
