// Stop hook: when Claude finishes a turn with uncommitted changes but docs/STATUS.md isn't one of them, remind it once.
// It reminds again only after the changes themselves have changed, so questions and answers in between stay quiet.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

const cwd = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const git = (...args) => spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1e8 }).stdout ?? "";

const changed = git("status", "--porcelain", "--untracked-files=all");
if (!changed || changed.includes("docs/STATUS.md")) process.exit(0);

// The state already reminded about is kept inside .git, so it is never committed.
const state = createHash("sha256")
  .update(changed + git("diff", "HEAD"))
  .digest("hex");
const seen = resolve(cwd, git("rev-parse", "--git-path", "status-reminder").trim());
if (existsSync(seen) && readFileSync(seen, "utf8") === state) process.exit(0);
writeFileSync(seen, state);

console.log(
  JSON.stringify({
    decision: "block",
    reason:
      "There are uncommitted changes, but docs/STATUS.md isn't one of them. If this finishes a piece of work, update it now, in a line or two. If the work isn't finished, or the changes aren't yours, leave it and stop.",
  }),
);
