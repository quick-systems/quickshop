#!/usr/bin/env node
// Prints the Domain Connect public key TXT records for a PEM key (private or public).
// Usage: node deploy/domain-connect/public-key-records.mjs ~/.config/quickshop/domain-connect/private.pem
import { createPublicKey } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const CHUNK = 200;

export function publicKeyRecords(pem) {
  const body = createPublicKey(pem).export({ type: "spki", format: "der" }).toString("base64");
  const records = [];
  for (let i = 0; i < body.length; i += CHUNK) records.push(`p=${records.length + 1},a=RS256,d=${body.slice(i, i + CHUNK)}`);
  return records;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node deploy/domain-connect/public-key-records.mjs <key.pem>");
    process.exit(1);
  }
  for (const record of publicKeyRecords(readFileSync(file, "utf8"))) console.log(record);
}
