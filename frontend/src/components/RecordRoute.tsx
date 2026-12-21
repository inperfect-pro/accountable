import type { ReactNode } from "react";
import { useParams } from "react-router";
import { Placeholder } from "../pages/Placeholder";

/** Whether the `:id` of a record's URL could be a record: a whole number from 1 up. */
export function isRecordId(id: string | undefined): boolean {
  return /^[1-9]\d*$/.test(id ?? "") && Number.isSafeInteger(Number(id));
}

/** A record's page, or "Page not found" for an id no record can have, without asking the server. */
export function RecordRoute({ children }: { children: ReactNode }) {
  return isRecordId(useParams().id) ? children : <Placeholder title="Page not found" />;
}
