import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as fixer from './fixer.js';
import * as notes from './notes.js';

const dir = path.join(import.meta.dirname, '..', '.test-tmp', 'fixer');
const p = { id: 'aaaabbbbcccc', path: dir, title: 'Film', outputs: [], render: {} };
const until = async fn => { for (let i = 0; i < 100; i++) { if (fn()) return; await new Promise(r => setTimeout(r, 30)); } throw new Error('timeout'); };
const fake = body => { const f = path.join(dir, 'claude.mjs'); fs.writeFileSync(f, '#!/usr/bin/env node\n' + body); fs.chmodSync(f, 0o755); process.env.TRYCUT_CLAUDE = f; };

test('result lines: fixed, not fixed, and markdown around them', () => {
  const r = fixer.readResult('Done.\n#1: bigger title\n- **#2: NOT FIXED: no such text**\nsee #3 maybe');
  assert.deepEqual([...r], [[1, { ok: true, text: 'bigger title' }], [2, { ok: false, text: 'no such text' }]]);
});
test('commands are never allowed', () => { assert.ok(!fixer.ARGS[fixer.ARGS.indexOf('--allowedTools') + 1].includes('Bash')); assert.match(fixer.ARGS[fixer.ARGS.indexOf('--disallowedTools') + 1], /Bash/); });
test('a run marks fixed notes, gives the rest back, and reports the cost', async () => {
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  await notes.add(p, { t: 1, text: 'make it red' }); await notes.add(p, { t: 2, text: 'move it' });
  fake(`let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{if(!s.includes('make it red'))process.exit(3);
console.log(JSON.stringify({type:'assistant',message:{content:[{type:'tool_use',name:'Edit',input:{file_path:process.cwd()+'/a.js'}}]}}));
console.log(JSON.stringify({type:'result',subtype:'success',is_error:false,result:'#1: it is red now\\n#2: NOT FIXED unclear',total_cost_usd:0.02,usage:{input_tokens:10,output_tokens:5}}))})`);
  fixer.start(p); assert.throws(() => fixer.start(p), /already/);
  await until(() => fixer.state(p.id).state === 'done');
  const r = fixer.state(p.id), [a, b] = notes.list(p);
  assert.equal(r.fixed, 1); assert.equal(r.tokens, 15); assert.equal(r.cost, 0.02); assert.equal(a.status, 'fixed'); assert.equal(a.reply, 'it is red now'); assert.equal(b.status, 'open'); assert.equal(b.reply, 'unclear');
});
test('a failed or stopped run gives every note back', async () => {
  fake('console.error("not logged in");process.exit(1)'); fixer.start(p); await until(() => fixer.state(p.id).state === 'failed');
  assert.match(fixer.state(p.id).error, /not logged in/); assert.equal(notes.list(p)[1].status, 'open');
  fake('setInterval(()=>{},1000)'); fixer.start(p); await new Promise(r => setTimeout(r, 200)); assert.equal(fixer.stop(p.id), true);
  await until(() => fixer.state(p.id).state === 'stopped'); assert.equal(notes.list(p)[1].status, 'open');
});
