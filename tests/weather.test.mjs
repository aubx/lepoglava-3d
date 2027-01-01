import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const endpoint = fileURLToPath(new URL('../src/vrijeme.php', import.meta.url));

test('The public feed only returns weather fields and drops stale observations', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lepoglava-weather-'));
  const path = join(dir, 'sample.json');
  function request(data) {
    writeFileSync(path, JSON.stringify(data));
    return JSON.parse(execFileSync('php', [endpoint], {
      env: { ...process.env, LEPOGLAVA_WEATHER_SOURCE: path },
      encoding: 'utf8',
    }));
  }
  try {
    const now = Math.floor(Date.now() / 1000);
    const station = { at: now, temperature: 2, windFrom: 'NNE', rainRate: 0 };
    const source = { now, station: { ...station, metadata: 'internal', solar: { nested: true } },
      centar: { at: now, light: 23, file: 'internal' }, klet: null, extra: true };
    assert.deepEqual(request(source), { now, station, centar: { at: now, light: 23 }, klet: null });
    assert.equal(request({ ...source, now: now - 1300 }).station, null);
    assert.equal(request({ ...source, now: now + 300 }).centar, null);
    assert.equal(request({}).station, null);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
