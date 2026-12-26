# Changelog

All notable changes to this package. Versions follow [Semantic Versioning](https://semver.org).

## 1.3.0 — 2026-12-26

### Added
- `purchases.report`, `list`, `get` and `refund`: tell Quolle about orders and see which campaign earned each (its coupon code, else the last campaign clicked within 7 days).
- `offers.create`, `list`, `get`, `update`, `uploadCodes`, `listCodes`, `checkCode` and `redeemCode`: coupon offers that give every recipient their own code.
- `offerId` on `campaigns.create`, `createDraft` and `updateDraft`; `offer` and `revenue` on `campaigns.get`.

## 1.2.0 — 2026-12-24

### Added
- Sending: `cc`, `bcc`, several `replyTo` addresses (up to 10), your own `headers` (up to 12), and `topicId` on `emails.send`.
- `emails.reschedule(id, scheduledAt)`, `emails.attachments(id)` and `emails.share(id, { expiresInHours })`.
- Campaign drafts: `campaigns.createDraft`, `updateDraft`, `duplicate`, `deleteDraft` and `sendDraft`. A draft's content is on `get(id).draft`. `campaigns.list({ limit, after, before })` and `campaigns.listPage()` with `has_more`.
- Account-wide contacts: `contacts.listAll`, `retrieve`, `add`, `update`, `delete`, `addToList`, `removeFromList` and `segments`, by id or email address. `contacts.properties` (typed fields) and `contacts.imports` (CSV import history). `contacts.list` takes `after` / `before`.
- `requestLogs.list()` and `requestLogs.get(id)`: every request made with your keys in the last 30 days.
- `apiKeys.rename`, `templates.publish`, `templates.duplicate`, `suppressions.createMany` and `suppressions.removeMany`.
- `domains.records(id, { check: true })`: each record's DNS status and the value found.

### Changed
- `ContactPage.pagination` is optional: cursor-paged responses carry `has_more` instead.

## 1.1.0 — 2026-12-24

### Added
- `campaigns.resume(id)`: send the rest of a campaign your account stopped part-way (an unpaid or lapsed plan, a plan limit, a sending domain that stopped verifying). The API re-checks those first.
- `hold` on `campaigns.list()` and `campaigns.get()`: why a campaign is held (or a due scheduled one is waiting), and whether you can resume it. New type `CampaignHold`.
- `campaigns.links(id)`: which links readers clicked. `campaigns.report(id, { format, tz })`: the PDF or Excel report as a `Uint8Array`. `campaigns.fromTemplate(templateId)`, and `templateId` on `create`; `sourceTemplate` on `get()`.
- `call(..., { responseType: "bytes" })` for any binary response.

### Changed
- `campaigns.cancel` also cancels a held campaign.

## 1.0.1 — 2026-12-22

### Fixed
- `contacts.create`: the type now matches what the API sends. An address already on that list comes back as `{ duplicate: true, contact }` (nothing changed); otherwise the contact itself. `warning`, set for a likely mistyped address, is an object (`code`, `message`, `suggestion`, `confidence`), not a string. New type `ContactWarning`.

## 1.0.0 — 2026-12-22

The SDK now covers the whole public API, not just sending. Nothing that worked in 0.4 changes.

### Added
- `quolle.contacts`: `list`, `create`, `remove`, `resendConfirmation`, and `import` for CSV files (multipart upload, with the required `consent` and optional `typos`). `quolle.contacts.lists`: `list`, `create`, `update` (incl. double opt-in), `remove`, `signupForm`, `setSignupForm`.
- `quolle.segments`: `list`, `create`, `update`, `remove`, `fields`, `preview`, `contacts`.
- `quolle.topics`: `list`, `create`, `update`, `remove`, `optOuts`.
- `quolle.suppressions`: `list`, `create`, `remove`. `quolle.blocklist`: `list`, `create`, `remove`.
- `quolle.campaigns` (the API's `/v1/broadcasts`): `list`, `create` (with `idempotencyKey`), `get`, `cancel`, `preflight`, `preview`, `test`, `recipients`, `recipient`, `exportRecipients` (CSV text), `sendTimeInsights`, `planUsage`.
- `quolle.automations`: `list`, `create`, `get`, `update`, `enable`, `disable`, `archive`, `duplicate`, `runs`, `stats`, `test`, `cancelRun`.
- `quolle.templates`: `list`, `create`, `get`, `update`, `remove`, `versions`, `version`, `stats`, `timeseries`. Needs the Quolle API to accept API keys on `/v1/templates` (live from 22 Dec 2026).
- `quolle.domains`: `status`, `setTracking`, `setTrackingDomain`, `verifyTrackingDomain`, `removeTrackingDomain`, `shareRecords`.
- `quolle.call(method, path, { body, form, query, headers, responseType })` for any route, with the same retries and errors. `request()` still works.

All of these need a full-access API key; a sending-only key gets `restricted_api_key`.

## 0.4.0 — 2026-10-29

### Added
- `quolle.domains`: `list`, `create`, `get`, `records`, `verify`, `remove`. Add a sending domain, get its DNS records, check DNS on demand, and see verification and warm-up state.
- `quolle.apiKeys`: `list`, `create`, `remove`. Create keys (full access or sending-only, optionally limited to some domains, optionally expiring) and revoke them.
- `quolle.webhooks` manages endpoints as well as verifying deliveries: `list`, `create`, `get`, `update`, `remove`, `test`, `deliveries`, `redeliver`, `rotateSecret`, `events`.

These need a full-access API key; a sending-only key gets `restricted_api_key`. Requires Quolle API support for API-key access to `/v1/keys` and `/v1/webhooks` (live from 29 Oct 2026).

## 0.3.1 — 2026-10-29

- Published from GitHub Actions through npm Trusted Publishing, with a provenance attestation linking this version to the commit and workflow that built it. No code changes.
- `package.json` points at the repository's current home, `github.com/Quolle-main/Node.js-SDK`.

## 0.3.0 — 2026-10-29

### Added
- `verifyWebhook()` for `Quolle-Signature`, `attachment()` helper, retries with backoff.
- `QuolleError.code`: the API's machine-readable error code.
- `type: "transactional" | "marketing"` on send; `WebhookEvent.eventId`; `complained` / `suppressed` statuses.

### Changed
- Quota limits are no longer retried. `daily_quota_exceeded` and `warmup_limit_exceeded` (and any 429 whose `Retry-After` is over 60 seconds) are thrown at once with their code, instead of the client waiting, possibly for hours, before failing. Ordinary rate limits are still retried.
- **Requires Node.js 20+** (was 18, which is past end of life).
- **Breaking:** `sendUSSD` takes the API's real shape (`to` or `phoneNumber`, `html`, `subject`) and no longer accepts an idempotency key, which the endpoint ignored.
- A 2xx response that isn't JSON now throws instead of returning `{ raw }`.

## 0.2.1

Earlier release.
