// Stop hook: when Claude finishes a turn, run `npm run check:quick`.
// On a failure, block the stop once and send the output back to Claude to fix.
// If this hook already sent a failure back this turn, let Claude stop, so it can never loop.
// After another Stop hook's block it still runs, since Claude may have changed the code since.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
// stop_hook_active is true after any Stop hook's block, so this hook marks its own.
const sentBack = join(tmpdir(), `check-on-stop-${input.session_id}`);
if (!input.stop_hook_active) rmSync(sentBack, { force: true });
else if (existsSync(sentBack)) process.exit(0);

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

writeFileSync(sentBack, "");
console.log(
  JSON.stringify({
    decision: "block",
    reason: `npm run check:quick failed. Fix what it found, without weakening any rule, then finish.\n\n${output}`,
  }),
);
