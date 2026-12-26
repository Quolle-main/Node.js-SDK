export interface QuolleConfig {
  /** Your Quolle API key (starts with `qle_`). Falls back to QUOLLE_API_KEY. */
  apiKey?: string;
  /** API base URL. Falls back to QUOLLE_BASE_URL, then https://api.quolle.com. */
  baseURL?: string;
  /** Per-request timeout in milliseconds. Default 30000. */
  timeout?: number;
  /** Retries for transient failures (429/5xx/network). Default 3. */
  maxRetries?: number;
}

/**
 * A file attached to an email. Provide either `content` (raw bytes base64-encoded)
 * or `path` (a URL Quolle fetches at send time). Set `contentId` to embed the
 * file inline via `<img src="cid:the-id">`. Up to 20 attachments, 10 MB total.
 */
export interface Attachment {
  filename: string;
  content?: string; // base64
  path?: string; // remote URL, fetched at send
  contentType?: string;
  contentId?: string;
}

/** Per-call options for send / sendBatch. */
export interface SendOptions {
  /** Idempotency key — safe retries never send twice. */
  idempotencyKey?: string;
}

interface SendEmailShared {
  from: string;
  to: string | string[];
  /** Copies, shown to everyone. `to`, `cc` and `bcc` together take at most 50 addresses. Not on sendBatch. */
  cc?: string | string[];
  /** Blind copies, not shown to the other recipients. Counted in the same 50. Not on sendBatch. */
  bcc?: string | string[];
  /** Where replies go: one address, or up to 10. */
  replyTo?: string | string[];
  /**
   * Extra email headers, up to 12, such as `{ "X-Entity-Ref-ID": "order-123" }`.
   * Values are printable ASCII, 1–995 characters. Headers Quolle sets (From,
   * To, Subject, Message-ID, List-Unsubscribe, X-SES-*, X-Quolle-*, …) are refused.
   */
  headers?: Record<string, string>;
  /** The topic this email is about: contacts who opted out of it are skipped. */
  topicId?: string;
  scheduledAt?: string;
  attachments?: Attachment[];
  metadata?: Record<string, unknown>;
  /**
   * Message stream. `transactional` (the default) or `marketing`. Marketing
   * mail gets one-click unsubscribe headers and a footer link, and honours
   * unsubscribes; transactional mail never does.
   */
  type?: "transactional" | "marketing";
}

/**
 * Either raw `html` (with a `subject`) or a `template` slug with `variables`.
 * With a template the subject is optional — the template supplies its own.
 */
export type SendEmailPayload = SendEmailShared &
  (
    | { html: string; subject: string; text?: string; template?: never; variables?: never }
    | {
        template: string;
        subject?: string;
        variables?: Record<string, unknown>;
        html?: never;
        text?: never;
      }
  );

/**
 * An email triggered from a USSD session. Address it by `to`, or by
 * `phoneNumber` for a subscriber whose email Quolle resolves. Raw HTML only.
 */
export interface USSDEmailPayload {
  from: string;
  to?: string;
  phoneNumber?: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  cc?: string | string[];
  bcc?: string | string[];
  metadata?: Record<string, unknown>;
}

export interface Email {
  id: string;
  from: string;
  to: string;
  subject: string;
  status:
    | "queued"
    | "scheduled"
    | "sending"
    | "sent"
    | "delivered"
    | "bounced"
    | "complained"
    | "suppressed"
    | "failed"
    | "cancelled";
  provider?: string;
  messageId?: string;
  opensCount: number;
  clicksCount: number;
  openedAt?: string;
  clickedAt?: string;
  sentAt?: string;
  scheduledAt?: string;
  createdAt: string;
}

export interface WebhookEvent {
  event: string;
  /** Stable per event; the same id arrives on every retry (also the Quolle-Event-Id header). Use it to dedupe. */
  eventId: string;
  emailId?: string;
  to?: string[];
  subject?: string;
  status?: string;
  timestamp?: string;
  messageId?: string;
  [key: string]: unknown;
}

// ── Domains ──────────────────────────────────────────────────────────────────

export interface Domain {
  id: string;
  domain: string;
  /** `pending`, `verified` or `failed`. */
  status: string;
  dnsProvider: string | null;
  dnsPublished: boolean;
  verificationError: string | null;
  trackingEnabled: boolean;
  trackingDomain: string | null;
  trackingDomainVerified: boolean;
  createdAt: string;
  /** Present once verified: the 14-day warm-up, with today's caps while it runs. */
  warmup?: {
    capped: boolean;
    day: number;
    dailyLimits: { transactional: number; marketing: number } | null;
    graduatesAt: string | null;
    sentToday?: { transactional: number; marketing: number };
    resetsAt?: string;
  };
  [key: string]: unknown;
}

export interface CreateDomainResult {
  domain: Domain;
  /** The DNS records to publish at your DNS provider. */
  dnsRecords: Record<string, unknown>[];
  isCloudflare: boolean;
  message: string;
  [key: string]: unknown;
}

// ── API keys ─────────────────────────────────────────────────────────────────

export interface ApiKey {
  id: string;
  name: string;
  /** Last characters of the key, for recognising it. */
  preview: string | null;
  /** `full` (everything) or `sending` (send email and read its status). */
  scope: "full" | "sending";
  /** Sending domains the key is limited to; empty means any. */
  domains: string[];
  expiresAt: string | null;
  expired: boolean;
  createdBy: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface CreateApiKeyParams {
  name: string;
  /** Default `full`. A `sending` key can only send email and read its status. */
  scope?: "full" | "sending";
  /** Limit the key to these verified sending domains. */
  domains?: string[];
  /** Days until the key stops working. Omit for no expiry. */
  expiresInDays?: number;
}

export interface CreatedApiKey {
  /** The key itself (`qle_…`). Shown once; store it now. */
  key: string;
  id: string;
  name: string;
  scope: "full" | "sending";
  domains: string[];
  expiresAt: string | null;
}

// ── Webhook endpoints ────────────────────────────────────────────────────────

export interface Webhook {
  id: string;
  url: string;
  events: string[];
  /** Always masked when read back; the real secret is returned only by create and rotateSecret. */
  secret: string | null;
  createdAt: string;
}

export interface CreatedWebhook {
  id: string;
  url: string;
  events: string[];
  /** The signing secret (`whsec_…`). Shown once; store it now. */
  secret: string;
}

export interface WebhookTestResult {
  eventId: string;
  ok: boolean;
  /** Your endpoint's HTTP status, when it answered. */
  status: number | null;
  ms: number | null;
  error: string | null;
}

export interface WebhookDelivery {
  id: string;
  eventId: string;
  event: string;
  status: "succeeded" | "pending" | "failed";
  attempts: number;
  responseStatus: number | null;
  responseMs: number | null;
  lastError: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export class QuolleError extends Error {
  /**
   * The API's stable, machine-readable error code (e.g. `validation_error`,
   * `rate_limit_exceeded`, `warmup_limit_exceeded`). Branch on this, not on
   * the message. Undefined for network failures.
   */
  public code?: string;

  constructor(
    message: string,
    public statusCode: number,
    public data?: Record<string, unknown>,
    code?: string
  ) {
    super(message);
    this.name = "QuolleError";
    this.code = code;
  }

  get status(): number {
    return this.statusCode;
  }
}

// ── Contacts ──────────────────────────────────────────────────────────────────

export interface ContactList {
  id: string;
  name: string;
  contactCount: number;
  doubleOptIn?: boolean;
  doubleOptInFrom?: string | null;
  doubleOptInRedirect?: string | null;
  createdAt: string;
  [key: string]: unknown;
}

export interface UpdateContactListParams {
  name?: string;
  /** New contacts get a confirmation email and stay `pending` until they click it. */
  doubleOptIn?: boolean;
  /** Sender for the confirmation email, e.g. `"Acme <hello@mail.acme.com>"`. */
  doubleOptInFrom?: string | null;
  /** Where the confirmation link lands after confirming. */
  doubleOptInRedirect?: string | null;
}

export interface SignupForm {
  enabled: boolean;
  key: string | null;
  /** The URL a website form posts to. */
  endpoint: string | null;
  /** Sites allowed to post to it. Empty = any. */
  origins: string[];
  redirectUrl: string | null;
  doubleOptIn: boolean;
  /** A ready-to-paste HTML form. */
  embedHtml: string | null;
}

export interface SignupFormParams {
  enabled: boolean;
  origins?: string[];
  redirectUrl?: string | null;
  /** Issue a new form key; the old endpoint stops accepting sign-ups. */
  rotate?: boolean;
}

export interface Contact {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone?: string | null;
  metadata: Record<string, unknown> | null;
  unsubscribed: boolean;
  /** `"pending"` until a double opt-in confirmation is clicked. */
  optInStatus: "confirmed" | "pending" | string;
  createdAt: string;
  [key: string]: unknown;
}

export interface ContactPage {
  contacts: Contact[];
  /** Page-number responses only. Cursor responses (`after`/`before`) carry just `has_more`. */
  pagination?: { total: number; page: number; limit: number; pages: number };
  has_more?: boolean;
}

export interface CreateContactParams {
  email: string;
  firstName?: string;
  lastName?: string;
  /** Custom fields, usable in segments and merge tags. */
  metadata?: Record<string, unknown>;
}

/** Set when an address looks mistyped (e.g. `gamil.com`). The contact is still created. */
export interface ContactWarning {
  code: "possible_typo" | string;
  message: string;
  suggestion: string;
  /** `"certain"` for a known misspelling. */
  confidence: string;
}

/**
 * What `contacts.create` returns: the contact, when the call added it (new, or
 * an existing contact joining this list); or `{ duplicate: true, contact }`
 * when the address was already on this list and nothing changed.
 */
export type CreatedContact =
  | (Contact & { duplicate?: undefined; confirmationSent?: boolean; warning?: ContactWarning })
  | { duplicate: true; contact: Contact };

/** How the people in an import agreed to hear from you. Required: bought or scraped lists can't be imported. */
export type ConsentSource = "signup_form" | "customers" | "event" | "other_opt_in";

export interface ImportContactsParams {
  /** CSV with an `email` column: the file's contents, or a Blob/File. */
  file: string | Uint8Array | Blob;
  consent: ConsentSource;
  /** Known misspelled domains: skipped (default), corrected, or kept as they are. */
  typos?: "skip" | "fix" | "keep";
  /** File name sent with the upload. Defaults to `contacts.csv`. */
  filename?: string;
}

export interface ImportContactsResult {
  imported: number;
  skipped: number;
  duplicates: number;
  updated: number;
  noMailServer: number;
  suppressed: number;
  blocklisted: number;
  typosSkipped: number;
  typosFixed: number;
  errors: unknown[];
  customFields: { key: string; header: string }[];
  ignoredColumns: string[];
  message: string;
  [key: string]: unknown;
}

// ── Segments ──────────────────────────────────────────────────────────────────

/** A segment rule. See `quolle.segments.fields()` for what a rule can test. */
export type SegmentRule = Record<string, unknown>;

export interface Segment {
  id: string;
  name: string;
  rule: SegmentRule;
  /** How many contacts match now. */
  contacts: number;
  createdAt: string;
  updatedAt: string;
}

// ── Topics ────────────────────────────────────────────────────────────────────

export interface Topic {
  id: string;
  name: string;
  description: string | null;
  position: number;
  archived: boolean;
  /** How many people opted out of this topic. */
  optedOut: number;
  createdAt: string;
}

export interface TopicOptOuts {
  topic: { id: string; name: string };
  optOuts: { email: string; name: string | null; optedOutAt: string }[];
}

// ── Suppressions and blocklist ────────────────────────────────────────────────

export type SuppressionReason = "manual" | "bounce" | "validation" | "complaint" | "unsubscribed";

export interface Suppression {
  email: string;
  reason: SuppressionReason;
  detail: string;
  /** False for complaints and unsubscribes: only the recipient can undo those. */
  removable: boolean;
  createdAt: string;
}

export interface SuppressionPage {
  data: Suppression[];
  total: number;
  nextCursor: string | null;
  reactivations: { used: number; limit: number; windowDays: number };
}

export interface ListSuppressionsParams {
  email?: string;
  reason?: SuppressionReason;
  /** ISO 8601. */
  since?: string;
  cursor?: string;
  limit?: number;
}

export interface BlocklistEntry {
  id: string;
  pattern: string;
  createdAt: string;
  [key: string]: unknown;
}

// ── Campaigns ─────────────────────────────────────────────────────────────────

export interface CampaignParams {
  listId: string;
  from: string;
  subject: string;
  html: string;
  name?: string;
  replyTo?: string;
  /** Only people who haven't opted out of this topic. */
  topicId?: string | null;
  /** Only the list's contacts matching this saved segment. */
  segmentId?: string | null;
  /**
   * A coupon offer (`offers.create`). Each recipient is given their own code,
   * shown in the message as {{offerCode}}. An uploaded offer must have a code
   * left for every recipient.
   */
  offerId?: string | null;
}

export interface CreateCampaignParams extends CampaignParams {
  /** ISO 8601. Omit to send now. */
  scheduledAt?: string;
  /**
   * The saved template it started from (see `campaigns.fromTemplate`),
   * recorded with the template's version for the campaign's report. The
   * `html` you pass is what's sent; this changes nothing about the message.
   */
  templateId?: string | null;
}

/**
 * Why a campaign is held, or why a due scheduled one hasn't gone out yet.
 * A campaign is held when something stops it part-way through; the people it
 * hasn't reached wait. `resumable`: the account stopped it (an unpaid or
 * lapsed marketing plan, a plan limit, a sending domain that stopped
 * verifying) and you can `campaigns.resume` it once that's dealt with.
 * Otherwise Quolle stopped it (spam complaints, bounces, a failed test batch)
 * and support resumes it; you can still `cancel` it.
 */
export interface CampaignHold {
  /** e.g. "subscription_past_due", "plan_limit_exceeded", "domain_not_verified", "account_paused", "test_batch_failed". */
  code: string;
  message: string | null;
  resumable: boolean;
}

export interface CampaignLink {
  /** Scheme, host and path: query strings and fragments don't split a link. */
  url: string;
  /** The link's words in the campaign, when found ("Image: …" for an image link). */
  label: string | null;
  /** Every click, repeats included. */
  clicks: number;
  /** People who clicked it at least once. */
  people: number;
  firstClickedAt: string;
  lastClickedAt: string;
}

export interface CampaignLinks {
  /** Most clicked first, up to 100. */
  links: CampaignLink[];
  /** People who clicked any link. */
  people: number;
  clicks: number;
  /** When per-link recording began for this campaign; null if nothing is recorded. */
  since: string | null;
}

/** A saved template, ready to start a campaign from. */
export interface TemplateForCampaign {
  templateId: string;
  name: string;
  version: number | null;
  draft: boolean;
  subject: string;
  /** With its layout wrapped around it. Merge tags are left as written. */
  html: string;
  /** Merge tags no contact has (a transactional template's `{{code}}`, say): the preflight would block them. */
  unknownFields: string[];
}

export type CreateCampaignResult =
  | { id: string; status: "sending"; recipientCount: number }
  | { id: string; status: "scheduled"; scheduledAt: string; estimatedRecipients: number };

export interface CampaignSummary {
  id: string;
  name: string | null;
  subject: string;
  /** "draft", "scheduled", "sending", "sent", "cancelled" or "held". */
  status: string;
  /** Why it's held, or why a due scheduled campaign is waiting. Null otherwise. */
  hold: CampaignHold | null;
  from: string;
  scheduledAt: string | null;
  sentAt: string | null;
  createdAt: string;
  recipients: number;
  delivered: number;
  bounced: number;
  opened: number;
  [key: string]: unknown;
}

export interface Campaign {
  id: string;
  name: string | null;
  subject: string;
  from: string;
  /** "draft", "scheduled", "sending", "sent", "cancelled" or "held". */
  status: string;
  /** Why it's held, or why a due scheduled campaign is waiting. Null otherwise. */
  hold: CampaignHold | null;
  /** The saved template it started from, if any. */
  sourceTemplate: { id: string; name: string | null; version: number | null } | null;
  /** The coupon offer it handed out, if any. */
  offer?: { id: string; name: string; description: string | null; kind: OfferKind } | null;
  /** What it earned. Null for a draft. */
  revenue?: CampaignRevenue | null;
  scheduledAt: string | null;
  sentAt: string | null;
  createdAt: string;
  stats: Record<string, unknown>;
  dispatch: Record<string, unknown>;
  /** A draft's content, present only while the campaign is a draft. */
  draft?: DraftContent;
  recipients: {
    email: string;
    status: string;
    skipReason: string | null;
    openedAt: string | null;
    clickedAt: string | null;
    opensCount: number;
    clicksCount: number;
  }[];
}

export type RecipientFilter =
  | "all" | "delivered" | "opened" | "not_opened" | "clicked" | "bounced" | "unsubscribed" | "skipped";

export interface ListRecipientsParams {
  filter?: RecipientFilter;
  /** Search by address. */
  q?: string;
  cursor?: string;
  limit?: number;
}

export interface RecipientPage {
  recipients: Record<string, unknown>[];
  nextCursor: string | null;
  total: number;
}

export interface CampaignAudiencePreview {
  recipientCount: number;
  /** Up to five addresses that would be mailed. */
  sample: string[];
  note: string;
}

export interface MarketingPlanUsage {
  plan: Record<string, unknown> | null;
  subscribed: boolean;
  contacts: number;
  contactLimit: number | null;
  monthlySendLimit: number | null;
  sentThisMonth: number;
  unlimitedSends: boolean;
  periodEnd: string | null;
  paused: boolean;
  pausedReason: string | null;
  accountApproved: boolean;
}

// ── Automations ───────────────────────────────────────────────────────────────

export type AutomationStepType =
  | "trigger"
  | "delay"
  | "send_email"
  | "condition"
  | "wait_for_event"
  | "contact_update"
  | "contact_delete"
  | "add_to_topic"
  | "add_to_list"
  | "webhook";

/**
 * One step. Its `config` depends on the type, for example:
 * - `trigger`: `{ on: "event", eventName }`, `{ on: "list", listId }` or `{ on: "date", dateField, offsetDays? }`
 * - `send_email`: `{ template: "<slug>", from: "Acme <hello@…>" }`
 * - `delay`: `{ duration: "2d" }`
 * - `wait_for_event`: `{ eventName }`
 * - `add_to_list` / `add_to_topic`: `{ listId }` / `{ topicId }`
 */
export interface AutomationStep {
  /** Unique within the automation; connections refer to it. */
  key: string;
  type: AutomationStepType;
  config?: Record<string, unknown>;
}

export interface AutomationConnection {
  from: string;
  to: string;
  /** Which branch of a `condition` this follows. */
  type?: string;
}

export interface AutomationParams {
  name: string;
  steps: AutomationStep[];
  connections: AutomationConnection[];
  topicId?: string | null;
  /** Editor positions by step key. */
  layout?: Record<string, { x: number; y: number }>;
}

export interface Automation {
  id: string;
  name: string;
  topicId: string | null;
  status: "draft" | "active" | "disabled" | "archived" | string;
  version: number;
  steps: AutomationStep[];
  connections: AutomationConnection[];
  layout: Record<string, { x: number; y: number }> | null;
  createdAt: string;
  updatedAt: string;
  /** In `list()`: runs by state. */
  runs?: { running: number; completed: number; failed: number };
  [key: string]: unknown;
}

export interface AutomationRun {
  id: string;
  contactId: string;
  contactEmail: string | null;
  status: string;
  version: number;
  currentStepKey: string | null;
  endedReason: string | null;
  lastError: string | null;
  startedAt: string;
  endedAt: string | null;
  steps: unknown;
}

export interface TestAutomationParams {
  email?: string;
  contactId?: string;
  /** Event payload, for automations that start on an event. */
  payload?: Record<string, unknown>;
  events?: string[];
  /** Send the emails to yourself instead of the contact. */
  sendToMe?: boolean;
}

// ── Templates ─────────────────────────────────────────────────────────────────

export interface Template {
  id: string;
  slug: string;
  name: string;
  subject: string;
  /** Handlebars HTML. Not included in `list()`. */
  body?: string;
  textBody?: string | null;
  /** Layout slug, or null. */
  layout: string | null;
  /** A draft can't be sent. */
  draft?: boolean;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface CreateTemplateParams {
  /** Lower-case letters, digits and dashes; what you send with. */
  slug: string;
  name: string;
  subject: string;
  /** Handlebars HTML; checked when saved. */
  body: string;
  textBody?: string;
  /** Slug of a layout to wrap it in. */
  layout?: string;
  draft?: boolean;
}

export interface UpdateTemplateParams {
  slug?: string;
  name?: string;
  subject?: string;
  body?: string;
  /** `null` removes the plain-text version. */
  textBody?: string | null;
  /** `null` detaches the layout. */
  layout?: string | null;
  draft?: boolean;
}

/** ISO 8601 date range for template stats. */
export interface DateRange {
  from?: string;
  to?: string;
}

export interface TemplateVersion {
  id: string;
  versionNumber: number;
  name: string;
  subject: string;
  /** Only on `version()`. */
  body?: string;
  textBody?: string | null;
  createdAt: string;
}

export interface CampaignPreflight {
  /** False when any issue is `blocking`: the campaign would be refused. */
  ok: boolean;
  issues: { code: string; severity: "blocking" | "warning"; message: string; fix: string }[];
}

// ── Added 24 Dec 2026 ─────────────────────────────────────────────────────────

/** Cursor paging: the id of the last row you have (`after`) or the first (`before`). */
export interface CursorParams {
  limit?: number;
  after?: string;
  before?: string;
}

/** What an email carried. Quolle keeps the record, not the files. */
export interface EmailAttachmentRecord {
  filename: string;
  contentType: string | null;
  /** Bytes, for files sent as `content`. */
  size: number | null;
  contentId?: string;
  path?: string;
}

export interface ShareLink {
  url: string;
  expiresAt: string;
}

export interface CampaignPage {
  broadcasts: CampaignSummary[];
  has_more: boolean;
}

/** A draft's fields. All optional; `null` clears one. */
export interface DraftParams {
  name?: string | null;
  listId?: string | null;
  from?: string;
  replyTo?: string | null;
  subject?: string;
  html?: string;
  topicId?: string | null;
  segmentId?: string | null;
  /** Start from a saved template (its id or slug). */
  templateId?: string | null;
  /** A coupon offer; each recipient gets their own code. */
  offerId?: string | null;
}

export interface DraftContent {
  listId: string | null;
  fromAddress: string;
  replyTo: string | null;
  subject: string;
  html: string;
  topicId: string | null;
  segmentId: string | null;
  offerId?: string | null;
  sourceTemplateId: string | null;
}

export interface CampaignDraft extends DraftContent {
  id: string;
  name: string | null;
  status: "draft" | string;
  createdAt: string;
}

export type SendDraftResult =
  | { id: string; status: "sending"; recipientCount: number }
  | { id: string; status: "scheduled"; scheduledAt: string; estimatedRecipients: number };

export interface BatchSuppressResult {
  suppressed: number;
  data: { email: string; reason: string; createdAt: string }[];
}

export interface BatchUnsuppressResult {
  removed: string[];
  /** Addresses that stayed, each with why (complaint, unsubscribe, bounced again). */
  failed: { email: string; code: string; error: string }[];
}

/** A contact read on its own: its lists, and the topics it opted out of. */
export interface ContactDetail extends Contact {
  lists: { id: string; name: string }[];
  optedOutOfTopics: string[];
}

export interface AccountContactsParams extends CursorParams {
  /** Part of an address. */
  email?: string;
  listId?: string;
  unsubscribed?: boolean;
}

export interface AccountContactPage {
  contacts: Contact[];
  has_more: boolean;
}

export interface CreateAccountContactParams extends CreateContactParams {
  phone?: string;
  /** Lists to add it to, up to 20. None is fine: it's still in your account. */
  listIds?: string[];
}

export interface UpdateContactParams {
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  /** Merged: keys given replace those keys, `null` removes one, the rest stay. */
  metadata?: Record<string, unknown>;
  /** Only `true`: opting back in is the contact's to do. */
  unsubscribed?: true;
}

export type ContactPropertyType = "string" | "number" | "boolean" | "date";

export interface ContactProperty {
  id: string;
  key: string;
  type: ContactPropertyType;
  description: string | null;
  createdAt: string;
  [key: string]: unknown;
}

export interface ContactImport {
  id: string;
  listId: string | null;
  status: string;
  imported: number;
  updated: number;
  duplicates: number;
  skipped: number;
  createdAt: string;
  /** Only on `imports.get()`. */
  summary?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface ContactImportPage {
  imports: ContactImport[];
  has_more: boolean;
}

export interface RequestLog {
  id: string;
  apiKeyId: string | null;
  method: string;
  path: string;
  route: string | null;
  status: number;
  durationMs: number;
  userAgent: string | null;
  ip: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface RequestLogParams extends CursorParams {
  /** An exact status (`422`) or a class (`"4xx"`). */
  status?: number | string;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  apiKeyId?: string;
}

export interface RequestLogPage {
  data: RequestLog[];
  has_more: boolean;
}

// ── Purchases: what a campaign earned ─────────────────────────────────────────

export interface PurchaseParams {
  /** Your order number. Reporting it again records nothing new (`duplicate: true`). */
  orderId: string;
  /** The buyer. Or give `contactId`. */
  email?: string;
  contactId?: string;
  /** The total paid in major units: 15000.5 is ₦15,000.50. A string is accepted. */
  amount: number | string;
  /** Three letters. Defaults to NGN. */
  currency?: string;
  /** The coupon code used, if any. A Quolle offer code is marked redeemed. */
  code?: string;
  /** ISO 8601: when it was paid. Defaults to now. */
  occurredAt?: string;
  metadata?: Record<string, unknown>;
}

export interface Purchase {
  id: string;
  orderId: string;
  email: string;
  contactId: string | null;
  amount: number;
  currency: string;
  /** How it arrived: "api", "snippet", "shopify" or "woocommerce". */
  source: string;
  occurredAt: string;
  refundedAt: string | null;
  couponCode: string | null;
  /** The campaign credited, if any. */
  campaignId: string | null;
  /** "code" (its coupon was used) or "click" (last campaign clicked within 7 days). */
  attributedBy: "code" | "click" | null;
  clickedAt: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface RecordedPurchase {
  purchase: Purchase;
  /** The order was already recorded; nothing changed. */
  duplicate: boolean;
}

export interface ListPurchasesParams {
  campaignId?: string;
  email?: string;
  limit?: number;
  /** Cursor paging: an id from the previous page. */
  after?: string;
  before?: string;
}

export interface PurchasePage {
  data: Purchase[];
  has_more: boolean;
}

export interface CampaignRevenue {
  purchases: number;
  buyers: number;
  /** Per currency, refunds left out. */
  revenue: { currency: string; amount: number }[];
  byCode: number;
  byClick: number;
  refunded: number;
  /** Buyers as a share of delivered, one decimal. */
  conversionRate: number;
  windowDays: number;
}

// ── Offers: a coupon code per recipient ───────────────────────────────────────

/** "generated": Quolle makes a unique code per recipient. "uploaded": your own codes, one each. */
export type OfferKind = "generated" | "uploaded";

export interface CreateOfferParams {
  name: string;
  /** What the code gets them: "15% off your next order". */
  description?: string | null;
  kind: OfferKind;
  /** Generated codes only: "XMAS" makes XMAS-7KQ2MP4D. */
  prefix?: string | null;
  /** ISO 8601. */
  expiresAt?: string | null;
  /** Uploaded offers may bring their codes here (up to 10,000). */
  codes?: string[];
}

export interface UpdateOfferParams {
  name?: string;
  description?: string | null;
  expiresAt?: string | null;
  /** true withdraws the offer: its codes stop working and no campaign can use it. */
  archived?: boolean;
}

export interface Offer {
  id: string;
  name: string;
  description: string | null;
  kind: OfferKind;
  prefix: string | null;
  expiresAt: string | null;
  archived: boolean;
  /** `available` is null for a generated offer: it never runs out. */
  codes: { total: number; assigned: number; redeemed: number; available: number | null };
  createdAt: string;
}

export interface UploadCodesResult {
  added: number;
  /** Already in your account. */
  duplicates: number;
  /** Not a usable code (3–64 letters, digits, - or _), up to 20 shown. */
  invalid: string[];
}

export interface OfferCode {
  id: string;
  code: string;
  email: string | null;
  campaignId: string | null;
  assignedAt: string | null;
  redeemedAt: string | null;
  orderId: string | null;
  createdAt: string;
}

export type OfferCodeStatus = "all" | "available" | "assigned" | "redeemed";

export interface ListOfferCodesParams {
  status?: OfferCodeStatus;
  limit?: number;
  after?: string;
  before?: string;
}

export interface OfferCodePage {
  data: OfferCode[];
  has_more: boolean;
}

export interface CodeCheck {
  code: string;
  valid: boolean;
  /** Why not, when not. */
  reason: "redeemed" | "expired" | "archived" | null;
  offer: { id: string; name: string; description: string | null; expiresAt: string | null };
  email: string | null;
  campaignId: string | null;
  assignedAt: string | null;
  redeemedAt: string | null;
  orderId: string | null;
}
