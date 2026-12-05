// bake.mjs: downloads OpenStreetMap data for one district and writes city_<name>.json
// Started by the "Bake city" GitHub Action (.github/workflows/bake.yml).
// Env: BAKE_NAME, BAKE_BBOX (south,west,north,east), BAKE_SPLIT, BAKE_ALLOW_PARTIAL
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Osm2City = require('./osm2city.js');

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

const NAME = String(process.env.BAKE_NAME || 'center').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
if (!NAME) fail('Имя района: только латиница, цифры, - и _ (например center или left_bank).');

const BBOX = String(process.env.BAKE_BBOX || '51.110,71.400,51.155,71.465').split(',').map((s) => Number(s.trim()));
if (BBOX.length !== 4 || BBOX.some((v) => !Number.isFinite(v)) || BBOX[0] >= BBOX[2] || BBOX[1] >= BBOX[3]) {
  fail('Рамка должна быть: юг,запад,север,восток, например 51.110,71.400,51.155,71.465');
}
const SPLIT = Math.max(1, Math.min(20, parseInt(process.env.BAKE_SPLIT || '6', 10) || 6));
const ALLOW_PARTIAL = String(process.env.BAKE_ALLOW_PARTIAL || 'false').toLowerCase() === 'true';
const OUT_FILE = process.env.OUT_FILE || `city_${NAME}.json`;
const SLEEP_SCALE = Number(process.env.BAKE_SLEEP_SCALE ?? 1);
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms * SLEEP_SCALE));

async function overpass(query) {
  let lastErr;
  for (let attempt = 0; attempt < 6; attempt++) {
    const url = ENDPOINTS[attempt % ENDPOINTS.length];
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'astana-3d-game-baker/2.0' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(180000)
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = JSON.parse(await res.text());
      if (data.remark && /runtime error|timed out|out of memory/i.test(data.remark)) {
        throw new Error('Overpass: ' + data.remark);
      }
      return data;
    } catch (e) {
      lastErr = e;
      console.log(`  попытка ${attempt + 1} не удалась (${url}): ${e.message}`);
      await sleep(6000 * (attempt + 1));
    }
  }
  throw lastErr;
}

async function main() {
  const [S, W, N, E] = BBOX;
  const dS = (N - S) / SPLIT;
  const dW = (E - W) / SPLIT;
  console.log(`Район "${NAME}", рамка ${BBOX.join(',')}, частей ${SPLIT}x${SPLIT}, partial=${ALLOW_PARTIAL}`);

  const seen = new Set();
  const elements = [];
  const failed = [];
  let n = 0;

  for (let i = 0; i < SPLIT; i++) {
    for (let j = 0; j < SPLIT; j++) {
      n++;
      const cell = [S + i * dS, W + j * dW, S + (i + 1) * dS, W + (j + 1) * dW].map((v) => +v.toFixed(6));
      console.log(`Часть ${n}/${SPLIT * SPLIT}: ${cell.join(',')}`);
      try {
        const data = await overpass(Osm2City.buildQuery(cell));
        let added = 0;
        for (const el of data.elements || []) {
          const key = el.type + el.id;
          if (seen.has(key)) continue;
          seen.add(key);
          elements.push(el);
          added++;
        }
        console.log(`  ок, новых объектов: ${added}, всего: ${elements.length}`);
      } catch (e) {
        console.log('  ПРОВАЛ:', e.message);
        failed.push(n);
      }
      await sleep(2500);
    }
  }

  if (failed.length && !ALLOW_PARTIAL) {
    console.error(`Не скачались части: ${failed.join(', ')}. Файл НЕ записан. Запусти ещё раз или поставь allow_partial = true.`);
    process.exit(1);
  }
  if (!elements.length) {
    console.error('Ничего не скачалось, файл не записан.');
    process.exit(1);
  }

  const { data, stats } = Osm2City.convert(elements, { bbox: BBOX, name: NAME });
  if (!data.b.length) {
    console.error('Зданий в районе нет, файл не записан. Проверь рамку.');
    process.exit(1);
  }
  fs.writeFileSync(OUT_FILE, JSON.stringify(data));
  const kb = Math.round(fs.statSync(OUT_FILE).size / 1024);
  console.log(`ГОТОВО: ${OUT_FILE}, ${kb} КБ, ${JSON.stringify(stats)}`);
  if (failed.length) console.log('ВНИМАНИЕ: не скачались части ' + failed.join(', '));
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
