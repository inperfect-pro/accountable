import { createLucideIcon } from "lucide-react";

// The two rail icons from the chosen mockup that Lucide doesn't have.
export const PipelineIcon = createLucideIcon("pipeline", [
  ["rect", { x: "3", y: "4", width: "5", height: "16", rx: "1.5", key: "first" }],
  ["rect", { x: "10", y: "4", width: "5", height: "11", rx: "1.5", key: "second" }],
  ["rect", { x: "17", y: "4", width: "4", height: "7", rx: "1.5", key: "third" }],
]);

export const OrganizationIcon = createLucideIcon("organization", [
  ["rect", { x: "4", y: "3", width: "16", height: "18", rx: "1.5", key: "building" }],
  ["path", { d: "M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3", key: "windows" }],
]);
