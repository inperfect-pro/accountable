import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { toISODate } from "../lib/dates";
import { formatDate } from "../lib/format";
import { MAYA } from "../test/records";
import { AddedBy } from "./AddedBy";

test("a record says who added it and on which day here, and an entry only who", () => {
  // Late in the evening in UTC, which is already the next day in Warsaw.
  const moment = "2026-03-01T23:30:00Z";
  const { container } = render(
    <>
      <AddedBy email={MAYA} date={moment} />
      <AddedBy email={MAYA} />
    </>,
  );

  const day = formatDate(toISODate(new Date(moment)));
  expect(container).toHaveTextContent(`Added by ${MAYA}, ${day}by ${MAYA}`);
  // Apart from the address, so that a long one is cut without hiding it.
  expect(screen.getByText(`, ${day}`)).not.toHaveTextContent(MAYA);
});

test("pointing at an address shows all of it, for when it is cut", () => {
  render(<AddedBy email={MAYA} />);

  expect(screen.getByText(`by ${MAYA}`)).toHaveAttribute("title", MAYA);
});
