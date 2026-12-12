// Run a command with the variables of an env file (dotenv format, parsed by
// Node — no shell expansion, so "$" or quotes in secrets are safe). Used
// instead of `node --env-file`, which Next.js build workers refuse.
// Usage: node with-env.mjs /opt/k0bra/.env <command> [args…]
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { spawn } from "node:child_process";

const [file, cmd, ...args] = process.argv.slice(2);
const env = { ...process.env, ...parseEnv(readFileSync(file, "utf8")) };
for (const [k, v] of Object.entries(env)) if (v === "") delete env[k]; // blank template lines = unset
const child = spawn(cmd, args, { stdio: "inherit", env });
for (const sig of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(sig, () => child.kill(sig));
child.on("exit", (code, sig) => process.exit(code ?? (sig ? 1 : 0)));
