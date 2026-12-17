// SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only.
//
// Sets up the operator's stats page. Asks for a password (twice, hidden),
// then writes the three settings the server needs to .data/admin.env:
//
//   SITEWORLD_ADMIN_PATH           secret part of the address: /ops/<path>
//   SITEWORLD_ADMIN_PASSWORD_HASH  scrypt hash of the password (not the password)
//   SITEWORLD_ADMIN_SECRET         key that signs the session cookie
//
//   node scripts/admin-setup.mjs              new password, keeps an existing address
//   node scripts/admin-setup.mjs --new-path   new password and a new secret address
//
// The password never leaves this terminal. Copy the three lines into the
// server's deploy/siteworld.env and restart the app.

import { randomBytes, scrypt } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { stdin, stdout } from "node:process";

const OUT = path.join(process.cwd(), ".data", "admin.env");
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://siteworld.alpt.me";

function ask(question) {
  return new Promise((resolve, reject) => {
    if (!stdin.isTTY) return reject(new Error("Run this in a terminal (the password is typed, never passed as an argument)."));
    stdout.write(question);
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          stdout.write("\n");
          return resolve(value);
        }
        if (ch === "\u0003") {
          stdout.write("\n");
          process.exit(130);
        }
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

const scryptAsync = (password, salt, options) =>
  new Promise((resolve, reject) =>
    scrypt(password, salt, 32, options, (error, key) => (error ? reject(error) : resolve(key))),
  );

const previous = existsSync(OUT)
  ? Object.fromEntries(
      readFileSync(OUT, "utf8")
        .split("\n")
        .map((line) => line.split("="))
        .filter(([k, v]) => k && v),
    )
  : {};
const newPath = process.argv.includes("--new-path") || !previous.SITEWORLD_ADMIN_PATH;

const password = await ask("New password (at least 12 characters): ");
if (password.length < 12) {
  console.error("Too short: use at least 12 characters (a few unrelated words work well).");
  process.exit(1);
}
if ((await ask("Repeat it: ")) !== password) {
  console.error("The two passwords differ. Nothing was changed.");
  process.exit(1);
}

const N = 2 ** 16, r = 8, p = 1;
const salt = randomBytes(16);
const key = await scryptAsync(password.normalize("NFKC"), salt, { N, r, p, maxmem: 256 * 1024 * 1024 });
const settings = {
  SITEWORLD_ADMIN_PATH: newPath ? randomBytes(24).toString("base64url") : previous.SITEWORLD_ADMIN_PATH,
  // colons, not dollar signs: env files would expand $NAME
  SITEWORLD_ADMIN_PASSWORD_HASH: `scrypt:${N}:${r}:${p}:${salt.toString("base64url")}:${key.toString("base64url")}`,
  // a new secret every time: every open session ends with the old password
  SITEWORLD_ADMIN_SECRET: randomBytes(32).toString("base64url"),
};

mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, `${Object.entries(settings).map(([k, v]) => `${k}=${v}`).join("\n")}\n`, { mode: 0o600 });
chmodSync(OUT, 0o600);

console.log(`\nSaved to ${OUT} (readable only by you).`);
console.log(`Your page, once the server has these settings:\n\n  ${SITE}/ops/${settings.SITEWORLD_ADMIN_PATH}\n`);
console.log("Keep this address private, like the password.");
