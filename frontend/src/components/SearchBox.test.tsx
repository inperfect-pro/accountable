import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SearchBox } from "./SearchBox";

// Typing is a change event per keystroke; the clock is faked to check the wait exactly.
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup(value = "") {
  const onChange = vi.fn();
  const result = render(<SearchBox label="Search contacts" value={value} onChange={onChange} />);
  return { onChange, ...result };
}

const box = () => screen.getByRole("searchbox", { name: "Search contacts" });
const type = (text: string) => fireEvent.change(box(), { target: { value: text } });
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

test("searches once typing stops for 250 ms", () => {
  const { onChange } = setup();

  type("n");
  type("nora");
  expect(box()).toHaveValue("nora");
  wait(249);
  expect(onChange).not.toHaveBeenCalled();

  wait(1);
  expect(onChange).toHaveBeenCalledExactlyOnceWith("nora");
});

test("keeps waiting while typing goes on", () => {
  const { onChange } = setup();

  type("no");
  wait(200);
  type("nora");
  wait(200);
  expect(onChange).not.toHaveBeenCalled();

  wait(50);
  expect(onChange).toHaveBeenCalledExactlyOnceWith("nora");
});

test("typing back what was last searched searches nothing new", () => {
  const { onChange } = setup("nora");

  type("nor");
  type("nora");
  wait(1000);

  expect(onChange).not.toHaveBeenCalled();
});

test("shows a search that changed some other way, such as the back button, without searching again", () => {
  const { onChange, rerender } = setup("nora");
  expect(box()).toHaveValue("nora");

  rerender(<SearchBox label="Search contacts" value="atlas" onChange={onChange} />);
  wait(1000);

  expect(box()).toHaveValue("atlas");
  expect(onChange).not.toHaveBeenCalled();
});

test("reports to the latest handler it was given", () => {
  const { onChange, rerender } = setup();
  const latest = vi.fn();
  rerender(<SearchBox label="Search contacts" value="" onChange={latest} />);

  type("q");
  wait(250);

  expect(latest).toHaveBeenCalledWith("q");
  expect(onChange).not.toHaveBeenCalled();
});
