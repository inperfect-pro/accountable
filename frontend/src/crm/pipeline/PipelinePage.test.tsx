import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { failure, renderApp, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import type { Deal } from "../deals/api";
import type { Stage } from "../deals/stages";
import type { Board } from "./board";
import { PipelinePage } from "./PipelinePage";

let next = 0;
function deal(name: string, stage: Stage, value: number, probability: number, extra: Partial<Deal> = {}): Deal {
  next += 1;
  return {
    ...revision,
    id: next,
    name,
    stage,
    probability,
    value_cents: value * 100,
    expected_cents: value * probability,
    close_date: "2099-09-01",
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    position: next,
    ...extra,
  };
}

const atlas = deal("Atlas renewal", "new", 1_000, 5, { organization_name: "Atlas Dental Group" });
const lumen = deal("Lumen expansion", "new", 3_000, 5);
const harbor = deal("Harbor pilot", "proposal", 4_000, 40);
const won = deal("Cedar rollout", "won", 5_000, 100, { close_date: "2026-12-01" });

function board(): Board {
  return {
    columns: [
      { stage: "new", deals: [atlas, lumen] },
      { stage: "qualified", deals: [] },
      { stage: "proposal", deals: [harbor] },
      { stage: "negotiation", deals: [] },
      { stage: "won", deals: [won] },
      { stage: "lost", deals: [] },
    ],
  };
}

const column = (name: string) => screen.getByRole("region", { name });

function open(routes: Record<string, unknown> = {}) {
  const calls = stubServer({ "GET /pipeline": board(), ...routes });
  const rendered = renderApp(<PipelinePage />, { path: "/pipeline", route: "/pipeline" });
  return { calls, ...rendered };
}

test("the board shows every stage with its deals and totals", async () => {
  open();

  expect(await screen.findByRole("heading", { name: "Pipeline", level: 1 })).toBeVisible();
  expect(screen.getByText("3 open deals")).toBeVisible();
  expect(screen.getByRole("group", { name: "Total value" })).toHaveTextContent("$8,000");
  expect(screen.getByRole("group", { name: "Expected revenue" })).toHaveTextContent("$1,800");

  const fresh = column("New");
  expect(within(fresh).getByText("Atlas renewal")).toBeVisible();
  expect(within(fresh).getByText("Atlas Dental Group")).toBeVisible();
  expect(within(fresh).getByText("Lumen expansion")).toBeVisible();
  expect(within(fresh).getByText("$4,000")).toBeVisible();
  expect(within(fresh).getByText("Expected")).toHaveTextContent("Expected $200");

  expect(within(column("Qualified")).getByText("No deals at this stage yet.")).toBeVisible();
  expect(within(column("Won")).getByText("Last 30 days")).toBeVisible();
  expect(within(column("Won")).getByText("Cedar rollout")).toBeVisible();
  expect(within(column("Lost")).getByText("Last 30 days")).toBeVisible();
});

test("a board that can't be loaded says why", async () => {
  open({ "GET /pipeline": failure(500, { form: "The database is busy." }) });

  expect(await screen.findByText("The database is busy.")).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Pipeline" })).not.toBeInTheDocument();
});

test("Add deal opens a new deal in that column's stage", async () => {
  const { user } = open();

  await user.click(
    within(await screen.findByRole("region", { name: "Proposal" })).getByRole("button", { name: "Add deal" }),
  );

  const form = await screen.findByRole("dialog", { name: "New deal" });
  expect(within(form).getByLabelText("Stage")).toHaveValue("proposal");
  expect(within(form).getByLabelText("Probability (%)")).toHaveValue("40");

  await user.click(within(form).getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("New deal starts a deal in the first stage", async () => {
  const { user } = open();

  await user.click(await screen.findByRole("button", { name: "New deal" }));

  const form = await screen.findByRole("dialog", { name: "New deal" });
  expect(within(form).getByLabelText("Stage")).toHaveValue("new");
});

test("clicking a card opens its deal", async () => {
  const { user } = open();

  await user.click(await screen.findByText("Harbor pilot"));

  expect(await screen.findByText("Somewhere else")).toBeVisible();
});

/** A card's drag handle, which the keyboard lifts. */
const cardNamed = (name: string) => screen.getByText(name).closest<HTMLElement>("[data-rfd-drag-handle-draggable-id]")!;

/** Lifts a card with Space, moves it one place down and drops it, as a keyboard user would. */
async function moveDown(name: string) {
  const card = cardNamed(name);
  card.focus();
  // The library reads keyCode, which user-event doesn't set.
  fireEvent.keyDown(card, { key: " ", code: "Space", keyCode: 32 });
  await screen.findByText(/You have lifted an item in position 1/);
  fireEvent.keyDown(card, { key: "ArrowDown", code: "ArrowDown", keyCode: 40 });
  await screen.findByText(/You have moved the item from position 1 to position 2/);
  fireEvent.keyDown(card, { key: " ", code: "Space", keyCode: 32 });
}

const namesIn = (stage: string) =>
  within(column(stage))
    .getAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);

test("a card moved with the keyboard is saved where it was dropped", async () => {
  let saved = false;
  const after = board();
  after.columns[0].deals = [lumen, atlas];
  const { calls } = open({
    "GET /pipeline": () => (saved ? after : board()),
    "POST /deals/1/move": () => {
      saved = true;
      return {};
    },
  });
  await screen.findByText("Atlas renewal");

  await moveDown("Atlas renewal");

  await waitFor(() =>
    expect(calls.find((call) => call.method === "POST")).toMatchObject({
      path: "/deals/1/move",
      body: { stage: "new", before_id: lumen.id, after_id: null },
    }),
  );
  expect(namesIn("New")).toEqual(["Lumen expansion", "Atlas renewal"]);
});

test("a move that isn't saved puts the card back and says so", async () => {
  open({ "POST /deals/1/move": failure(404, { form: "The deal was deleted." }) });
  await screen.findByText("Atlas renewal");

  await moveDown("Atlas renewal");

  expect(await screen.findByText("The move wasn't saved. The deal was deleted.")).toBeVisible();
  expect(namesIn("New")).toEqual(["Atlas renewal", "Lumen expansion"]);
});

test("a card dropped where it was picked up isn't saved", async () => {
  const { calls } = open();
  await screen.findByText("Atlas renewal");

  const card = cardNamed("Atlas renewal");
  card.focus();
  fireEvent.keyDown(card, { key: " ", code: "Space", keyCode: 32 });
  await screen.findByText(/You have lifted an item in position 1/);
  fireEvent.keyDown(card, { key: " ", code: "Space", keyCode: 32 });
  await screen.findByText(/You have dropped the item/);

  expect(calls.filter((call) => call.method === "POST")).toEqual([]);
});

test("a drag cancelled with Escape isn't saved", async () => {
  const { calls } = open();
  await screen.findByText("Atlas renewal");

  const card = cardNamed("Atlas renewal");
  card.focus();
  fireEvent.keyDown(card, { key: " ", code: "Space", keyCode: 32 });
  await screen.findByText(/You have lifted an item in position 1/);
  fireEvent.keyDown(card, { key: "Escape", code: "Escape", keyCode: 27 });
  await screen.findByText(/cancelled/i);

  expect(calls.filter((call) => call.method === "POST")).toEqual([]);
  expect(namesIn("New")).toEqual(["Atlas renewal", "Lumen expansion"]);
});
