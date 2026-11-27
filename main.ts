// Deal Lantern — black-friday-deal-finder-01 entry (Node 22, standard library only).
// The site is this directory's app/ folder: plain static files, no build step,
// its deals held in its own files, and each deal linking out to its store.
// This program hands it in: it copies app/ and screenshots/ from beside this
// file to /output, writes a per-store and per-category breakdown of the deals
// (app/breakdown.json, computed from app/deals.js) into the copied app/, and
// writes /output/dossier.json with the vendored make.fun library. Leave
// vendor/makefun-frontend.ts as it is: the scorer requires dossier.json to be
// byte for byte what its own copy writes.
//
// Dossier format (makefun/dossier/v1, canonical JSON): a "## Load" block with
// first-load / later-load / whole-app totals, gzip-9 sizes and the absolute
// URLs the sources name, then a "## Sources" block holding every source file
// of app/ (index.html first, then JS in import order, then CSS, then the rest
// by path) in fenced text, up to text_max_bytes. The breakdown file below is
// one of those sources, so the dossier carries the deal counts, total savings
// and best discount per store and per category. Everything is computed from
// the files alone — no timestamps, no randomness — so two runs write the
// same dossier bytes.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEALS, discountPct, savedAmount } from "./app/deals.js";
import { buildDossier } from "./vendor/makefun-frontend.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// One group's slice of the deals: how many, how much they save in total
// (dollars, rounded to cents), and the deepest cut as a percentage with the
// deal that carries it. Groups are sorted by name so the output is stable.
function groupBreakdown(key) {
  const groups = new Map();
  for (const deal of DEALS) {
    const name = deal[key];
    let group = groups.get(name);
    if (group === undefined) {
      group = { count: 0, totalSaved: 0, bestDiscountPct: -1, bestDealId: "" };
      groups.set(name, group);
    }
    group.count += 1;
    group.totalSaved += savedAmount(deal);
    const pct = discountPct(deal);
    if (pct > group.bestDiscountPct) {
      group.bestDiscountPct = pct;
      group.bestDealId = deal.id;
    }
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([name, group]) => ({
      name,
      deals: group.count,
      totalSavedUsd: Math.round(group.totalSaved * 100) / 100,
      bestDiscountPct: group.bestDiscountPct,
      bestDealId: group.bestDealId,
    }));
}

const breakdown = {
  generatedFrom: "app/deals.js",
  dealCount: DEALS.length,
  byStore: groupBreakdown("store"),
  byCategory: groupBreakdown("category"),
};

mkdirSync(out, { recursive: true });
cpSync(join(here, "app"), join(out, "app"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}
// The breakdown joins the copied app/ before the dossier is built, so the
// dossier's Sources section carries it.
writeFileSync(join(out, "app", "breakdown.json"), `${JSON.stringify(breakdown, null, 2)}\n`);

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files and directories in app/ or 16 MiB of
// app files: app/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
writeFileSync(
  join(out, "dossier.json"),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  }),
);
