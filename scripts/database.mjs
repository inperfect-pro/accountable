import { spawnSync } from "node:child_process";

if (spawnSync("docker", ["info"], { stdio: "ignore" }).status !== 0) {
  console.error("Start Docker Desktop, then try again.");
  process.exit(1);
}
const result = spawnSync("docker", ["compose", "up", "-d", "--wait", "db"], { stdio: "inherit" });
process.exit(result.status ?? 1);
