/* CRM data layer — pure logic, no DOM.
   Works in the browser (window.CRMStore) and in Node (module.exports).
   Storage: localStorage under key 'crm-v1'. $0, no backend, no sign-in. */
(function (root) {
  'use strict';
  var KEY = 'crm-v1';
  var VERSION = 1;
  var STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];
  var OPEN_STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation'];

  function uid() {
    return 'id-' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }
  function todayStr(d) {
    var t = d || new Date();
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }
  function dayOffset(n) {
    var d = new Date();
    d.setDate(d.getDate() + n);
    return todayStr(d);
  }
  function money(n) {
    return '$' + Number(n || 0).toLocaleString('en-US');
  }

  /* ---- Seed data: a small consultancy's book. Totals are fixed so the
     dashboard and the regression suite can assert exact numbers. ---- */
  function seed() {
    var contacts = [
      { id: 'c1', name: 'Priya Nair', company: 'Meridian Health', role: 'HR Director', email: 'priya.nair@meridianhealth.ca', phone: '(416) 555-0142', tags: ['client', 'healthcare'], notes: 'Wants Workday live before open enrolment. Prefers Tuesday calls.', createdAt: '2026-11-02' },
      { id: 'c2', name: 'Daniel Okafor', company: 'Northwind Logistics', role: 'COO', email: 'daniel.okafor@northwindlog.com', phone: '(416) 555-0118', tags: ['client', 'logistics'], notes: 'Decision maker for the EBS support renewal.', createdAt: '2026-11-04' },
      { id: 'c3', name: 'Sofia Marchetti', company: 'Helix Financial', role: 'VP Engineering', email: 'sofia.marchetti@helixfin.ca', phone: '(647) 555-0163', tags: ['client', 'fintech'], notes: 'Boomi sprint scope still open — needs a call this week.', createdAt: '2026-11-06' },
      { id: 'c4', name: 'James Chen', company: 'Cascade Retail', role: 'Head of IT', email: 'james.chen@cascaderetail.ca', phone: '(905) 555-0127', tags: ['client', 'retail'], notes: 'Phase 2 depends on Phase 1 sign-off.', createdAt: '2026-11-09' },
      { id: 'c5', name: 'Amara Haddad', company: 'BluePeak Energy', role: 'Talent Lead', email: 'amara.haddad@bluepeak.ca', phone: '(416) 555-0191', tags: ['prospect', 'energy'], notes: 'Met at the Toronto HR tech meetup. Ask about D365 timeline.', createdAt: '2026-11-18' },
      { id: 'c6', name: "Liam O'Connor", company: 'Vertex Labs', role: 'CTO', email: 'liam.oconnor@vertexlabs.io', phone: '(647) 555-0174', tags: ['client', 'tech'], notes: 'Needs 3 developers by month end. Rate already agreed.', createdAt: '2026-11-20' },
      { id: 'c7', name: 'Grace Adeyemi', company: 'Aldergrove Insurance', role: 'Ops Manager', email: 'grace.adeyemi@aldergrove.ca', phone: '(416) 555-0139', tags: ['client', 'insurance'], notes: 'QA pod went live on time. Good reference.', createdAt: '2026-10-28' },
      { id: 'c8', name: 'Noah Tremblay', company: 'Trillium Health', role: 'Procurement Lead', email: 'noah.tremblay@trilliumhealth.ca', phone: '(613) 555-0155', tags: ['prospect', 'healthcare'], notes: 'ServiceNow discovery did not move forward in Q4.', createdAt: '2026-11-24' }
    ];
    var deals = [
      { id: 'd1', title: 'Workday HCM Implementation', contactId: 'c1', company: 'Meridian Health', value: 48000, stage: 'Proposal', closeDate: dayOffset(21), createdAt: '2026-11-03' },
      { id: 'd2', title: 'Oracle EBS Support · 6 mo', contactId: 'c2', company: 'Northwind Logistics', value: 36000, stage: 'Negotiation', closeDate: dayOffset(14), createdAt: '2026-11-05' },
      { id: 'd3', title: 'Boomi Integration Sprint', contactId: 'c3', company: 'Helix Financial', value: 24500, stage: 'Qualified', closeDate: dayOffset(30), createdAt: '2026-11-07' },
      { id: 'd4', title: 'NetSuite Rollout · Phase 2', contactId: 'c4', company: 'Cascade Retail', value: 52000, stage: 'New', closeDate: dayOffset(45), createdAt: '2026-11-10' },
      { id: 'd5', title: 'D365 F&O Assessment', contactId: 'c5', company: 'BluePeak Energy', value: 18000, stage: 'Qualified', closeDate: dayOffset(18), createdAt: '2026-11-19' },
      { id: 'd6', title: 'Staffing · 3 Developers', contactId: 'c6', company: 'Vertex Labs', value: 120000, stage: 'Proposal', closeDate: dayOffset(10), createdAt: '2026-11-21' },
      { id: 'd7', title: 'QA Automation Pod', contactId: 'c7', company: 'Aldergrove Insurance', value: 42000, stage: 'Won', closeDate: dayOffset(-6), createdAt: '2026-10-29' },
      { id: 'd8', title: 'ServiceNow Discovery', contactId: 'c8', company: 'Trillium Health', value: 15000, stage: 'Lost', closeDate: dayOffset(-12), createdAt: '2026-11-25' }
    ];
    var tasks = [
      { id: 't1', title: 'Call Priya — proposal walkthrough', contactId: 'c1', dealId: 'd1', dueDate: dayOffset(0), done: false },
      { id: 't2', title: 'Send SOW to Daniel', contactId: 'c2', dealId: 'd2', dueDate: dayOffset(-1), done: false },
      { id: 't3', title: 'Follow up with Sofia on Boomi scope', contactId: 'c3', dealId: 'd3', dueDate: dayOffset(1), done: false },
      { id: 't4', title: 'Intro call with Amara', contactId: 'c5', dealId: null, dueDate: dayOffset(-3), done: false },
      { id: 't5', title: 'Send invoice — Aldergrove', contactId: 'c7', dealId: 'd7', dueDate: dayOffset(5), done: false },
      { id: 't6', title: 'Prep QBR deck for Vertex', contactId: 'c6', dealId: 'd6', dueDate: dayOffset(-2), done: true }
    ];
    var activity = [
      { id: uid(), text: 'Deal moved to Proposal — Workday HCM Implementation', contactId: 'c1', dealId: 'd1', at: dayOffset(0) },
      { id: uid(), text: 'Task done — Prep QBR deck for Vertex', contactId: 'c6', dealId: 'd6', at: dayOffset(-1) },
      { id: uid(), text: 'Note added — Priya Nair', contactId: 'c1', dealId: null, at: dayOffset(-1) },
      { id: uid(), text: 'Deal created — Staffing · 3 Developers', contactId: 'c6', dealId: 'd6', at: dayOffset(-2) },
      { id: uid(), text: 'Contact added — Noah Tremblay', contactId: 'c8', dealId: null, at: dayOffset(-3) }
    ];
    return { version: VERSION, contacts: contacts, deals: deals, tasks: tasks, activity: activity, seededAt: todayStr() };
  }

  /* ---- Persistence ---- */
  function load(storage) {
    var raw = null;
    try { raw = storage.getItem(KEY); } catch (e) { raw = null; }
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.version === VERSION) return parsed;
      } catch (e) { /* fall through to seed */ }
    }
    var fresh = seed();
    save(fresh, storage);
    return fresh;
  }
  function save(state, storage) {
    try { storage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full/blocked — in-memory only */ }
  }
  function reset(storage) {
    var fresh = seed();
    save(fresh, storage);
    return fresh;
  }

  /* ---- Aggregates (single source of truth for the dashboard) ---- */
  function isOpen(deal) { return OPEN_STAGES.indexOf(deal.stage) !== -1; }
  function pipelineValue(state) {
    return state.deals.filter(isOpen).reduce(function (s, d) { return s + d.value; }, 0);
  }
  function wonValue(state) {
    return state.deals.filter(function (d) { return d.stage === 'Won'; }).reduce(function (s, d) { return s + d.value; }, 0);
  }
  function openDeals(state) { return state.deals.filter(isOpen); }
  function dealsByStage(state) {
    var out = {};
    STAGES.forEach(function (s) { out[s] = 0; });
    state.deals.forEach(function (d) { out[d.stage] = (out[d.stage] || 0) + 1; });
    return out;
  }
  function followUpsDue(state, today) {
    var t = today || todayStr();
    return state.tasks.filter(function (x) { return !x.done && x.dueDate <= t; });
  }
  function overdueTasks(state, today) {
    var t = today || todayStr();
    return state.tasks.filter(function (x) { return !x.done && x.dueDate < t; });
  }
  function recentActivity(state, n) {
    return state.activity.slice(0, n || 5);
  }

  /* ---- Search / filter ---- */
  function searchContacts(state, q) {
    q = (q || '').trim().toLowerCase();
    if (!q) return state.contacts.slice();
    return state.contacts.filter(function (c) {
      return (c.name + ' ' + c.company + ' ' + c.role + ' ' + (c.tags || []).join(' ')).toLowerCase().indexOf(q) !== -1;
    });
  }
  function searchDeals(state, q) {
    q = (q || '').trim().toLowerCase();
    if (!q) return state.deals.slice();
    return state.deals.filter(function (d) {
      return (d.title + ' ' + d.company).toLowerCase().indexOf(q) !== -1;
    });
  }
  function dealsInStage(state, stage) {
    return state.deals.filter(function (d) { return d.stage === stage; });
  }
  function tasksFor(state, filter, today) {
    var t = today || todayStr();
    if (filter === 'overdue') return state.tasks.filter(function (x) { return !x.done && x.dueDate < t; });
    if (filter === 'due') return state.tasks.filter(function (x) { return !x.done && x.dueDate <= t; });
    if (filter === 'done') return state.tasks.filter(function (x) { return x.done; });
    return state.tasks.slice();
  }
  function contactTimeline(state, contactId) {
    return state.activity.filter(function (a) { return a.contactId === contactId; });
  }

  /* ---- Mutations (each logs activity) ---- */
  function logActivity(state, text, contactId, dealId) {
    state.activity.unshift({ id: uid(), text: text, contactId: contactId || null, dealId: dealId || null, at: todayStr() });
    if (state.activity.length > 50) state.activity.length = 50;
  }
  function addContact(state, c) {
    var contact = { id: uid(), name: c.name, company: c.company || '', role: c.role || '', email: c.email || '', phone: c.phone || '', tags: c.tags || [], notes: c.notes || '', createdAt: todayStr() };
    state.contacts.unshift(contact);
    logActivity(state, 'Contact added — ' + contact.name, contact.id, null);
    return contact;
  }
  function addNote(state, contactId, note) {
    var c = state.contacts.find(function (x) { return x.id === contactId; });
    if (!c) return null;
    c.notes = (c.notes ? c.notes + '\n' : '') + note;
    logActivity(state, 'Note added — ' + c.name, c.id, null);
    return c;
  }
  function addDeal(state, d) {
    var deal = { id: uid(), title: d.title, contactId: d.contactId || null, company: d.company || '', value: Number(d.value) || 0, stage: d.stage || 'New', closeDate: d.closeDate || dayOffset(30), createdAt: todayStr() };
    state.deals.unshift(deal);
    logActivity(state, 'Deal created — ' + deal.title, deal.contactId, deal.id);
    return deal;
  }
  function moveDeal(state, dealId, stage) {
    var d = state.deals.find(function (x) { return x.id === dealId; });
    if (!d || STAGES.indexOf(stage) === -1 || d.stage === stage) return null;
    var from = d.stage;
    d.stage = stage;
    logActivity(state, 'Deal moved ' + from + ' → ' + stage + ' — ' + d.title, d.contactId, d.id);
    return d;
  }
  function addTask(state, t) {
    var task = { id: uid(), title: t.title, contactId: t.contactId || null, dealId: t.dealId || null, dueDate: t.dueDate || todayStr(), done: false };
    state.tasks.unshift(task);
    logActivity(state, 'Follow-up added — ' + task.title, task.contactId, task.dealId);
    return task;
  }
  function toggleTask(state, taskId) {
    var t = state.tasks.find(function (x) { return x.id === taskId; });
    if (!t) return null;
    t.done = !t.done;
    if (t.done) logActivity(state, 'Task done — ' + t.title, t.contactId, t.dealId);
    else logActivity(state, 'Task reopened — ' + t.title, t.contactId, t.dealId);
    return t;
  }

  var api = {
    KEY: KEY, VERSION: VERSION, STAGES: STAGES, OPEN_STAGES: OPEN_STAGES,
    uid: uid, todayStr: todayStr, dayOffset: dayOffset, money: money,
    seed: seed, load: load, save: save, reset: reset,
    isOpen: isOpen, pipelineValue: pipelineValue, wonValue: wonValue,
    openDeals: openDeals, dealsByStage: dealsByStage,
    followUpsDue: followUpsDue, overdueTasks: overdueTasks, recentActivity: recentActivity,
    searchContacts: searchContacts, searchDeals: searchDeals, dealsInStage: dealsInStage,
    tasksFor: tasksFor, contactTimeline: contactTimeline,
    addContact: addContact, addNote: addNote, addDeal: addDeal, moveDeal: moveDeal,
    addTask: addTask, toggleTask: toggleTask, logActivity: logActivity
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CRMStore = api;
})(typeof window !== 'undefined' ? window : globalThis);
