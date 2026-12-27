// Sandbox entrypoint for predicted-stocks-week-01 (program/v1, Node 22, standard library only).
// Copies PREDICTED.json from the repository root (/bot) to /output/PREDICTED.json.
// Live trading runs on your own infrastructure using starter/node/bot.mjs or starter/python/main.py;
// this sandbox runs with no network and env_secrets: false.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function validatePredicted(srcPath: string): void {
  let raw: string;
  try {
    raw = readFileSync(srcPath, 'utf-8');
  } catch (err) {
    throw new Error(`Cannot read ${srcPath}: ${(err as Error).message}`);
  }

  let doc: unknown;
  try {
    doc = JSON.parse(raw);
  } catch (err) {
    throw new Error(
      `PREDICTED.json is not valid JSON at ${srcPath}: ${(err as Error).message}`,
    );
  }

  if (doc === null || typeof doc !== 'object' || Array.isArray(doc)) {
    throw new Error(
      'PREDICTED.json must be a JSON object (not array, null, or primitive)',
    );
  }

  const obj = doc as Record<string, unknown>;

  // ── handle ──
  if (!('handle' in obj)) {
    throw new Error('PREDICTED.json is missing required field "handle"');
  }
  if (typeof obj.handle !== 'string' || obj.handle.trim() === '') {
    throw new Error(
      'PREDICTED.json field "handle" must be a non-empty string',
    );
  }

  // ── order ──
  if (!('order' in obj)) {
    throw new Error('PREDICTED.json is missing required field "order"');
  }
  if (obj.order === null || typeof obj.order !== 'object' || Array.isArray(obj.order)) {
    throw new Error(
      'PREDICTED.json field "order" must be a JSON object',
    );
  }

  // ── receipt ──
  if (!('receipt' in obj)) {
    throw new Error('PREDICTED.json is missing required field "receipt"');
  }
  if (obj.receipt === null || typeof obj.receipt !== 'object' || Array.isArray(obj.receipt)) {
    throw new Error(
      'PREDICTED.json field "receipt" must be a JSON object',
    );
  }

  console.log(
    `PREDICTED.json validated — handle=${(obj.handle as string).substring(0, 40)}`,
  );
}

mkdirSync(OUTPUT_DIR, { recursive: true });
const srcPath = join(BOT_DIR, 'PREDICTED.json');
const dstPath = join(OUTPUT_DIR, 'PREDICTED.json');

try {
  validatePredicted(srcPath);
  writeFileSync(dstPath, readFileSync(srcPath));
} catch (err) {
  console.error(`PREDICTED.json failed: ${(err as Error).message}`);
  process.exit(1);
}
