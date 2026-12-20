import { listContacts } from "./api";

/** Contacts for a picker. Those of the chosen organization come first. */
export async function searchContacts(text: string, organizationId?: number) {
  const [theirs, all] = await Promise.all([
    organizationId ? listContacts({ q: text, organization_id: organizationId }) : undefined,
    listContacts({ q: text }),
  ]);
  const first = theirs?.items ?? [];
  const ids = new Set(first.map((contact) => contact.id));
  return [...first, ...all.items.filter((contact) => !ids.has(contact.id))].map((contact) => ({
    id: contact.id,
    name: contact.name,
    hint: contact.organization_name,
    organization: contact.organization_id
      ? { id: contact.organization_id, name: contact.organization_name! }
      : null,
  }));
}
