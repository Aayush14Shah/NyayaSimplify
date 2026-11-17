#!/usr/bin/env node
// ---------------------------------------------------------------------------
// i18n sync — English is the single source of truth.
//
// You edit `en` in i18n/translations.ts and nothing else. This script fills the
// *missing* Gujarati / Hindi keys for strings added **after** the lock file was
// seeded, then stops. Keys in i18n/reviewed-keys.json are locked and are never
// rewritten, so the translations already written by hand cannot be clobbered.
//
// WHAT IT DOES
//   1. Reads `en`, `guTable`, `hiTable` straight out of i18n/translations.ts.
//   2. Skips every key listed in i18n/reviewed-keys.json (the lock file).
//   3. Translates only the unlocked keys that are missing in a locale, into
//      i18n/generated/<locale>.json.
//   4. Prints a diff of everything it generated, so you can read the new
//      strings before committing.
//   5. Fails (exit 1) if any translated value's `{placeholder}` set differs
//      from the English source.
//
// USAGE
//   node scripts/i18n-sync.mjs                  # translate + write + check
//   node scripts/i18n-sync.mjs --check          # checks only, no network/writes
//   node scripts/i18n-sync.mjs --seed-lock      # one-time: lock all current keys
//
// ENV (never committed, never bundled — this script is NOT imported by the app)
//   GEMINI_API_KEY  or  GROQ_API_KEY   — the translation engine credential.
//   I18N_PROVIDER                      — 'gemini' | 'groq' (auto-detected).
//   I18N_GEMINI_MODEL / I18N_GROQ_MODEL— optional model overrides.
// ---------------------------------------------------------------------------
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const TRANSLATIONS_FILE = path.join(ROOT, 'i18n', 'translations.ts');
const LOCK_FILE = path.join(ROOT, 'i18n', 'reviewed-keys.json');
const GLOSSARY_FILE = path.join(ROOT, 'i18n', 'glossary.json');
const GENERATED_DIR = path.join(ROOT, 'i18n', 'generated');

const TARGETS = [
  { code: 'gu', name: 'Gujarati' },
  { code: 'hi', name: 'Hindi' },
];

const SOURCE_LOCALE = 'en';

/**
 * Statutory / legal strings already translated by hand. They are locked AND
 * flagged `pending-review` — kept in the tables, never machine-rewritten, but
 * surfaced so a bilingual reviewer signs them off before real users see them.
 */
const PENDING_REVIEW_KEYS = new Set([
  'settings.disclaimer',
  'settings.disclaimerBody',
  'settings.languageNote',
  'home.disclaimerBanner',
  'home.bottomDisclaimer',
  'timeline.agreementDate',
  'timeline.agreementDateHint',
  'timeline.term',
  'timeline.notice',
  'timeline.noticeHint',
  'timeline.registrationDeadline',
  'timeline.graceDeadline',
  'timeline.noticeDeadline',
  'timeline.endDate',
  'timeline.basisRegistration',
  'timeline.basisEnd',
  'timeline.basisNotice',
  'timeline.notRequired',
  'timeline.disclaimer',
  // Long-form checklist strings (each step's description + its two pro-tips) need a bilingual human pass after generation.
  'checklist.scan_clear_pages.description',
  'checklist.scan_clear_pages.tip.0',
  'checklist.scan_clear_pages.tip.1',
  'checklist.scan_review_pictures.description',
  'checklist.scan_review_pictures.tip.0',
  'checklist.scan_review_pictures.tip.1',
  'checklist.scan_upload_process.description',
  'checklist.scan_upload_process.tip.0',
  'checklist.scan_upload_process.tip.1',
  'checklist.review_summary.description',
  'checklist.review_summary.tip.0',
  'checklist.review_summary.tip.1',
  'checklist.review_all_risky.description',
  'checklist.review_all_risky.tip.0',
  'checklist.review_all_risky.tip.1',
  'checklist.review_caution.description',
  'checklist.review_caution.tip.0',
  'checklist.review_caution.tip.1',
  'checklist.review_ask_questions.description',
  'checklist.review_ask_questions.tip.0',
  'checklist.review_ask_questions.tip.1',
  'checklist.review_negotiate.description',
  'checklist.review_negotiate.tip.0',
  'checklist.review_negotiate.tip.1',
  'checklist.docs_stamp_paper.description',
  'checklist.docs_stamp_paper.tip.0',
  'checklist.docs_stamp_paper.tip.1',
  'checklist.docs_id_copies.description',
  'checklist.docs_id_copies.tip.0',
  'checklist.docs_id_copies.tip.1',
  'checklist.docs_owner_documents.description',
  'checklist.docs_owner_documents.tip.0',
  'checklist.docs_owner_documents.tip.1',
  'checklist.docs_signatures.description',
  'checklist.docs_signatures.tip.0',
  'checklist.docs_signatures.tip.1',
  'checklist.reg_notarise_or_register.description',
  'checklist.reg_notarise_or_register.tip.0',
  'checklist.reg_notarise_or_register.tip.1',
  'checklist.reg_sub_registrar.description',
  'checklist.reg_sub_registrar.tip.0',
  'checklist.reg_sub_registrar.tip.1',
  'checklist.reg_police_verification.description',
  'checklist.reg_police_verification.tip.0',
  'checklist.reg_police_verification.tip.1',
  'checklist.reg_receipt_safe.description',
  'checklist.reg_receipt_safe.tip.0',
  'checklist.reg_receipt_safe.tip.1',
  'checklist.utils_name_change.description',
  'checklist.utils_name_change.tip.0',
  'checklist.utils_name_change.tip.1',
  'checklist.utils_internet.description',
  'checklist.utils_internet.tip.0',
  'checklist.utils_internet.tip.1',
  'checklist.utils_society_noc.description',
  'checklist.utils_society_noc.tip.0',
  'checklist.utils_society_noc.tip.1',
  'checklist.utils_first_month.description',
  'checklist.utils_first_month.tip.0',
  'checklist.utils_first_month.tip.1',
  'checklist.pro_notary.description',
  'checklist.pro_notary.tip.0',
  'checklist.pro_notary.tip.1',
  'checklist.pro_registrar_map.description',
  'checklist.pro_registrar_map.tip.0',
  'checklist.pro_registrar_map.tip.1',
  'checklist.pro_police_station.description',
  'checklist.pro_police_station.tip.0',
  'checklist.pro_police_station.tip.1',
  'checklist.pro_advocate.description',
  'checklist.pro_advocate.tip.0',
  'checklist.pro_advocate.tip.1',
]);

// ---------------------------------------------------------------------------
// Reading the tables out of translations.ts
//
// The three tables are plain data (string keys, string values), so we read them
// with the TypeScript parser rather than a fragile regex — multi-line values and
// quotes are handled correctly for free.
// ---------------------------------------------------------------------------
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

/**
 * Peel wrappers that hide the underlying object literal from the parser —
 * `as const`, `satisfies T`, `as T`, and parentheses — so `const en = {…} as
 * const` is read the same as a bare object literal.
 */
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
      map[key] = undefined; // non-literal value — flagged later, never guessed
    }
  }
  return map;
}

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// ---------------------------------------------------------------------------
// Placeholder check — `{token}` sets must match English exactly.
// ---------------------------------------------------------------------------
function placeholders(value) {
  if (typeof value !== 'string') return [];
  return [...new Set(value.match(/\{\s*[A-Za-z0-9_]+\s*\}/g) ?? [])]
    .map((t) => t.replace(/\s+/g, ''))
    .sort();
}

/** Returns a list of human-readable problems (empty = OK). */
function checkPlaceholders(en, translationsByLocale) {
  const problems = [];
  for (const [key, enValue] of Object.entries(en)) {
    if (typeof enValue !== 'string') {
      problems.push(`${key}: English value is not a string literal`);
      continue;
    }
    const expected = placeholders(enValue);
    for (const { code } of TARGETS) {
      const value = translationsByLocale[code][key];
      if (value === undefined) continue; // untranslated → falls back to English
      const actual = placeholders(value);
      if (expected.join(',') !== actual.join(',')) {
        problems.push(
          `${code} ${key}: expected {${expected.join(' ')} } got {${actual.join(
            ' ',
          )} }`,
        );
      }
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Lock file
// ---------------------------------------------------------------------------
function seedLockFile(en, { force }) {
  if (fs.existsSync(LOCK_FILE) && !force) {
    throw new Error(
      `${path.relative(ROOT, LOCK_FILE)} already exists. Seeding again would ` +
        'lock strings added since the first run — the opposite of what the ' +
        'lock is for. Pass --force only if you mean it.',
    );
  }
  const locked = {};
  for (const key of Object.keys(en)) {
    locked[key] = PENDING_REVIEW_KEYS.has(key) ? 'pending-review' : 'reviewed';
  }
  fs.writeFileSync(LOCK_FILE, `${JSON.stringify({ locked }, null, 2)}\n`);
  return locked;
}

// ---------------------------------------------------------------------------
// Translation engines
// ---------------------------------------------------------------------------
function pickProvider() {
  const explicit = process.env.I18N_PROVIDER?.toLowerCase();
  if (explicit === 'gemini' || explicit === 'groq') return explicit;
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.GROQ_API_KEY) return 'groq';
  return null;
}

function buildPrompt(items, targetName, glossary) {
  const keep = (glossary.keepVerbatim ?? []).join(', ');
  const pins = Object.entries(glossary.terms ?? {}).map(
    ([term, byLocale]) => `${term} → ${byLocale.gu ?? '?'} / ${byLocale.hi ?? '?'}`,
  );
  return [
    `You are a professional UI localiser for a Gujarati legal-tech app about`,
    `rental agreements. Translate the VALUES below from English to ${targetName}.`,
    '',
    'Rules:',
    '- Return ONLY a JSON object mapping each given key to its translated string.',
    '- Keep every {placeholder} token byte-for-byte identical (e.g. {done}, {title}).',
    '- Translate natural UI language; do not add or drop information.',
    '- Do not translate, and keep verbatim:' + (keep ? ` ${keep}.` : ' (none).'),
    pins.length ? `- Use these pinned terms exactly:\n  ${pins.join('\n  ')}` : '',
    '',
    `Input (JSON):\n${JSON.stringify(items, null, 2)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

async function translateBatch(items, target, glossary) {
  const provider = pickProvider();
  if (!provider) {
    throw new Error(
      'No translation provider. Set GEMINI_API_KEY (or GROQ_API_KEY) in your ' +
        'environment. These keys must never be committed or bundled.',
    );
  }
  const prompt = buildPrompt(
    Object.fromEntries(items.map((i) => [i.key, i.text])),
    target.name,
    glossary,
  );

  let raw;
  if (provider === 'gemini') {
    const model = process.env.I18N_GEMINI_MODEL ?? 'gemini-3.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
          // The checklist batch is ~150 long strings; the default output cap
          // truncates the JSON mid-object. Skip thinking so the whole budget
          // goes to the translations themselves.
          maxOutputTokens: 65536,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    });
    if (!res.ok) throw new Error(`Gemini responded ${res.status}`);
    const json = await res.json();
    raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
  } else {
    const model = process.env.I18N_GROQ_MODEL ?? 'llama-3.3-70b-versatile';
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`Groq responded ${res.status}`);
    const json = await res.json();
    raw = json.choices?.[0]?.message?.content;
  }

  if (!raw) throw new Error(`Empty response from ${provider}`);
  const parsed = JSON.parse(raw);
  const out = {};
  for (const item of items) {
    const value = parsed[item.key];
    if (typeof value !== 'string') {
      throw new Error(`${provider} did not return a string for "${item.key}"`);
    }
    out[item.key] = value;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const args = new Set(process.argv.slice(2));
  const checkOnly = args.has('--check');
  const seedLock = args.has('--seed-lock');
  const force = args.has('--force');

  const tables = readTables();
  const en = tables[SOURCE_LOCALE];
  const handWritten = { gu: tables.guTable ?? {}, hi: tables.hiTable ?? {} };
  if (!en || Object.keys(en).length === 0) {
    throw new Error(`Could not read the "${SOURCE_LOCALE}" table.`);
  }

  if (seedLock) {
    const locked = seedLockFile(en, { force });
    const pending = Object.values(locked).filter((s) => s === 'pending-review')
      .length;
    console.log(
      `Seeded ${path.relative(ROOT, LOCK_FILE)} — ${Object.keys(locked).length} ` +
        `keys locked (${pending} flagged pending-review).`,
    );
    console.log('These keys are now protected from future sync runs.');
    return;
  }

  const lock = readJson(LOCK_FILE, { locked: {} }).locked ?? {};
  const glossary = readJson(GLOSSARY_FILE, { keepVerbatim: [], terms: {} });
  const generated = {
    gu: readJson(path.join(GENERATED_DIR, 'gu.json'), {}),
    hi: readJson(path.join(GENERATED_DIR, 'hi.json'), {}),
  };

  // What the app will actually show: generated values layered under hand-written.
  const effective = {
    gu: { ...generated.gu, ...handWritten.gu },
    hi: { ...generated.hi, ...handWritten.hi },
  };

  // ---- Placeholder check (fails the run) ----
  const enComplete = { ...en };
  for (const { code } of TARGETS) {
    for (const [key, value] of Object.entries(generated[code])) {
      if (effective[code][key] === undefined) effective[code][key] = value;
    }
  }
  const problems = checkPlaceholders(enComplete, effective);
  if (problems.length > 0) {
    console.error('Placeholder check FAILED:');
    for (const p of problems) console.error(`  - ${p}`);
    process.exitCode = 1;
    if (checkOnly) return;
  }

  const lockedCount = Object.keys(lock).length;
  console.log(
    `i18n: ${Object.keys(en).length} source keys, ${lockedCount} locked, ` +
      `${problems.length} placeholder problem(s).`,
  );

  if (checkOnly) {
    if (problems.length === 0) console.log('Checks passed.');
    return;
  }

  // ---- Translate only unlocked keys that are missing per locale ----
  const newByLocale = {};
  for (const target of TARGETS) {
    const items = [];
    for (const [key, text] of Object.entries(en)) {
      if (lock[key]) continue; // locked — never touched
      if (handWritten[target.code][key] !== undefined) continue; // already hand-written
      if (generated[target.code][key] !== undefined) continue; // already generated
      if (typeof text !== 'string') continue;
      items.push({ key, text });
    }
    newByLocale[target.code] = items;
  }

  const totalNew = Object.values(newByLocale).reduce((n, i) => n + i.length, 0);
  if (totalNew === 0) {
    console.log('Nothing to translate — every key is present or locked.');
    return;
  }

  if (!fs.existsSync(GENERATED_DIR)) fs.mkdirSync(GENERATED_DIR, { recursive: true });

  for (const target of TARGETS) {
    const items = newByLocale[target.code];
    if (items.length === 0) continue;
    console.log(`Translating ${items.length} key(s) → ${target.name}…`);
    const translated = await translateBatch(items, target, glossary);
    generated[target.code] = { ...generated[target.code], ...translated };
    fs.writeFileSync(
      path.join(GENERATED_DIR, `${target.code}.json`),
      `${JSON.stringify(generated[target.code], null, 2)}\n`,
    );
  }

  // ---- Diff, so the new strings can be read before committing ----
  console.log('\nGenerated (review before committing):');
  for (const [key, text] of Object.entries(en)) {
    if (lock[key]) continue;
    const isNew =
      newByLocale.gu.some((i) => i.key === key) ||
      newByLocale.hi.some((i) => i.key === key);
    if (!isNew) continue;
    console.log(`\n  + ${key}`);
    console.log(`      en: ${text}`);
    for (const { code, name } of TARGETS) {
      if (generated[code][key] !== undefined) {
        console.log(`      ${code}: ${generated[code][key]}`);
      } else if (handWritten[code][key] !== undefined) {
        console.log(`      ${code}: (hand-written) ${handWritten[code][key]}`);
      }
    }
  }
  console.log('\nDone.');
}

main().catch((err) => {
  console.error(`i18n-sync error: ${err.message}`);
  process.exitCode = 1;
});
