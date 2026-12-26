# Quolle Node.js SDK

Official Node.js / TypeScript client for the [Quolle](https://quolle.com) email API.

## Install

```bash
npm install @quolle/sdk
```

Requires Node.js 20+. No third-party dependencies.

## Quick start

```typescript
import { Quolle } from "@quolle/sdk";

const quolle = new Quolle("qle_..."); // or set QUOLLE_API_KEY

const { id } = await quolle.emails.send({
  from: "hello@mail.yourdomain.com",
  to: "customer@example.com",
  subject: "Welcome!",
  html: "<h1>Thanks for signing up</h1>",
});

console.log("Queued:", id);
```

You can also configure the client with an object:

```typescript
const quolle = new Quolle({ apiKey: "qle_...", maxRetries: 5, timeout: 20000 });
```

## Sending

### Multiple recipients

```typescript
await quolle.emails.send({
  from: "hello@mail.yourdomain.com",
  to: ["a@example.com", "b@example.com"],
  subject: "Announcement",
  html: "<p>Hello everyone</p>",
});
```

### Copies, reply-to and headers

```typescript
await quolle.emails.send({
  from: "hello@mail.yourdomain.com",
  to: "ada@example.com",
  cc: "accounts@example.com",                  // to + cc + bcc: at most 50 addresses
  bcc: ["audit@yourdomain.com"],
  replyTo: ["support@yourdomain.com", "ada.manager@yourdomain.com"],  // up to 10
  headers: { "X-Entity-Ref-ID": "order-1042" }, // up to 12 of your own headers
  topicId: "topic_product_news",               // skipped if the contact opted out of it
  subject: "Your order",
  html: "<p>…</p>",
});
```

`cc` and `bcc` aren't accepted on `sendBatch`.

### Templates

```typescript
await quolle.emails.send({
  from: "hello@mail.yourdomain.com",
  to: "customer@example.com",
  template: "welcome-email",
  variables: { firstName: "Amaka", planName: "Starter" },
});
```

### Scheduled send

```typescript
await quolle.emails.send({
  from: "hello@mail.yourdomain.com",
  to: "customer@example.com",
  subject: "Your weekly digest",
  html: "<p>Here's what happened this week.</p>",
  scheduledAt: "2026-12-25T09:00:00.000Z",
});
```

### Idempotency

Pass an idempotency key so retries never send twice:

```typescript
await quolle.emails.send(
  { from: "billing@mail.yourdomain.com", to: "customer@example.com",
    subject: "Invoice #1234", html: "<p>Your invoice is attached.</p>" },
  { idempotencyKey: "order_invoice_12345" }
);
```

### Batch

Up to 100 emails in one all-or-nothing request:

```typescript
const { queued, ids } = await quolle.emails.sendBatch([
  { from: "hello@mail.yourdomain.com", to: "a@example.com", subject: "Hi Alice", html: "<p>Hi Alice</p>" },
  { from: "hello@mail.yourdomain.com", to: "b@example.com", subject: "Hi Bob", html: "<p>Hi Bob</p>" },
]);
console.log(`Queued ${queued}:`, ids);
```

### Attachments

Attach files with `attachments`. Each item has a `filename` and **either** `content`
(base64 bytes) **or** `path` (a URL Quolle fetches at send time). The `attachment()`
helper reads and encodes a local file for you. Up to 20 files, 10 MB total.

```typescript
import { Quolle, attachment } from "@quolle/sdk";

await quolle.emails.send({
  from: "billing@mail.yourdomain.com",
  to: "customer@example.com",
  subject: "Your invoice",
  html: "<p>Invoice attached.</p>",
  attachments: [
    attachment("./invoice.pdf"),                       // local file → base64
    { filename: "terms.pdf", path: "https://files.acme.com/terms.pdf" }, // remote URL
  ],
});
```

Set `contentId` to embed an image inline: `attachment("./logo.png", { contentId: "logo" })`,
then reference it in your HTML with `<img src="cid:logo">`.

## Retrieve & cancel

```typescript
const email = await quolle.emails.get("a1b2c3d4-...");
console.log(email.status);      // queued | sending | sent | delivered | bounced | failed
console.log(email.opensCount);

await quolle.emails.cancel("a1b2c3d4-..."); // only while status === "scheduled"
await quolle.emails.reschedule("a1b2c3d4-...", new Date("2027-01-05T09:00:00Z")); // move it instead

const files = await quolle.emails.attachments("a1b2c3d4-..."); // names, types and sizes it carried
const { url } = await quolle.emails.share("a1b2c3d4-...", { expiresInHours: 24 }); // a view-only link
```

## Error handling

```typescript
import { Quolle, QuolleError } from "@quolle/sdk";

try {
  await quolle.emails.send({ from: "hello@mail.yourdomain.com", to: "customer@example.com",
                             subject: "Welcome!", html: "<h1>Welcome</h1>" });
} catch (err) {
  if (err instanceof QuolleError) {
    console.log(err.statusCode); // e.g. 402
    console.log(err.code);       // e.g. "monthly_quota_exceeded" — branch on this
    console.log(err.message);    // e.g. "Monthly limit reached"
    console.log(err.data);       // extra fields, e.g. { limit: 3000 }
  }
}
```

## Testing your integration

Send to a reserved test address to simulate any outcome without touching your
sending reputation: `delivered@test.quolle.com`, `bounced@test.quolle.com`,
`complained@test.quolle.com`, `suppressed@test.quolle.com`.

## Verifying webhooks

Confirm an incoming webhook really came from Quolle. Pass the **raw** request body,
the `Quolle-Signature` header, and your signing secret (`whsec_…`):

```typescript
import { Quolle } from "@quolle/sdk";

// In your webhook route (use the RAW body — do not re-serialize):
try {
  const event = quolle.webhooks.verify(
    rawBody,                          // string or Buffer
    req.headers["quolle-signature"] as string,
    "whsec_your_signing_secret"
  );
  console.log(event.event);          // e.g. "email.delivered"
} catch (err) {
  res.status(400).end();             // reject
}
```

`verifyWebhook(...)` is also exported standalone. Verification checks the HMAC-SHA256
signature and rejects timestamps outside a 5-minute window (replay protection).

## Domains, API keys and webhooks

These need a **full-access** API key. A sending-only key gets `403` with code `restricted_api_key`, so a key you ship in an app can't create keys or change your domains.

```ts
// Domains
const { domain, dnsRecords } = await quolle.domains.create("mail.example.com");
await quolle.domains.verify(domain.id);           // check DNS now
const domains = await quolle.domains.list();      // status and warm-up for each
await quolle.domains.records(domain.id, { check: true }); // each record's DNS status, and what was found
await quolle.domains.remove(domain.id);

// API keys
const { key } = await quolle.apiKeys.create({ name: "web app", scope: "sending", domains: ["mail.example.com"] });
const keys = await quolle.apiKeys.list();          // previews only; `key` is shown once
await quolle.apiKeys.rename(keys[0].id, "web app (old)");
await quolle.apiKeys.remove(keys[0].id);

// Every request made with your keys in the last 30 days
const { data, has_more } = await quolle.requestLogs.list({ status: "4xx", limit: 50 });
const older = await quolle.requestLogs.list({ after: data[data.length - 1].id });

// Webhook endpoints
const hook = await quolle.webhooks.create({ url: "https://example.com/hooks/quolle", events: ["email.delivered", "email.bounced"] });
// hook.secret (whsec_…) is shown once; store it for quolle.webhooks.verify(...)
await quolle.webhooks.test(hook.id);
const failed = await quolle.webhooks.deliveries(hook.id, { status: "failed" });
for (const d of failed) await quolle.webhooks.redeliver(hook.id, d.id);
const { secret } = await quolle.webhooks.rotateSecret(hook.id);

// Tracking
await quolle.domains.setTracking(domain.id, true);
await quolle.domains.setTrackingDomain(domain.id, "links.example.com");   // then verifyTrackingDomain()
```

## Contacts and lists

Everything from here on also needs a full-access key.

```ts
const list = await quolle.contacts.lists.create("Newsletter");
await quolle.contacts.lists.update(list.id, { doubleOptIn: true, doubleOptInFrom: "Acme <hello@mail.example.com>" });

await quolle.contacts.create(list.id, { email: "ada@example.com", firstName: "Ada", metadata: { plan: "pro" } });
const { contacts, pagination } = await quolle.contacts.list(list.id, { page: 1, limit: 100 });

// Import a CSV. `consent` says how these people agreed to hear from you, and is
// required: bought, rented or scraped lists can't be imported. Extra columns
// become custom fields.
const result = await quolle.contacts.import(list.id, {
  file: fs.readFileSync("customers.csv"),     // or a string, or a Blob
  consent: "customers",                        // signup_form | customers | event | other_opt_in
  typos: "fix",                                // gamil.com → gmail.com (default: skip them)
});
console.log(result.message);

// A sign-up form for your website
const form = await quolle.contacts.lists.setSignupForm(list.id, { enabled: true, origins: ["https://example.com"] });
console.log(form.embedHtml);
```

A contact belongs to your account, once per address; lists group them. Methods that take a contact accept its id or its email address:

```ts
await quolle.contacts.add({ email: "grace@example.com", listIds: [list.id] });   // or on no list at all
const page = await quolle.contacts.listAll({ email: "example.com", limit: 100 }); // then { after: lastId }
const grace = await quolle.contacts.retrieve("grace@example.com");                // with its lists and topic opt-outs
await quolle.contacts.update(grace.id, { metadata: { plan: "pro", trial: null } }); // merged; null removes a key
await quolle.contacts.addToList(grace.id, otherList.id);
await quolle.contacts.removeFromList(grace.id, list.id);
await quolle.contacts.segments(grace.id);                                         // segments it matches now
await quolle.contacts.delete(grace.id);                                           // off every list

// Typed fields: a declared field's values must match its type
await quolle.contacts.properties.create({ key: "renewsOn", type: "date", description: "Next renewal" });
// Each CSV import and what came of it
const { imports } = await quolle.contacts.imports.list();
```

Segments, topics, suppressions and the blocklist work the same way:

```ts
const pro = await quolle.segments.create({ name: "Pro", rule: { /* see quolle.segments.fields() */ } });
await quolle.segments.preview(pro.rule);            // { total, sample }

await quolle.topics.create({ name: "Product news" }); // kinds of mail a contact can opt out of
await quolle.suppressions.create("bounced@example.com");
await quolle.suppressions.createMany(["a@example.com", "b@example.com"]);  // up to 100
const { removed, failed } = await quolle.suppressions.removeMany(["a@example.com"]); // failed says why
await quolle.blocklist.create("competitor.example");  // an address or a whole domain
```

## Campaigns

Marketing campaigns to a list (the API's `/v1/broadcasts`). They need a marketing plan and an approved account. Unsubscribed, bounced and complained addresses, and topic opt-outs, are left out automatically.

```ts
const draft = { listId: list.id, from: "Acme <news@mail.example.com>", subject: "Hi {{firstName}}", html: "<p>…</p>" };

const { ok, issues } = await quolle.campaigns.preflight(draft);   // unverified domain, unknown merge tags…
const { recipientCount } = await quolle.campaigns.preview({ listId: list.id, segmentId: pro.id });
await quolle.campaigns.test({ ...draft, to: "me@example.com" });

const sent = await quolle.campaigns.create(
  { ...draft, segmentId: pro.id, scheduledAt: "2027-01-05T09:00:00Z" },
  { idempotencyKey: "jan-newsletter" }                            // a retry can't send it twice
);

const campaign = await quolle.campaigns.get(sent.id);              // stats, dispatch, recipients
const csv = await quolle.campaigns.exportRecipients(sent.id, { filter: "not_opened" });
const { links } = await quolle.campaigns.links(sent.id);           // what people clicked
fs.writeFileSync("report.pdf", await quolle.campaigns.report(sent.id));                 // or { format: "xlsx" }
await quolle.campaigns.cancel(sent.id);
```

### Drafts

Save a campaign and send it later. Every field is optional until you send:

```ts
const d = await quolle.campaigns.createDraft({ name: "February promo", listId: list.id });
await quolle.campaigns.updateDraft(d.id, { subject: "February offers", html: "<p>…</p>", from: "Acme <news@mail.example.com>" });
(await quolle.campaigns.get(d.id)).draft;              // the saved content
await quolle.campaigns.sendDraft(d.id, {}, { idempotencyKey: `send-${d.id}` }); // or { scheduledAt }
const copy = await quolle.campaigns.duplicate(sent.id); // any campaign, as a new draft
await quolle.campaigns.deleteDraft(copy.id);
```

A draft that's missing something gets a `400` from `sendDraft`, naming the fields, and stays a draft. `campaigns.list()` takes `{ limit, after, before }`; `listPage()` also returns `has_more`.

Start from a saved template: `const t = await quolle.campaigns.fromTemplate(templateId)` gives its subject and HTML (layout included), and `unknownFields` lists merge tags no contact has. Pass `templateId: t.templateId` to `create` to record where it came from.

### Held campaigns

A campaign stopped part-way through is **held**: the people it hasn't reached yet wait, and `campaign.hold` says why. If `hold.resumable` is true, your account stopped it (an unpaid or lapsed marketing plan, a plan limit, a sending domain that stopped verifying); deal with that, then:

```ts
await quolle.campaigns.resume(id);   // re-checks the plan, limits and domain, then sends the rest
```

If a reason still stands, `resume` throws a `QuolleError` with its `code` (e.g. `subscription_past_due`). A campaign Quolle held (spam complaints, bounces, a failed test batch) has `resumable: false`: contact support, or `cancel` it to skip the rest.

## Offers and purchases

Give every person in a campaign their own coupon code, tell Quolle about your orders, and each campaign's report shows what it earned.

```ts
// Quolle makes a unique code per recipient: XMAS-7KQ2MP4D
const { offer } = await quolle.offers.create({
  name: "Christmas gift",
  description: "15% off your next order",
  kind: "generated",
  prefix: "XMAS",
  expiresAt: "2026-12-31T23:59:59+01:00",
});

// Or hand out your own codes, one per recipient
const own = await quolle.offers.create({ name: "Free delivery", kind: "uploaded", codes: ["SHIP-001", "SHIP-002"] });
await quolle.offers.uploadCodes(own.offer.id, moreCodes);

// Each recipient's email shows their code where you put {{offerCode}}
await quolle.campaigns.create({ listId, from, subject: "A gift for you", html: "<p>Your code: {{offerCode}}</p>", offerId: offer.id });

// At checkout
const check = await quolle.offers.checkCode("XMAS-7KQ2MP4D");   // { valid, reason, email, campaignId, ... }
if (check.valid) await quolle.offers.redeemCode(check.code, { orderId: "1001" });

// Report each paid order. Safe to retry: the same orderId is recorded once.
const { purchase, duplicate } = await quolle.purchases.report({
  orderId: "1001",
  email: "ada@example.com",
  amount: 15000,          // ₦15,000.00
  currency: "NGN",
  code: "XMAS-7KQ2MP4D",  // optional: credits the campaign that gave it out
});
console.log(purchase.campaignId, purchase.attributedBy); // "…", "code"

const campaign = await quolle.campaigns.get(id);
console.log(campaign.revenue); // { purchases, buyers, revenue: [{ currency, amount }], conversionRate, ... }

await quolle.purchases.list({ campaignId: id });
await quolle.purchases.refund("1001");   // comes off revenue
```

A purchase counts for the campaign whose coupon code was used, otherwise for the last campaign the buyer clicked in the 7 days before buying.

## Automations

```ts
const welcome = await quolle.automations.create({
  name: "Welcome series",
  steps: [
    { key: "start", type: "trigger", config: { on: "list", listId: list.id } },   // or on: "event" / "date"
    { key: "hello", type: "send_email", config: { template: "welcome", from: "Acme <hello@mail.example.com>" } },
    { key: "wait", type: "delay", config: { duration: "2d" } },
    { key: "tips", type: "send_email", config: { template: "getting-started", from: "Acme <hello@mail.example.com>" } },
  ],
  connections: [
    { from: "start", to: "hello" },
    { from: "hello", to: "wait" },
    { from: "wait", to: "tips" },
  ],
});
await quolle.automations.test(welcome.id, { email: "me@example.com", sendToMe: true });
await quolle.automations.enable(welcome.id);

const runs = await quolle.automations.runs(welcome.id, { status: "running" });
await quolle.automations.stats(welcome.id);
await quolle.automations.disable(welcome.id);         // runs in progress finish
```

Step types: `trigger`, `delay`, `send_email`, `condition`, `wait_for_event`, `contact_update`, `contact_delete`, `add_to_topic`, `add_to_list` and `webhook`. For the more involved ones (conditions, webhooks), build the automation in the dashboard and `get()` it to see the config it uses.

## Templates

```ts
await quolle.templates.create({
  slug: "welcome",
  name: "Welcome",
  subject: "Welcome, {{name}}",
  body: "<p>Hi {{name}}, thanks for joining.</p>",   // Handlebars, checked when saved
});
await quolle.emails.send({ from: "Acme <hello@mail.example.com>", to: "ada@example.com", template: "welcome", variables: { name: "Ada" } });

const tpl = (await quolle.templates.list()).find((t) => t.slug === "welcome");
await quolle.templates.update(tpl.id, { subject: "Welcome aboard, {{name}}" });
const history = await quolle.templates.versions(tpl.id);

const copy = await quolle.templates.duplicate(tpl.id);   // a draft copy, "welcome-copy"
await quolle.templates.update(copy.id, { body: "<p>…</p>" });
await quolle.templates.publish(copy.id);                 // drafts can't be sent until published
```

## Anything else

`quolle.call(method, path, options)` reaches any API route with the same authentication, retries and errors:

```ts
const usage = await quolle.call("GET", "/v1/usage");
```

## Automatic retries

Transient failures — HTTP 429 (rate limit) and 5xx, plus network errors — are retried
automatically with exponential backoff, honoring the `Retry-After` header. To avoid
double-sending, a POST is only retried on a 5xx/network error when you pass an idempotency
key; a 429 is always safe to retry (the request was never processed). Tune with
`maxRetries` on the constructor (default 3).

Quota limits are the exception. `daily_quota_exceeded` and `warmup_limit_exceeded` (and
any `Retry-After` over 60 seconds) are thrown immediately, because they reset at a fixed
time, not in seconds. Check `err.code` and queue the send for later.

## License

MIT
