/** Where the latest month's label goes so the line arriving from the left never runs through it. */
export function labelSide(previous: number, last: number, top: number): "above" | "below" | "beside" {
  if (previous <= last) return "above";
  return last / top >= 0.15 ? "below" : "beside";
}
