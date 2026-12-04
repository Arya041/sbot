import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {researchRun} from '../docs/research-run.mjs';
import {fixtureFetch} from './fixtures.mjs';
const config = JSON.parse(readFileSync(new URL('../docs/content.json', import.meta.url)));
for (const [scenario, expected] of [
  ['success', 'RUN_FINISHED'], ['exa-limit', /Exa rate limit.*30 seconds/],
  ['groq-limit', /Groq rate limit.*12 seconds/], ['interrupted', /Groq stopped sending/]
]) {
  test(scenario, async t => {
    t.mock.method(globalThis, 'fetch', fixtureFetch(scenario, config));
    const events = [];
    for await (const event of researchRun({config, recent:[], threadId:'fixture', question:'Who leads Acme?', groq:'fixture', exa:'fixture'})) events.push(event);
    const final = events.at(-1);
    if (scenario === 'success') {
      assert.equal(final.type, expected);
      assert.equal(final.result.links[0][1], 'https://example.org/team');
      assert.equal(events.filter(e=>e.type==='TEXT_MESSAGE_CONTENT').length, 2);
    } else {
      assert.equal(final.type, 'RUN_ERROR');
      assert.match(final.message, expected);
    }
  });
}
