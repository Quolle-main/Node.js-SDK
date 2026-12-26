import type { Quolle } from "./client";
import type { ListPurchasesParams, Purchase, PurchasePage, PurchaseParams, RecordedPurchase } from "./types";

const enc = encodeURIComponent;

/**
 * Purchases, exposed as `client.purchases`: tell Quolle about each order, and
 * it credits the campaign that brought the buyer (the one whose coupon code was
 * used, else the last campaign they clicked in the 7 days before buying).
 */
export class PurchasesResource {
  constructor(private readonly client: Quolle) {}

  /**
   * Report a paid order. Safe to retry: the same `orderId` is recorded once,
   * and a repeat answers with `duplicate: true`.
   */
  async report(params: PurchaseParams): Promise<RecordedPurchase> {
    return this.client.call("POST", "/v1/purchases", { body: params });
  }

  /** Newest first. Filter by `campaignId` or `email`. */
  async list(params: ListPurchasesParams = {}): Promise<PurchasePage> {
    const r = await this.client.call<{ data: Purchase[]; has_more: boolean }>("GET", "/v1/purchases", { query: { ...params } });
    return { data: r.data, has_more: r.has_more };
  }

  /** One purchase, by your order id. */
  async get(orderId: string): Promise<Purchase> {
    return this.client.call<{ purchase: Purchase }>("GET", `/v1/purchases/${enc(orderId)}`).then((r) => r.purchase);
  }

  /** It stops counting toward revenue and the buyer's purchase count. */
  async refund(orderId: string): Promise<Purchase> {
    return this.client.call<{ purchase: Purchase }>("POST", `/v1/purchases/${enc(orderId)}/refund`).then((r) => r.purchase);
  }
}
