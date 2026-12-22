// PreToolUse hook for the reviewer subagent: allow only shell commands that read.
import { readFileSync } from "node:fs";

const COMMANDS = new Set(["cat", "grep", "head", "ls", "rg", "tail", "wc"]);
const GIT = new Set(["blame", "diff", "grep", "log", "ls-files", "merge-base", "rev-parse", "show", "status"]);
// Options that make an otherwise read-only command write a file or run a program.
const UNSAFE_OPTION = /^(--output|--ext-diff|--open-files-in-pager|--pre(=|$)|--hostname-bin|-O)/;

// Splits a command line into its simple commands, each a list of words. Returns null for
// anything that can write or run something else: redirects, substitutions, unclosed quotes.
function parse(line) {
  const tokens = line.match(/'[^']*'|"(?:\\.|[^"\\$`])*"|\\.|&&|\|\|?|;|\n|[ \t]+|[^'"\\$`<>&|;() \t\n]+|./g) ?? [];
  const commands = [[]];
  let word = "";
  for (const token of [...tokens, ";"]) {
    if (/^[$`<>&()'"\\]$/.test(token)) return null;
    const separator = /^(&&|\|\|?|;|\n)$/.test(token);
    if (separator || /^[ \t]+$/.test(token)) {
      if (word) commands.at(-1).push(word);
      word = "";
      if (separator) commands.push([]);
    } else {
      word += /^['"]/.test(token) ? token.slice(1, -1) : token.replace(/^\\/, "");
    }
  }
  return commands.filter((words) => words.length > 0);
}

function readsOnly([name, ...args]) {
  if (args.some((arg) => UNSAFE_OPTION.test(arg))) return false;
  if (name !== "git") return COMMANDS.has(name);
  const [subcommand, ...rest] = args[0] === "--no-pager" ? args.slice(1) : args;
  if (subcommand === "branch") return rest.join(" ") === "--show-current";
  return GIT.has(subcommand);
}

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const commands = parse(input.tool_input?.command ?? "");

if (!commands?.every(readsOnly)) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          "The reviewer only reads. Use git diff, log, show, status, blame, ls-files, grep, rg, ls, cat, head, tail or wc, without redirects or $(...).",
      },
    }),
  );
}
