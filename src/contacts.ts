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
  CursorParams,
  Contact,
  ContactDetail,
  AccountContactsParams,
  AccountContactPage,
  CreateAccountContactParams,
  UpdateContactParams,
  ContactProperty,
  ContactPropertyType,
  ContactImport,
  ContactImportPage,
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

/**
 * Typed contact fields, exposed as `client.contacts.properties`. A declared
 * field's values must match its type on writes through the contacts API;
 * undeclared fields stay free-form.
 */
export class ContactPropertiesResource {
  constructor(private readonly client: Quolle) {}

  async list(): Promise<ContactProperty[]> {
    return this.client.call<{ properties: ContactProperty[] }>("GET", "/v1/contacts/properties").then((r) => r.properties);
  }

  /** Declare a field. Its key and type are fixed once declared. */
  async create(params: { key: string; type: ContactPropertyType; description?: string | null }): Promise<ContactProperty> {
    return this.client.call<{ property: ContactProperty }>("POST", "/v1/contacts/properties", { body: params }).then((r) => r.property);
  }

  /** Change a field's description (the only part that changes). */
  async update(id: string, params: { description: string | null }): Promise<ContactProperty> {
    return this.client.call<{ property: ContactProperty }>("PATCH", `/v1/contacts/properties/${enc(id)}`, { body: params }).then((r) => r.property);
  }

  /** Remove a declaration. Contacts keep their values, now free-form. */
  async remove(id: string): Promise<{ id: string; deleted: true }> {
    return this.client.call("DELETE", `/v1/contacts/properties/${enc(id)}`);
  }
}

/** Each CSV import and what came of it, exposed as `client.contacts.imports`. */
export class ContactImportsResource {
  constructor(private readonly client: Quolle) {}

  /** Imports, newest first (50 by default, up to 100), cursor paged. */
  async list(params: CursorParams = {}): Promise<ContactImportPage> {
    return this.client.call("GET", "/v1/contacts/imports", { query: { ...params } });
  }

  /** One import, with its full `summary`. */
  async get(id: string): Promise<ContactImport> {
    return this.client.call<{ import: ContactImport }>("GET", `/v1/contacts/imports/${enc(id)}`).then((r) => r.import);
  }
}

/**
 * Contacts, exposed as `client.contacts`. A contact belongs to the account (one
 * per address); lists group them. Lists are `client.contacts.lists`, typed
 * fields `client.contacts.properties`, CSV import history `client.contacts.imports`.
 * Where a method takes `ref`, give the contact's id or its email address.
 */
export class ContactsResource {
  readonly lists: ContactListsResource;
  readonly properties: ContactPropertiesResource;
  readonly imports: ContactImportsResource;

  constructor(private readonly client: Quolle) {
    this.lists = new ContactListsResource(client);
    this.properties = new ContactPropertiesResource(client);
    this.imports = new ContactImportsResource(client);
  }

  /**
   * One page of a list's contacts, newest first (default 100, at most 500).
   * Page numbers, or a cursor: `after` the last contact's id.
   */
  async list(listId: string, params: { page?: number; limit?: number; after?: string; before?: string } = {}): Promise<ContactPage> {
    return this.client.call("GET", `/v1/contacts/${enc(listId)}`, { query: params });
  }

  /** Every contact in the account, newest first (100 by default, up to 500), cursor paged. */
  async listAll(params: AccountContactsParams = {}): Promise<AccountContactPage> {
    return this.client.call("GET", "/v1/contacts", { query: { ...params } });
  }

  /** One contact by id or address, with its lists and the topics it opted out of. */
  async retrieve(ref: string): Promise<ContactDetail> {
    return this.client.call<{ contact: ContactDetail }>("GET", `/v1/contacts/${enc(ref)}`).then((r) => r.contact);
  }

  /** Create a contact on no list, or on several (`listIds`, up to 20). Same rules as adding to one list. */
  async add(params: CreateAccountContactParams): Promise<CreatedContact> {
    return this.client.call("POST", "/v1/contacts", { body: params });
  }

  /**
   * Change a contact. `metadata` is merged (null removes a key); `unsubscribed`
   * can only be set to true. Declared properties must match their type.
   */
  async update(ref: string, params: UpdateContactParams): Promise<ContactDetail> {
    return this.client.call<{ contact: ContactDetail }>("PATCH", `/v1/contacts/${enc(ref)}`, { body: params }).then((r) => r.contact);
  }

  /** Delete a contact from the account: off every list. Its suppression record stays. */
  async delete(ref: string): Promise<{ id: string; deleted: true }> {
    return this.client.call("DELETE", `/v1/contacts/${enc(ref)}`);
  }

  /** Put a contact on a list. `added` is false if it was already there. */
  async addToList(ref: string, listId: string): Promise<{ contactId: string; listId: string; added: boolean }> {
    return this.client.call("POST", `/v1/contacts/${enc(ref)}/lists/${enc(listId)}`);
  }

  /** Take a contact off a list. It stays in the account. */
  async removeFromList(ref: string, listId: string): Promise<{ contactId: string; listId: string; removed: boolean }> {
    return this.client.call("DELETE", `/v1/contacts/${enc(ref)}/lists/${enc(listId)}`);
  }

  /** The saved segments the contact matches now. */
  async segments(ref: string): Promise<{ id: string; name: string }[]> {
    return this.client.call<{ segments: { id: string; name: string }[] }>("GET", `/v1/contacts/${enc(ref)}/segments`).then((r) => r.segments);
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
