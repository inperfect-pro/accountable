import { spawnSync } from "node:child_process";

const clear = process.argv[2] === "clear-samples";
function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { env, stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (!clear) run(process.execPath, [process.env.npm_execpath, "run", "build", "--workspace", "frontend"]);
run(process.execPath, [process.env.npm_execpath, "run", "build:api"]);
const env = { ...process.env, SPRING_PROFILES_ACTIVE: "shared" };
try {
  process.loadEnvFile();
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
for (const name of ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"]) {
  env[name] ??= process.env[name] ?? "";
}
if (!clear) console.log("Open http://localhost:8000 when the server starts.");
run("java", ["-jar", "backend/build/libs/accountable.jar", ...(clear ? ["clear-samples"] : [])], env);
