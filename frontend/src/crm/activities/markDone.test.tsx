import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, expect, test, vi } from "vitest";
import { today } from "../../lib/dates";
import { renderApp, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import { FollowUps } from "../dashboard/FollowUps";
import type { Activity } from "./api";
import { Timeline } from "./Timeline";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() }, Toaster: () => null }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const followUp = (id: number, description: string): Activity => ({
  ...revision,
  id,
  type: "call",
  record: { kind: "contact", id: 7, name: "Nora Quinn", organization_name: null },
  description,
  happened_at: new Date().toISOString(),
  follow_up_date: today(),
  done: false,
});
const entries = [followUp(1, "Send the quote"), followUp(2, "Book the demo")];

test.each([
  ["the dashboard", <FollowUps groups={{ overdue: [], today: entries, next_7_days: [] }} />, "checkbox"],
  ["a timeline", <Timeline entries={entries} />, "button"],
] as const)("two follow-ups marked done quickly on %s can't be sent twice", async (_, ui, role) => {
  const answers: (() => void)[] = [];
  const slowly = () => new Promise((resolve) => answers.push(() => resolve({})));
  const calls = stubServer({ "PATCH /activities/1": slowly, "PATCH /activities/2": slowly });
  const { user } = renderApp(ui);
  const [first, second] = screen.getAllByRole(role, { name: /Mark done/ });

  await user.click(first);
  await user.click(second);
  expect(first).toBeDisabled();
  expect(second).toBeDisabled();

  // The first is saved, but the page still shows it as it was.
  await waitFor(() => expect(answers).toHaveLength(2));
  answers[0]();
  await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1));
  expect(first).toBeDisabled();
  answers[1]();
  await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(2));

  await user.click(first);
  expect(calls).toHaveLength(2);
});
