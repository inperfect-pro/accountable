import { vi } from "vitest";

/** Stands in for the device's own light or dark setting. Returns what changes it. */
export function stubDevice(dark: boolean) {
  const device = Object.assign(new EventTarget(), { matches: dark });
  vi.stubGlobal("matchMedia", (query: string) => {
    if (query !== "(prefers-color-scheme: dark)") throw new Error(`Not stubbed: ${query}`);
    return device;
  });
  return (nowDark: boolean) => {
    device.matches = nowDark;
    device.dispatchEvent(new Event("change"));
  };
}
