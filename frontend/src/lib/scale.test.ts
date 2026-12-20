import { expect, test } from "vitest";
import { axisTicks } from "./scale";

test("an axis ends on a round number at or above the largest value", () => {
  expect(axisTicks(9_600_000)).toEqual([0, 2_500_000, 5_000_000, 7_500_000, 10_000_000]);
  expect(axisTicks(11_900_000)).toEqual([0, 3_000_000, 6_000_000, 9_000_000, 12_000_000]);
});

test("an axis of counts goes up in whole numbers, to at least the minimum", () => {
  expect(axisTicks(2, { whole: true, atLeast: 3 })).toEqual([0, 1, 2, 3]);
  expect(axisTicks(10, { whole: true, atLeast: 3 })).toEqual([0, 3, 6, 9, 12]);
});

test("with nothing to show the axis still has a scale", () => {
  expect(axisTicks(0, { atLeast: 100_000 })).toEqual([0, 25_000, 50_000, 75_000, 100_000]);
});
