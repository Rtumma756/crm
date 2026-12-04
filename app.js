/* CRM app UI — vanilla JS, mobile-first, swipe nav, no backend. */
(function () {
  'use strict';
  var S = window.CRMStore;
  var TOUR_KEY = 'crm-tour-seen';
  var state = S.load(window.localStorage);
  var tourSeen = false;
  try { tourSeen = !!window.localStorage.getItem(TOUR_KEY); } catch (e) { tourSeen = false; }
  var view = { name: tourSeen ? 'dashboard' : 'home', step: 0, contactId: null, dealId: null, dealStage: 'All', dealQ: '', contactQ: '', taskFilter: 'all' };
  var TABS = ['dashboard', 'contacts', 'deals', 'tasks'];

  var STEPS = [
    {
      bg: 'https://images.unsplash.com/photo-1521791136064-7986c2920216?w=800&q=80',
      kicker: 'Step 1 of 3',
      title: 'Add a contact',
      copy: 'One tap. Name, company, phone. Done.',
      sample: '<div class="anim-float"><div class="row"><div class="avatar">PN</div><div><div class="s-title">Priya Nair</div><div class="s-sub">Meridian Health · HR Director</div></div></div><div class="s-row"><span class="tag">client</span><span class="tag">healthcare</span><span class="muted">· (416) 555-0142</span></div></div>'
    },
    {
      bg: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&q=80',
      kicker: 'Step 2 of 3',
      title: 'Track the deal',
      copy: 'Watch it move. New to Won, in one place.',
      sample: '<div class="s-title">Workday HCM Implementation</div><div class="s-sub">Meridian Health · $48,000 · Proposal</div><div class="anim-bar"><b></b></div><div class="s-row"><span class="tag">Proposal</span><span class="muted">Close Dec 25</span></div>'
    },
    {
      bg: 'https://images.unsplash.com/photo-1423666639041-f56000c27a9a?w=800&q=80',
      kicker: 'Step 3 of 3',
      title: 'Follow up on time',
      copy: 'Never miss a call. Due today, right on top.',
      sample: '<div class="row"><span class="anim-bell">🔔</span><div><div class="s-title">Call Priya — proposal walkthrough</div><div class="s-sub">Due today · Workday HCM</div></div><span class="anim-check">✓</span></div>'
    }
  ];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function initials(name) {
    return name.split(' ').map(function (w) { return w[0] || ''; }).slice(0, 2).join('').toUpperCase();
  }
  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso + 'T12:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function dueLabel(iso) {
    var today = S.todayStr();
    if (iso < today) {
      var days = Math.round((new Date(today) - new Date(iso)) / 86400000);
      return { text: days === 1 ? 'Overdue 1d' : 'Overdue ' + days + 'd', cls: 'over' };
    }
    if (iso === today) return { text: 'Due today', cls: 'today' };
    return { text: 'Due ' + fmtDate(iso), cls: '' };
  }
  function contactName(id) {
    var c = state.contacts.find(function (x) { return x.id === id; });
    return c ? c.name : '';
  }
  function save() { S.save(state, window.localStorage); }
  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }

  /* ---------- Home: 3 steps ---------- */
  function renderHome() {
    var st = STEPS[view.step];
    var last = view.step === STEPS.length - 1;
    return '<div class="steps">' +
      '<div class="step" style="background-image:url(' + st.bg + ')">' +
        '<div class="step-body">' +
          '<div class="step-kicker">' + st.kicker + '</div>' +
          '<h2>' + st.title + '</h2><p>' + st.copy + '</p>' +
          '<div class="sample">' + st.sample + '</div>' +
          '<div class="step-cta">' +
            (view.step > 0 ? '<button class="btn ghost" data-action="step-prev">Back</button>' : '') +
            (last
              ? '<button class="btn" data-action="open-crm">Open your CRM →</button>'
              : '<button class="btn" data-action="step-next">Next →</button>') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="dots">' + STEPS.map(function (_, i) { return '<i class="' + (i === view.step ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<button class="skip" data-action="open-crm">Skip the tour — open dashboard</button>' +
    '</div>';
  }

  /* ---------- Dashboard ---------- */
  function renderDashboard() {
    var pv = S.pipelineValue(state);
    var open = S.openDeals(state).length;
    var due = S.followUpsDue(state);
    var won = S.wonValue(state);
    var byStage = S.dealsByStage(state);
    var total = state.deals.length || 1;
    var stageRows = S.STAGES.map(function (st) {
      var pct = Math.round((byStage[st] / total) * 100);
      return '<div class="stagebar"><span style="width:86px">' + st + '</span><span class="bar"><b style="width:' + pct + '%"></b></span><span class="n">' + byStage[st] + '</span></div>';
    }).join('');
    var dueList = due.slice(0, 4).map(function (t) {
      var dl = dueLabel(t.dueDate);
      var label = (t.done ? 'Reopen follow-up: ' : 'Mark done: ') + t.title;
      return '<div class="due-item"><button class="check' + (t.done ? ' done' : '') + '" data-action="toggle-task" data-id="' + t.id + '" aria-label="' + esc(label) + '" aria-pressed="' + (t.done ? 'true' : 'false') + '">' + (t.done ? '✓' : '') + '</button><div><div>' + esc(t.title) + '</div><div class="tiny">' + esc(contactName(t.contactId)) + '</div></div><span class="when ' + dl.cls + '">' + dl.text + '</span></div>';
    }).join('') || '<div class="empty">Nothing due. You are caught up.</div>';
    var acts = S.recentActivity(state, 5).map(function (a) {
      return '<div class="act">' + esc(a.text) + '<div class="tiny">' + fmtDate(a.at) + '</div></div>';
    }).join('');
    return '<h2>Dashboard</h2><p class="sub">Your book, at a glance.</p>' +
      '<div class="stats">' +
        '<div class="stat"><div class="v" data-testid="pipeline-value">' + S.money(pv) + '</div><div class="l">Open pipeline</div></div>' +
        '<div class="stat"><div class="v" data-testid="open-deals">' + open + '</div><div class="l">Open deals</div></div>' +
        '<div class="stat"><div class="v" data-testid="followups-due">' + due.length + '</div><div class="l">Follow-ups due</div></div>' +
        '<div class="stat"><div class="v">' + S.money(won) + '</div><div class="l">Won</div></div>' +
      '</div>' +
      '<div class="card"><div class="between"><h3>Deals by stage</h3><button class="link" data-action="goto" data-view="deals">View pipeline →</button></div>' + stageRows + '</div>' +
      '<div class="card"><div class="between"><h3>Follow-ups due</h3><button class="link" data-action="goto" data-view="tasks">All tasks →</button></div>' + dueList + '</div>' +
      '<div class="card"><h3>Recent activity</h3>' + acts + '</div>' +
      '<div class="footer-note">Demo data lives in your browser only. <button data-action="reset-demo">Reset demo</button></div>';
  }

  /* ---------- Contacts ---------- */
  function renderContacts() {
    var list = S.searchContacts(state, view.contactQ);
    var cards = list.map(function (c) {
      return '<div class="item" data-action="open-contact" data-id="' + c.id + '" style="cursor:pointer">' +
        '<div class="row"><div class="avatar">' + initials(c.name) + '</div><div style="flex:1;min-width:0"><h3>' + esc(c.name) + '</h3><div class="muted">' + esc(c.role) + (c.role && c.company ? ' · ' : '') + esc(c.company) + '</div></div><span>›</span></div>' +
        '<div class="row" style="margin-top:8px;flex-wrap:wrap">' + c.tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '<span class="tiny">' + esc(c.phone) + '</span></div>' +
      '</div>';
    }).join('') || '<div class="empty">No contacts match that search.</div>';
    return '<h2>Contacts</h2><p class="sub" data-testid="contacts-count">' + state.contacts.length + ' people · ' + new Set(state.contacts.map(function (c) { return c.company; })).size + ' companies</p>' +
      '<input class="search" data-input="contact-q" placeholder="Search name, company, tag…" value="' + esc(view.contactQ) + '">' +
      '<div data-testid="contacts-list">' + cards + '</div>' +
      '<button class="btn block" data-action="open-add-contact">+ Add contact</button>';
  }
  function renderContact() {
    var c = state.contacts.find(function (x) { return x.id === view.contactId; });
    if (!c) { view.name = 'contacts'; return renderContacts(); }
    var deals = state.deals.filter(function (d) { return d.contactId === c.id; });
    var tasks = state.tasks.filter(function (t) { return t.contactId === c.id && !t.done; });
    var tl = S.contactTimeline(state, c.id);
    return '<button class="link" data-action="goto" data-view="contacts">← All contacts</button>' +
      '<h2 style="margin-top:8px">' + esc(c.name) + '</h2><p class="sub">' + esc(c.role) + (c.role && c.company ? ' · ' : '') + esc(c.company) + '</p>' +
      '<div class="card">' +
        '<div class="kv"><span class="muted">Email</span><b>' + esc(c.email) + '</b></div>' +
        '<div class="kv"><span class="muted">Phone</span><b>' + esc(c.phone) + '</b></div>' +
        '<div class="kv"><span class="muted">Tags</span><b>' + c.tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join(' ') + '</b></div>' +
        '<div class="notes">' + esc(c.notes || 'No notes yet.') + '</div>' +
      '</div>' +
      '<div class="row" style="margin-bottom:12px"><button class="btn small" data-action="open-add-note" data-id="' + c.id + '">+ Note</button><button class="btn small ghost" data-action="open-add-deal" data-contact="' + c.id + '">+ Deal</button><button class="btn small ghost" data-action="open-add-task" data-contact="' + c.id + '">+ Follow-up</button></div>' +
      (deals.length ? '<div class="card"><h3>Deals (' + deals.length + ')</h3>' + deals.map(function (d) {
        return '<div class="due-item"><div style="flex:1"><div>' + esc(d.title) + '</div><div class="tiny">' + S.money(d.value) + ' · close ' + fmtDate(d.closeDate) + '</div></div><span class="stage-pill' + (d.stage === 'Won' ? ' won' : d.stage === 'Lost' ? ' lost' : '') + '">' + d.stage + '</span></div>';
      }).join('') + '</div>' : '') +
      (tasks.length ? '<div class="card"><h3>Open follow-ups (' + tasks.length + ')</h3>' + tasks.map(function (t) {
        var dl = dueLabel(t.dueDate);
        return '<div class="due-item"><div style="flex:1">' + esc(t.title) + '</div><span class="when ' + dl.cls + '">' + dl.text + '</span></div>';
      }).join('') + '</div>' : '') +
      '<div class="card"><h3>Timeline</h3>' + (tl.length ? tl.map(function (a) { return '<div class="act">' + esc(a.text) + '<div class="tiny">' + fmtDate(a.at) + '</div></div>'; }).join('') : '<div class="empty">No activity yet.</div>') + '</div>';
  }

  /* ---------- Deals ---------- */
  function renderDeals() {
    var list = S.searchDeals(state, view.dealQ);
    if (view.dealStage !== 'All') list = list.filter(function (d) { return d.stage === view.dealStage; });
    var chips = ['All'].concat(S.STAGES).map(function (st) {
      return '<button class="chip' + (view.dealStage === st ? ' on' : '') + '" data-action="deal-stage" data-stage="' + st + '">' + st + '</button>';
    }).join('');
    var cols;
    if (view.dealStage === 'All' && !view.dealQ) {
      cols = '<div class="kanban">' + S.OPEN_STAGES.concat(['Won', 'Lost']).map(function (st) {
        var ds = S.dealsInStage(state, st);
        return '<div class="col" data-stage="' + st + '"><h3>' + st + ' <b>' + ds.length + '</b></h3>' +
          ds.map(dealCard).join('') + '</div>';
      }).join('') + '</div><p class="tiny">Drag a card between columns, or tap it to move.</p>';
    } else {
      cols = '<div data-testid="deals-list">' + (list.map(dealCard).join('') || '<div class="empty">No deals here.</div>') + '</div>';
    }
    return '<h2>Deals</h2><p class="sub" data-testid="deals-count">' + S.openDeals(state).length + ' open · ' + S.money(S.pipelineValue(state)) + ' in pipeline</p>' +
      '<input class="search" data-input="deal-q" placeholder="Search deals…" value="' + esc(view.dealQ) + '">' +
      '<div class="chips">' + chips + '</div>' + cols +
      '<button class="btn block" data-action="open-add-deal">+ Add deal</button>';
  }
  function dealCard(d) {
    var dl = dueLabel(d.closeDate);
    return '<div class="item deal-card" draggable="true" data-deal="' + d.id + '" data-action="open-deal" data-id="' + d.id + '">' +
      '<h3>' + esc(d.title) + '</h3>' +
      '<div class="muted" style="margin:3px 0 8px">' + esc(d.company) + '</div>' +
      '<div class="between"><span class="value">' + S.money(d.value) + '</span><span class="stage-pill' + (d.stage === 'Won' ? ' won' : d.stage === 'Lost' ? ' lost' : '') + '">' + d.stage + '</span></div>' +
      '<div class="tiny" style="margin-top:6px">Close ' + fmtDate(d.closeDate) + '</div>' +
    '</div>';
  }
  function renderDeal() {
    var d = state.deals.find(function (x) { return x.id === view.dealId; });
    if (!d) { view.name = 'deals'; return renderDeals(); }
    var c = state.contacts.find(function (x) { return x.id === d.contactId; });
    return '<button class="link" data-action="goto" data-view="deals">← All deals</button>' +
      '<h2 style="margin-top:8px">' + esc(d.title) + '</h2><p class="sub">' + esc(d.company) + '</p>' +
      '<div class="card"><div class="kv"><span class="muted">Value</span><b>' + S.money(d.value) + '</b></div>' +
      '<div class="kv"><span class="muted">Contact</span><b>' + esc(c ? c.name : '—') + '</b></div>' +
      '<div class="kv"><span class="muted">Close date</span><b>' + fmtDate(d.closeDate) + '</b></div>' +
      '<div class="kv"><span class="muted">Stage</span><b>' + d.stage + '</b></div></div>' +
      '<div class="card"><h3>Move to stage</h3><div class="stage-btns">' +
        S.STAGES.map(function (st) { return '<button class="chip' + (d.stage === st ? ' on' : '') + '" data-action="move-deal" data-id="' + d.id + '" data-stage="' + st + '">' + st + '</button>'; }).join('') +
      '</div><p class="tiny">Tap a stage — the dashboard updates right away.</p></div>' +
      '<button class="btn ghost block" data-action="open-add-task" data-deal="' + d.id + '">+ Add follow-up for this deal</button>';
  }

  /* ---------- Tasks ---------- */
  function renderTasks() {
    var f = view.taskFilter;
    var list = S.tasksFor(state, f === 'all' ? null : f);
    var chips = [['all', 'All'], ['due', 'Due'], ['overdue', 'Overdue'], ['done', 'Done']].map(function (p) {
      return '<button class="chip' + (f === p[0] ? ' on' : '') + '" data-action="task-filter" data-filter="' + p[0] + '">' + p[1] + '</button>';
    }).join('');
    var rows = list.map(function (t) {
      var dl = dueLabel(t.dueDate);
      var label = (t.done ? 'Reopen follow-up: ' : 'Mark done: ') + t.title;
      return '<div class="item"><div class="row"><button class="check' + (t.done ? ' done' : '') + '" data-action="toggle-task" data-id="' + t.id + '" aria-label="' + esc(label) + '" aria-pressed="' + (t.done ? 'true' : 'false') + '">' + (t.done ? '✓' : '') + '</button>' +
        '<div style="flex:1;min-width:0"><div class="task-title' + (t.done ? ' done' : '') + '">' + esc(t.title) + '</div>' +
        '<div class="tiny">' + esc(contactName(t.contactId)) + (t.dealId ? ' · ' + esc((state.deals.find(function (d) { return d.id === t.dealId; }) || {}).title || '') : '') + '</div></div>' +
        '<span class="when ' + (t.done ? '' : dl.cls) + '">' + (t.done ? 'Done' : dl.text) + '</span></div></div>';
    }).join('') || '<div class="empty">No tasks here.</div>';
    return '<h2>Follow-ups</h2><p class="sub" data-testid="tasks-count">' + S.overdueTasks(state).length + ' overdue · ' + S.followUpsDue(state).length + ' due</p>' +
      '<div class="chips">' + chips + '</div>' +
      '<div data-testid="tasks-list">' + rows + '</div>' +
      '<button class="btn block" data-action="open-add-task">+ Add follow-up</button>';
  }

  /* ---------- Modals ---------- */
  function openSheet(html) {
    closeSheet();
    var w = document.createElement('div');
    w.className = 'sheet-wrap';
    w.id = 'sheet-wrap';
    w.innerHTML = '<div class="sheet">' + html + '</div>';
    w.addEventListener('click', function (e) { if (e.target === w) closeSheet(); });
    document.body.appendChild(w);
  }
  function closeSheet() { var w = document.getElementById('sheet-wrap'); if (w) w.remove(); }
  function contactOptions(sel) {
    return state.contacts.map(function (c) { return '<option value="' + c.id + '"' + (sel === c.id ? ' selected' : '') + '>' + esc(c.name) + ' — ' + esc(c.company) + '</option>'; }).join('');
  }
  function dealOptions(sel) {
    return state.deals.filter(S.isOpen).map(function (d) { return '<option value="' + d.id + '"' + (sel === d.id ? ' selected' : '') + '>' + esc(d.title) + '</option>'; }).join('');
  }
  function sheetAddContact() {
    openSheet('<h3>Add contact</h3><form data-form="contact">' +
      '<div class="field"><label>Name *</label><input name="name" required placeholder="Full name"></div>' +
      '<div class="field"><label>Company</label><input name="company" placeholder="Company"></div>' +
      '<div class="field"><label>Role</label><input name="role" placeholder="Job title"></div>' +
      '<div class="field"><label>Email</label><input name="email" type="email" placeholder="name@company.com"></div>' +
      '<div class="field"><label>Phone</label><input name="phone" placeholder="(416) 555-0100"></div>' +
      '<div class="field"><label>Tags (comma separated)</label><input name="tags" placeholder="client, healthcare"></div>' +
      '<div class="actions"><button type="button" class="btn ghost" data-action="close-sheet">Cancel</button><button class="btn" type="submit">Save contact</button></div></form>');
  }
  function sheetAddDeal(prefContact) {
    openSheet('<h3>Add deal</h3><form data-form="deal">' +
      '<div class="field"><label>Deal title *</label><input name="title" required placeholder="e.g. Workday rollout"></div>' +
      '<div class="field"><label>Contact</label><select name="contactId">' + contactOptions(prefContact) + '</select></div>' +
      '<div class="field"><label>Company</label><input name="company" placeholder="Company"></div>' +
      '<div class="field"><label>Value ($) *</label><input name="value" type="number" min="0" required placeholder="25000"></div>' +
      '<div class="field"><label>Stage</label><select name="stage">' + S.STAGES.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Expected close</label><input name="closeDate" type="date" value="' + S.dayOffset(30) + '"></div>' +
      '<div class="actions"><button type="button" class="btn ghost" data-action="close-sheet">Cancel</button><button class="btn" type="submit">Save deal</button></div></form>');
  }
  function sheetAddTask(prefContact, prefDeal) {
    openSheet('<h3>Add follow-up</h3><form data-form="task">' +
      '<div class="field"><label>What to do *</label><input name="title" required placeholder="e.g. Call Priya"></div>' +
      '<div class="field"><label>Contact</label><select name="contactId"><option value="">— none —</option>' + contactOptions(prefContact) + '</select></div>' +
      '<div class="field"><label>Deal</label><select name="dealId"><option value="">— none —</option>' + dealOptions(prefDeal) + '</select></div>' +
      '<div class="field"><label>Due date</label><input name="dueDate" type="date" value="' + S.todayStr() + '"></div>' +
      '<div class="actions"><button type="button" class="btn ghost" data-action="close-sheet">Cancel</button><button class="btn" type="submit">Save follow-up</button></div></form>');
  }
  function sheetAddNote(contactId) {
    openSheet('<h3>Add note</h3><form data-form="note"><input type="hidden" name="contactId" value="' + contactId + '">' +
      '<div class="field"><label>Note</label><textarea name="note" rows="4" required placeholder="What did you learn?"></textarea></div>' +
      '<div class="actions"><button type="button" class="btn ghost" data-action="close-sheet">Cancel</button><button class="btn" type="submit">Save note</button></div></form>');
  }

  /* ---------- Render root ---------- */
  function render() {
    var el = document.getElementById('view');
    var html = '';
    if (view.name === 'home') html = renderHome();
    else if (view.name === 'dashboard') html = renderDashboard();
    else if (view.name === 'contacts') html = renderContacts();
    else if (view.name === 'contact') html = renderContact();
    else if (view.name === 'deals') html = renderDeals();
    else if (view.name === 'deal') html = renderDeal();
    else if (view.name === 'tasks') html = renderTasks();
    el.innerHTML = html;
    document.querySelectorAll('.nav button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.view === view.name || (view.name === 'contact' && b.dataset.view === 'contacts') || (view.name === 'deal' && b.dataset.view === 'deals'));
    });
    window.scrollTo(0, 0);
  }
  function goto(name) { view.name = name; render(); }

  /* ---------- Events ---------- */
  var resetArmTimer = null;
  document.addEventListener('click', function (e) {
    /* A drag ends with a click at the release point — ignore it. A real tap
       has its click at (nearly) the pointerdown point, so it always passes.
       Positional, not time-based: no flag that a later tap could trip over. */
    if (Date.now() - pdTime < 1000 && Math.hypot(e.clientX - pdX, e.clientY - pdY) > 30) return;
    var t = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
    if (!t) return;
    var a = t.dataset.action;
    if (a === 'goto') goto(t.dataset.view);
    else if (a === 'open-crm') {
      try { window.localStorage.setItem(TOUR_KEY, '1'); } catch (e) { /* storage blocked — tour just shows again next visit */ }
      goto('dashboard');
    }
    else if (a === 'step-next' && view.step < STEPS.length - 1) { view.step++; render(); }
    else if (a === 'step-prev' && view.step > 0) { view.step--; render(); }
    else if (a === 'open-contact') { view.contactId = t.dataset.id; view.name = 'contact'; render(); }
    else if (a === 'open-deal') { view.dealId = t.dataset.id; view.name = 'deal'; render(); }
    else if (a === 'deal-stage') { view.dealStage = t.dataset.stage; render(); }
    else if (a === 'task-filter') { view.taskFilter = t.dataset.filter; render(); }
    else if (a === 'move-deal') {
      var d = S.moveDeal(state, t.dataset.id, t.dataset.stage);
      if (d) { save(); toast('Moved to ' + t.dataset.stage); render(); }
    } else if (a === 'toggle-task') {
      S.toggleTask(state, t.dataset.id); save(); render();
    } else if (a === 'open-add-contact') sheetAddContact();
    else if (a === 'open-add-deal') sheetAddDeal(t.dataset.contact || null);
    else if (a === 'open-add-task') sheetAddTask(t.dataset.contact || null, t.dataset.deal || null);
    else if (a === 'open-add-note') sheetAddNote(t.dataset.id);
    else if (a === 'close-sheet') closeSheet();
    else if (a === 'reset-demo') {
      /* Two-tap inline confirm: a native window.confirm dialog is
         auto-dismissed by headless/automated browsers (and easy to miss
         on a phone), so the first tap arms the button and the second
         tap — within 3s — does the reset. */
      if (t.dataset.armed) {
        delete t.dataset.armed;
        clearTimeout(resetArmTimer);
        state = S.reset(window.localStorage);
        try { window.localStorage.removeItem(TOUR_KEY); } catch (e) { /* storage blocked */ }
        view = { name: 'dashboard', step: 0, contactId: null, dealId: null, dealStage: 'All', dealQ: '', contactQ: '', taskFilter: 'all' };
        render(); toast('Demo reset');
      } else {
        t.dataset.armed = '1';
        t.textContent = 'Tap again to confirm reset';
        resetArmTimer = setTimeout(function () {
          delete t.dataset.armed;
          t.textContent = 'Reset demo';
        }, 3000);
      }
    }
  });
  document.addEventListener('input', function (e) {
    var t = e.target.closest('[data-input]');
    if (!t) return;
    if (t.dataset.input === 'contact-q') { view.contactQ = t.value; var pos = t.selectionStart; render(); var n = document.querySelector('[data-input="contact-q"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
    if (t.dataset.input === 'deal-q') { view.dealQ = t.value; var p2 = t.selectionStart; render(); var n2 = document.querySelector('[data-input="deal-q"]'); if (n2) { n2.focus(); n2.setSelectionRange(p2, p2); } }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.closest('[data-form]');
    if (!f) return;
    e.preventDefault();
    var fd = new FormData(f);
    var kind = f.dataset.form;
    if (kind === 'contact') {
      var c = S.addContact(state, { name: fd.get('name'), company: fd.get('company'), role: fd.get('role'), email: fd.get('email'), phone: fd.get('phone'), tags: (fd.get('tags') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean) });
      save(); closeSheet(); view.contactId = c.id; view.name = 'contact'; render(); toast('Contact added');
    } else if (kind === 'deal') {
      var dl = S.addDeal(state, { title: fd.get('title'), contactId: fd.get('contactId'), company: fd.get('company'), value: fd.get('value'), stage: fd.get('stage'), closeDate: fd.get('closeDate') });
      save(); closeSheet(); view.dealId = dl.id; view.name = 'deal'; render(); toast('Deal added');
    } else if (kind === 'task') {
      S.addTask(state, { title: fd.get('title'), contactId: fd.get('contactId') || null, dealId: fd.get('dealId') || null, dueDate: fd.get('dueDate') });
      save(); closeSheet(); view.name = 'tasks'; render(); toast('Follow-up added');
    } else if (kind === 'note') {
      S.addNote(state, fd.get('contactId'), fd.get('note'));
      save(); closeSheet(); render(); toast('Note saved');
    }
  });

  /* ---------- Drag & drop (desktop kanban) ---------- */
  var dragId = null;
  document.addEventListener('dragstart', function (e) {
    var card = e.target.closest('.deal-card');
    if (!card) return;
    dragId = card.dataset.deal;
    card.classList.add('dragging');
  });
  document.addEventListener('dragend', function (e) {
    var card = e.target.closest('.deal-card');
    if (card) card.classList.remove('dragging');
    dragId = null;
  });
  document.addEventListener('dragover', function (e) {
    var col = e.target.closest('.col');
    if (col && dragId) { e.preventDefault(); col.classList.add('drop'); }
  });
  document.addEventListener('dragleave', function (e) {
    var col = e.target.closest('.col');
    if (col) col.classList.remove('drop');
  });
  document.addEventListener('drop', function (e) {
    var col = e.target.closest('.col');
    if (col && dragId) {
      e.preventDefault();
      col.classList.remove('drop');
      var d = S.moveDeal(state, dragId, col.dataset.stage);
      if (d) { save(); toast('Moved to ' + col.dataset.stage); render(); }
    }
  });

  /* ---------- Swipe navigation — unified Pointer Events ----------
     The old touchstart/touchend handlers were touch-only: a mouse drag
     (or any programmatic pointer swipe) did nothing and selected text
     instead. Pointer Events cover touch, pen and mouse with one path;
     real touch input fires pointer events too, so no separate touch
     handlers are needed (keeping both would double-navigate). */
  var ptx = 0, pty = 0, pActive = false, pMoved = false, pId = null;
  var pdX = 0, pdY = 0, pdTime = 0; /* last pointerdown point — drag-end click filter */
  function swipeExcluded(el) {
    return !!(el && el.closest && el.closest('input, textarea, select, .kanban'));
  }
  function swipeTo(dx) {
    if (view.name === 'home') {
      if (dx < 0 && view.step < STEPS.length - 1) { view.step++; render(); }
      else if (dx > 0 && view.step > 0) { view.step--; render(); }
      return;
    }
    var i = TABS.indexOf(view.name);
    if (i === -1) return;
    if (dx < 0 && i < TABS.length - 1) goto(TABS[i + 1]);
    else if (dx > 0 && i > 0) goto(TABS[i - 1]);
  }
  document.addEventListener('pointerdown', function (e) {
    pdX = e.clientX; pdY = e.clientY; pdTime = Date.now();
    if (pActive || swipeExcluded(e.target)) return;
    pActive = true; pMoved = false; pId = e.pointerId; ptx = e.clientX; pty = e.clientY;
  });
  document.addEventListener('pointermove', function (e) {
    if (!pActive || e.pointerId !== pId) return;
    if (Math.abs(e.clientX - ptx) > 12) {
      pMoved = true;
      document.body.style.userSelect = 'none'; /* stop a mouse drag selecting text */
    }
  });
  function endSwipe(e, cancelled) {
    if (!pActive || (e.pointerId !== undefined && e.pointerId !== pId)) return;
    var dx = e.clientX - ptx;
    var dy = e.clientY - pty;
    pActive = false; pId = null;
    document.body.style.userSelect = '';
    if (cancelled || !pMoved) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (Math.abs(dx) < 60) return;
    swipeTo(dx);
  }
  document.addEventListener('pointerup', function (e) { endSwipe(e, false); });
  document.addEventListener('pointercancel', function (e) { endSwipe(e, true); });

  render();
})();
