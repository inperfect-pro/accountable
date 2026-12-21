// PreToolUse hook: refuse any change to a .env file, which holds local secrets.
// File tools are checked by path; shell commands by whether they name a .env file (.env.example is fine).
import { readFileSync } from "node:fs";
import { basename } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const toolInput = input.tool_input ?? {};

const path = toolInput.file_path ?? toolInput.notebook_path;
const touchesEnv =
  input.tool_name === "Bash"
    ? /(^|[\s'"`=/<>|;&(])\.env(?![\w.-])/.test(toolInput.command ?? "")
    : typeof path === "string" && basename(path) === ".env";

if (touchesEnv) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: ".env holds local secrets and is off limits. Ask the owner to change it themselves.",
      },
    }),
  );
}
