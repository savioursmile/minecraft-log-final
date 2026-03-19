"use strict";

const readline = require("readline");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

require("dotenv").config({ path: path.join(__dirname, ".env") });

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const CLI_SECRET = process.env.CLI_SECRET || "";

if (!CLI_SECRET) {
 console.error("[CLI] FATAL: CLI_SECRET is not set in .env");
 console.error(
 "[CLI] Add CLI_SECRET=some-random-string to .env, and set the same value on the server.",
 );
 process.exit(1);
}

// ─── Start index.js (output goes to bot.log, not terminal) ───────────────────
const logOut = fs.openSync(path.join(__dirname, "bot.log"), "a");
const logErr = fs.openSync(path.join(__dirname, "bot.log"), "a");

const server = spawn("node", ["index.js"], {
 cwd: __dirname,
 stdio: ["ignore", logOut, logErr],
 env: process.env,
});

server.on("error", (err) =>
 console.error("[CLI] Failed to start index.js:", err.message),
);
server.on("exit", (code) => {
 console.log(`\n[CLI] index.js exited (${code}) — check bot.log for details.`);
 process.exit(code ?? 1);
});

process.on("exit", () => {
 try {
 server.kill();
 } catch (_) {}
});
process.on("SIGINT", () => {
 try {
 server.kill();
 } catch (_) {}
 process.exit(0);
});
process.on("SIGTERM", () => {
 try {
 server.kill();
 } catch (_) {}
 process.exit(0);
});

// ─── Wait for server ready ────────────────────────────────────────────────────
async function waitForServer(retries = 40) {
 await new Promise((r) => setTimeout(r, 1500));

 for (let i = 0; i < retries; i++) {
 try {
 // Use follow (default) — if CLI_SECRET works we get JSON back,
 // if it fails auth we get redirected to /login HTML (200 after redirect)
 const res = await fetch(`${BASE_URL}/api/stats`, {
 headers: { "X-CLI-Secret": CLI_SECRET },
 });

 const text = await res.text();

 // If we got JSON, server is up and auth worked
 try {
 JSON.parse(text);
 if (i > 0) console.log(""); // newline after dots
 return true;
 } catch (_) {
 // Got HTML back — server is up but CLI_SECRET is wrong or not set on server
 console.error(
 "\n[CLI] Server is up but CLI_SECRET was rejected (got HTML, expected JSON).",
 );
 console.error(
 "[CLI] Make sure CLI_SECRET in .env matches the value in the server's .env.",
 );
 console.error(`[CLI] Current CLI_SECRET: "${CLI_SECRET}"`);
 process.exit(1);
 }
 } catch (_) {
 // ECONNREFUSED — server not up yet
 }

 if (i === 0) process.stdout.write("[CLI] Waiting for server");
 else process.stdout.write(".");
 await new Promise((r) => setTimeout(r, 500));
 }

 console.log("");
 return false;
}

// ─── API helpers ──────────────────────────────────────────────────────────────
async function apiFetch(url, opts = {}) {
 const res = await fetch(url, {
 ...opts,
 headers: {
 "X-CLI-Secret": CLI_SECRET,
 ...(opts.headers ?? {}),
 },
 });

 const text = await res.text();

 // If we got HTML (redirect to /login), auth has broken mid-session
 if (text.trimStart().startsWith("<")) {
 throw new Error(
 `Auth rejected by server — check CLI_SECRET matches on both sides`,
 );
 }

 try {
 return JSON.parse(text);
 } catch (_) {
 throw new Error(`Unexpected non-JSON response: ${text.slice(0, 120)}`);
 }
}

async function send(input) {
 return apiFetch(`${BASE_URL}/api/command`, {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({ input }),
 });
}

async function getLogs(since) {
 const url = since
 ? `${BASE_URL}/api/logs?since=${encodeURIComponent(since)}`
 : `${BASE_URL}/api/logs`;
 return apiFetch(url);
}

// ─── Log polling ──────────────────────────────────────────────────────────────
const LEVEL_COLORS = {
 error: "\x1b[31m",
 warn: "\x1b[33m",
 mc: "\x1b[32m",
 info: "\x1b[36m",
 shell: "\x1b[35m",
};
const RESET = "\x1b[0m";
const DIM = "\x1b[2m";

let lastTimestamp = null;
const seenKeys = new Set();

async function pollLogs() {
 try {
 const entries = await getLogs(lastTimestamp);
 for (const e of entries) {
 const key = `${e.time}|${e.tag}|${e.message}`;
 if (seenKeys.has(key)) continue;
 seenKeys.add(key);

 const time = new Date(e.time).toLocaleTimeString("en-GB", {
 hour12: false,
 });
 const level = e.level.toUpperCase().padEnd(5);
 const color = LEVEL_COLORS[e.level] ?? "";
 console.log(
 `${DIM}[${time}]${RESET} ${color}${level}${RESET} ${DIM}[${e.tag}]${RESET} ${e.message}`,
 );
 }
 if (entries.length) lastTimestamp = entries[entries.length - 1].time;
 } catch (err) {
 console.error("[CLI] Poll error:", err.message);
 }
}

// ─── Main ─────────────────────────────────────────────────────────────────────
const rl = readline.createInterface({
 input: process.stdin,
 output: process.stdout,
 prompt: "\x1b[32mmcbot>\x1b[0m ",
});

(async () => {
 console.log("[CLI] Starting index.js…");
 console.log(`[CLI] Logs -> bot.log | Server -> ${BASE_URL}`);

 const ready = await waitForServer();
 if (!ready) {
 console.error(
 "[CLI] Server did not become ready in time. Check bot.log for errors.",
 );
 process.exit(1);
 }

 console.log("[CLI] Server ready.");
 console.log(
 "Commands: start stop status say <msg> logs clear dc /cmd help exit\n",
 );

 await pollLogs();

 const poller = setInterval(async () => {
 await pollLogs();
 rl.prompt(true);
 }, 1500);

 rl.prompt();

 rl.on("line", async (line) => {
 const input = line.trim();
 if (!input) {
 rl.prompt();
 return;
 }

 if (input === "exit" || input === "quit") {
 clearInterval(poller);
 rl.close();
 process.exit(0);
 }

 try {
 const data = await send(input);
 if (data?.error) console.error("[CLI] Command error:", data.error);
 await new Promise((r) => setTimeout(r, 350));
 await pollLogs();
 } catch (err) {
 console.error("[CLI] Error:", err.message);
 }

 rl.prompt();
 });

 rl.on("close", () => {
 clearInterval(poller);
 process.exit(0);
 });
})();
