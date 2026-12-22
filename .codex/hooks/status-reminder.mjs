// Stop hook: when Claude finishes a turn with changes made since docs/STATUS.md was last updated, committed or not, remind it once.
// It reminds again only after the changes themselves have changed, so questions and answers in between stay quiet.
// An uncommitted edit to STATUS.md counts as covering everything it will be committed with, so later work before that commit isn't noticed.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

const cwd = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const git = (...args) => spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1e8 }).stdout ?? "";

if (git("status", "--porcelain", "--untracked-files=all", "--", "docs/STATUS.md")) process.exit(0);

// Everything since the last commit that updated STATUS.md. Git's diff leaves out new files, so they are added by size and time.
const updated = git("log", "-1", "--format=%H", "--", "docs/STATUS.md").trim() || "HEAD";
const newFiles = git("ls-files", "--others", "--exclude-standard", "-z")
  .split("\0")
  .filter(Boolean)
  .map((path) => {
    const file = lstatSync(resolve(cwd, path), { throwIfNoEntry: false });
    return `${path} ${file?.size} ${file?.mtimeMs}\n`;
  });
const changes = git("diff", updated) + newFiles.join("");
if (!changes) process.exit(0);

// The state already reminded about is kept inside .git, so it is never committed.
const state = createHash("sha256").update(changes).digest("hex");
const seen = resolve(cwd, git("rev-parse", "--git-path", "status-reminder").trim());
if (existsSync(seen) && readFileSync(seen, "utf8") === state) process.exit(0);
writeFileSync(seen, state);

console.log(
  JSON.stringify({
    decision: "block",
    reason:
      "There are changes since docs/STATUS.md was last updated. If this finishes a piece of work, update it now, in a line or two. If the work isn't finished, or the changes aren't yours, leave it and stop.",
  }),
);
