// Stop hook: when Claude finishes a turn, run `npm run check:quick`.
// On a failure, block the stop once and send the output back to Claude to fix.
// If Claude is already continuing because of this hook, let it stop, so it can never loop.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

const run = spawnSync("npm", ["run", "check:quick"], {
  cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
  encoding: "utf8",
  env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
  shell: process.platform === "win32",
});
if (run.status === 0) process.exit(0);

// Strip colour codes and keep the end, where the failure is.
const output = `${run.stdout ?? ""}${run.stderr ?? ""}${run.error ? `\n${run.error.message}` : ""}`
  .replace(/\x1b\[[0-9;]*m/g, "")
  .trim()
  .split("\n")
  .slice(-150)
  .join("\n");

console.log(
  JSON.stringify({
    decision: "block",
    reason: `npm run check:quick failed. Fix what it found, without weakening any rule, then finish.\n\n${output}`,
  }),
);
