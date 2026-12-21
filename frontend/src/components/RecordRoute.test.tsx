import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, test } from "vitest";
import { isRecordId, RecordRoute } from "./RecordRoute";

test("only a whole number from 1 up can be a record's id", () => {
  for (const id of ["1", "42", "9007199254740991"]) expect(isRecordId(id), id).toBe(true);
  for (const id of [undefined, "", "0", "007", "-3", "1.5", "1e3", "abc", "12abc", "9007199254740993"]) {
    expect(isRecordId(id), String(id)).toBe(false);
  }
});

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/deals/:id"
          element={
            <RecordRoute>
              <p>The deal</p>
            </RecordRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

test("a record's page opens for a possible id", () => {
  open("/deals/12");
  expect(screen.getByText("The deal")).toBeVisible();
});

test("any other id is a page that isn't there", () => {
  open("/deals/abc");
  expect(screen.getByRole("heading", { name: "Page not found" })).toBeVisible();
  expect(screen.queryByText("The deal")).not.toBeInTheDocument();
});
