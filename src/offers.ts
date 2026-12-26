import type { Quolle } from "./client";
import type {
  CodeCheck,
  CreateOfferParams,
  ListOfferCodesParams,
  Offer,
  OfferCode,
  OfferCodePage,
  UpdateOfferParams,
  UploadCodesResult,
} from "./types";

const enc = encodeURIComponent;

/**
 * Coupon offers, exposed as `client.offers`. Attach one to a campaign
 * (`offerId`) and each recipient gets their own code as {{offerCode}}.
 */
export class OffersResource {
  constructor(private readonly client: Quolle) {}

  async list(params: { includeArchived?: boolean } = {}): Promise<Offer[]> {
    return this.client.call<{ data: Offer[] }>("GET", "/v1/offers", { query: params }).then((r) => r.data);
  }

  async create(params: CreateOfferParams): Promise<{ offer: Offer; upload?: UploadCodesResult }> {
    return this.client.call("POST", "/v1/offers", { body: params });
  }

  async get(id: string): Promise<Offer> {
    return this.client.call<{ offer: Offer }>("GET", `/v1/offers/${enc(id)}`).then((r) => r.offer);
  }

  /** Rename, change expiry, or withdraw (`archived: true`). */
  async update(id: string, params: UpdateOfferParams): Promise<Offer> {
    return this.client.call<{ offer: Offer }>("PATCH", `/v1/offers/${enc(id)}`, { body: params }).then((r) => r.offer);
  }

  /** Add your own codes to an uploaded offer, up to 10,000 at a time. */
  async uploadCodes(id: string, codes: string[]): Promise<{ upload: UploadCodesResult; offer: Offer }> {
    return this.client.call("POST", `/v1/offers/${enc(id)}/codes`, { body: { codes } });
  }

  async listCodes(id: string, params: ListOfferCodesParams = {}): Promise<OfferCodePage> {
    const r = await this.client.call<{ data: OfferCode[]; has_more: boolean }>("GET", `/v1/offers/${enc(id)}/codes`, { query: { ...params } });
    return { data: r.data, has_more: r.has_more };
  }

  /** For a checkout: is this code valid, and if not, why. */
  async checkCode(code: string): Promise<CodeCheck> {
    return this.client.call<{ code: CodeCheck }>("GET", `/v1/offers/codes/${enc(code.trim())}`).then((r) => r.code);
  }

  /** Spend a code. Throws 409 when already used, 422 when expired or withdrawn. */
  async redeemCode(code: string, params: { orderId?: string } = {}): Promise<CodeCheck> {
    return this.client
      .call<{ code: CodeCheck }>("POST", `/v1/offers/codes/${enc(code.trim())}/redeem`, { body: params })
      .then((r) => r.code);
  }
}
