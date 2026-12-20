import { expect, test } from "vitest";
import { labelSide } from "./labelSide";

test("the latest month's label sits on the side of its point that the line doesn't cross", () => {
  expect(labelSide(54_200, 68_400, 100_000)).toBe("above"); // the line comes from below
  expect(labelSide(91_000, 68_400, 120_000)).toBe("below"); // the line comes from above
  expect(labelSide(40_000, 0, 50_000)).toBe("beside"); // no room under a point on the axis
});
