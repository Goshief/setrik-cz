import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./project-intelligence.mjs', import.meta.url));
function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'setrik-pi-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  const put = (path, body) => {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), body);
  };
  const run = (...args) => JSON.parse(execFileSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }));
  git('init', '-q');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  put('src/app/cards/page.tsx', "import { card } from '@/lib/card';\nimport './view.css';\nexport default card;\n");
  put('src/lib/card.ts', 'export const card = 1;\n');
  put('src/lib/unused.ts', 'export const other = 2;\n');
  put('src/app/cards/view.css', '.card {}\n');
  put('.env.local', 'DUMMY=fixture-only\n');
  put('parser/ignored.ts', 'export const ignored = 1;\n');
  put('docs/design.md', '# Design\n');
  git('add', '-f', '.');
  git('commit', '-qm', 'fixture');
  return { cwd, git, put, run };
}

test('cold and warm indexes, targeted path lookup and dependency directions', t => {
  const { cwd, run } = fixture(t);
  const cold = run('map');
  assert.equal(cold.sourceFiles, 3);
  assert.equal(cold.blobsRead, 3);
  assert.equal(cold.blobsReused, 0);
  assert.equal(cold.tracked, 5);
  assert.equal(cold.groups['src/app'], 2);
  const warm = run('stats');
  assert.equal(warm.blobsRead, 0);
  assert.equal(warm.blobsReused, 3);
  assert.ok(existsSync(join(cwd, '.git/setrik-intelligence-v1.json')));
  assert.deepEqual(run('find', 'cards').paths, ['src/app/cards/page.tsx', 'src/app/cards/view.css']);
  assert.deepEqual(run('find', '.env').paths, []);
  assert.deepEqual(run('find', 'ignored').paths, []);
  assert.deepEqual(run('deps', 'src/app/cards/page.tsx').imports, ['src/app/cards/view.css', 'src/lib/card.ts']);
  assert.deepEqual(run('deps', 'src/lib/card.ts').usedBy, ['src/app/cards/page.tsx']);
});

test('only the changed staged blob is rescanned; working changes remain visible', t => {
  const { put, git, run } = fixture(t);
  run('map');
  put('src/lib/card.ts', "export { other as card } from './unused';\n");
  assert.deepEqual(run('changed', 'HEAD').trackedChanges, ['src/lib/card.ts']);
  assert.equal(run('stats').blobsRead, 0); // index intentionally represents staged files
  git('add', 'src/lib/card.ts');
  const fresh = run('stats');
  assert.equal(fresh.blobsRead, 1);
  assert.equal(fresh.blobsReused, 2);
  assert.deepEqual(run('deps', 'src/lib/card.ts').imports, ['src/lib/unused.ts']);
  assert.deepEqual(run('deps', 'src/lib/unused.ts').usedBy, ['src/lib/card.ts']);
  assert.equal(run('stats').blobsRead, 0);
  assert.equal(git('status', '--porcelain'), 'M  src/lib/card.ts');
});
