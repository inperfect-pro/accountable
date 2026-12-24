import { useState } from "react";
import { api } from "../api/client";

/** Keep the original record even if the page behind the panel refetches. */
export function useVersionedForm<T extends { id: number; version: number }>(initial: T | undefined, section: string) {
  const [record, setRecord] = useState(initial);
  const loadLatest = async () => {
    if (record) setRecord(await api.get<T>(`/${section}/${record.id}`));
  };
  return { record, loadLatest };
}
