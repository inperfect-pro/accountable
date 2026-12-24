import type { Revision } from "../api/client";

export const MAYA = "maya.collins@accountable.example";
export const TOM = "tom.becker@accountable.example";

/** What every record from the server has besides its own fields. */
export const revision: Revision = {
  version: 1,
  created_by: MAYA,
  updated_by: MAYA,
  created_at: "2026-03-01T10:00:00Z",
};
