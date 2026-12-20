import { expect, test } from "vitest";
import { isLate, STAGES, USUAL_PROBABILITY } from "./stages";

const today = "2026-06-15";

test("an open deal is late once its close date has passed", () => {
  expect(isLate({ stage: "new", close_date: "2026-06-14" }, today)).toBe(true);
  expect(isLate({ stage: "new", close_date: "2026-06-15" }, today)).toBe(false);
});

test.each(["won", "lost"] as const)("a %s deal is never late", (stage) => {
  expect(isLate({ stage, close_date: "2020-01-01" }, today)).toBe(false);
});

test("each stage has its usual probability", () => {
  expect(STAGES.map((stage) => USUAL_PROBABILITY[stage])).toEqual([5, 20, 40, 70, 100, 0]);
});
