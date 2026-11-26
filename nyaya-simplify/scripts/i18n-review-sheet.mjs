#!/usr/bin/env node
// ---------------------------------------------------------------------------
// i18n review sheet — English ⇄ Gujarati ⇄ Hindi, side by side.
//
// Read-only companion to scripts/i18n-sync.mjs. It re-reads the same three
// sources the app reads at runtime and renders a printable HTML sheet so a
// human can sign translations off:
//
//   en      → i18n/translations.ts        (source of truth, hand-written)
//   gu/hi   → i18n/translations.ts        (hand-written overrides)
//             + i18n/generated/<loc>.json (machine layer, sits underneath)
//
// Status per key:
//   hand-written     — a human wrote it in guTable / hiTable
//   generated        — the sync script produced it (read before you trust it)
//   pending sign-off — locked $PENDING_REVIEW (statutory / long-form copy)
//   MISSING          — no translation yet → the app falls back to English
//
// USAGE
//   node scripts/i18n-review-sheet.mjs            # writes i18n/review-sheet.html
//   node scripts/i18n-review-sheet.mjs --out FILE # custom destination
// ---------------------------------------------------------------------------
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const TRANSLATIONS_FILE = path.join(ROOT, 'i18n', 'translations.ts');
const LOCK_FILE = path.join(ROOT, 'i18n', 'reviewed-keys.json');
const GENERATED_DIR = path.join(ROOT, 'i18n', 'generated');

const PENDING = new Set();
{
  const lock = readJson(LOCK_FILE, { locked: {} }).locked ?? {};
  for (const [key, status] of Object.entries(lock)) {
    if (status === 'pending-review') PENDING.add(key);
  }
}

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Parse the `en`, `guTable`, `hiTable` object literals out of translations.ts. */
function readTables() {
  const source = fs.readFileSync(TRANSLATIONS_FILE, 'utf8');
  const sf = ts.createSourceFile(
    TRANSLATIONS_FILE,
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const tables = {};
  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      ts.isObjectLiteralExpression(peel(node.initializer))
    ) {
      tables[node.name.text] = objectToStringMap(peel(node.initializer));
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return tables;
}

function peel(node) {
  let current = node;
  while (
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isParenthesizedExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function objectToStringMap(objLit) {
  const map = {};
  for (const prop of objLit.properties) {
    if (!ts.isPropertyAssignment(prop)) continue;
    const name = prop.name;
    let key;
    if (ts.isStringLiteral(name) || ts.isNumericLiteral(name)) key = name.text;
    else if (ts.isIdentifier(name)) key = name.text;
    else continue;
    const init = prop.initializer;
    if (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) {
      map[key] = init.text;
    } else {
      map[key] = undefined;
    }
  }
  return map;
}

const esc = (s) =>
  String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const cell = (v) =>
  v === undefined || v === null || v === ''
    ? '<span class="missing">— missing —</span>'
    : esc(v).replace(/\n/g, '<br>');

function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const OUT =
    outIdx !== -1 && args[outIdx + 1]
      ? path.resolve(args[outIdx + 1])
      : path.join(ROOT, 'i18n', 'review-sheet.html');

  const tables = readTables();
  const en = tables.en ?? {};
  const hand = { gu: tables.guTable ?? {}, hi: tables.hiTable ?? {} };
  const generated = {
    gu: readJson(path.join(GENERATED_DIR, 'gu.json'), {}),
    hi: readJson(path.join(GENERATED_DIR, 'hi.json'), {}),
  };
  const effective = {
    gu: { ...generated.gu, ...hand.gu },
    hi: { ...generated.hi, ...hand.hi },
  };

  const keys = Object.keys(en);
  const rows = [];
  const counts = { total: keys.length, gu: 0, hi: 0, pending: 0, generated: 0 };
  let lastGroup = null;

  for (const key of keys) {
    const gu = effective.gu[key];
    const hi = effective.hi[key];
    const guMissing = gu === undefined;
    const hiMissing = hi === undefined;
    if (guMissing || hiMissing) {
      if (guMissing) counts.gu += 1;
      if (hiMissing) counts.hi += 1;
    }

    let status;
    if (guMissing || hiMissing) status = 'missing';
    else if (PENDING.has(key)) status = 'pending';
    else if (hand.gu[key] !== undefined || hand.hi[key] !== undefined)
      status = 'hand';
    else {
      status = 'generated';
      counts.generated += 1;
    }
    if (status === 'pending') counts.pending += 1;

    const group = key.split('.')[0];
    if (group !== lastGroup) {
      rows.push(
        `<tr class="group"><td colspan="5">${esc(group)}</td></tr>`,
      );
      lastGroup = group;
    }

    rows.push(
      `<tr class="s-${status}">` +
        `<td class="k">${esc(key)}</td>` +
        `<td class="en">${cell(en[key])}</td>` +
        `<td class="gu">${cell(gu)}</td>` +
        `<td class="hi">${cell(hi)}</td>` +
        `<td class="st"><span class="pill ${status}">${esc(
          status,
        )}</span></td>` +
        `</tr>`,
    );
  }

  const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>NyayaSimplify — i18n sign-off sheet</title>
<style>
  :root { --line:#d8dee9; --muted:#64748b; --cy:#0e7490; }
  * { box-sizing:border-box; }
  body { margin:0; padding:24px;
    font-family:'Nirmala UI','Noto Sans','Segoe UI',system-ui,sans-serif;
    color:#0f172a; background:#f8fafc; }
  h1 { margin:0 0 4px; font-size:20px; }
  .meta { color:var(--muted); font-size:12px; margin-bottom:16px; }
  .cards { display:flex; gap:12px; flex-wrap:wrap; margin-bottom:16px; }
  .card { background:#fff; border:1px solid var(--line); border-radius:8px;
    padding:10px 14px; min-width:132px; }
  .card b { display:block; font-size:20px; }
  .card span { color:var(--muted); font-size:11px; text-transform:uppercase;
    letter-spacing:.04em; }
  table { border-collapse:collapse; width:100%; background:#fff;
    border:1px solid var(--line); font-size:13px; }
  th,td { border:1px solid var(--line); padding:8px 10px; vertical-align:top;
    text-align:left; }
  thead th { position:sticky; top:0; background:#0e7490; color:#fff;
    font-size:12px; text-transform:uppercase; letter-spacing:.04em; z-index:2; }
  td.k { font-family:ui-monospace,Consolas,monospace; font-size:11.5px;
    color:#334155; width:210px; word-break:break-all; }
  td.en { width:30%; }
  td.gu, td.hi { width:24%; }
  td.st { width:120px; text-align:center; }
  tr.group td { background:#e2e8f0; font-weight:600; font-size:11.5px;
    text-transform:uppercase; letter-spacing:.06em; color:#334155; }
  .pill { display:inline-block; padding:2px 8px; border-radius:999px;
    font-size:10.5px; text-transform:uppercase; letter-spacing:.03em;
    border:1px solid transparent; white-space:nowrap; }
  .pill.hand { background:#dcfce7; color:#166534; border-color:#86efac; }
  .pill.generated { background:#e0f2fe; color:#075985; border-color:#7dd3fc; }
  .pill.pending { background:#fef9c3; color:#854d0e; border-color:#fde047; }
  .pill.missing { background:#fee2e2; color:#991b1b; border-color:#fca5a5; }
  .missing { color:#b91c1c; font-style:italic; }
  tr.s-missing td.en { background:#fff5f5; }
  tr.s-pending td.en { background:#fffdf0; }
  @media print { body { background:#fff; padding:0; } thead th { position:static; }
    .card { break-inside:avoid; } }
</style>
</head>
<body>
  <h1>NyayaSimplify — English ⇄ ગુજરાતી ⇄ हिन्दी sign-off sheet</h1>
  <div class="meta">Generated ${esc(now)} · source: i18n/translations.ts + i18n/generated/*.json
    · review <b>pending</b> rows first, then <b>generated</b>, then <b>missing</b>.</div>
  <div class="cards">
    <div class="card"><b>${counts.total}</b><span>source keys</span></div>
    <div class="card"><b>${counts.pending}</b><span>pending sign-off</span></div>
    <div class="card"><b>${counts.generated}</b><span>machine-generated</span></div>
    <div class="card"><b>${counts.gu}</b><span>missing · Gujarati</span></div>
    <div class="card"><b>${counts.hi}</b><span>missing · Hindi</span></div>
  </div>
  <table>
    <thead><tr>
      <th>Key</th><th>English (source)</th><th>ગુજરાતી (Gujarati)</th>
      <th>हिन्दी (Hindi)</th><th>Status</th>
    </tr></thead>
    <tbody>
${rows.join('\n')}
    </tbody>
  </table>
</body>
</html>
`;

  fs.writeFileSync(OUT, html);
  console.log(
    `Wrote ${path.relative(ROOT, OUT)} — ${counts.total} keys, ` +
      `${counts.pending} pending, ${counts.generated} generated, ` +
      `${counts.gu} gu missing, ${counts.hi} hi missing.`,
  );
}

main();
