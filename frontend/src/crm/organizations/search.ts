import { listOrganizations } from "./api";

/** Organizations for a picker. */
export async function searchOrganizations(text: string) {
  const page = await listOrganizations({ q: text });
  return page.items.map(({ id, name }) => ({ id, name }));
}
