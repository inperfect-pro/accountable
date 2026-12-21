import { screen } from "@testing-library/react";
import { useState } from "react";
import { expect, test, vi } from "vitest";
import { renderApp } from "../test/app";
import { type Entity, EntityPicker } from "./EntityPicker";

const people: Entity[] = [
  { id: 7, name: "Nora Quinn", hint: "Atlas Dental Group" },
  { id: 8, name: "Omar Haddad", hint: null },
];

const search = vi.fn(async (text: string) =>
  people.filter((person) => person.name.toLowerCase().includes(text.toLowerCase())),
);

function Picker({
  initial = null,
  error,
  onChange,
}: {
  initial?: Entity | null;
  error?: string;
  onChange: (item: Entity | null) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <EntityPicker
      label="Contact"
      value={value}
      onChange={(item) => {
        setValue(item);
        onChange(item);
      }}
      searchKey={["people"]}
      search={search}
      error={error}
    />
  );
}

const box = () => screen.getByRole("combobox", { name: "Contact" });

test("opening it lists records, with a hint where there is one, and picking one chooses it", async () => {
  const onChange = vi.fn();
  const { user } = renderApp(<Picker onChange={onChange} />);

  await user.click(box());
  expect(await screen.findByRole("option", { name: /Nora Quinn/ })).toHaveTextContent("Nora QuinnAtlas Dental Group");
  await user.click(screen.getByRole("option", { name: "Omar Haddad" }));

  expect(onChange).toHaveBeenCalledWith(people[1]);
  expect(box()).toHaveValue("Omar Haddad");
  expect(screen.queryByRole("option")).not.toBeInTheDocument();
});

test("typing searches for what was typed", async () => {
  const { user } = renderApp(<Picker onChange={() => {}} />);

  await user.type(box(), "nor");

  expect(await screen.findByRole("option", { name: /Nora Quinn/ })).toBeVisible();
  expect(screen.queryByRole("option", { name: "Omar Haddad" })).not.toBeInTheDocument();
  expect(search).toHaveBeenLastCalledWith("nor");
});

test("says when nothing matches", async () => {
  const { user } = renderApp(<Picker onChange={() => {}} />);

  await user.type(box(), "zzz");

  expect(await screen.findByText("No matches")).toBeVisible();
  expect(screen.queryByRole("option")).not.toBeInTheDocument();
});

test("clearing the text clears the choice", async () => {
  const onChange = vi.fn();
  const { user } = renderApp(<Picker initial={people[0]} onChange={onChange} />);
  expect(box()).toHaveValue("Nora Quinn");

  await user.clear(box());

  expect(onChange).toHaveBeenLastCalledWith(null);
});

test("closing it without picking keeps the choice", async () => {
  const onChange = vi.fn();
  const { user } = renderApp(<Picker initial={people[0]} onChange={onChange} />);

  await user.click(box());
  await screen.findByRole("option", { name: /Omar Haddad/ });
  await user.keyboard("{Escape}");

  expect(screen.queryByRole("option")).not.toBeInTheDocument();
  expect(box()).toHaveValue("Nora Quinn");
  expect(onChange).not.toHaveBeenCalled();
});

test("shows an error and marks the field invalid", () => {
  renderApp(<Picker error="Pick a contact." onChange={() => {}} />);
  expect(box()).toHaveAttribute("aria-invalid", "true");
  // A screen reader says why, not only that it's invalid.
  expect(box()).toHaveAccessibleDescription("Pick a contact.");
  expect(screen.getByText("Pick a contact.")).toBeVisible();
});

test("Escape with the list closed clears the choice", async () => {
  const onChange = vi.fn();
  const { user } = renderApp(<Picker initial={people[0]} onChange={onChange} />);

  box().focus();
  await user.keyboard("{Escape}");

  expect(onChange).toHaveBeenCalledWith(null);
  expect(box()).toHaveValue("");
});
