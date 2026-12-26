import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";

import { Quolle, QuolleError } from "../dist/index.js";

// Every call answers 200 with `body`; records method, path + query, and JSON body.
function recordAll(body = {}) {
  const calls = [];
  global.fetch = async (url, opts) => {
    const u = new URL(url);
    calls.push({
      line: `${opts.method} ${u.pathname}${u.search}`,
      body: typeof opts.body === "string" ? JSON.parse(opts.body) : opts.body,
      headers: opts.headers,
    });
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  };
  return calls;
}
const client = () => new Quolle({ apiKey: "qle_test", timeout: 2000, maxRetries: 0 });

test("contacts and lists hit the right routes", async () => {
  const calls = recordAll({ lists: [{ id: "l1", contactCount: 3 }], contacts: [], pagination: {} });
  const q = client();
  assert.equal((await q.contacts.lists.list())[0].contactCount, 3);
  await q.contacts.lists.create("Newsletter");
  await q.contacts.lists.update("l1", { doubleOptIn: true });
  await q.contacts.lists.signupForm("l1");
  await q.contacts.lists.setSignupForm("l1", { enabled: true, origins: ["https://acme.com"] });
  await q.contacts.lists.remove("l1");
  await q.contacts.list("l1", { page: 2, limit: 50 });
  await q.contacts.create("l1", { email: "a@acme.com", firstName: "Ada", metadata: { plan: "pro" } });
  await q.contacts.remove("l1", "c1");
  await q.contacts.resendConfirmation("l1", "c1");
  assert.deepEqual(calls.map((c) => c.line), [
    "GET /v1/contacts/lists",
    "POST /v1/contacts/lists",
    "PATCH /v1/contacts/lists/l1",
    "GET /v1/contacts/lists/l1/signup-form",
    "PUT /v1/contacts/lists/l1/signup-form",
    "DELETE /v1/contacts/lists/l1",
    "GET /v1/contacts/l1?page=2&limit=50",
    "POST /v1/contacts/l1",
    "DELETE /v1/contacts/l1/c1",
    "POST /v1/contacts/l1/c1/resend-confirmation",
  ]);
  assert.deepEqual(calls[1].body, { name: "Newsletter" });
  assert.deepEqual(calls[2].body, { doubleOptIn: true });
  assert.deepEqual(calls[7].body, { email: "a@acme.com", firstName: "Ada", metadata: { plan: "pro" } });
});

test("segments, topics, suppressions and blocklist hit the right routes", async () => {
  const calls = recordAll({ segments: [], topics: [], data: [] });
  const q = client();
  const rule = { all: [{ field: "metadata.plan", op: "eq", value: "pro" }] };
  await q.segments.list();
  await q.segments.create({ name: "Pro", rule });
  await q.segments.update("s1", { name: "Pro users", rule });
  await q.segments.fields();
  await q.segments.preview(rule);
  await q.segments.contacts("s1", { limit: 10 });
  await q.segments.remove("s1");
  await q.topics.list({ includeArchived: true });
  await q.topics.create({ name: "Offers" });
  await q.topics.update("t1", { archived: true });
  await q.topics.optOuts("t1");
  await q.topics.remove("t1");
  await q.suppressions.list({ reason: "bounce", limit: 20, email: undefined });
  await q.suppressions.create("x@acme.com");
  await q.suppressions.remove("x+tag@acme.com");
  await q.blocklist.list();
  await q.blocklist.create("spamtrap.example");
  await q.blocklist.remove("b1");
  assert.deepEqual(calls.map((c) => c.line), [
    "GET /v1/segments",
    "POST /v1/segments",
    "PUT /v1/segments/s1",
    "GET /v1/segments/fields",
    "POST /v1/segments/preview",
    "GET /v1/segments/s1/contacts?limit=10",
    "DELETE /v1/segments/s1",
    "GET /v1/topics?includeArchived=true",
    "POST /v1/topics",
    "PATCH /v1/topics/t1",
    "GET /v1/topics/t1/opt-outs",
    "DELETE /v1/topics/t1",
    "GET /v1/suppressions?reason=bounce&limit=20",
    "POST /v1/suppressions",
    "DELETE /v1/suppressions/x%2Btag%40acme.com",
    "GET /v1/blocklist",
    "POST /v1/blocklist",
    "DELETE /v1/blocklist/b1",
  ]);
  assert.deepEqual(calls[4].body, { rule });
  assert.deepEqual(calls[16].body, { pattern: "spamtrap.example" });
});

test("campaigns hit the /v1/broadcasts routes, with an idempotency key when given", async () => {
  const calls = recordAll({ broadcasts: [{ id: "b1" }] });
  const q = client();
  const draft = { listId: "l1", from: "Acme <news@mail.acme.com>", subject: "Hi", html: "<p>Hi</p>" };
  assert.equal((await q.campaigns.list())[0].id, "b1");
  await q.campaigns.create({ ...draft, scheduledAt: "2027-01-05T09:00:00Z" }, { idempotencyKey: "launch-1" });
  await q.campaigns.get("b1");
  await q.campaigns.cancel("b1");
  await q.campaigns.preflight(draft);
  await q.campaigns.preview({ listId: "l1", segmentId: "s1" });
  await q.campaigns.test({ ...draft, to: "me@acme.com" });
  await q.campaigns.recipients("b1", { filter: "not_opened", limit: 200 });
  await q.campaigns.recipient("b1", "r1");
  await q.campaigns.sendTimeInsights({ days: 30, tz: "Africa/Lagos" });
  await q.campaigns.planUsage();
  assert.deepEqual(calls.map((c) => c.line), [
    "GET /v1/broadcasts",
    "POST /v1/broadcasts",
    "GET /v1/broadcasts/b1",
    "POST /v1/broadcasts/b1/cancel",
    "POST /v1/broadcasts/preflight",
    "POST /v1/broadcasts/preview",
    "POST /v1/broadcasts/test",
    "GET /v1/broadcasts/b1/recipients?filter=not_opened&limit=200",
    "GET /v1/broadcasts/b1/recipients/r1",
    "GET /v1/broadcasts/insights/send-time?days=30&tz=Africa%2FLagos",
    "GET /v1/broadcasts/plan/usage",
  ]);
  assert.equal(calls[1].headers["Idempotency-Key"], "launch-1");
  assert.equal(calls[1].body.scheduledAt, "2027-01-05T09:00:00Z");
  assert.equal(calls[6].body.to, "me@acme.com");
  assert.equal(calls[0].headers["Idempotency-Key"], undefined);
});

test("automations hit the right routes", async () => {
  const calls = recordAll({ runs: [{ id: "run1" }] });
  const q = client();
  const graph = {
    name: "Welcome",
    steps: [
      { key: "t", type: "trigger", config: { on: "list", listId: "l1" } },
      { key: "e", type: "send_email", config: { template: "welcome", from: "a@mail.acme.com" } },
    ],
    connections: [{ from: "t", to: "e" }],
  };
  await q.automations.list();
  await q.automations.create(graph);
  await q.automations.get("a1");
  await q.automations.update("a1", { name: "Welcome v2" });
  await q.automations.enable("a1");
  await q.automations.disable("a1");
  await q.automations.duplicate("a1");
  assert.equal((await q.automations.runs("a1", { status: "running" }))[0].id, "run1");
  await q.automations.stats("a1");
  await q.automations.test("a1", { email: "me@acme.com", sendToMe: true });
  await q.automations.cancelRun("run1");
  await q.automations.archive("a1");
  assert.deepEqual(calls.map((c) => c.line), [
    "GET /v1/automations",
    "POST /v1/automations",
    "GET /v1/automations/a1",
    "PATCH /v1/automations/a1",
    "POST /v1/automations/a1/enable",
    "POST /v1/automations/a1/disable",
    "POST /v1/automations/a1/duplicate",
    "GET /v1/automations/a1/runs?status=running",
    "GET /v1/automations/a1/stats",
    "POST /v1/automations/a1/test",
    "POST /v1/automations/runs/run1/cancel",
    "POST /v1/automations/a1/archive",
  ]);
  assert.deepEqual(calls[1].body, graph);
});

test("templates hit the right routes and unwrap `template`", async () => {
  const calls = recordAll({ template: { id: "tp1", slug: "welcome" }, templates: [], versions: [{ id: "v1" }], version: { id: "v1", body: "<p/>" } });
  const q = client();
  await q.templates.list();
  assert.equal((await q.templates.create({ slug: "welcome", name: "Welcome", subject: "Hi {{name}}", body: "<p>Hi</p>" })).slug, "welcome");
  assert.equal((await q.templates.get("tp1")).id, "tp1");
  await q.templates.update("tp1", { textBody: null, layout: null });
  assert.equal((await q.templates.versions("tp1"))[0].id, "v1");
  assert.equal((await q.templates.version("tp1", "v1")).body, "<p/>");
  await q.templates.stats("tp1", { from: "2026-12-01" });
  await q.templates.timeseries("tp1");
  await q.templates.remove("tp1");
  assert.deepEqual(calls.map((c) => c.line), [
    "GET /v1/templates",
    "POST /v1/templates",
    "GET /v1/templates/tp1",
    "PUT /v1/templates/tp1",
    "GET /v1/templates/tp1/versions",
    "GET /v1/templates/tp1/versions/v1",
    "GET /v1/templates/tp1/stats?from=2026-12-01",
    "GET /v1/templates/tp1/stats/timeseries",
    "DELETE /v1/templates/tp1",
  ]);
  assert.deepEqual(calls[3].body, { textBody: null, layout: null });
});

test("domains: status, tracking, tracking domain and sharing the DNS records", async () => {
  const calls = recordAll({});
  const q = client();
  await q.domains.status("d1");
  await q.domains.setTracking("d1", false);
  await q.domains.setTrackingDomain("d1", "links.acme.com");
  await q.domains.verifyTrackingDomain("d1");
  await q.domains.removeTrackingDomain("d1");
  await q.domains.shareRecords("d1", { email: "it@acme.com" });
  assert.deepEqual(calls.map((c) => c.line), [
    "GET /v1/domains/d1/status",
    "PATCH /v1/domains/d1/tracking",
    "PUT /v1/domains/d1/tracking-domain",
    "POST /v1/domains/d1/tracking-domain/verify",
    "DELETE /v1/domains/d1/tracking-domain",
    "POST /v1/domains/d1/share-records",
  ]);
  assert.deepEqual(calls[1].body, { enabled: false });
  assert.deepEqual(calls[2].body, { trackingDomain: "links.acme.com" });
  assert.deepEqual(calls[5].body, { email: "it@acme.com" });
});

test("contacts.create returns both shapes the API sends", async () => {
  global.fetch = async () => new Response(JSON.stringify({ duplicate: true, contact: { id: "c9", email: "a@acme.com" } }), { status: 200, headers: { "content-type": "application/json" } });
  const dup = await client().contacts.create("l1", { email: "a@acme.com" });
  assert.equal(dup.duplicate, true);
  assert.equal(dup.contact.id, "c9");
  const warning = { code: "possible_typo", message: "Did you mean a@gmail.com?", suggestion: "a@gmail.com", confidence: "certain" };
  global.fetch = async () => new Response(JSON.stringify({ id: "c1", email: "a@gamil.com", warning }), { status: 201, headers: { "content-type": "application/json" } });
  const added = await client().contacts.create("l1", { email: "a@gamil.com" });
  assert.equal(added.duplicate, undefined);
  assert.deepEqual(added.warning, warning);
});

// ── On the wire: a real HTTP server ───────────────────────────────────────────
const realFetch = globalThis.fetch;
async function withServer(handler, fn) {
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  globalThis.fetch = realFetch; // the real one, not a recorder from an earlier test
  try {
    await fn(new Quolle({ apiKey: "qle_test", baseURL: `http://127.0.0.1:${port}`, timeout: 5000, maxRetries: 0 }));
  } finally {
    server.close();
  }
}
const readBody = (req) => new Promise((r) => { const b = []; req.on("data", (c) => b.push(c)); req.on("end", () => r(Buffer.concat(b))); });

test("contacts.import sends multipart: the CSV, consent and typos", async () => {
  let seen;
  await withServer(async (req, res) => {
    seen = { method: req.method, url: req.url, type: req.headers["content-type"], auth: req.headers.authorization, body: (await readBody(req)).toString() };
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ imported: 2, skipped: 0, message: "Imported 2 contacts" }));
  }, async (q) => {
    const csv = "email,first_name\na@acme.com,Ada\nb@acme.com,Bo\n";
    const r = await q.contacts.import("l1", { file: csv, consent: "customers", typos: "fix", filename: "customers.csv" });
    assert.equal(r.imported, 2);
  });
  assert.equal(seen.method, "POST");
  assert.equal(seen.url, "/v1/contacts/l1/import");
  assert.equal(seen.auth, "Bearer qle_test");
  assert.match(seen.type, /^multipart\/form-data; boundary=/);
  assert.match(seen.body, /name="file"; filename="customers.csv"\r\nContent-Type: text\/csv\r\n\r\nemail,first_name\na@acme.com,Ada\nb@acme.com,Bo\n\r\n/);
  assert.match(seen.body, /name="consent"\r\n\r\ncustomers\r\n/);
  assert.match(seen.body, /name="typos"\r\n\r\nfix\r\n/);
});

test("contacts.import surfaces consent_required from the API", async () => {
  await withServer((req, res) => {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ code: "consent_required", error: "Tell us how these contacts agreed to hear from you" }));
  }, async (q) => {
    await assert.rejects(
      q.contacts.import("l1", { file: Buffer.from("email\na@acme.com\n"), consent: "customers" }),
      (e) => e instanceof QuolleError && e.code === "consent_required" && e.statusCode === 400
    );
  });
});

test("campaigns.exportRecipients returns the CSV text", async () => {
  let url;
  await withServer((req, res) => {
    url = req.url;
    res.writeHead(200, { "content-type": "text/csv; charset=utf-8" });
    res.end("email,status\na@acme.com,delivered\n");
  }, async (q) => {
    assert.equal(await q.campaigns.exportRecipients("b1", { filter: "not_opened" }), "email,status\na@acme.com,delivered\n");
  });
  assert.equal(url, "/v1/broadcasts/b1/recipients/export?filter=not_opened");
});

test("an error on a CSV export is still a QuolleError with the API's code", async () => {
  await withServer((req, res) => {
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ code: "not_found", error: "Campaign not found" }));
  }, async (q) => {
    await assert.rejects(q.campaigns.exportRecipients("nope"), (e) => e instanceof QuolleError && e.code === "not_found");
  });
});

test("held campaigns resume; links, the report and templates hit their routes", async () => {
  const calls = recordAll({ message: "Campaign resumed. 3 recipient(s) left to send.", remaining: 3 });
  const q = client();
  assert.equal((await q.campaigns.resume("b1")).remaining, 3);
  await q.campaigns.links("b1");
  await q.campaigns.fromTemplate("tpl 1");
  await q.campaigns.create(
    { listId: "l1", from: "news@mail.acme.com", subject: "Hi", html: "<p>Hi</p>", templateId: "tpl_1" },
    { idempotencyKey: "k" }
  );
  assert.deepEqual(calls.map((c) => c.line), [
    "POST /v1/broadcasts/b1/resume",
    "GET /v1/broadcasts/b1/links",
    "GET /v1/broadcasts/from-template/tpl%201",
    "POST /v1/broadcasts",
  ]);
  assert.equal(calls[3].body.templateId, "tpl_1");
});

test("campaigns.report returns the file's bytes, untouched", async () => {
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x00, 0xff, 0x10]); // "%PDF-" then binary
  let seen;
  global.fetch = async (url, opts) => {
    seen = { line: `${opts.method} ${new URL(url).pathname}${new URL(url).search}`, accept: opts.headers.Accept };
    return new Response(pdf, { status: 200, headers: { "content-type": "application/pdf" } });
  };
  const bytes = await client().campaigns.report("b1", { format: "xlsx", tz: "Europe/London" });
  assert.ok(bytes instanceof Uint8Array);
  assert.deepEqual([...bytes], [...pdf]);
  assert.equal(seen.line, "GET /v1/broadcasts/b1/report?format=xlsx&tz=Europe%2FLondon");
  assert.equal(seen.accept, "*/*");
});

test("a refused resume says why, with the API's code", async () => {
  global.fetch = async () =>
    new Response(JSON.stringify({ error: "Your Campaigns renewal payment didn't go through", code: "subscription_past_due" }), {
      status: 402,
      headers: { "content-type": "application/json" },
    });
  await assert.rejects(client().campaigns.resume("b1"), (e) => e instanceof QuolleError && e.code === "subscription_past_due" && e.statusCode === 402);
});

test("emails: reschedule, attachments, share, and the new send fields", async () => {
  const calls = recordAll({ attachments: [{ filename: "a.pdf" }], url: "https://x", expiresAt: "t" });
  const q = client();
  await q.emails.send({
    from: "a@acme.com", to: "b@x.com", cc: ["c@x.com"], bcc: "d@x.com",
    replyTo: ["r1@acme.com", "r2@acme.com"], headers: { "X-Ref": "1" }, topicId: "t1",
    subject: "Hi", html: "<p>Hi</p>",
  });
  await q.emails.reschedule("e1", new Date("2027-01-02T03:04:05Z"));
  assert.equal((await q.emails.attachments("e1"))[0].filename, "a.pdf");
  await q.emails.share("e1", { expiresInHours: 4 });
  assert.deepEqual(calls.map((c) => c.line), [
    "POST /v1/emails/send",
    "PATCH /v1/emails/e1",
    "GET /v1/emails/e1/attachments",
    "POST /v1/emails/e1/share",
  ]);
  assert.deepEqual(calls[0].body.cc, ["c@x.com"]);
  assert.deepEqual(calls[0].body.headers, { "X-Ref": "1" });
  assert.equal(calls[0].body.topicId, "t1");
  assert.deepEqual(calls[1].body, { scheduledAt: "2027-01-02T03:04:05.000Z" });
  assert.deepEqual(calls[3].body, { expiresInHours: 4 });
});

test("keys, templates, suppressions and domains additions hit the right routes", async () => {
  const calls = recordAll({ template: { id: "t2" } });
  const q = client();
  await q.apiKeys.rename("k1", "Staging");
  assert.equal((await q.templates.publish("t1")).id, "t2");
  assert.equal((await q.templates.duplicate("t1", { slug: "welcome-v2" })).id, "t2");
  await q.suppressions.createMany(["a@x.com", "b@x.com"]);
  await q.suppressions.removeMany(["a@x.com"]);
  await q.domains.records("d1");
  await q.domains.records("d1", { check: true });
  assert.deepEqual(calls.map((c) => c.line), [
    "PATCH /v1/keys/k1",
    "POST /v1/templates/t1/publish",
    "POST /v1/templates/t1/duplicate",
    "POST /v1/suppressions/batch",
    "POST /v1/suppressions/batch/remove",
    "GET /v1/domains/d1/records",
    "GET /v1/domains/d1/records?check=true",
  ]);
  assert.deepEqual(calls[0].body, { name: "Staging" });
  assert.deepEqual(calls[2].body, { slug: "welcome-v2" });
  assert.deepEqual(calls[3].body, { emails: ["a@x.com", "b@x.com"] });
});

test("campaign drafts and paging hit the right routes", async () => {
  const calls = recordAll({ draft: { id: "cmp1" }, broadcasts: [], has_more: false });
  const q = client();
  await q.campaigns.list({ limit: 10, after: "cmp0" });
  assert.equal((await q.campaigns.createDraft({ name: "Feb" }, { idempotencyKey: "k-1" })).id, "cmp1");
  await q.campaigns.updateDraft("cmp1", { subject: "Hello", segmentId: null });
  await q.campaigns.duplicate("cmp1");
  await q.campaigns.sendDraft("cmp1", { scheduledAt: "2027-01-02T09:00:00Z" }, { idempotencyKey: "k-2" });
  await q.campaigns.sendDraft("cmp1");
  await q.campaigns.deleteDraft("cmp1");
  assert.deepEqual(calls.map((c) => c.line), [
    "GET /v1/broadcasts?limit=10&after=cmp0",
    "POST /v1/broadcasts/drafts",
    "PATCH /v1/broadcasts/cmp1",
    "POST /v1/broadcasts/cmp1/duplicate",
    "POST /v1/broadcasts/cmp1/send",
    "POST /v1/broadcasts/cmp1/send",
    "DELETE /v1/broadcasts/cmp1",
  ]);
  assert.equal(calls[1].headers["Idempotency-Key"], "k-1");
  assert.deepEqual(calls[2].body, { subject: "Hello", segmentId: null });
  assert.deepEqual(calls[4].body, { scheduledAt: "2027-01-02T09:00:00Z" });
  assert.equal(calls[4].headers["Idempotency-Key"], "k-2");
  assert.deepEqual(calls[5].body, {});
});

test("account-wide contacts, properties, imports and request logs hit the right routes", async () => {
  const calls = recordAll({ contact: { id: "c1" }, contacts: [], segments: [], properties: [], property: { id: "p1" }, imports: [], import: { id: "i1" }, log: { id: "req1" }, data: [], has_more: false });
  const q = client();
  await q.contacts.listAll({ email: "ada", unsubscribed: false, limit: 50 });
  assert.equal((await q.contacts.retrieve("ada@x.com")).id, "c1");
  await q.contacts.add({ email: "ada@x.com", listIds: ["l1", "l2"] });
  await q.contacts.update("c1", { metadata: { plan: null }, unsubscribed: true });
  await q.contacts.addToList("c1", "l1");
  await q.contacts.removeFromList("c1", "l1");
  await q.contacts.segments("c1");
  await q.contacts.delete("c1");
  await q.contacts.list("l1", { after: "c9", limit: 20 });
  await q.contacts.properties.list();
  await q.contacts.properties.create({ key: "plan", type: "string" });
  await q.contacts.properties.update("p1", { description: "Billing plan" });
  await q.contacts.properties.remove("p1");
  await q.contacts.imports.list({ limit: 5 });
  assert.equal((await q.contacts.imports.get("i1")).id, "i1");
  await q.requestLogs.list({ status: "4xx", method: "POST", apiKeyId: "k1" });
  assert.equal((await q.requestLogs.get("req1")).id, "req1");
  assert.deepEqual(calls.map((c) => c.line), [
    "GET /v1/contacts?email=ada&unsubscribed=false&limit=50",
    "GET /v1/contacts/ada%40x.com",
    "POST /v1/contacts",
    "PATCH /v1/contacts/c1",
    "POST /v1/contacts/c1/lists/l1",
    "DELETE /v1/contacts/c1/lists/l1",
    "GET /v1/contacts/c1/segments",
    "DELETE /v1/contacts/c1",
    "GET /v1/contacts/l1?after=c9&limit=20",
    "GET /v1/contacts/properties",
    "POST /v1/contacts/properties",
    "PATCH /v1/contacts/properties/p1",
    "DELETE /v1/contacts/properties/p1",
    "GET /v1/contacts/imports?limit=5",
    "GET /v1/contacts/imports/i1",
    "GET /v1/request-logs?status=4xx&method=POST&apiKeyId=k1",
    "GET /v1/request-logs/req1",
  ]);
  assert.deepEqual(calls[2].body, { email: "ada@x.com", listIds: ["l1", "l2"] });
  assert.deepEqual(calls[3].body, { metadata: { plan: null }, unsubscribed: true });
});

test("purchases hit the right routes and unwrap their answers", async () => {
  const calls = recordAll({ purchase: { orderId: "1001", amount: 15000 }, duplicate: false, data: [{ orderId: "1001" }], has_more: true });
  const q = client();
  const r = await q.purchases.report({ orderId: "1001", email: "ada@acme.com", amount: 15000, currency: "NGN", code: "XMAS-7KQ2MP4D" });
  assert.equal(r.duplicate, false);
  const page = await q.purchases.list({ campaignId: "bc_1", limit: 10 });
  assert.equal(page.has_more, true);
  assert.equal(page.data[0].orderId, "1001");
  assert.equal((await q.purchases.get("order #7")).orderId, "1001");
  await q.purchases.refund("1001");
  assert.deepEqual(calls.map((c) => c.line), [
    "POST /v1/purchases",
    "GET /v1/purchases?campaignId=bc_1&limit=10",
    "GET /v1/purchases/order%20%237",
    "POST /v1/purchases/1001/refund",
  ]);
  assert.deepEqual(calls[0].body, { orderId: "1001", email: "ada@acme.com", amount: 15000, currency: "NGN", code: "XMAS-7KQ2MP4D" });
});

test("offers hit the right routes and unwrap their answers", async () => {
  const calls = recordAll({
    offer: { id: "of_1", name: "Xmas" },
    data: [{ id: "of_1" }],
    has_more: false,
    upload: { added: 2, duplicates: 0, invalid: [] },
    code: { code: "XMAS-7KQ2MP4D", valid: true, reason: null },
  });
  const q = client();
  await q.offers.create({ name: "Xmas", kind: "generated", prefix: "XMAS", expiresAt: "2026-12-31T23:59:59Z" });
  assert.equal((await q.offers.list({ includeArchived: true }))[0].id, "of_1");
  assert.equal((await q.offers.get("of_1")).name, "Xmas");
  await q.offers.update("of_1", { archived: true });
  assert.equal((await q.offers.uploadCodes("of_1", ["A1B2C3", "D4E5F6"])).upload.added, 2);
  await q.offers.listCodes("of_1", { status: "available", limit: 100 });
  assert.equal((await q.offers.checkCode(" xmas-7kq2mp4d ")).valid, true);
  await q.offers.redeemCode("XMAS-7KQ2MP4D", { orderId: "1001" });
  assert.deepEqual(calls.map((c) => c.line), [
    "POST /v1/offers",
    "GET /v1/offers?includeArchived=true",
    "GET /v1/offers/of_1",
    "PATCH /v1/offers/of_1",
    "POST /v1/offers/of_1/codes",
    "GET /v1/offers/of_1/codes?status=available&limit=100",
    "GET /v1/offers/codes/xmas-7kq2mp4d",
    "POST /v1/offers/codes/XMAS-7KQ2MP4D/redeem",
  ]);
  assert.deepEqual(calls[4].body, { codes: ["A1B2C3", "D4E5F6"] });
  assert.deepEqual(calls[7].body, { orderId: "1001" });
});

test("a campaign takes an offer", async () => {
  const calls = recordAll({ id: "bc_1", draft: {} });
  const q = client();
  await q.campaigns.create({ listId: "l1", from: "a@acme.com", subject: "Gift", html: "<p>{{offerCode}}</p>", offerId: "of_1" });
  assert.equal(calls[0].body.offerId, "of_1");
});
