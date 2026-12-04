/* CRM store regression tests — pure Node, no browser.
   Run: node tests/store.test.mjs  (exit 0 = green) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const S = require('../store.js');

const fresh = () => S.seed();

test('seed: fixed book of record', () => {
  const st = fresh();
  assert.equal(st.contacts.length, 8);
  assert.equal(st.deals.length, 8);
  assert.equal(st.tasks.length, 6);
  assert.equal(st.version, 1);
});

test('dashboard aggregates match the seed exactly', () => {
  const st = fresh();
  assert.equal(S.pipelineValue(st), 298500); // open deals only
  assert.equal(S.wonValue(st), 42000);
  assert.equal(S.openDeals(st).length, 6);
  assert.deepEqual(S.dealsByStage(st), { New: 1, Qualified: 2, Proposal: 2, Negotiation: 1, Won: 1, Lost: 1 });
});

test('follow-ups due / overdue from relative seed dates', () => {
  const st = fresh();
  assert.equal(S.followUpsDue(st).length, 3); // today + 2 overdue
  assert.equal(S.overdueTasks(st).length, 2);
  assert.equal(S.tasksFor(st, 'overdue').length, 2);
  assert.equal(S.tasksFor(st, 'done').length, 1);
  assert.equal(S.tasksFor(st, 'due').length, 3);
});

test('moveDeal changes stage, pipeline, and logs activity', () => {
  const st = fresh();
  const before = S.pipelineValue(st);
  const d = S.moveDeal(st, 'd6', 'Won'); // $120,000 Proposal -> Won
  assert.equal(d.stage, 'Won');
  assert.equal(S.pipelineValue(st), before - 120000);
  assert.equal(S.wonValue(st), 42000 + 120000);
  assert.equal(S.dealsByStage(st).Proposal, 1);
  assert.equal(S.dealsByStage(st).Won, 2);
  assert.match(st.activity[0].text, /Deal moved Proposal → Won/);
  assert.equal(S.moveDeal(st, 'd6', 'Won'), null); // same stage = no-op
  assert.equal(S.moveDeal(st, 'd6', 'Bogus'), null); // invalid stage = no-op
  assert.equal(S.moveDeal(st, 'nope', 'Won'), null);
});

test('moving a deal between open stages keeps pipeline value', () => {
  const st = fresh();
  S.moveDeal(st, 'd4', 'Qualified'); // $52,000 New -> Qualified
  assert.equal(S.pipelineValue(st), 298500);
  assert.deepEqual(S.dealsByStage(st), { New: 0, Qualified: 3, Proposal: 2, Negotiation: 1, Won: 1, Lost: 1 });
});

test('addContact is searchable and appears in the timeline', () => {
  const st = fresh();
  const c = S.addContact(st, { name: 'Test Person', company: 'Test Co', role: 'CEO', email: 't@test.co', phone: '416-555-0000', tags: ['client'] });
  assert.equal(st.contacts.length, 9);
  assert.equal(S.searchContacts(st, 'test person').length, 1);
  assert.equal(S.contactTimeline(st, c.id).length, 1);
  assert.match(st.activity[0].text, /Contact added — Test Person/);
});

test('search across contacts and deals', () => {
  const st = fresh();
  assert.equal(S.searchContacts(st, 'health').length, 2); // Priya (healthcare) + Noah (Trillium Health)
  assert.equal(S.searchContacts(st, 'vertex').length, 1);
  assert.equal(S.searchContacts(st, '').length, 8);
  assert.equal(S.searchDeals(st, 'workday').length, 1);
  assert.equal(S.searchDeals(st, 'staffing').length, 1);
  assert.equal(S.searchDeals(st, 'zzz').length, 0);
});

test('addTask / toggleTask update follow-ups due', () => {
  const st = fresh();
  S.addTask(st, { title: 'Call Test Person', contactId: 'c1', dealId: null, dueDate: S.todayStr() });
  assert.equal(S.followUpsDue(st).length, 4);
  const t = st.tasks[0];
  S.toggleTask(st, t.id);
  assert.equal(S.followUpsDue(st).length, 3);
  assert.equal(S.tasksFor(st, 'done').length, 2);
  S.toggleTask(st, t.id);
  assert.equal(S.followUpsDue(st).length, 4);
});

test('addNote appends and logs to the contact timeline', () => {
  const st = fresh();
  const before = S.contactTimeline(st, 'c1').length;
  S.addNote(st, 'c1', 'Prefers email over calls.');
  const c = st.contacts.find((x) => x.id === 'c1');
  assert.match(c.notes, /Prefers email over calls/);
  assert.equal(S.contactTimeline(st, 'c1').length, before + 1);
});

test('reset restores the exact seed numbers', () => {
  const st = fresh();
  S.addContact(st, { name: 'X' });
  S.moveDeal(st, 'd6', 'Won');
  const mem = { data: null, getItem(k) { return this.data; }, setItem(k, v) { this.data = v; } };
  const back = S.reset(mem);
  assert.equal(back.contacts.length, 8);
  assert.equal(S.pipelineValue(back), 298500);
  assert.equal(S.followUpsDue(back).length, 3);
});

test('toggleTask logs reopen as well as completion', () => {
  const st = fresh();
  const t = st.tasks.find((x) => x.id === 't6'); // done in the seed
  S.toggleTask(st, t.id); // reopen
  assert.equal(t.done, false);
  assert.match(st.activity[0].text, /Task reopened — Prep QBR deck for Vertex/);
  assert.equal(S.contactTimeline(st, 'c6')[0].text, 'Task reopened — Prep QBR deck for Vertex');
  S.toggleTask(st, t.id); // complete again
  assert.match(st.activity[0].text, /Task done — Prep QBR deck for Vertex/);
});

test('money formatting', () => {
  assert.equal(S.money(298500), '$298,500');
  assert.equal(S.money(0), '$0');
  assert.equal(S.money(120000), '$120,000');
});
