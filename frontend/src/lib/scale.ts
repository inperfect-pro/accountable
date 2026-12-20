const STEPS = [1, 2, 2.5, 3, 4, 5, 10];

/** Round ticks from zero, at most four steps apart, ending at or above the largest value. */
export function axisTicks(most: number, { whole = false, atLeast = 0 } = {}): number[] {
  const top = Math.max(most, atLeast, 1);
  const size = 10 ** Math.floor(Math.log10(top / 4));
  let step = STEPS.map((factor) => factor * size).find(
    (candidate) => candidate * 4 >= top && (!whole || Number.isInteger(candidate)),
  )!;
  if (whole) step = Math.max(step, 1);
  return Array.from({ length: Math.ceil(top / step) + 1 }, (_, index) => index * step);
}
