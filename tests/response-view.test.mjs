import assert from 'node:assert/strict';
import test from 'node:test';
import {renderReply} from '../docs/response-view.mjs';

class FixtureElement {
  constructor(tag) { this.tag = tag; this.children = []; }
  append(...children) { this.children.push(...children); }
  replaceChildren() { this.children = []; }
}

test('formats a partial answer, safe sources and the interruption in one bubble', t => {
  const body = new FixtureElement('div');
  const bubble = new FixtureElement('section');
  bubble.querySelector = () => body;
  bubble.classList = new Set();
  globalThis.document = {createElement: tag => new FixtureElement(tag)};
  try {
    renderReply(bubble, {
      body:'**Mina Park** leads Acme.\n- Research\n- Engineering',
      links:[['Source','https://example.org'],['Unsafe','javascript:alert(1)']],
      error:true, notice:'Groq stopped sending the answer. Try again.'
    });
    assert.equal(body.children[0].children[1].tag, 'b');
    assert.deepEqual(body.children[1].children.map(el=>el.tag), ['li','li']);
    assert.deepEqual(bubble.children.map(el=>el.tag), ['a','p']);
    assert.match(bubble.children[1].textContent, /stopped sending/);
    assert.ok(bubble.classList.has('failed'));
  } finally { delete globalThis.document; }
});
