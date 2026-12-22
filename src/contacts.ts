import type { Quolle } from "./client";
import type {
  ContactList,
  UpdateContactListParams,
  SignupForm,
  SignupFormParams,
  ContactPage,
  CreateContactParams,
  CreatedContact,
  ImportContactsParams,
  ImportContactsResult,
} from "./types";

const enc = encodeURIComponent;

/** Contact lists, exposed as `client.contacts.lists`. */
export class ContactListsResource {
  constructor(private readonly client: Quolle) {}

  /** Every list, with how many contacts it has. */
  async list(): Promise<ContactList[]> {
    return this.client.call<{ lists: ContactList[] }>("GET", "/v1/contacts/lists").then((r) => r.lists);
  }

  async create(name: string): Promise<{ id: string; name: string; createdAt: string }> {
    return this.client.call("POST", "/v1/contacts/lists", { body: { name } });
  }

  /** Rename a list, or turn double opt-in on or off. */
  async update(id: string, params: UpdateContactListParams): Promise<ContactList> {
    return this.client.call("PATCH", `/v1/contacts/lists/${enc(id)}`, { body: params });
  }

  /** Delete a list. Its contacts stay on the account. */
  async remove(id: string): Promise<{ message: string }> {
    return this.client.call("DELETE", `/v1/contacts/lists/${enc(id)}`);
  }

  /** The list's website sign-up form: whether it's on, its endpoint, and embeddable HTML. */
  async signupForm(id: string): Promise<SignupForm> {
    return this.client.call("GET", `/v1/contacts/lists/${enc(id)}/signup-form`);
  }

  /** Turn the sign-up form on or off, limit which sites may post to it, or rotate its key. */
  async setSignupForm(id: string, params: SignupFormParams): Promise<SignupForm> {
    return this.client.call("PUT", `/v1/contacts/lists/${enc(id)}/signup-form`, { body: params });
  }
}

/** Contacts on lists, exposed as `client.contacts`. Lists are `client.contacts.lists`. */
export class ContactsResource {
  readonly lists: ContactListsResource;

  constructor(private readonly client: Quolle) {
    this.lists = new ContactListsResource(client);
  }

  /** One page of a list's contacts, newest first (default 100, at most 500). */
  async list(listId: string, params: { page?: number; limit?: number } = {}): Promise<ContactPage> {
    return this.client.call("GET", `/v1/contacts/${enc(listId)}`, { query: params });
  }

  /**
   * Add a contact to a list. An address already on the account but not on this
   * list is added to it. One already on this list is left as it is, and comes
   * back as `{ duplicate: true, contact }`. With double opt-in on, a new contact
   * stays `pending` until they confirm. `warning` flags a likely mistyped address.
   *
   *   const r = await quolle.contacts.create(listId, { email });
   *   const contact = r.duplicate ? r.contact : r;
   */
  async create(listId: string, params: CreateContactParams): Promise<CreatedContact> {
    return this.client.call("POST", `/v1/contacts/${enc(listId)}`, { body: params });
  }

  /** Remove a contact from a list. */
  async remove(listId: string, contactId: string): Promise<{ message: string }> {
    return this.client.call("DELETE", `/v1/contacts/${enc(listId)}/${enc(contactId)}`);
  }

  /** Send a pending contact's double opt-in confirmation again. */
  async resendConfirmation(listId: string, contactId: string): Promise<{ sent: boolean }> {
    return this.client.call("POST", `/v1/contacts/${enc(listId)}/${enc(contactId)}/resend-confirmation`);
  }

  /**
   * Import a CSV into a list. `consent` says how these people agreed to hear
   * from you, and is required: bought, rented or scraped lists can't be
   * imported. Extra columns become custom fields.
   *
   *   await quolle.contacts.import(listId, { file: fs.readFileSync("customers.csv"), consent: "customers" });
   */
  async import(listId: string, params: ImportContactsParams): Promise<ImportContactsResult> {
    const { file, consent, typos, filename = "contacts.csv" } = params;
    const blob = file instanceof Blob ? file : new Blob([file as BlobPart], { type: "text/csv" });
    const form = new FormData();
    form.append("file", blob, filename);
    form.append("consent", consent);
    if (typos) form.append("typos", typos);
    return this.client.call("POST", `/v1/contacts/${enc(listId)}/import`, { form });
  }
}
