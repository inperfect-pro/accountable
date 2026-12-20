import { api, type Page } from "../../api/client";
import { listContacts } from "../contacts/api";
import type { Deal } from "../deals/api";

/** Contacts and deals for one picker. */
export async function searchRecords(text: string) {
  const [contacts, deals] = await Promise.all([
    listContacts({ q: text, page_size: 10 }),
    api.get<Page<Deal>>("/deals", { q: text, page_size: 10, sort: "name" }),
  ]);
  return [
    ...contacts.items.map((contact) => ({
      id: `contact-${contact.id}`,
      name: contact.name,
      hint: "Contact",
      record: { kind: "contact" as const, id: contact.id, name: contact.name },
    })),
    ...deals.items.map((deal) => ({
      id: `deal-${deal.id}`,
      name: deal.name,
      hint: "Deal",
      record: { kind: "deal" as const, id: deal.id, name: deal.name },
    })),
  ];
}
