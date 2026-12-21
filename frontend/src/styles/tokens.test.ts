import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, test } from "vitest";

const src = join(import.meta.dirname, "..");
const tokensFile = join("styles", "tokens.css");

const sourceFiles = readdirSync(src, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(css|tsx?)$/.test(entry.name))
  .map((entry) => relative(src, join(entry.parentPath, entry.name)))
  .filter((path) => path !== tokensFile && !/\.test\.tsx?$/.test(path) && !path.startsWith("test"));

/** A color written out, rather than taken from a token. A shadow may set only its own opacity. */
const FIXED_COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\((?!var\(--shadow-rgb\),)|(?<![-\w])(?:white|black)(?![-\w])/gi;

test("no color is set outside tokens.css", () => {
  expect(sourceFiles.length).toBeGreaterThan(50);
  const fixed = sourceFiles.flatMap((path) =>
    readFileSync(join(src, path), "utf8")
      .split("\n")
      .flatMap((line, index) => (line.match(FIXED_COLOR) ?? []).map((color) => `${path}:${index + 1} ${color}`)),
  );
  expect(fixed).toEqual([]);
});

// Contrast, worked out from the stylesheets themselves.

const read = (path: string) => readFileSync(join(src, path), "utf8").replace(/\/\*[^]*?\*\//g, "");

/** The declarations of the rule with exactly this selector. */
function rule(path: string, selector: string): Record<string, string> {
  const found = [...read(path).matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, name]) => name.trim() === selector);
  if (!found) throw new Error(`${path} has no rule for ${selector}`);
  return Object.fromEntries(
    found[2]
      .split(";")
      .filter((line) => line.includes(":"))
      .map((line) => [line.slice(0, line.indexOf(":")).trim(), line.slice(line.indexOf(":") + 1).trim()]),
  );
}

type Rgb = number[];
type Mode = "light" | "dark";

const tokens = (mode: Mode) => ({
  ...rule(tokensFile, ":root"),
  ...(mode === "dark" ? rule(tokensFile, ':root[data-mode="dark"]') : {}),
});

/** A mode's colors: `on` lays a value such as "var(--ink)" over a color already painted. */
function palette(mode: Mode) {
  const values: Record<string, string> = tokens(mode);
  const resolve = (value: string): string =>
    value.replace(/var\((--[\w-]+)\)/g, (_, name: string) => {
      if (!(name in values)) throw new Error(`${name} has no value in ${mode} mode`);
      return resolve(values[name]);
    });
  const mix = (top: Rgb, bottom: Rgb, amount: number) =>
    top.map((channel, i) => channel * amount + bottom[i] * (1 - amount));
  const on = (value: string, behind: Rgb = [255, 255, 255]): Rgb => {
    const color = resolve(value);
    if (/^#[0-9a-f]{6}$/.test(color)) return [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
    const [red, green, blue, alpha] = color
      .match(/^rgba\((.*)\)$/)![1]
      .split(",")
      .map(Number);
    return mix([red, green, blue], behind, alpha);
  };
  return { on, mix, number: (value: string) => parseFloat(resolve(value)) };
}

function contrast(one: Rgb, other: Rgb) {
  const [high, low] = [one, other]
    .map((color) =>
      color
        .map((channel) => channel / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
        .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0),
    )
    .sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
const columnFile = join("crm", "pipeline", "Column.module.css");

/** A pipeline column's header: its stage color washed over the panel color. */
function header(mode: Mode, stage: string): Rgb {
  const { on, mix, number } = palette(mode);
  const strength = rule(columnFile, `.header[data-stage="${stage}"]`)["--strength"];
  return mix(on(`var(--stage-${stage})`), on("var(--surface)"), (number(strength) / 100) * number("var(--tint-scale)"));
}

const READABLE: [text: string, backgrounds: string[]][] = [
  ["--ink", ["--page", "--surface", "--field", "--hover", "--sea-green-pale", "--raised", "--floating"]],
  ["--ink-soft", ["--page", "--surface", "--field", "--hover", "--sea-green-pale", "--floating"]],
  ["--sea-green-ink", ["--surface", "--hover"]],
  ["--marigold-ink", ["--surface", "--hover"]],
  ["--raspberry-ink", ["--surface", "--hover"]],
  ["--on-sea-green", ["--sea-green"]],
  ["--on-alert", ["--alert"]],
  ["--toast-ink", ["--floating"]],
  ["--axis-ink", ["--surface"]],
];

for (const mode of ["light", "dark"] as const) {
  test.each(READABLE.flatMap(([text, backgrounds]) => backgrounds.map((background) => [text, background])))(
    `${mode} mode: %s is readable on %s`,
    (text, background) => {
      const { on } = palette(mode);
      expect(contrast(on(`var(${text})`), on(`var(${background})`))).toBeGreaterThanOrEqual(4.5);
    },
  );

  test.each(STAGES)(`${mode} mode: text is readable on the %s column's header, count and Add deal button`, (stage) => {
    const { on } = palette(mode);
    const tinted = header(mode, stage);
    const ink = on("var(--ink)");
    expect(contrast(ink, tinted)).toBeGreaterThanOrEqual(4.5);
    for (const part of [".count", ".add"]) {
      expect(contrast(ink, on(rule(columnFile, part).background, tinted)), part).toBeGreaterThanOrEqual(4.5);
    }
  });

  test(`${mode} mode: the text of a faded Lost card is readable`, () => {
    const { on, mix, number } = palette(mode);
    const opacity = number(rule(join("crm", "pipeline", "Card.module.css"), ".muted").opacity);
    const page = on("var(--page)");
    const faded = (value: string) => mix(on(value), page, opacity);
    for (const text of ["var(--ink)", "var(--ink-soft)"]) {
      expect(contrast(faded(text), faded("var(--surface)")), text).toBeGreaterThanOrEqual(4.5);
    }
  });

  test(`${mode} mode: hint text is readable in a field and in a search box`, () => {
    const { on } = palette(mode);
    const hint = on(rule(join("styles", "global.css"), "::placeholder").color);
    for (const background of ["var(--field)", "var(--surface)"]) {
      expect(contrast(hint, on(background)), background).toBeGreaterThanOrEqual(4.5);
    }
  });

  test(`${mode} mode: the status filter's unselected options are readable`, () => {
    const { on } = palette(mode);
    const file = join("components", "TablePage.module.css");
    const track = on(rule(file, '.toolbar [role="group"]').background, on("var(--page)"));
    const option = on(rule(file, '.toolbar [role="group"] button[aria-pressed="false"]').color);
    expect(contrast(option, track)).toBeGreaterThanOrEqual(4.5);
  });
}

test.each(STAGES)("dark mode: the %s color stands out from a panel", (stage) => {
  const { on } = palette("dark");
  expect(contrast(on(`var(--stage-${stage})`), on("var(--surface)"))).toBeGreaterThanOrEqual(3);
});

test("dark mode tells the browser, so scrollbars, date pickers and dropdown lists turn dark too", () => {
  expect(tokens("dark")["color-scheme"]).toBe("dark");
});
