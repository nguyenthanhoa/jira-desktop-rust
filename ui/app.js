/* Jira Desktop · giao diện desktop thật: render + tương tác.
   Toàn bộ dữ liệu và thao tác ghi đi qua backend Rust (Tauri command trả về payload mới). */
(function () {
  'use strict';
  const T = window.__TAURI__;
  const invoke = (cmd, args) => T.core.invoke(cmd, args || {});
  const ICONS = window.ICONS;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const H = 3600;
  let D = null;                 // payload mới nhất backend trả về (camelCase)
  let TARGET = 8 * H;
  let YESTERDAY = '';
  const errMsg = e => (e && e.message) ? e.message : String(e);
  const host = () => {
    if (!D || !D.server) return 'Dữ liệu mẫu';
    try { return new URL(D.server).host; } catch (_) { return D.server; }
  };

  // ---- sprite icon (Lucide) ----
  const sprite = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  sprite.setAttribute('hidden', '');
  sprite.setAttribute('aria-hidden', 'true');
  sprite.innerHTML = Object.keys(ICONS).map(k => '<symbol id="i-' + k + '" viewBox="0 0 24 24">' + ICONS[k] + '</symbol>').join('');
  document.body.prepend(sprite);
  const icon = n => '<svg class="ui-icon" aria-hidden="true"><use href="#i-' + n + '"></use></svg>';

  // ---- ngày tháng ----
  const DAY = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
  const DAY_S = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];   // đánh chỉ số theo dow(): T2 = 0
  const pad = n => String(n).padStart(2, '0');
  const dt = s => new Date(s + 'T00:00:00');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const dow = d => (d.getDay() + 6) % 7;                 // T2 = 0 … CN = 6
  const isWeekend = d => d.getDay() === 0 || d.getDay() === 6;
  const short = d => d.getDate() + '/' + pad(d.getMonth() + 1);
  const full = d => pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  const vnDate = d => DAY[d.getDay()] + ', ' + full(d);
  const hhmm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
  // nhãn nút chọn ngày: 29/12/2026 · Hôm nay | · Hôm qua | · Thứ ba
  const dateBtnLabel = s => full(dt(s)) + (s === D.today ? ' · Hôm nay' : s === YESTERDAY ? ' · Hôm qua' : ' · ' + DAY[dt(s).getDay()]);
  function relLabel(s) {
    if (s === D.today) return 'Hôm nay';
    if (s === YESTERDAY) return 'Hôm qua';
    return DAY[dt(s).getDay()] + ', ' + short(dt(s));
  }

  // ---- thời gian ----
  function fmtDur(sec) {
    const h = Math.floor(sec / H), m = Math.round((sec % H) / 60);
    if (h && m) return h + 'h ' + m + 'p';
    if (h) return h + 'h';
    return m + 'p';
  }
  function parseDur(str) {
    const s = String(str).toLowerCase().replace(/,/g, '.').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    let h = 0, m = 0;
    if (/^\d+(?:\.\d+)?$/.test(s)) { h = parseFloat(s); }
    else {
      // "1h30", "1h 30p", "90p", "30m": đơn vị của phút là tuỳ chọn
      const r = s.match(/^(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+)\s*(?:p|m|phút|phut)?)?$/);
      if (!r || (!r[1] && !r[2])) return null;
      h = +(r[1] || 0); m = +(r[2] || 0);
    }
    const sec = Math.round(h * H + m * 60);
    return sec > 0 && sec <= 24 * H ? sec : null;
  }

  // ---- truy vấn dữ liệu ----
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // bỏ dấu để tìm "doi" vẫn ra "Đối": NFD tách được nguyên âm có dấu, còn Đ/đ phải thay tay
  const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
  const issueByKey = k => D.issues.find(i => i.key === k);
  const subByKey = k => D.subtasks.find(s => s.key === k);
  const anyByKey = k => issueByKey(k) || subByKey(k);
  const parentKeyOf = k => { const s = subByKey(k); return s ? s.parent : null; };
  const summaryOf = k => { const o = anyByKey(k); return o ? o.summary : ''; };
  const statusOf = i => i.parent ? statusOf(issueByKey(i.parent) || {}) : i.status;
  const statusName = id => (D.statuses.find(s => s.id === id) || {}).name || id;
  const statusColor = id => (D.statuses.find(s => s.id === id) || {}).color || '#8a93a6';
  // ghép tiền tố vào tên sub-task, giữ nguyên chữ hoa/thường người dùng đặt; tránh lặp "Dev: Dev: ..."
  function withPrefix(pre, name) {
    if (!pre) return name;
    const head = pre + ':';
    const rest = name.toLowerCase().startsWith(head.toLowerCase()) ? name.slice(head.length).trim() : name;
    return head + ' ' + rest;
  }
  // tổ hợp phím từ sự kiện bàn phím: cần ít nhất Ctrl/Alt/Meta (Shift một mình không tính)
  function hotkeyFromEvent(e) {
    const mods = [];
    if (e.ctrlKey) mods.push('Ctrl');
    if (e.altKey) mods.push('Alt');
    if (e.shiftKey) mods.push('Shift');
    if (e.metaKey) mods.push('Meta');
    if (!mods.some(m => m === 'Ctrl' || m === 'Alt' || m === 'Meta')) return null;
    let k = e.key;
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(k)) return null;
    if (k === ' ') k = 'Space'; else if (k.length === 1) k = k.toUpperCase();
    return mods.concat([k]).join('+');
  }
  const subsOf = key => D.subtasks.filter(s => s.parent === key);
  const sprintOf = i => (i.sprint ? D.sprints.find(s => s.id === i.sprint) : null);
  const sprintProject = s => s.project || 'OPS';
  const sprintById = id => D.sprints.find(s => s.id === id);
  const sprintLatest = pk => D.sprints.filter(s => sprintProject(s) === pk).sort((a, b) => b.end.localeCompare(a.end))[0] || null;
  const holiday = date => D.holidays.find(h => h.date === date);
  const logsOn = date => D.worklogs.filter(w => w.date === date).sort((a, b) => a.started.localeCompare(b.started));
  const logsOf = key => D.worklogs.filter(w => w.issue === key).sort((a, b) => (b.date + b.started).localeCompare(a.date + a.started));
  const treeLogs = key => logsOf(key).concat(subsOf(key).flatMap(s => logsOf(s.key)));
  const totalOn = date => logsOn(date).reduce((t, w) => t + w.seconds, 0);
  const totalOf = key => treeLogs(key).reduce((t, w) => t + w.seconds, 0);
  const isOff = date => isWeekend(dt(date)) || !!holiday(date);     // cuối tuần hoặc ngày nghỉ
  const workingDays = (from, to) => { const out = []; for (let x = dt(from); x <= dt(to); x = addDays(x, 1)) if (!isOff(iso(x))) out.push(iso(x)); return out; };
  const defaultProject = () => D.settings.defaultProject;
  const projectOf = key => key.split('-')[0];

  // Trạng thái một ngày: future | off | logged | part | missing (ngày nghỉ kiểm tra trước để tháng tương lai hiện tên ngày nghỉ)
  function dayState(date) {
    const total = totalOn(date);
    if (isOff(date)) return total ? { k: 'logged', total } : { k: 'off', total };
    if (date > D.today) return { k: 'future', total };
    if (total >= TARGET) return { k: 'logged', total };
    if (total > 0) return { k: 'part', total };
    return { k: 'missing', total };
  }
  const DAY_TEXT = { logged: 'đã log đủ', part: 'đã log một phần', missing: 'chưa log', off: 'ngày nghỉ', future: 'chưa tới' };
  const offName = s => holiday(s) ? holiday(s).name : 'Cuối tuần';

  // Sprint lọc mặc định của màn Công việc: sprint đang chạy của project mặc định; không có thì sprint chưa đóng gần nhất
  function defaultSprintFilter() {
    const p = D.settings.defaultProject;
    const act = D.sprints.find(s => sprintProject(s) === p && s.state === 'active');
    if (act) return String(act.id);
    const open = D.sprints.filter(s => sprintProject(s) === p && s.state !== 'closed').sort((a, b) => a.start.localeCompare(b.start))[0];
    return open ? String(open.id) : 'all';
  }
  // ---- trạng thái ----
  const S = {
    screen: 'log',
    inited: false,       // đã nạp dữ liệu cho phiên đăng nhập này chưa
    syncing: false,
    loginBusy: false,
    loginError: null,
    log: { issue: null, time: 7200, date: '', comboOpen: false, comboIndex: 0, newId: null },
    cal: { sel: '', open: {} },   // sel: ngày đang chọn; open[date]: đang xả trọn danh sách mục của ngày đó
    tasks: { mode: 'status', type: 'task', sprint: 'all', q: '', sel: null, picked: [] },
    drag: null,         // key task đang kéo
    hotkeyCapturing: false,   // đang ghi phím tắt trong Cài đặt
    remind: null,        // { seconds, prefix, demo }
    assign: null,        // { note, seconds, log, edited }
    newsub: null,        // { parent }
    logwork: null,       // { mode:'new'|'edit', id?, issue, seconds, date }
    quicklog: null,      // { date, seconds }
    wlSprint: 'all',     // lọc sprint ở màn Log work (mặc định sprint đang chạy)
    wlQ: '',             // từ khoá tìm trong màn Log work
    wlClosed: new Set(), // các key đang thu trong cây Log work
    toast: null, toastAct: null
  };

  // Nạp payload backend vào D + làm mới phần khung (avatar, tiêu đề, sidebar).
  function applyData(data) {
    if (!data) return;
    const prevMode = D ? D.mode : null;
    const prevToday = D ? D.today : null;
    D = data;
    TARGET = D.hoursPerDay * H;
    YESTERDAY = iso(addDays(dt(D.today), -1));
    if (!S.inited || prevMode !== D.mode) {
      S.inited = true;
      const first = D.issues.find(i => i.key === 'OPS-214') || D.issues.find(i => i.status === 'doing') || D.issues[0];
      S.log.issue = first ? first.key : null;
      S.log.time = 7200;
      S.log.date = D.today;
      S.log.newId = null;
      S.cal.sel = D.today;
      S.cal.open = {};
      S.tasks = { mode: 'status', type: 'task', sprint: defaultSprintFilter(), q: '', sel: null, picked: [] };
      S.wlSprint = defaultSprintFilter();
      S.wlQ = '';
      S.wlClosed = new Set();
      dpY = +D.today.slice(0, 4); dpM = +D.today.slice(5, 7) - 1;
      DP.value = D.today;
      fillSprintSelect($('#sprintSel'));
      fillSprintSelect($('#wlSprint'));
    } else if (prevToday !== D.today) {
      if (S.log.date === prevToday) S.log.date = D.today;
      if (S.cal.sel === prevToday) S.cal.sel = D.today;
    }
    if (S.log.issue && !anyByKey(S.log.issue)) S.log.issue = null;
    $('#avatar').textContent = (D.user && D.user.initials) || '';
    $('#userName').textContent = (D.user && D.user.name) || '';
    $('#titleProj').hidden = false;
    syncServer();
    syncTitle();
    syncModeUi();
    renderSide();
  }

  function syncModeUi() {
    const demo = D.mode === 'demo';
    const sb = $('#syncBtn'); if (sb) sb.hidden = demo;
    $$('#accountMenu [data-jira-only]').forEach(el => { el.hidden = demo; });
    $$('#accountMenu [data-demo-only]').forEach(el => { el.hidden = !demo; });
    const dc = $('#demoCard'); if (dc) dc.hidden = !demo;
    const sr = $('#syncRow'); if (sr) sr.hidden = demo;
  }

  function refreshCurrent() {
    if (!D) return;
    renderSide();
    if (S.screen === 'log') renderLog();
    else if (S.screen === 'calendar') renderCalendar();
    else if (S.screen === 'tasks') renderTasks();
    else if (S.screen === 'worklogs') renderWorklogs();
    else if (S.screen === 'notes') renderNotes();
    else if (S.screen === 'settings') renderSettings();
  }

  // Danh sách các mục log trong một ngày (dùng chung ở Log nhanh và panel ngày)
  // limit: quá N mục thì đánh dấu is-extra để ẩn sau nút "Xem thêm"
  function entryList(date, newId, limit) {
    const logs = logsOn(date);
    if (!logs.length) return '';
    return '<ul class="entries">' + logs.map((w, idx) => {
      const is = anyByKey(w.issue);
      const extra = limit && idx >= limit ? ' is-extra' : '';
      const sum = is ? is.summary : '';
      return '<li class="entry' + extra + (w.id === newId ? ' is-new' : '') + '" data-editlog="' + w.id + '" data-tip="Bấm để xem, sửa hoặc xoá log này"><span class="entry__time">' + w.started + '</span><b class="key">' + w.issue + '</b><span class="entry__title" data-tip="' + esc(sum) + '">' + esc(sum) + '</span><b class="entry__h">' + fmtDur(w.seconds) + '</b>' + (w.comment ? '<span class="entry__c" data-tip="' + esc(w.comment) + '">' + esc(w.comment) + '</span>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  const progress = (total, extra) => '<div class="bar' + (extra ? ' ' + extra : '') + '"><i style="width:' + Math.max(0, Math.min(100, total / TARGET * 100)).toFixed(1) + '%"></i></div>';

  // ---------------------------------------------------------------- điều hướng
  function show(screen) {
    S.screen = screen;
    $('#login').hidden = screen !== 'login';
    $('#app').hidden = screen === 'login';
    $$('.view').forEach(v => { v.hidden = v.id !== 'view-' + screen; });
    $$('.side__item').forEach(b => b.dataset.view === screen ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    if (screen === 'login') { $('#titleProj').hidden = true; const sb = $('#syncBtn'); if (sb) sb.hidden = true; }
    closePops();
    if (screen === 'log') renderLog();
    else if (screen === 'calendar') renderCalendar();
    else if (screen === 'tasks') renderTasks();
    else if (screen === 'worklogs') renderWorklogs();
    else if (screen === 'notes') renderNotes();
    else if (screen === 'settings') renderSettings();
    else renderLogin();
  }

  // ---------------------------------------------------------------- đăng nhập
  const TOKEN_ERROR = 'Jira từ chối token (401). Token có thể đã hết hạn — tạo token mới rồi dán lại.';
  let lastUrl = '';
  function renderLogin() {
    const b = $('#loginSubmit'), demo = $('#loginDemo');
    if (S.loginBusy) { b.disabled = true; b.innerHTML = '<span class="ui-spin"></span>Đang kết nối…'; if (demo) demo.disabled = true; }
    else { b.disabled = false; b.textContent = 'Kết nối'; if (demo) demo.disabled = false; }
    $('#loginAlert').hidden = !S.loginError;
    $('#loginAlertText').textContent = S.loginError || '';
    const url = $('#loginUrl').value.trim(), tok = $('#loginToken').value.trim();
    $('#loginUrl').closest('.field__box').classList.toggle('is-invalid', !!S.loginError && !/^https?:\/\//i.test(url));
    $('#loginToken').closest('.field__box').classList.toggle('is-invalid', !!S.loginError && !!/^https?:\/\//i.test(url) && !tok);
  }
  function enterApp(data) {
    S.loginBusy = false; S.loginError = null;
    S.inited = false;
    applyData(data);
    show('log');
  }
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (S.loginBusy) return;
    const url = $('#loginUrl').value.trim(), token = $('#loginToken').value.trim();
    if (!/^https?:\/\/[^\s/]+/i.test(url)) { S.loginError = 'Địa chỉ chưa đúng. Cần bắt đầu bằng http:// hoặc https://, ví dụ https://jira.congty.vn.'; renderLogin(); return; }
    if (!token) { S.loginError = 'Chưa có token. Dán Personal Access Token vào ô Token.'; renderLogin(); return; }
    S.loginError = null; S.loginBusy = true; renderLogin();
    try {
      const data = await invoke('cmd_login', { url, token, insecure: $('#loginInsecure').checked });
      lastUrl = url.replace(/\/+$/, '');
      $('#loginToken').value = '';
      enterApp(data);
    } catch (err) {
      S.loginBusy = false; S.loginError = errMsg(err) || TOKEN_ERROR; renderLogin();
    }
  });
  $('#loginDemo').addEventListener('click', async () => {
    if (S.loginBusy) return;
    S.loginError = null; S.loginBusy = true; renderLogin();
    try {
      const data = await invoke('cmd_login_demo');
      enterApp(data);
    } catch (err) { S.loginBusy = false; S.loginError = errMsg(err); renderLogin(); }
  });
  $('#loginUrl').addEventListener('input', () => { if (S.loginError && /^https?:\/\//i.test($('#loginUrl').value.trim())) { S.loginError = null; renderLogin(); } });
  $('#loginToken').addEventListener('input', () => { if (S.loginError && $('#loginToken').value.trim()) { S.loginError = null; renderLogin(); } });
  $('#tokenToggle').addEventListener('click', () => {
    const inp = $('#loginToken'), showTok = inp.type === 'password';
    inp.type = showTok ? 'text' : 'password';
    $('#tokenToggle').setAttribute('aria-pressed', String(showTok));
    $('#tokenToggle').setAttribute('aria-label', showTok ? 'Ẩn token' : 'Hiện token');
    $('#tokenToggle').innerHTML = icon(showTok ? 'eye-off' : 'eye');
    inp.focus();
  });
  function syncServer() {
    const demo = D.mode === 'demo';
    $('#serverName').textContent = demo ? 'Dữ liệu mẫu (demo)' : host();
    $('#calSync').textContent = 'Cập nhật ' + D.syncedAt + ' · ' + host();
    const si = $('#syncInfo'); if (si) si.textContent = 'Đồng bộ gần nhất lúc ' + D.syncedAt + ' · ' + host();
  }
  // tên project mặc định hiện trong ngoặc tròn cạnh "Jira Desktop"
  function syncTitle() {
    const key = defaultProject(), p = D.projects.find(x => x.key === key) || {};
    const el = $('#titleProj');
    el.textContent = '(' + key + ')';
    el.dataset.tip = 'Project mặc định: ' + key + (p.name ? ' · ' + p.name : '') + ' — đổi trong Cài đặt';
  }

  // ---------------------------------------------------------------- sidebar
  function renderSide() {
    const t = totalOn(D.today);
    $('#sideCount').textContent = fmtDur(t);
    $('#sideTodayText').textContent = fmtDur(t) + ' / ' + fmtDur(TARGET);
    $('#sideTodayBar').style.width = Math.min(100, t / TARGET * 100) + '%';
    $('#notesCount').textContent = D.notes.length;
    // dòng nhắc log
    const R = D.settings.reminder, nx = nextReminder();
    $('#sideRemind').hidden = !R.on;
    if (R.on) {
      $('#sideRemindText').textContent = R.mode === 'hour' ? 'Nhắc ' + R.at : 'Nhắc mỗi ' + (R.everyMin >= 60 ? (R.everyMin / 60) + 'h' : R.everyMin + 'p');
      $('#sideRemind').dataset.tip = (nx ? 'Lần nhắc tới: ' + nx.label : '') + (R.hotkey ? ' · Phím tắt: ' + R.hotkey : '');
    }
  }

  // ---------------------------------------------------------------- nhắc log: tính lần nhắc tới
  function hmDate(d, hm) { const [h, m] = hm.split(':').map(Number); const x = new Date(d); x.setHours(h, m, 0, 0); return x; }
  function nextReminder() {
    const R = D.settings.reminder;
    if (!R.on) return null;
    const now = new Date();
    const isWork = d => !isOff(iso(d));
    const label = d => (iso(d) === iso(now) ? 'Hôm nay ' : DAY[d.getDay()] + ' ') + hhmm(d);
    if (R.mode === 'hour') {
      for (let i = 0; i < 10; i++) {
        const d = addDays(now, i);
        if (R.workdaysOnly && !isWork(d)) continue;
        const t = hmDate(d, R.at);
        if (t > now) return { at: t, label: label(t) };
      }
    } else {
      const [fh, fm] = R.from.split(':').map(Number), [th, tm] = R.to.split(':').map(Number);
      for (let i = 0; i < 10; i++) {
        const d = addDays(now, i);
        if (R.workdaysOnly && !isWork(d)) continue;
        const end = new Date(d); end.setHours(th, tm, 0, 0);
        for (let t = hmDate(d, R.from).getTime(); t <= end.getTime(); t += R.everyMin * 60000) {
          if (t > now.getTime()) { const x = new Date(t); return { at: x, label: label(x) }; }
        }
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- log nhanh: bảng nhập
  function updateSubmit() {
    const L = S.log, b = $('#logSubmit');
    if (!L.issue) { b.disabled = true; b.textContent = 'Chọn task để log'; return; }
    if (!L.time) { b.disabled = true; b.textContent = 'Nhập thời gian'; return; }
    b.disabled = false;
    b.textContent = 'Log ' + fmtDur(L.time) + ' cho ' + L.issue;
  }
  function renderDateBtn() {
    const L = S.log;
    $('#dateBtn').textContent = dateBtnLabel(L.date);
    $$('.chip[data-date]').forEach(c => c.classList.toggle('is-on', (c.dataset.date === 'today' && L.date === D.today) || (c.dataset.date === 'yesterday' && L.date === YESTERDAY)));
    const st = dayState(L.date), note = $('#dateNote');
    note.hidden = true; note.classList.remove('is-alert');
    if (st.k === 'missing') { note.hidden = false; note.classList.add('is-alert'); note.textContent = 'Ngày làm việc này chưa được log.'; }
    else if (st.k === 'part' && L.date !== D.today) { note.hidden = false; note.classList.add('is-alert'); note.textContent = 'Ngày này đã log ' + fmtDur(st.total) + ', còn thiếu ' + fmtDur(TARGET - st.total) + '.'; }
    else if (st.k === 'off') { note.hidden = false; note.textContent = offName(L.date) + ', không bắt buộc.'; }
    else if (st.k === 'future') { note.hidden = false; note.textContent = 'Ngày chưa tới.'; }
  }
  function renderChips() {
    $$('.chip[data-time]').forEach(c => c.classList.toggle('is-on', parseDur(c.dataset.time + 'h') === S.log.time));
  }
  function renderPick() {
    const is = S.log.issue ? anyByKey(S.log.issue) : null;
    $('#comboPick').hidden = !is;
    $('#comboBox').hidden = !!is;
    if (is) {
      $('#comboPickKey').textContent = is.key;
      $('#comboPickTitle').textContent = is.summary; $('#comboPickTitle').dataset.tip = is.summary;
      const pk = is.parent;
      $('#comboPickParent').hidden = !pk;
      if (pk) $('#comboPickParent').textContent = 'thuộc ' + pk;
    }
  }
  function comboResults() {
    const q = norm($('#issueInput').value.trim());
    if (!q) {
      const recent = [];
      D.worklogs.slice().sort((a, b) => (b.date + b.started).localeCompare(a.date + a.started)).forEach(w => { if (!recent.includes(w.issue)) recent.push(w.issue); });
      return { label: 'Gần đây', items: recent.slice(0, 5).map(anyByKey).filter(Boolean) };
    }
    const items = D.issues.concat(D.subtasks).filter(i => norm(i.key).includes(q) || norm(i.summary).includes(q)).slice(0, 7);
    return { label: items.length ? 'Kết quả' : '', items };
  }
  function renderCombo() {
    const open = S.log.comboOpen, input = $('#issueInput');
    $('#comboPop').hidden = !open;
    input.setAttribute('aria-expanded', String(open));
    if (!open) { input.removeAttribute('aria-activedescendant'); return; }
    const r = comboResults(), q = input.value.trim();
    if (!r.items.length) S.log.comboIndex = -1;
    else if (S.log.comboIndex >= r.items.length) S.log.comboIndex = r.items.length - 1;
    $('#comboGroup').textContent = r.label;
    $('#comboList').innerHTML = r.items.length
      ? r.items.map((i, idx) => '<li role="option" id="opt-' + idx + '" class="opt' + (idx === S.log.comboIndex ? ' is-active' : '') + '" data-key="' + i.key + '" aria-selected="' + (idx === S.log.comboIndex) + '"><b class="key">' + i.key + '</b><span class="opt__title" data-tip="' + esc(i.summary) + '">' + esc(i.summary) + '</span><span class="opt__st">' + statusName(statusOf(i)) + '</span></li>').join('')
      : '<li class="pop__empty">Không có task nào khớp trong dữ liệu đã tải.</li>';
    $('#comboMore').hidden = !q;
    $('#comboMoreQ').textContent = '“' + q + '”';
    if (S.log.comboIndex >= 0) input.setAttribute('aria-activedescendant', 'opt-' + S.log.comboIndex); else input.removeAttribute('aria-activedescendant');
  }
  function pickIssue(key) {
    S.log.issue = key; S.log.comboOpen = false;
    $('#issueInput').value = '';
    renderPick(); renderCombo(); updateSubmit();
    $('#timeInput').focus();
    $('#timeInput').select();
  }
  function openCombo() { S.log.comboOpen = true; S.log.comboIndex = 0; renderCombo(); }
  $('#issueInput').addEventListener('focus', openCombo);
  $('#issueInput').addEventListener('input', () => { S.log.comboIndex = 0; S.log.comboOpen = true; renderCombo(); });
  $('#issueInput').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!S.log.comboOpen) { openCombo(); return; }
      const items = $$('.opt', $('#comboList'));
      if (!items.length) return;
      S.log.comboIndex = (S.log.comboIndex + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      renderCombo();
      const act = $('#opt-' + S.log.comboIndex); if (act) act.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const items = $$('.opt', $('#comboList'));
      const cur = items[S.log.comboIndex];
      if (cur) pickIssue(cur.dataset.key);
      else { const k = $('#issueInput').value.trim().toUpperCase(); if (anyByKey(k)) pickIssue(k); }
    } else if (e.key === 'Escape') { S.log.comboOpen = false; renderCombo(); }
  });
  $('#comboList').addEventListener('click', e => { const li = e.target.closest('.opt'); if (li) pickIssue(li.dataset.key); });
  $('#comboMore').addEventListener('click', () => {
    $('#comboList').innerHTML = '<li class="pop__empty">Chọn một task có sẵn trong danh sách đã tải từ Jira.</li>';
    $('#comboGroup').textContent = '';
  });
  $('#comboClear').addEventListener('click', () => { S.log.issue = null; renderPick(); updateSubmit(); $('#issueInput').focus(); });

  const timeBox = () => $('#timeInput').closest('.field__box');
  $('#timeInput').addEventListener('input', () => {
    const v = $('#timeInput').value.trim(), sec = parseDur(v);
    S.log.time = v ? sec : 7200;
    timeBox().classList.toggle('is-invalid', v && !sec);
    $('#logError').hidden = true;
    renderChips(); updateSubmit();
  });
  $('#timeInput').addEventListener('blur', () => { if (S.log.time) { $('#timeInput').value = fmtDur(S.log.time); timeBox().classList.remove('is-invalid'); } });
  $$('.chip[data-time]').forEach(c => c.addEventListener('click', () => { S.log.time = parseDur(c.dataset.time + 'h'); $('#timeInput').value = fmtDur(S.log.time); timeBox().classList.remove('is-invalid'); renderChips(); updateSubmit(); }));
  $$('.chip[data-date]').forEach(c => c.addEventListener('click', () => setLogDate(c.dataset.date === 'today' ? D.today : YESTERDAY)));
  function resetTime() { S.log.time = 7200; $('#timeInput').value = '2h'; timeBox().classList.remove('is-invalid'); }

  // ---- popup chọn ngày dùng chung: Log nhanh, popup Log work, popup Log nhanh từ lịch ----
  let dpY = new Date().getFullYear(), dpM = new Date().getMonth();
  const DP = { anchor: null, value: '', onPick: null };
  function openDatePicker(anchor, value, onPick) {
    if (!anchor) return;
    DP.anchor = anchor; DP.value = value; DP.onPick = onPick;
    dpY = +value.slice(0, 4); dpM = +value.slice(5, 7) - 1;
    renderDp();
    const el = $('#dp'); el.hidden = false;
    anchor.setAttribute('aria-expanded', 'true');
    positionDp();
  }
  function closeDatePicker() {
    const el = $('#dp'); if (!el || el.hidden) return;
    el.hidden = true;
    if (DP.anchor) DP.anchor.setAttribute('aria-expanded', 'false');
    DP.anchor = null; DP.onPick = null;
  }
  function positionDp() {
    const el = $('#dp'), r = DP.anchor.getBoundingClientRect();
    const w = el.offsetWidth, h = el.offsetHeight;
    const left = Math.min(Math.max(8, r.left), innerWidth - w - 8);
    let top = r.bottom + 6;
    if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 6);
    el.style.left = Math.round(left) + 'px'; el.style.top = Math.round(top) + 'px';
  }
  function renderDp() {
    const first = new Date(dpY, dpM, 1), daysN = new Date(dpY, dpM + 1, 0).getDate();
    const tds = [];
    for (let i = 0; i < dow(first); i++) tds.push('<td></td>');
    const activeSp = D.sprints.filter(sp => sprintProject(sp) === defaultProject() && sp.state === 'active');
    for (let d = 1; d <= daysN; d++) {
      const s = dpY + '-' + pad(dpM + 1) + '-' + pad(d);
      const sp = activeSp.find(x => x.start <= s && s <= x.end);
      const tip = vnDate(dt(s)) + (s === D.today ? ' · Hôm nay' : '') + (sp ? ' · ' + sp.name + ' (đang chạy)' : '');
      tds.push('<td><button type="button" class="mini__d' + (s === DP.value ? ' is-sel' : '') + (s === D.today ? ' is-today' : '') + (sp ? ' in-sprint' : '') + '" data-dp="' + s + '" data-tip="' + esc(tip) + '" aria-label="' + esc(tip) + '">' + d + '</button></td>');
    }
    while (tds.length % 7) tds.push('<td></td>');
    let rows = '';
    for (let i = 0; i < tds.length; i += 7) rows += '<tr>' + tds.slice(i, i + 7).join('') + '</tr>';
    const nowY = +D.today.slice(0, 4), nowM = +D.today.slice(5, 7) - 1;
    $('#dp').innerHTML = '<div class="mini"><div class="mini__head"><span>Tháng ' + (dpM + 1) + ' / ' + dpY + '</span><span class="mini__nav"><button type="button" data-dp-nav="-1" aria-label="Tháng trước">' + icon('chevron-left') + '</button><button type="button" data-dp-nav="1" aria-label="Tháng sau">' + icon('chevron-right') + '</button></span></div><table><thead><tr>' + DAY_S.map(x => '<th scope="col">' + x + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table>' + ((dpY !== nowY || dpM !== nowM) ? '<button type="button" class="mini__today" data-dp-today>Về tháng hiện tại</button>' : '') + '</div>';
  }
  $('#dp').addEventListener('click', e => {
    // thao tác trong picker làm mới innerHTML (target cũ rời DOM) nên chặn nổi bọt để click ngoài không hiểu nhầm
    e.stopPropagation();
    const nav = e.target.closest('[data-dp-nav]');
    if (nav) { dpM += +nav.dataset.dpNav; if (dpM < 0) { dpM = 11; dpY--; } if (dpM > 11) { dpM = 0; dpY++; } renderDp(); positionDp(); return; }
    if (e.target.closest('[data-dp-today]')) { dpY = +D.today.slice(0, 4); dpM = +D.today.slice(5, 7) - 1; renderDp(); positionDp(); return; }
    const btn = e.target.closest('[data-dp]');
    if (btn) { const v = btn.dataset.dp, cb = DP.onPick; closeDatePicker(); if (cb) cb(v); }
  });
  $('#dateBtn').addEventListener('click', () => openDatePicker($('#dateBtn'), S.log.date, setLogDate));

  // ---------------------------------------------------------------- log nhanh: cột phải (ngày đang chọn) + tuần
  function renderDay() {
    const L = S.log, date = L.date, total = totalOn(date), st = dayState(date);
    $('#todayTitle').textContent = relLabel(date);
    $('#todayHours').textContent = fmtDur(total);
    $('#todayBar').style.width = Math.min(100, total / TARGET * 100) + '%';
    $('#todayList').innerHTML = entryList(date, L.newId) || '<li class="daypanel__empty">Chưa có mục nào.</li>';
    L.newId = null;
    const left = $('#todayLeft');
    left.classList.remove('is-alert');
    if (st.k === 'logged' || st.k === 'off') { left.textContent = 'Đã đủ ' + fmtDur(TARGET) + '.'; left.hidden = !total; }
    else if (st.k === 'part') { left.textContent = (date === D.today ? 'Còn ' : 'Ngày này còn thiếu ') + fmtDur(TARGET - total) + ' để đủ ' + fmtDur(TARGET) + '.'; left.classList.toggle('is-alert', date !== D.today); left.hidden = false; }
    else if (st.k === 'missing') { left.textContent = 'Ngày làm việc này chưa được log. Mục mới sẽ thêm vào ngày ' + short(dt(date)) + '.'; left.classList.add('is-alert'); left.hidden = false; }
    else { left.textContent = 'Ngày chưa tới. Mục mới sẽ thêm vào ngày ' + short(dt(date)) + '.'; left.hidden = false; }
    // dải tuần của ngày đang chọn (T2 → T6); bấm một ngày để đổi ngày đang log, giống chọn trong popup ngày
    const mon = addDays(dt(date), -dow(dt(date)));
    const days = [0, 1, 2, 3, 4].map(i => iso(addDays(mon, i)));
    const thisMon = iso(addDays(dt(D.today), -dow(dt(D.today))));
    const elapsed = days.filter(s => s <= D.today).length;
    const logged = days.reduce((t, s) => t + totalOn(s), 0);
    $('#weekTitle').textContent = iso(mon) === thisMon ? 'Tuần này' : 'Tuần ' + short(mon) + '–' + short(addDays(mon, 4));
    $('#weekText').textContent = fmtDur(logged) + ' / ' + fmtDur(elapsed * TARGET);
    $('#weekBars').innerHTML = days.map(s => {
      const d = dt(s), t = totalOn(s), k = dayState(s).k;
      const h = k === 'missing' ? 'chưa' : (k === 'off' && holiday(s)) ? holiday(s).name : t ? fmtDur(t) : '—';
      const tip = vnDate(d) + (s === D.today ? ' · Hôm nay' : '') + ' · ' + (k === 'off' ? offName(s) : k === 'missing' ? 'chưa log' : k === 'future' ? 'chưa tới' : fmtDur(t) + ' / ' + fmtDur(TARGET) + (t >= TARGET ? ' · đã đủ' : ''));
      return '<li><button type="button" class="wday is-' + k + (s === date ? ' is-sel' : '') + (s === D.today ? ' is-today' : '') + '" data-wday="' + s + '" aria-pressed="' + (s === date) + '" aria-label="' + esc(tip) + '" data-tip="' + esc(tip) + '"><span>' + DAY_S[dow(d)] + ' ' + short(d) + '</span><span class="wday__track"><i class="wday__fill" style="height:' + Math.min(100, t / TARGET * 100) + '%"></i></span><b>' + h + '</b></button></li>';
    }).join('');
  }
  function syncLogSub() { $('#logSub').textContent = S.log.date === D.today ? vnDate(dt(D.today)) : 'Đang log cho ' + vnDate(dt(S.log.date)); }
  // đổi ngày đang log (từ dải tuần, chip Hôm nay/Hôm qua, hay popup ngày) — một chỗ duy nhất
  function setLogDate(s) { S.log.date = s; syncLogSub(); renderDateBtn(); renderDay(); }
  function renderLog() {
    syncLogSub();
    renderPick(); renderChips(); renderDateBtn(); renderDay(); updateSubmit(); renderSide();
  }
  let logBusy = false;
  $('#logForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (logBusy || !D) return;
    const L = S.log, err = $('#logError');
    if (!L.issue || !L.time) return;
    if (parseDur($('#timeInput').value.trim()) === null) { err.hidden = false; err.textContent = 'Chưa hiểu thời gian này. Nhập kiểu 1h30, 90p hoặc 2.5.'; timeBox().classList.add('is-invalid'); $('#timeInput').focus(); return; }
    err.hidden = true;
    logBusy = true;
    const issue = L.issue, date = L.date, seconds = L.time, comment = $('#commentInput').value.trim();
    try {
      const res = await invoke('cmd_add_log', { issue, date, started: hhmm(new Date()), seconds, comment });
      applyData(res.data);
      L.newId = res.worklogId || null;
      L.issue = null; $('#commentInput').value = ''; resetTime();
      renderLog();
      const wid = res.worklogId;
      showToast('Đã log ' + fmtDur(seconds) + ' cho ' + issue + (date === D.today ? '' : ' · ' + short(dt(date))), async () => {
        if (!wid) return;
        try { const r = await invoke('cmd_delete_log', { id: wid }); applyData(r.data); renderLog(); }
        catch (ex) { showToast('Không hoàn tác được: ' + errMsg(ex)); }
      });
    } catch (ex) {
      err.hidden = false; err.textContent = errMsg(ex); renderLog();
    } finally { logBusy = false; $('#issueInput').focus(); }
  });
  $('#todayList').addEventListener('click', e => { const li = e.target.closest('[data-editlog]'); if (li) openEditLog(li.dataset.editlog); });
  // bấm ô ngày trên dải tuần = đổi ngày đang log (cùng tác dụng với chọn ngày trong popup ngày)
  $('#weekBars').addEventListener('click', e => {
    const b = e.target.closest('[data-wday]');
    if (!b || S.log.date === b.dataset.wday) return;
    setLogDate(b.dataset.wday);
  });
  $('#logForm').addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (!$('#logSubmit').disabled) $('#logForm').requestSubmit(); }
  });

  // ---------------------------------------------------------------- toast (hoàn tác + hành động)
  let toastTimer = null;
  function showToast(text, onUndo, action) {
    $('#toastText').textContent = text;
    $('#toast').hidden = false;
    S.toast = onUndo || null;
    S.toastAct = action || null;
    $('#toastUndo').hidden = !onUndo;
    const act = $('#toastAct');
    act.hidden = !action;
    if (action) act.textContent = action.label;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 6000);
  }
  function hideToast() { $('#toast').hidden = true; clearTimeout(toastTimer); }
  $('#toastUndo').addEventListener('click', () => { const f = S.toast; S.toast = null; hideToast(); if (f) f(); });
  $('#toastAct').addEventListener('click', () => { const a = S.toastAct; S.toastAct = null; hideToast(); if (a) a.fn(); });

  // ---------------------------------------------------------------- lịch theo sprint
  // Mỗi sprint một khối: thanh sprint → các ô ngày của sprint (14/12 → 8/01) → hết sprint thì tới sprint kế
  function renderCalendar() {
    const pk = defaultProject(), proj = D.projects.find(p => p.key === pk);
    const sps = D.sprints.filter(s => sprintProject(s) === pk).sort((x, y) => x.start.localeCompare(y.start));
    if (!S.cal.sel) S.cal.sel = D.today;
    $('#calSub').textContent = 'Project ' + pk + (proj ? ' · ' + proj.name : '') + ' · ' + sps.length + ' sprint';
    const box = $('#calSprints');
    box.innerHTML = sps.length ? sps.map(sprintBlock).join('') : '<p class="rows__empty">Project ' + pk + ' chưa có sprint nào. Thêm sprint hoặc nhập tay ngày sprint trong Cài đặt.</p>';
    $('#calLegend').innerHTML = '<span class="lg-logged"><i></i>Đã log đủ ' + fmtDur(TARGET) + '</span><span class="lg-part"><i></i>Log thiếu</span><span class="lg-missing"><i></i>Chưa log</span><span class="lg-sel"><i></i>Đang chọn</span>';
    // mở lịch: cuộn tới sprint chứa ngày đang chọn (mặc định là hôm nay → sprint đang chạy)
    const cur = sprintAt(S.cal.sel);
    const el = cur ? box.querySelector('.sblock[data-sprint="' + cur.id + '"]') : null;
    if (el) box.scrollTop = Math.max(0, el.offsetTop - 2);
    renderDayPanel();
  }
  function sprintBlock(sp) {
    const first = dt(sp.start), last = dt(sp.end), total = Math.round((last - first) / 86400000) + 1;
    const cells = [];
    for (let i = 0; i < dow(first); i++) cells.push('<span class="day is-pad" aria-hidden="true"></span>');
    for (let i = 0; i < total; i++) {
      const x = addDays(first, i), s = iso(x), st = dayState(s);
      const cls = 'day is-' + st.k + (s === S.cal.sel ? ' is-sel' : '') + (s === D.today ? ' is-today' : '');
      const h = st.k === 'missing' ? 'chưa' : (st.k === 'off' && holiday(s)) ? holiday(s).name : st.total ? fmtDur(st.total) : '';
      const label = vnDate(x) + ' · ' + (st.k === 'off' ? offName(s) : DAY_TEXT[st.k]) + (st.total ? ' ' + fmtDur(st.total) + ' trên ' + fmtDur(TARGET) : '');
      cells.push('<button type="button" class="' + cls + '" data-date="' + s + '" data-tip="' + esc(label) + '" aria-label="' + esc(label) + '" aria-pressed="' + (s === S.cal.sel) + '"><span class="day__num">' + x.getDate() + '</span><span class="day__h">' + h + '</span>' + (st.total ? '<span class="day__bar"><i style="width:' + Math.min(100, st.total / TARGET * 100) + '%"></i></span>' : '') + '</button>');
    }
    while (cells.length % 7) cells.push('<span class="day is-pad" aria-hidden="true"></span>');
    // tóm tắt sprint + các ngày còn thiếu
    const wd = workingDays(sp.start, sp.end).filter(s => s <= D.today);
    const n = { logged: 0, part: 0, missing: 0 };
    let sum = 0;
    wd.forEach(s => { const st = dayState(s); if (st.k in n) n[st.k]++; sum += st.total; });
    const todayPart = sp.start <= D.today && D.today <= sp.end && dayState(D.today).k === 'part';
    let summary;
    if (!wd.length) summary = sp.start > D.today ? 'Sprint chưa bắt đầu.' : 'Chưa có ngày làm việc nào đã qua trong sprint này.';
    else summary = '<b>' + wd.length + '</b> ngày làm việc đã qua · <b>' + n.logged + '</b> đã đủ' +
      (n.part - (todayPart ? 1 : 0) ? ' · <b>' + (n.part - (todayPart ? 1 : 0)) + '</b> thiếu' : '') +
      (n.missing ? ' · <b>' + n.missing + '</b> chưa log' : '') + ' · <b>' + fmtDur(sum) + '</b>';
    const missing = wd.filter(s => dayState(s).k === 'missing');
    const part = wd.filter(s => dayState(s).k === 'part' && s !== D.today);
    const chip = (s, tx) => '<button type="button" class="gapchip" data-date="' + s + '">' + (tx || short(dt(s))) + '</button>';
    const gaps = (missing.length ? '<span>Chưa log:</span>' + missing.map(s => chip(s)).join('') : '') +
      (part.length ? '<span>Thiếu:</span>' + part.map(s => chip(s, short(dt(s)) + ' · ' + fmtDur(totalOn(s)) + '/' + fmtDur(TARGET))).join('') : '');
    const state = sp.state === 'active' ? 'đang chạy' : sp.state === 'future' ? 'sắp tới' : 'đã kết thúc';
    return '<section class="sblock is-' + sp.state + '" data-sprint="' + sp.id + '">' +
      '<div class="sbar' + (sp.state === 'active' ? ' is-active' : '') + '" data-tip="' + esc(sp.name + ' · ' + full(first) + ' → ' + full(last) + ' · ' + state) + '">' +
        '<span class="sbar__name">' + sp.name + '</span>' +
        '<span class="sbar__dates">' + full(first) + ' → ' + full(last) + '</span>' +
        '<span class="sbar__state">' + state + '</span>' +
      '</div>' +
      '<p class="ssum">' + summary + '</p>' +
      (gaps ? '<p class="cal__gaps">' + gaps + '</p>' : '') +
      '<div class="cal__dow" aria-hidden="true"><span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span></div>' +
      '<div class="cal__grid">' + cells.join('') + '</div>' +
    '</section>';
  }
  const sprintAt = date => D.sprints.find(s => sprintProject(s) === defaultProject() && s.start <= date && date <= s.end);
  const PANEL_LIMIT = 4;   // số mục log hiện sẵn trong panel ngày; phần còn lại sau "Xem thêm"
  function renderDayPanel() {
    const s = S.cal.sel, st = dayState(s), x = dt(s), total = st.total;
    let big, state, cls = '', showBar = true;
    if (st.k === 'missing') { big = 'Chưa log'; state = 'Ngày làm việc này chưa được log.'; cls = 'is-missing'; showBar = false; }
    else if (st.k === 'future') { big = total ? fmtDur(total) : '—'; state = total ? 'Đã log trước cho ngày này.' : 'Chưa tới. Vẫn có thể log trước.'; }
    else if (st.k === 'off') { big = total ? fmtDur(total) : offName(s); state = (total ? offName(s) + ', đã log thêm ' + fmtDur(total) + '.' : 'Ngày nghỉ, không bắt buộc.'); showBar = false; }
    else if (st.k === 'logged') { big = fmtDur(total); state = (isOff(s) ? offName(s) + ', đã log thêm ' : 'Đã log đủ ') + fmtDur(total) + '.'; }
    else { big = fmtDur(total) + '<small>/ ' + fmtDur(TARGET) + '</small>'; state = s === D.today ? 'Hôm nay · còn ' + fmtDur(TARGET - total) + ' để đủ.' : 'Thiếu ' + fmtDur(TARGET - total) + ' để đủ ' + fmtDur(TARGET) + '.'; cls = 'is-part'; }
    // dòng sprint: ngày đang chọn nằm trong sprint nào của project mặc định
    const sp = sprintAt(s);
    let spLine = '';
    if (sp) {
      const wds = workingDays(sp.start, sp.end);
      const nth = wds.filter(d => d <= s).length;
      spLine = '<div class="daypanel__sprint">' + sp.name + ' · ngày làm việc thứ ' + nth + '/' + wds.length + ' · kết thúc ' + short(dt(sp.end)) + '</div>';
    }
    const act = (st.k === 'logged' || st.k === 'part') ? 'Log thêm cho ngày này' : 'Log cho ngày này';
    const nLogs = logsOn(s).length, isOpen = !!S.cal.open[s];
    const moreBtn = nLogs > PANEL_LIMIT && !isOpen
      ? '<button type="button" class="linkbtn daypanel__more" data-more="' + s + '">Xem thêm ' + (nLogs - PANEL_LIMIT) + ' mục' + icon('chevron-down') + '</button>'
      : (nLogs > PANEL_LIMIT ? '<button type="button" class="linkbtn daypanel__more" data-more="' + s + '">Thu gọn' + icon('chevron-down') + '</button>' : '');
    $('#dayPanel').className = 'daypanel ' + cls + (isOpen ? ' is-open' : '');
    $('#dayPanel').innerHTML = '<div class="daypanel__kicker">' + vnDate(x) + '</div><div class="daypanel__num">' + big + '</div><div class="daypanel__state">' + state + '</div>' + spLine +
      (showBar ? progress(total, 'bar--lg') : '') +
      (entryList(s, null, PANEL_LIMIT) || '<p class="daypanel__empty">Chưa có mục nào.</p>') +
      moreBtn +
      '<button type="button" class="ui-btn ui-btn--lg daypanel__act" data-log="' + s + '">' + act + '</button>';
  }
  // chọn ngày: chỉ đổi highlight + panel ngày, không dựng lại cả danh sách sprint (giữ vị trí cuộn)
  function selectCalDate(s) {
    S.cal.sel = s;
    $$('#calSprints .day.is-sel').forEach(b => { b.classList.remove('is-sel'); b.setAttribute('aria-pressed', 'false'); });
    const b = document.querySelector('#calSprints [data-date="' + s + '"]');
    if (b) { b.classList.add('is-sel'); b.setAttribute('aria-pressed', 'true'); }
    renderDayPanel();
  }
  $('#calToday').addEventListener('click', () => { S.cal.sel = D.today; renderCalendar(); selectCalDate(D.today); });
  $('#view-calendar').addEventListener('click', e => {
    const b = e.target.closest('[data-date], [data-log], [data-more], [data-editlog]');
    if (!b) return;
    if (b.dataset.editlog) { openEditLog(b.dataset.editlog); return; }
    if (b.dataset.more) { S.cal.open[b.dataset.more] = !S.cal.open[b.dataset.more]; renderDayPanel(); return; }
    if (b.dataset.log) { openQuickLog(b.dataset.log); return; }
    selectCalDate(b.dataset.date);
    const blk = b.closest('.sblock');
    if (blk && blk !== e.target.closest('.gapchip') && b.classList.contains('gapchip')) blk.scrollIntoView({ block: 'nearest' });
  });

  // ---------------------------------------------------------------- công việc
  // Một "mục" hiển thị trong màn Công việc: task hoặc sub-task, cùng một hình dạng
  function buildItems() {
    const T = S.tasks, q = norm(T.q.trim());
    const match = (key, summary) => !q || norm(key).includes(q) || norm(summary).includes(q);
    const sprOk = s => T.sprint === 'all' || String(s || 'none') === T.sprint;
    if (T.type === 'subtask') {
      return D.subtasks.map(s => {
        const p = issueByKey(s.parent) || {};
        return { key: s.key, summary: s.summary, status: statusOf(s), sprint: p.sprint || null, estimate: s.estimate || 0, parent: s.parent, isSub: true };
      }).filter(it => sprOk(it.sprint) && match(it.key, it.summary));
    }
    return D.issues.map(i => ({ key: i.key, summary: i.summary, status: i.status, sprint: i.sprint || null, estimate: i.estimate, parent: null, isSub: false }))
      .filter(it => sprOk(it.sprint) && match(it.key, it.summary));
  }
  const statusDot = i => '<span class="row__st" style="--st:' + statusColor(statusOf(i)) + '">' + statusName(statusOf(i)) + '</span>';
  const jiraLink = key => (D.mode === 'jira' && D.server) ? '<a class="linkbtn" href="' + esc(D.server) + '/browse/' + esc(key) + '" data-jira-link rel="noopener">Mở trong Jira' + icon('external-link') + '</a>' : '';
  const baseLogs = it => it.isSub ? logsOf(it.key) : treeLogs(it.key);     // sub-task: log của chính nó; task: gồm cả sub-task
  const sumLogs = ls => ls.reduce((t, w) => t + w.seconds, 0);
  function card(it, sel) {
    const t = totalOf(it.key), e = it.estimate * H, picked = S.tasks.picked.includes(it.key);
    const meta = e ? '<span class="bar"><i style="width:' + Math.min(100, t / e * 100) + '%"></i></span><span>' + fmtDur(t) + ' / ' + fmtDur(e) + '</span>' : '<span>' + fmtDur(t) + '</span>';
    return '<li class="carditem"><button type="button" class="card' + (it.key === sel ? ' is-sel' : '') + (it.status === 'done' ? ' is-done' : '') + '" data-key="' + it.key + '" aria-pressed="' + (it.key === sel) + '" draggable="true" data-tip="' + esc(it.summary) + ' — kéo sang cột khác để đổi trạng thái"><span class="card__key"><b class="key">' + it.key + '</b>' + (it.isSub ? '<span class="card__par">↑ ' + it.parent + '</span>' : '') + (it.status === 'done' ? icon('check') : '') + '</span><span class="card__title">' + esc(it.summary) + '</span><span class="card__meta">' + meta + '</span></button><input type="checkbox" class="card__chk" data-pick="' + it.key + '"' + (picked ? ' checked' : '') + ' aria-label="Chọn ' + it.key + '"></li>';
  }
  function row(it, right, sel) {
    return '<li><button type="button" class="row' + (it.key === sel ? ' is-sel' : '') + '" data-key="' + it.key + '" aria-pressed="' + (it.key === sel) + '" data-tip="' + esc(it.summary) + '"><b class="key">' + it.key + '</b><span class="row__title">' + esc(it.summary) + (it.isSub ? '<span class="row__par">' + it.parent + '</span>' : '') + '</span>' + statusDot(it) + '<b class="row__h">' + right + '</b></button></li>';
  }
  function renderTasks() {
    const T = S.tasks;
    $$('.seg [data-mode]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.mode === T.mode)));
    $$('#typeSeg [data-type]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.type === T.type)));
    if (![...$('#sprintSel').options].some(o => o.value === T.sprint)) T.sprint = 'all';
    $('#sprintSel').value = T.sprint;
    const list = buildItems();
    if (!list.find(i => i.key === T.sel)) T.sel = list.length ? list[0].key : null;
    T.picked = T.picked.filter(k => list.some(i => i.key === k));
    const bySt = {};
    list.forEach(i => { bySt[i.status] = (bySt[i.status] || 0) + 1; });
    $('#taskCount').innerHTML = '<b>' + list.length + '</b> ' + (T.type === 'subtask' ? 'sub-task' : 'task') + D.statuses.filter(s => bySt[s.id]).map(s => ' · ' + bySt[s.id] + ' ' + s.name.toLowerCase()).join('');
    const main = $('#tasksMain');
    if (T.mode === 'status') {
      const bulk = T.picked.length
        ? '<div class="bulk"><span>Đã chọn <b>' + T.picked.length + '</b> mục</span><span class="bulk__lbl">Chuyển sang:</span>' + D.statuses.map(s => '<button type="button" class="chip" data-bulk="' + s.id + '"><i class="st-dot" style="--st:' + statusColor(s.id) + '"></i>' + s.name + '</button>').join('') + '<button type="button" class="linkbtn bulk__clear" data-bulk-clear>Bỏ chọn</button></div>'
        : '';
      main.innerHTML = bulk + '<div class="board">' + D.statuses.map(s => {
        const cards = list.filter(i => i.status === s.id), keys = cards.map(c => c.key);
        const all = keys.length && keys.every(k => T.picked.includes(k));
        const col = statusColor(s.id);
        return '<section class="col" data-st="' + s.id + '" style="--st:' + col + '"><div class="col__head"><h2><i class="st-dot"></i>' + s.name + '</h2><span class="col__right"><span class="col__n">' + cards.length + '</span><input type="checkbox" class="col__chk" data-pickcol="' + s.id + '"' + (all ? ' checked' : '') + (cards.length ? '' : ' disabled') + ' aria-label="Chọn tất cả ' + s.name + '"></span></div><ul class="col__cards">' + (cards.length ? cards.map(i => card(i, T.sel)).join('') : '<li class="col__empty">Trống</li>') + '</ul></section>';
      }).join('') + '</div>';
      $$('[data-pickcol]', main).forEach(cb => {
        const keys = list.filter(i => i.status === cb.dataset.pickcol).map(i => i.key);
        cb.indeterminate = keys.some(k => T.picked.includes(k)) && !keys.every(k => T.picked.includes(k));
      });
    } else if (T.mode === 'day') {
      const hit = (it, w) => it.isSub ? w.issue === it.key : (w.issue === it.key || parentKeyOf(w.issue) === it.key);
      const dates = Array.from(new Set(D.worklogs.filter(w => list.some(it => hit(it, w))).map(w => w.date))).sort().reverse().slice(0, 10);
      main.innerHTML = dates.length ? '<div class="dlist">' + dates.map(dte => {
        const x = dt(dte), items = list.filter(it => baseLogs(it).some(w => w.date === dte));
        const hours = it => sumLogs(baseLogs(it).filter(w => w.date === dte));
        const head = dte === D.today ? 'Hôm nay<span>' + DAY[x.getDay()] + ' ' + short(x) + '</span>' : dte === YESTERDAY ? 'Hôm qua<span>' + DAY[x.getDay()] + ' ' + short(x) + '</span>' : DAY[x.getDay()] + ' ' + short(x);
        return '<section class="dgroup"><div class="dgroup__head"><h2>' + head + '</h2><b>' + fmtDur(items.reduce((t, i) => t + hours(i), 0)) + '</b></div><ul class="rows">' + items.map(i => row(i, fmtDur(hours(i)), T.sel)).join('') + '</ul></section>';
      }).join('') + '</div>' : '<p class="rows__empty">Không có log nào khớp.</p>';
    } else {
      const sp = T.sprint === 'all' ? D.sprints.find(s => s.state === 'active') : D.sprints.find(s => String(s.id) === T.sprint) || null;
      const items = list.filter(i => (sp ? i.sprint === sp.id : String(i.sprint || 'none') === T.sprint));
      // giờ log tính trong phạm vi sprint; mục chưa vào sprint thì tính toàn bộ
      const inSprint = it => sp ? sumLogs(baseLogs(it).filter(w => w.date >= sp.start && w.date <= sp.end)) : sumLogs(baseLogs(it));
      const est = items.reduce((t, i) => t + i.estimate * H, 0), logged = items.reduce((t, i) => t + inSprint(i), 0);
      const title = sp ? sp.name : 'Chưa vào sprint';
      const span = sp ? full(dt(sp.start)) + ' → ' + full(dt(sp.end)) + (sp.state === 'active' ? ' · còn ' + workingDays(iso(addDays(dt(D.today), 1)), sp.end).length + ' ngày làm việc' : ' · đã kết thúc') : '';
      main.innerHTML = '<div class="sprint"><div class="sprint__head"><div class="sprint__title"><h2>' + title + '</h2><span>' + span + '</span></div><div class="sprint__nums"><span>Đã log <b>' + fmtDur(logged) + '</b></span><span>Ước tính <b>' + fmtDur(est) + '</b></span><span>Còn <b>' + fmtDur(Math.max(0, est - logged)) + '</b></span></div>' + progress(logged, 'bar--lg') + '</div>' +
        (items.length ? '<ul class="rows">' + items.map(i => row(i, fmtDur(inSprint(i)) + (i.estimate ? ' / ' + fmtDur(i.estimate * H) : ''), T.sel)).join('') + '</ul>' : '<p class="rows__empty">Không có ' + (T.type === 'subtask' ? 'sub-task' : 'task') + ' nào trong phạm vi này.</p>') + '</div>';
    }
    renderDetail();
  }
  function historyHtml(logs, emptyText) {
    if (!logs.length) return '<p class="daypanel__empty">' + emptyText + '</p>';
    return '<ul class="entries">' + logs.slice(0, 6).map(w => '<li class="entry hrow" data-editlog="' + w.id + '" data-tip="Bấm để sửa hoặc xoá log này"><span class="entry__time">' + short(dt(w.date)) + '</span><span class="entry__time">' + w.started + '</span><span class="entry__title" data-tip="' + esc(w.comment || '') + '">' + (w.comment ? esc(w.comment) : '') + '</span><b class="entry__h">' + fmtDur(w.seconds) + '</b></li>').join('') + (logs.length > 6 ? '<li class="entry hrow"><span class="entry__time"></span><span class="entry__time"></span><span class="entry__title">… và ' + (logs.length - 6) + ' mục khác</span><b class="entry__h"></b></li>' : '') + '</ul>';
  }
  function renderDetail() {
    const el = $('#detail'), key = S.tasks.sel;
    const i = issueByKey(key), sub = subByKey(key);
    if (!i && !sub) {
      el.innerHTML = '<p class="detail__empty">Không có ' + (S.tasks.type === 'subtask' ? 'sub-task' : 'task') + ' nào khớp với bộ lọc.</p>';
      return;
    }
    if (sub) { renderSubDetail(el, sub); return; }
    const t = totalOf(i.key), e = i.estimate * H, left = e - t, sp = sprintOf(i), logs = logsOf(i.key);
    // sub-task của task này: mỗi dòng có nút Log work mở popup tại chỗ
    const subs = subsOf(i.key);
    const subRows = subs.map(s => '<li class="subrow"><b class="key">' + s.key + '</b><span class="subrow__title" data-tip="' + esc(s.summary) + '">' + esc(s.summary) + '</span><b class="row__h">' + fmtDur(totalOf(s.key)) + (s.estimate ? ' / ' + fmtDur(s.estimate * H) : '') + '</b><button type="button" class="ui-btn ui-btn--sm" data-logwork="' + s.key + '" aria-label="Log work cho ' + s.key + '">Log work</button></li>').join('');
    const subsBlock = '<div class="detail__subs"><h3>Sub-task' + (subs.length ? ' (' + subs.length + ')' : '') + '</h3>' +
      (subs.length ? '<ul class="rows">' + subRows + '</ul>' : '<p class="daypanel__empty">Chưa có sub-task. Ghi chú tạm sẽ gán thành sub-task ở mục Ghi chú tạm.</p>') + '</div>';
    el.innerHTML = '<div class="detail__top"><b class="key">' + i.key + '</b>' + jiraLink(i.key) + '</div>' +
      '<h2 class="detail__title">' + esc(i.summary) + '</h2>' +
      '<div class="detail__meta">' + statusDot(i) + '<span>' + (sp ? sp.name : 'Chưa vào sprint') + '</span><span>Giao cho bạn</span></div>' +
      '<div class="detail__facts"><div class="fact"><span>Ước tính</span><b>' + fmtDur(e) + '</b></div><div class="fact"><span>Đã log (gồm sub-task)</span><b>' + fmtDur(t) + '</b></div><div class="fact"><span>Còn lại</span><b class="' + (left < 0 ? 'is-over' : '') + '">' + (left < 0 ? 'vượt ' + fmtDur(-left) : fmtDur(left)) + '</b></div></div>' +
      '<div class="bar"><i style="width:' + Math.min(100, t / e * 100) + '%"></i></div>' +
      subsBlock +
      '<div class="detail__logs"><h3>Log trực tiếp</h3>' + historyHtml(logs, 'Chưa có log trực tiếp trên task này.') + '</div>' +
      '<div class="detail__act"><button type="button" class="ui-btn ui-btn--lg" data-new-sub="' + i.key + '">' + icon('plus') + 'Tạo sub-task</button></div>';
  }
  function renderSubDetail(el, sub) {
    const p = issueByKey(sub.parent) || {}, sp = sprintOf(p), t = totalOf(sub.key), e = (sub.estimate || 0) * H, left = e - t, logs = logsOf(sub.key);
    const facts = '<div class="detail__facts"><div class="fact"><span>Ước tính</span><b>' + (e ? fmtDur(e) : '—') + '</b></div><div class="fact"><span>Đã log</span><b>' + fmtDur(t) + '</b></div><div class="fact"><span>Còn lại</span><b class="' + (e && left < 0 ? 'is-over' : '') + '">' + (e ? (left < 0 ? 'vượt ' + fmtDur(-left) : fmtDur(left)) : '—') + '</b></div></div>';
    el.innerHTML = '<div class="detail__top"><b class="key">' + sub.key + '</b>' + jiraLink(sub.key) + '</div>' +
      '<h2 class="detail__title">' + esc(sub.summary) + '</h2>' +
      '<div class="detail__meta">' + statusDot(sub) + '<span>' + (sp ? sp.name : 'Chưa vào sprint') + '</span></div>' +
      '<div class="detail__parent"><span>Thuộc task cha</span><b class="key">' + sub.parent + '</b><span>' + esc(p.summary || '') + '</span></div>' +
      facts + (e ? '<div class="bar"><i style="width:' + Math.min(100, t / e * 100) + '%"></i></div>' : '') +
      '<div class="detail__logs"><h3>Lịch sử log</h3>' + historyHtml(logs, 'Chưa có log cho sub-task này.') + '</div>' +
      '<div class="detail__act"><button type="button" class="ui-btn ui-btn--lg" data-logwork="' + sub.key + '">Log work cho sub-task này</button></div>';
  }
  $$('.seg [data-mode]').forEach(b => b.addEventListener('click', () => { S.tasks.mode = b.dataset.mode; renderTasks(); }));
  $$('#typeSeg [data-type]').forEach(b => b.addEventListener('click', () => {
    if (S.tasks.type === b.dataset.type) return;
    S.tasks.type = b.dataset.type;
    S.tasks.sel = null;   // trình duyệt chọn mục đầu tiên của danh sách mới
    renderTasks();
  }));
  function fillSprintSelect(sel) {
    sel.innerHTML = '<option value="all">Tất cả sprint</option>' + D.projects.map(p => {
      const ss = D.sprints.filter(s => sprintProject(s) === p.key);
      return ss.length ? '<optgroup label="' + esc(p.name) + '">' + ss.map(x => '<option value="' + x.id + '">' + x.name + (x.state === 'active' ? ' (đang chạy)' : '') + '</option>').join('') + '</optgroup>' : '';
    }).join('') + '<option value="none">Chưa vào sprint</option>';
  }
  $('#sprintSel').addEventListener('change', () => { S.tasks.sprint = $('#sprintSel').value; renderTasks(); });
  $('#taskSearch').addEventListener('input', () => { S.tasks.q = $('#taskSearch').value; renderTasks(); });
  // đổi trạng thái cho một hay nhiều mục (sub-task đổi theo task cha), có hoàn tác
  let statusBusy = false;
  async function applyStatus(keys, st) {
    if (statusBusy || !D) return;
    statusBusy = true;
    try {
      const res = await invoke('cmd_set_status', { keys: keys, status: st });
      applyData(res.data);
      const changed = res.changed || [], errors = res.errors || [];
      if (!changed.length) {
        S.tasks.picked = [];
        renderTasks();
        if (errors.length) showToast('Không chuyển được trạng thái: ' + errors[0]);
        return;
      }
      S.tasks.picked = [];
      renderTasks();
      const what = changed.length === 1 ? changed[0].key : changed.length + ' mục';
      const items = changed.map(c => ({ key: c.key, from: c.from }));
      showToast('Đã chuyển ' + what + ' sang ' + statusName(st) + (errors.length ? ' (' + errors.length + ' lỗi)' : ''), async () => {
        try {
          const r = await invoke('cmd_restore_status', { items: items });
          applyData(r.data); renderTasks();
          if (r.errors && r.errors.length) showToast('Hoàn tác chưa trọn vẹn: ' + r.errors[0]);
        } catch (ex) { showToast('Không hoàn tác được: ' + errMsg(ex)); }
      });
    } catch (ex) {
      showToast('Không chuyển được trạng thái: ' + errMsg(ex));
    } finally { statusBusy = false; }
  }
  const tasksMain = $('#tasksMain');
  $('#view-tasks').addEventListener('click', e => {
    if (e.target.matches('input[type="checkbox"]')) return;
    const b = e.target.closest('[data-key], [data-logwork], [data-new-sub], [data-bulk], [data-bulk-clear], [data-editlog]');
    if (!b) return;
    if (b.dataset.logwork) { openLogWork(b.dataset.logwork); return; }
    if (b.dataset.newSub) { openNewSub(b.dataset.newSub); return; }
    if (b.dataset.bulk) { applyStatus(S.tasks.picked.slice(), b.dataset.bulk); return; }
    if (b.dataset.bulkClear !== undefined) { S.tasks.picked = []; renderTasks(); return; }
    if (b.dataset.editlog) { openEditLog(b.dataset.editlog); return; }
    S.tasks.sel = b.dataset.key; renderTasks();
  });
  $('#view-tasks').addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.pickcol) {
      const keys = buildItems().filter(i => i.status === t.dataset.pickcol).map(i => i.key);
      if (t.checked) keys.forEach(k => { if (!S.tasks.picked.includes(k)) S.tasks.picked.push(k); });
      else S.tasks.picked = S.tasks.picked.filter(k => !keys.includes(k));
      renderTasks();
    } else if (t.dataset.pick) {
      const k = t.dataset.pick;
      if (t.checked) { if (!S.tasks.picked.includes(k)) S.tasks.picked.push(k); }
      else S.tasks.picked = S.tasks.picked.filter(x => x !== k);
      renderTasks();
    }
  });
  // kéo thẻ sang cột trạng thái khác
  tasksMain.addEventListener('dragstart', e => {
    const c = e.target.closest('.card'); if (!c) return;
    S.drag = c.dataset.key;
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', c.dataset.key); } catch (_) {}
    c.classList.add('is-dragging');
  });
  tasksMain.addEventListener('dragend', () => { S.drag = null; $$('.col.is-over', tasksMain).forEach(c => c.classList.remove('is-over')); });
  tasksMain.addEventListener('dragover', e => {
    if (!S.drag) return;
    const col = e.target.closest('.col'); if (!col) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    $$('.col.is-over', tasksMain).forEach(c => { if (c !== col) c.classList.remove('is-over'); });
    col.classList.add('is-over');
  });
  tasksMain.addEventListener('dragleave', e => { const col = e.target.closest('.col'); if (col && !col.contains(e.relatedTarget)) col.classList.remove('is-over'); });
  tasksMain.addEventListener('drop', e => {
    if (!S.drag) return;
    const col = e.target.closest('.col'); if (!col) return;
    e.preventDefault();
    const key = S.drag; S.drag = null;
    $$('.col.is-over', tasksMain).forEach(c => c.classList.remove('is-over'));
    applyStatus([key], col.dataset.st);
  });

  // ---------------------------------------------------------------- ghi chú tạm
  function renderNotes() {
    const list = D.notes.slice().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    $('#notesCount').textContent = D.notes.length;
    $('#notesMeta').textContent = list.length ? list.length + ' ghi chú chưa gán sub-task' : '';
    $('#notesList').innerHTML = list.length ? list.map(n => {
      const sp = n.sprint ? sprintById(n.sprint) : null;
      const chips = (n.prefix ? '<span class="chip chip--tag">' + esc(n.prefix) + ':</span>' : '') +
        (n.seconds ? '<span class="chip chip--tag">' + fmtDur(n.seconds) + '</span>' : '') +
        (sp ? '<span class="chip chip--tag">' + sp.name + '</span>' : '');
      return '<li class="nrow"><span class="nrow__time">' + short(dt(n.date)) + ' · ' + n.time + '</span><div class="nrow__body"><p>' + esc(n.text) + '</p><span class="nrow__chips">' + chips + '</span></div><span class="nrow__act"><button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" data-assign="' + n.id + '">Gán sub-task</button><button type="button" class="field__action" data-del="' + n.id + '" aria-label="Xoá ghi chú">' + icon('x') + '</button></span></li>';
    }).join('') : '<li class="daypanel__empty">Không còn ghi chú tạm. Nhắc log sẽ thêm ghi chú mới vào đây.</li>';
  }
  $('#view-notes').addEventListener('click', e => {
    const a = e.target.closest('[data-assign]');
    const d = e.target.closest('[data-del]');
    if (a) { openAssign(a.dataset.assign); return; }
    if (d) {
      const n = D.notes.find(x => x.id === d.dataset.del);
      if (!n) return;
      (async () => {
        try {
          const res = await invoke('cmd_delete_note', { id: n.id });
          applyData(res.data); renderNotes();
          showToast('Đã xoá ghi chú', async () => {
            try { const r = await invoke('cmd_restore_note', { note: n }); applyData(r.data); renderNotes(); }
            catch (ex) { showToast('Không hoàn tác được: ' + errMsg(ex)); }
          });
        } catch (ex) { showToast('Không xoá được ghi chú: ' + errMsg(ex)); }
      })();
    }
  });

  // gán ghi chú vào sub-task
  function openAssign(id) {
    const n = D.notes.find(x => x.id === id);
    if (!n) return;
    $('#assignParent').innerHTML = D.projects.map(p => {
      const its = D.issues.filter(i => projectOf(i.key) === p.key);
      return its.length ? '<optgroup label="' + esc(p.name) + '">' + its.map(i => '<option value="' + i.key + '">' + i.key + ' · ' + esc(i.summary) + '</option>').join('') + '</optgroup>' : '';
    }).join('');
    // mặc định: task đang làm trong sprint đang chạy của project mặc định
    const act = D.sprints.find(s => sprintProject(s) === defaultProject() && s.state === 'active');
    const pref = D.issues.find(i => act && i.sprint === act.id && i.status === 'doing') || D.issues.find(i => projectOf(i.key) === defaultProject()) || D.issues[0];
    $('#assignParent').value = pref.key;
    const defPre = n.prefix || D.settings.defaultPrefix || '';
    $('#assignPrefix').innerHTML = '<option value="">không dùng</option>' + D.settings.prefixes.map(p => '<option value="' + p + '"' + (p === defPre ? ' selected' : '') + '>' + p + ':</option>').join('');
    $('#assignNoteText').textContent = n.text;
    $('#assignNoteMeta').textContent = short(dt(n.date)) + ' · ' + n.time;
    $('#assignName').value = withPrefix(defPre, n.text);
    S.assign = { note: n, seconds: n.seconds || 1800, log: true, edited: false };
    updateAssignUi();
    $('#assign').hidden = false;
    $('#assignParent').focus();
  }
  function updateAssignUi() {
    const A = S.assign;
    if (!A) return;
    $('#assignLogSwitch').setAttribute('aria-pressed', String(A.log));
    $('#assignTimeChips').hidden = !A.log;
    $$('#assignTimeChips .chip').forEach(c => c.classList.toggle('is-on', +c.dataset.assignTime === A.seconds));
    $('#assignGo').textContent = A.log ? 'Tạo sub-task & log' : 'Tạo sub-task';
  }
  async function doAssign() {
    const A = S.assign;
    if (!A || statusBusy) return;
    const parent = $('#assignParent').value;
    const pre = $('#assignPrefix').value;
    const name = $('#assignName').value.trim() || A.note.text;
    statusBusy = true;
    const btn = $('#assignGo'); const prevLabel = btn.textContent; btn.disabled = true; btn.textContent = 'Đang tạo…';
    try {
      const res = await invoke('cmd_assign_note', { noteId: A.note.id, parent, prefix: pre, name, log: A.log, seconds: A.seconds });
      applyData(res.data);
      closeModals();
      refreshCurrent();
      const subKey = res.newSubKey, wid = res.worklogId, note = A.note;
      showToast('Đã tạo ' + subKey + (wid ? ' · log ' + fmtDur(A.seconds) : ''), async () => {
        try {
          if (subKey) { const r1 = await invoke('cmd_delete_subtask', { key: subKey }); applyData(r1.data); }
          const r2 = await invoke('cmd_restore_note', { note: note }); applyData(r2.data);
          refreshCurrent();
        } catch (ex) { showToast('Không hoàn tác được: ' + errMsg(ex)); }
      });
    } catch (ex) {
      showToast('Không tạo được sub-task: ' + errMsg(ex));
    } finally { statusBusy = false; btn.disabled = false; btn.textContent = prevLabel; }
  }

  // ---------------------------------------------------------------- modal: tạo sub-task / log work
  const nextSubKey = parent => parent + '-' + (D.subtasks.filter(s => s.parent === parent).reduce((m, s) => Math.max(m, parseInt(s.key.split('-').pop(), 10) || 0), 0) + 1);

  function openNewSub(parentKey) {
    const p = issueByKey(parentKey);
    if (!p) return;
    $('#newsubParent').textContent = p.key;
    $('#newsubParentText').textContent = p.summary;
    $('#newsubPrefix').innerHTML = '<option value="">không dùng</option>' + D.settings.prefixes.map(x => '<option value="' + x + '">' + x + ':</option>').join('');
    $('#newsubPrefix').value = D.settings.prefixes.includes(D.settings.defaultPrefix) ? D.settings.defaultPrefix : '';
    $('#newsubName').value = '';
    $('#newsubEst').value = '';
    $('#newsubName').closest('.field__box').classList.remove('is-invalid');
    $('#newsubEst').closest('.field__box').classList.remove('is-invalid');
    $('#newsubError').hidden = true;
    S.newsub = { parent: parentKey };
    $('#newsub').hidden = false;
    $('#newsubName').focus();
  }
  async function doNewSub() {
    const N = S.newsub;
    if (!N || statusBusy) return;
    const err = $('#newsubError'), nameBox = $('#newsubName').closest('.field__box'), estBox = $('#newsubEst').closest('.field__box');
    const name = $('#newsubName').value.trim(), estRaw = $('#newsubEst').value.trim();
    nameBox.classList.toggle('is-invalid', !name);
    let estSec = 0;
    if (estRaw) { estSec = parseDur(estRaw); estBox.classList.toggle('is-invalid', estSec === null); } else estBox.classList.remove('is-invalid');
    if (!name) { err.hidden = false; err.textContent = 'Chưa có tên sub-task.'; $('#newsubName').focus(); return; }
    if (estRaw && estSec === null) { err.hidden = false; err.textContent = 'Ước tính chưa đúng. Nhập kiểu 2h, 1h30 hoặc 90p.'; $('#newsubEst').focus(); return; }
    err.hidden = true;
    const pre = $('#newsubPrefix').value;
    const summary = withPrefix(pre, name);
    const parent = N.parent;
    statusBusy = true;
    const btn = $('#newsubGo'); btn.disabled = true;
    try {
      const res = await invoke('cmd_create_subtask', { parent, summary, estimateSeconds: estSec || 0 });
      applyData(res.data);
      closeModals();
      if (S.tasks.type === 'task') S.tasks.sel = parent;   // panel bên phải hiện task cha với sub-task mới
      refreshCurrent();
      const key = res.newSubKey;
      showToast('Đã tạo ' + key, async () => {
        try { const r = await invoke('cmd_delete_subtask', { key }); applyData(r.data); refreshCurrent(); }
        catch (ex) { showToast('Không hoàn tác được: ' + errMsg(ex)); }
      });
    } catch (ex) {
      err.hidden = false; err.textContent = errMsg(ex);
    } finally { statusBusy = false; btn.disabled = false; }
  }

  function openLogWork(key) {
    const it = anyByKey(key);
    if (!it) return;
    S.logwork = { mode: 'new', issue: key, seconds: 1800, date: D.today };
    $('#lwKicker').textContent = 'Log work';
    $('#lwKey').textContent = key;
    $('#logworkTitle').textContent = it.summary;
    $('#lwTime').value = '30p';
    $('#lwTime').closest('.field__box').classList.remove('is-invalid');
    $('#lwComment').value = '';
    $('#lwError').hidden = true;
    $('#lwGo').textContent = 'Log work';
    $('#lwDelete').hidden = true;
    syncLw();
    $('#logwork').hidden = false;
    $('#lwTime').focus();
    $('#lwTime').select();
  }
  // mở một worklog đã có để xem đầy đủ, sửa hoặc xoá
  function openEditLog(id) {
    const w = D.worklogs.find(x => x.id === id);
    if (!w) return;
    const it = anyByKey(w.issue);
    S.logwork = { mode: 'edit', id: w.id, issue: w.issue, seconds: w.seconds, date: w.date, started: w.started, comment: w.comment || '' };
    $('#lwKicker').textContent = 'Sửa log work';
    $('#lwKey').textContent = w.issue;
    $('#logworkTitle').textContent = it ? it.summary : w.issue;
    $('#lwTime').value = fmtDur(w.seconds);
    $('#lwTime').closest('.field__box').classList.remove('is-invalid');
    $('#lwComment').value = w.comment || '';
    $('#lwError').hidden = true;
    $('#lwGo').textContent = 'Lưu thay đổi';
    $('#lwDelete').hidden = false;
    syncLw();
    $('#logwork').hidden = false;
    $('#lwComment').focus();
  }
  function afterLogChange() { refreshCurrent(); }
  async function deleteLog(id) {
    const w = D.worklogs.find(x => x.id === id);
    if (!w || statusBusy) return;
    statusBusy = true;
    try {
      const res = await invoke('cmd_delete_log', { id });
      applyData(res.data);
      afterLogChange();
      showToast('Đã xoá log ' + fmtDur(w.seconds) + ' của ' + w.issue, async () => {
        try {
          let r;
          if (D.mode === 'demo') r = await invoke('cmd_restore_log', { worklog: w });
          else r = await invoke('cmd_add_log', { issue: w.issue, date: w.date, started: w.started, seconds: w.seconds, comment: w.comment || '' });
          applyData(r.data); afterLogChange();
        } catch (ex) { showToast('Không hoàn tác được: ' + errMsg(ex)); }
      });
    } catch (ex) {
      showToast('Không xoá được log: ' + errMsg(ex));
    } finally { statusBusy = false; }
  }
  function syncLw() {
    const L = S.logwork;
    if (!L) return;
    $$('#lwChips .chip').forEach(c => c.classList.toggle('is-on', +c.dataset.lwTime === L.seconds));
    $('#lwDateBtn').textContent = dateBtnLabel(L.date);
  }
  async function doLogWork() {
    const L = S.logwork;
    if (!L || statusBusy) return;
    const raw = $('#lwTime').value.trim(), err = $('#lwError'), box = $('#lwTime').closest('.field__box');
    const sec = raw ? parseDur(raw) : L.seconds;
    if (sec === null) { err.hidden = false; err.textContent = 'Chưa hiểu thời gian này. Nhập kiểu 1h30, 90p hoặc 30p.'; box.classList.add('is-invalid'); $('#lwTime').focus(); return; }
    err.hidden = true;
    const comment = $('#lwComment').value.trim();
    statusBusy = true;
    const btn = $('#lwGo'); btn.disabled = true;
    try {
      if (L.mode === 'edit') {
        const w = D.worklogs.find(x => x.id === L.id);
        if (!w) { closeModals(); return; }
        const prev = { date: w.date, started: w.started, seconds: w.seconds, comment: w.comment || '' };
        const issue = w.issue;
        const res = await invoke('cmd_update_log', { id: L.id, date: L.date, started: prev.started, seconds: sec, comment });
        applyData(res.data);
        closeModals(); afterLogChange();
        showToast('Đã sửa log của ' + issue, async () => {
          try {
            const r = await invoke('cmd_update_log', { id: L.id, date: prev.date, started: prev.started, seconds: prev.seconds, comment: prev.comment });
            applyData(r.data); afterLogChange();
          } catch (ex) { showToast('Không hoàn tác được: ' + errMsg(ex)); }
        });
        return;
      }
      const issue = L.issue, date = L.date;
      const res = await invoke('cmd_add_log', { issue, date, started: hhmm(new Date()), seconds: sec, comment });
      applyData(res.data);
      closeModals();
      afterLogChange();
      const wid = res.worklogId;
      showToast('Đã log ' + fmtDur(sec) + ' cho ' + issue + (date === D.today ? '' : ' · ' + short(dt(date))), async () => {
        try { const r = await invoke('cmd_delete_log', { id: wid }); applyData(r.data); afterLogChange(); }
        catch (ex) { showToast('Không hoàn tác được: ' + errMsg(ex)); }
      });
    } catch (ex) {
      err.hidden = false; err.textContent = errMsg(ex);
    } finally { statusBusy = false; btn.disabled = false; }
  }
  $('#newsub').addEventListener('click', e => {
    if (e.target.id === 'newsub') { closeModals(); return; }
    if (e.target.closest('#newsubGo')) doNewSub();
    else if (e.target.closest('#newsubCancel')) closeModals();
  });
  $('#newsub').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); doNewSub(); } });
  $('#newsubName').addEventListener('input', () => { $('#newsubName').closest('.field__box').classList.remove('is-invalid'); });
  $('#newsubEst').addEventListener('input', () => { $('#newsubEst').closest('.field__box').classList.remove('is-invalid'); });
  $('#logwork').addEventListener('click', e => {
    if (e.target.id === 'logwork') { closeModals(); return; }
    const tc = e.target.closest('[data-lw-time]');
    if (tc) { S.logwork.seconds = +tc.dataset.lwTime; $('#lwTime').value = fmtDur(S.logwork.seconds); $('#lwTime').closest('.field__box').classList.remove('is-invalid'); syncLw(); return; }
    if (e.target.closest('#lwDateBtn')) {
      if (S.logwork) openDatePicker($('#lwDateBtn'), S.logwork.date, v => { if (S.logwork) { S.logwork.date = v; syncLw(); } });
      return;
    }
    if (e.target.closest('#lwDelete')) { const L = S.logwork; if (L && L.mode === 'edit') { const id = L.id; closeModals(); deleteLog(id); } return; }
    if (e.target.closest('#lwGo')) doLogWork();
    else if (e.target.closest('#lwCancel')) closeModals();
  });
  $('#lwTime').addEventListener('input', () => {
    if (!S.logwork) return;
    const sec = parseDur($('#lwTime').value.trim());
    $('#lwTime').closest('.field__box').classList.toggle('is-invalid', $('#lwTime').value.trim() && sec === null);
    $('#lwError').hidden = true;
    if (sec) { S.logwork.seconds = sec; syncLw(); }
  });
  $('#lwTime').addEventListener('blur', () => { if (!S.logwork) return; const sec = parseDur($('#lwTime').value.trim()); if (sec) { $('#lwTime').value = fmtDur(sec); S.logwork.seconds = sec; syncLw(); } });
  $('#logwork').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); doLogWork(); } });

  // ---------------------------------------------------------------- modal nhắc log
  const REMIND_TIMES = [['none', 'Không ghi'], ['900', '15p'], ['1800', '30p'], ['3600', '1h']];
  function openReminder(demo) {
    const R = D.settings.reminder, sp = sprintLatest(defaultProject());
    S.remind = { seconds: null, prefix: '', demo: !!demo };
    const style = R.style || 'center';
    $('#remind').className = 'modal' + (style === 'center' ? '' : ' rem--' + style);
    $('#remindTime').textContent = demo ? 'thử nghiệm' : hhmm(new Date());
    $('#remindSprint').textContent = sp ? sp.name : 'không có sprint';
    $('#remindProject').textContent = defaultProject();
    $('#remindText').value = '';
    renderRemindChips();
    $('#remind').hidden = false;
    $('#remindText').focus();
  }
  function renderRemindChips() {
    const R = D.settings;
    $('#remindPrefixes').innerHTML = R.prefixes.length
      ? R.prefixes.map(p => '<button type="button" class="chip' + (S.remind.prefix === p ? ' is-on' : '') + '" data-remind-prefix="' + p + '">' + p + ':</button>').join('')
      : '<span class="hint">Chưa có tiền tố nào — thêm ở Cài đặt.</span>';
    $('#remindTimes').innerHTML = REMIND_TIMES.map(([v, l]) => '<button type="button" class="chip' + ((S.remind.seconds || null) === (+v || null) ? ' is-on' : '') + '" data-remind-time="' + v + '">' + l + '</button>').join('');
  }
  // "dev: sửa cron" → { prefix:'dev', body:'sửa cron' } khi "dev" là tiền tố đã cấu hình
  function splitPrefix(text) {
    const m = text.match(/^([\p{L}][\p{L}\w-]*)\s*:\s*(.+)$/u);
    if (m) {
      const found = D.settings.prefixes.find(p => p.toLowerCase() === m[1].toLowerCase());
      if (found) return { prefix: found, body: m[2].trim() };   // trả lại đúng chữ đã đặt (Dev, QA…)
    }
    return { prefix: '', body: text };
  }
  async function saveReminder() {
    const raw = $('#remindText').value.trim();
    if (!raw) { $('#remindText').focus(); return; }
    if (statusBusy) return;
    const sp = sprintLatest(defaultProject());
    const auto = splitPrefix(raw);
    // chip tiền tố được chọn thắng; không chọn thì tự nhận từ nội dung gõ; không có nữa thì lấy tiền tố mặc định
    const prefix = S.remind.prefix || auto.prefix || D.settings.defaultPrefix || '';
    let body = raw;
    if (auto.prefix && auto.prefix === prefix) body = auto.body;
    else if (prefix && raw.toLowerCase().startsWith(prefix.toLowerCase() + ':')) body = raw.slice(prefix.length + 1).trim();
    statusBusy = true;
    try {
      const res = await invoke('cmd_save_note', { text: body, prefix: prefix, sprint: sp ? sp.id : null, seconds: S.remind.seconds });
      applyData(res.data);
      closeModals();
      if (S.screen === 'notes') renderNotes();
      const nid = res.id;
      showToast('Đã lưu ghi chú tạm' + (prefix ? ' (' + prefix + ')' : ''), async () => {
        try { const r = await invoke('cmd_delete_note', { id: nid }); applyData(r.data); if (S.screen === 'notes') renderNotes(); }
        catch (ex) { showToast('Không hoàn tác được: ' + errMsg(ex)); }
      }, { label: 'Xem', fn: () => show('notes') });
    } catch (ex) {
      $('#remindText').focus();
      showToast('Không lưu được ghi chú: ' + errMsg(ex));
    } finally { statusBusy = false; }
  }
  $('#remind').addEventListener('click', e => {
    if (e.target.id === 'remind') { closeModals(); return; }
    const pc = e.target.closest('[data-remind-prefix]');
    if (pc) { const p = pc.dataset.remindPrefix; S.remind.prefix = S.remind.prefix === p ? '' : p; renderRemindChips(); return; }
    const tc = e.target.closest('[data-remind-time]');
    if (tc) { S.remind.seconds = tc.dataset.remindTime === 'none' ? null : +tc.dataset.remindTime; renderRemindChips(); return; }
    if (e.target.closest('#remindSave')) saveReminder();
    else if (e.target.closest('#remindLater')) closeModals();
    else if (e.target.closest('[data-goset]')) { closeModals(); show('settings'); }
  });

  // ---------------------------------------------------------------- cài đặt
  function renderSettings() {
    const St = D.settings, R = St.reminder, sp = sprintLatest(defaultProject());
    $('#setProj').innerHTML = D.projects.map(p => '<option value="' + p.key + '"' + (p.key === St.defaultProject ? ' selected' : '') + '>' + p.key + ' · ' + esc(p.name) + '</option>').join('');
    $('#remSwitch').setAttribute('aria-pressed', String(R.on));
    $('#remBody').hidden = !R.on;
    $$('#remModeSeg [data-mode]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.mode === R.mode)));
    $('#remAt').value = R.at;
    $('#remAtWrap').hidden = R.mode !== 'hour';
    $('#remEvery').value = String(R.everyMin);
    $('#remFrom').value = R.from;
    $('#remTo').value = R.to;
    $('#remWinWrap').hidden = R.mode !== 'minute';
    $('#remDays').checked = R.workdaysOnly;
    $('#remStyle').value = R.style || 'center';
    if (!S.hotkeyCapturing) $('#remHotkey').value = R.hotkey || 'Chưa đặt';
    const nx = nextReminder();
    $('#remNext').textContent = nx ? 'Lần nhắc tới: ' + nx.label : 'Nhắc log đang tắt.';
    $$('#srcSeg [data-src]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.src === St.sprintSource)));
    const bName = St.board && St.board.name ? St.board.name : '';
    $('#remBoard').textContent = St.sprintSource === 'auto'
      ? (bName ? 'Bảng "' + bName + '" (id ' + St.board.id + ')' : 'Chưa tìm thấy bảng scrum') + ' · ' + (sp ? sp.name + ' đang chạy' : 'không có sprint đang chạy') + ' · tìm thấy ' + D.sprints.filter(s => sprintProject(s) === St.defaultProject).length + ' sprint'
      : 'Nhập tay — sửa ngày các sprint bên dưới.';
    $('#manualSprints').hidden = St.sprintSource !== 'manual';
    $('#manualSprints').innerHTML = D.sprints.filter(s => sprintProject(s) === St.defaultProject).map(s => {
      const btn = (k, label) => '<button type="button" class="field__box field__box--btn mrow__date" data-sp="' + s.id + '" data-sp-date="' + k + '" data-dp-open aria-haspopup="dialog" aria-expanded="false" data-tip="' + label + ' ' + s.name + ' — bấm để đổi">' + full(dt(s[k])) + '</button>';
      return '<li class="mrow"><b class="key">' + s.name + '</b>' + btn('start', 'Bắt đầu') + btn('end', 'Kết thúc') + '</li>';
    }).join('');
    $('#setDefaultPrefix').innerHTML = '<option value="">Không dùng</option>' + St.prefixes.map(p => '<option value="' + esc(p) + '"' + (p === St.defaultPrefix ? ' selected' : '') + '>' + esc(p) + ':</option>').join('');
    $('#setPrefixes').innerHTML = St.prefixes.map(p => '<span class="chip chip--tag' + (p === St.defaultPrefix ? ' is-default' : '') + '">' + esc(p) + ':<button type="button" data-prefix-del="' + esc(p) + '" aria-label="Xoá tiền tố ' + esc(p) + '">' + icon('x') + '</button>' + (p === St.defaultPrefix ? '<span class="chip__def">mặc định</span>' : '') + '</span>').join('');
  }

  // Mọi thay đổi Cài đặt đều lưu qua backend (sanitize + đăng ký lại phím tắt toàn cục + autostart).
  let settingsBusy = false, settingsDirty = false, settingsSaving = false;
  async function saveSettings() {
    if (!D) return;
    if (settingsBusy) { settingsDirty = true; return; }
    settingsBusy = true; settingsSaving = true;
    const prevHotkey = D.settings.reminder.hotkey;
    try {
      const res = await invoke('cmd_save_settings', { settings: D.settings });
      D = res.data;
      TARGET = D.hoursPerDay * H;
      YESTERDAY = iso(addDays(dt(D.today), -1));
      syncTitle(); syncModeUi(); renderSide();
      if (S.screen === 'settings') renderSettings();
      if (res.hotkeyError) showToast('Không đăng ký được phím tắt "' + prevHotkey + '": ' + res.hotkeyError);
      else if (res.settings.reminder.hotkey !== prevHotkey && res.settings.reminder.hotkey) showToast('Đã đặt phím tắt mở nhắc: ' + res.settings.reminder.hotkey);
    } catch (ex) {
      showToast('Không lưu được cài đặt: ' + errMsg(ex));
      try { const b = await invoke('cmd_boot'); if (b.data) { applyData(b.data); if (S.screen === 'settings') renderSettings(); } } catch (_) {}
    } finally {
      settingsBusy = false; settingsSaving = false;
      if (settingsDirty) { settingsDirty = false; saveSettings(); }
    }
  }
  async function setSprintDates(sprintId, which, value) {
    try {
      const data = await invoke('cmd_set_sprint_dates', { sprintId: sprintId, start: which === 'start' ? value : null, end: which === 'end' ? value : null });
      applyData(data);
      if (S.screen === 'settings') renderSettings();
    } catch (ex) { showToast('Không lưu được ngày sprint: ' + errMsg(ex)); }
  }

  function addPrefix() {
    const v = $('#prefixInput').value.trim().replace(/:$/, '').trim();   // giữ nguyên chữ hoa/thường người dùng nhập
    $('#prefixInput').value = '';
    if (v && !D.settings.prefixes.some(p => p.toLowerCase() === v.toLowerCase())) {
      D.settings.prefixes.push(v);
      renderSettings();
      saveSettings();
    }
  }
  const setRoot = $('#view-settings');
  setRoot.addEventListener('click', e => {
    if (e.target.closest('#demoReset')) { resetDemo(); return; }
    if (e.target.closest('#demoToLogin')) { goLogin(); return; }
    if (e.target.closest('#syncNowBtn')) { syncNow(); return; }
    if (e.target.closest('#remSwitch')) { D.settings.reminder.on = !D.settings.reminder.on; renderSettings(); renderSide(); saveSettings(); return; }
    const mode = e.target.closest('#remModeSeg [data-mode]');
    if (mode) { D.settings.reminder.mode = mode.dataset.mode; renderSettings(); renderSide(); saveSettings(); return; }
    if (e.target.closest('#remTest')) { openReminder(true); return; }
    const src = e.target.closest('#srcSeg [data-src]');
    if (src) { D.settings.sprintSource = src.dataset.src; renderSettings(); saveSettings(); return; }
    const pd = e.target.closest('[data-prefix-del]');
    if (pd) {
      D.settings.prefixes = D.settings.prefixes.filter(p => p !== pd.dataset.prefixDel);
      if (D.settings.defaultPrefix === pd.dataset.prefixDel) D.settings.defaultPrefix = '';
      renderSettings();
      saveSettings();
      return;
    }
    if (e.target.closest('#remHotkeyReset')) { D.settings.reminder.hotkey = 'Ctrl+Alt+L'; renderSettings(); renderSide(); saveSettings(); return; }
    if (e.target.closest('#prefixAdd')) addPrefix();
    const sd = e.target.closest('[data-sp-date]');
    if (sd) {
      const sp = D.sprints.find(s => String(s.id) === sd.dataset.sp);
      if (sp) openDatePicker(sd, sp[sd.dataset.spDate], v => { sp[sd.dataset.spDate] = v; renderSettings(); setSprintDates(sp.id, sd.dataset.spDate, v); });
      return;
    }
  });
  setRoot.addEventListener('change', e => {
    const t = e.target, R = D.settings.reminder;
    if (t.id === 'setProj') {
      D.settings.defaultProject = t.value;
      S.tasks.sprint = defaultSprintFilter(); S.tasks.picked = []; S.wlSprint = defaultSprintFilter();
      // lưu rồi mới tính lại sprint mặc định theo project mới
      (async () => {
        try {
          const res = await invoke('cmd_save_settings', { settings: D.settings });
          applyData(res.data);
          S.tasks.sprint = defaultSprintFilter(); S.wlSprint = defaultSprintFilter();
          renderSettings(); renderSide(); syncTitle(); syncModeUi();
        } catch (ex) { showToast('Không lưu được project mặc định: ' + errMsg(ex)); }
      })();
      return;
    }
    if (t.id === 'remAt') { if (/^\d{2}:\d{2}$/.test(t.value)) R.at = t.value; renderSettings(); renderSide(); saveSettings(); return; }
    if (t.id === 'remEvery') { R.everyMin = +t.value; renderSettings(); renderSide(); saveSettings(); return; }
    if (t.id === 'remFrom' || t.id === 'remTo') { R[t.id === 'remFrom' ? 'from' : 'to'] = t.value || '00:00'; renderSettings(); saveSettings(); return; }
    if (t.id === 'remDays') { R.workdaysOnly = t.checked; renderSettings(); renderSide(); saveSettings(); return; }
    if (t.id === 'remStyle') { R.style = t.value; saveSettings(); return; }
    if (t.id === 'setDefaultPrefix') { D.settings.defaultPrefix = t.value; renderSettings(); saveSettings(); return; }
    if (t.dataset.sp) { const sp = D.sprints.find(s => String(s.id) === t.dataset.sp); if (sp) setSprintDates(sp.id, t.dataset.k, t.value || sp[t.dataset.k]); return; }
  });
  setRoot.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'prefixInput') { e.preventDefault(); addPrefix(); } });
  // ghi phím tắt: focus ô → nhấn tổ hợp (cần Ctrl/Alt/Meta)
  $('#remHotkey').addEventListener('focus', () => {
    S.hotkeyCapturing = true;
    const el = $('#remHotkey');
    el.value = 'Nhấn tổ hợp phím…';
    el.classList.add('is-capturing');
  });
  $('#remHotkey').addEventListener('blur', () => {
    S.hotkeyCapturing = false;
    const el = $('#remHotkey');
    el.classList.remove('is-capturing');
    el.value = D.settings.reminder.hotkey || 'Chưa đặt';
  });
  $('#remHotkey').addEventListener('keydown', e => {
    if (!S.hotkeyCapturing) return;
    if (e.key === 'Tab') { $('#remHotkey').blur(); return; }
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') { $('#remHotkey').blur(); return; }
    const mods = [];
    if (e.ctrlKey) mods.push('Ctrl'); if (e.altKey) mods.push('Alt'); if (e.shiftKey) mods.push('Shift'); if (e.metaKey) mods.push('Meta');
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) { $('#remHotkey').value = mods.length ? mods.join('+') + '+…' : 'Nhấn tổ hợp phím…'; return; }
    const combo = hotkeyFromEvent(e);
    if (!combo) { $('#remHotkey').value = 'Cần Ctrl hoặc Alt'; return; }
    D.settings.reminder.hotkey = combo;
    $('#remHotkey').value = combo;
    $('#remHotkey').blur();
    renderSide();
    saveSettings();
  });
  // dự phòng khi app đang focus: tổ hợp trùng phím tắt cũng mở popup nhắc (global shortcut của HĐH lo phần ngoài app)
  document.addEventListener('keydown', e => {
    if (S.hotkeyCapturing || S.screen === 'login' || !D) return;
    if (e.target && e.target.id === 'remHotkey') return;
    const hk = hotkeyFromEvent(e);
    if (!hk || !D.settings.reminder.hotkey || hk !== D.settings.reminder.hotkey) return;
    e.preventDefault();
    if ($('#remind').hidden) { closePops(); openReminder(false); } else $('#remindText').focus();
  });

  // ---------------------------------------------------------------- gán sub-task: sự kiện modal
  $('#assign').addEventListener('click', e => {
    if (e.target.id === 'assign') { closeModals(); return; }
    const tc = e.target.closest('[data-assign-time]');
    if (tc) { S.assign.seconds = +tc.dataset.assignTime; updateAssignUi(); return; }
    if (e.target.closest('#assignGo')) doAssign();
    else if (e.target.closest('#assignCancel')) closeModals();
  });
  $('#assignLogSwitch').addEventListener('click', () => { if (S.assign) { S.assign.log = !S.assign.log; updateAssignUi(); } });
  $('#assignPrefix').addEventListener('change', () => {
    if (!S.assign) return;
    const pre = $('#assignPrefix').value;
    if (!S.assign.edited) $('#assignName').value = pre ? pre + ': ' + S.assign.note.text : S.assign.note.text;
  });
  $('#assignName').addEventListener('input', () => { if (S.assign) S.assign.edited = true; });

  // ---------------------------------------------------------------- màn Log work: cây task / sub-task → các log
  const sprintIdOfKey = key => { const sub = subByKey(key), i = sub ? issueByKey(sub.parent) : issueByKey(key); return i && i.sprint ? i.sprint : null; };
  function renderWorklogs() {
    if (![...$('#wlSprint').options].some(o => o.value === S.wlSprint)) S.wlSprint = 'all';
    $('#wlSprint').value = S.wlSprint;
    const q = norm(S.wlQ.trim());
    const all = D.worklogs.filter(w => {
      if (S.wlSprint !== 'all' && String(sprintIdOfKey(w.issue) || 'none') !== S.wlSprint) return false;
      if (!q) return true;
      const it = anyByKey(w.issue), s = it ? it.summary : '';
      return norm(w.issue).includes(q) || norm(s).includes(q) || norm(w.comment || '').includes(q);
    });
    // nhóm theo issue (task hoặc sub-task) — nhóm mới có log thì đứng trước
    const map = new Map();
    all.forEach(w => { if (!map.has(w.issue)) map.set(w.issue, []); map.get(w.issue).push(w); });
    const groups = Array.from(map.entries()).map(([key, ws]) => ({
      key,
      ws: ws.slice().sort((a, b) => (b.date + b.started).localeCompare(a.date + a.started)),
      latest: ws.reduce((m, w) => (w.date + w.started) > m ? (w.date + w.started) : m, ''),
      total: ws.reduce((t, w) => t + w.seconds, 0)
    })).sort((a, b) => b.latest.localeCompare(a.latest));
    $('#wlCount').innerHTML = '<b>' + groups.length + '</b> ' + (q ? 'nhóm khớp' : 'task / sub-task') + ' · <b>' + all.length + '</b> log · <b>' + fmtDur(all.reduce((t, w) => t + w.seconds, 0)) + '</b>';
    $('#wlList').innerHTML = groups.length ? groups.map(g => {
      const it = anyByKey(g.key), sum = it ? it.summary : '', sub = subByKey(g.key);
      const open = q ? true : !S.wlClosed.has(g.key);
      const tag = sub ? '<span class="wtree__tag">sub-task · thuộc ' + sub.parent + '</span>' : '<span class="wtree__tag">task</span>';
      return '<details class="wtree" data-key="' + g.key + '"' + (open ? ' open' : '') + '>' +
        '<summary class="wtree__head" data-tip="' + esc(sum) + '"><svg class="ui-icon wtree__chev" aria-hidden="true"><use href="#i-chevron-down"></use></svg><b class="key">' + g.key + '</b><span class="wtree__title">' + esc(sum) + '</span>' + tag + '<span class="wtree__n">' + g.ws.length + ' log</span><b class="wtree__h">' + fmtDur(g.total) + '</b></summary>' +
        '<ul class="wls">' + g.ws.map(w => '<li class="wl" role="button" tabindex="0" data-editlog="' + w.id + '" data-tip="Bấm để xem, sửa hoặc xoá"><span class="wl__when">' + short(dt(w.date)) + ' · ' + w.started + '</span><span class="wl__c">' + (w.comment ? esc(w.comment) : '<span class="wl__none">không ghi chú</span>') + '</span><b class="wl__h">' + fmtDur(w.seconds) + '</b><button type="button" class="field__action wl__del" data-dellog="' + w.id + '" aria-label="Xoá log ' + w.issue + '">' + icon('trash-2') + '</button></li>').join('') + '</ul></details>';
    }).join('') : '<p class="rows__empty">' + (q ? 'Không có log nào khớp.' : 'Chưa có log nào.') + '</p>';
  }
  // ghi nhớ nhóm nào đang thu / mở (toggle không nổi bọt nên bắt ở pha capture)
  $('#wlList').addEventListener('toggle', e => {
    const d = e.target.closest && e.target.closest('details.wtree');
    if (!d) return;
    if (d.open) S.wlClosed.delete(d.dataset.key); else S.wlClosed.add(d.dataset.key);
  }, true);
  $('#wlSearch').addEventListener('input', () => { S.wlQ = $('#wlSearch').value; renderWorklogs(); });
  $('#wlSprint').addEventListener('change', () => { S.wlSprint = $('#wlSprint').value; renderWorklogs(); });
  $('#view-worklogs').addEventListener('click', e => {
    const d = e.target.closest('[data-dellog]');
    if (d) { deleteLog(d.dataset.dellog); return; }
    const ed = e.target.closest('[data-editlog]');
    if (ed) openEditLog(ed.dataset.editlog);
  });
  $('#view-worklogs').addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-editlog]')) { e.preventDefault(); openEditLog(e.target.dataset.editlog); }
  });

  // ---------------------------------------------------------------- popup log nhanh từ màn Lịch
  // Chọn task (combobox tự vẽ, mượt như form Log nhanh) → (tuỳ chọn) chọn hoặc tạo sub-task
  // → có sub-task thì log vào sub-task, không thì log vào task
  function openQuickLog(date) {
    S.quicklog = { date, seconds: 3600, task: null, sub: '', comboOpen: false, comboIndex: 0 };
    $('#qlDateBtn').textContent = dateBtnLabel(date);
    $('#qlTaskInput').value = '';
    $('#qlTaskPick').hidden = true; $('#qlTaskBox').hidden = false;
    $('#qlPop').hidden = true;
    $('#qlTaskInput').setAttribute('aria-expanded', 'false');
    $('#qlTaskInput').removeAttribute('aria-activedescendant');
    $('#qlTaskInput').closest('.field__box').classList.remove('is-invalid');
    $('#qlSubField').hidden = true;
    $('#qlSubSel').innerHTML = '';
    $('#qlNewSub').hidden = true;
    $('#qlNewPrefix').innerHTML = '<option value="">không dùng</option>' + D.settings.prefixes.map(x => '<option value="' + x + '">' + x + ':</option>').join('');
    $('#qlNewPrefix').value = D.settings.prefixes.includes(D.settings.defaultPrefix) ? D.settings.defaultPrefix : '';
    $('#qlNewName').value = '';
    $('#qlTime').value = '1h';
    $('#qlTime').closest('.field__box').classList.remove('is-invalid');
    $('#qlComment').value = '';
    $('#qlError').hidden = true;
    syncQl();
    $('#quicklog').hidden = false;
    $('#qlTaskInput').focus();
  }
  function syncQl() {
    const Q = S.quicklog;
    if (!Q) return;
    $$('#qlChips .chip').forEach(c => c.classList.toggle('is-on', +c.dataset.qlTime === Q.seconds));
    const b = $('#qlGo');
    if (!Q.task) { b.disabled = true; b.textContent = 'Chọn task để log'; return; }
    b.disabled = false;
    b.textContent = Q.sub === '__new' ? 'Tạo sub-task & log ' + fmtDur(Q.seconds) : 'Log ' + fmtDur(Q.seconds) + ' cho ' + (Q.sub || Q.task);
  }
  function renderQlSub() {
    const Q = S.quicklog, f = $('#qlSubField');
    if (!Q) return;
    if (!Q.task) { f.hidden = true; syncQl(); return; }
    f.hidden = false;
    const subs = subsOf(Q.task);
    if (Q.sub !== '__new' && !subs.some(s => s.key === Q.sub)) Q.sub = '';
    $('#qlSubSel').innerHTML = ['<option value="">Không — log thẳng vào ' + Q.task + '</option>']
      .concat(subs.map(s => '<option value="' + s.key + '">' + s.key + ' · ' + esc(s.summary) + '</option>'))
      .concat(['<option value="__new">+ Tạo sub-task mới…</option>']).join('');
    $('#qlSubSel').value = Q.sub;
    $('#qlNewSub').hidden = Q.sub !== '__new';
    $('#qlSubHelp').textContent = Q.sub === '__new'
      ? 'Sub-task mới được tạo dưới ' + Q.task + ', rồi giờ log tính vào sub-task đó.'
      : (Q.sub ? 'Giờ log sẽ tính vào sub-task ' + Q.sub + '.' : 'Không chọn sub-task → giờ log tính vào task ' + Q.task + '.');
    syncQl();
  }
  function qlResults() {
    const q = norm($('#qlTaskInput').value.trim());
    const act = D.sprints.find(s => sprintProject(s) === defaultProject() && s.state === 'active');
    const rank = i => (act && i.sprint === act.id ? 0 : i.status === 'doing' ? 1 : i.status === 'done' ? 3 : 2);
    return {
      label: q ? 'Task khớp' : 'Task đang chạy & liên quan',
      items: D.issues.filter(i => !q || norm(i.key).includes(q) || norm(i.summary).includes(q)).slice()
        .sort((a, b) => rank(a) - rank(b) || a.key.localeCompare(b.key)).slice(0, 8)
    };
  }
  function renderQlCombo() {
    const Q = S.quicklog, input = $('#qlTaskInput');
    if (!Q) return;
    $('#qlPop').hidden = !Q.comboOpen;
    input.setAttribute('aria-expanded', String(Q.comboOpen));
    if (!Q.comboOpen) { input.removeAttribute('aria-activedescendant'); return; }
    const r = qlResults();
    if (!r.items.length) Q.comboIndex = -1;
    else if (Q.comboIndex >= r.items.length) Q.comboIndex = r.items.length - 1;
    $('#qlPopGroup').textContent = r.label;
    $('#qlList').innerHTML = r.items.length
      ? r.items.map((i, idx) => '<li role="option" id="qlopt-' + idx + '" class="opt' + (idx === Q.comboIndex ? ' is-active' : '') + '" data-key="' + i.key + '" aria-selected="' + (idx === Q.comboIndex) + '"><b class="key">' + i.key + '</b><span class="opt__title" data-tip="' + esc(i.summary) + '">' + esc(i.summary) + '</span><span class="opt__st">' + statusName(i.status) + '</span></li>').join('')
      : '<li class="pop__empty">Không có task nào khớp.</li>';
    if (Q.comboIndex >= 0) input.setAttribute('aria-activedescendant', 'qlopt-' + Q.comboIndex); else input.removeAttribute('aria-activedescendant');
  }
  function closeQlCombo() {
    const Q = S.quicklog;
    if (!Q || !Q.comboOpen) return;
    Q.comboOpen = false; renderQlCombo();
  }
  function pickQlTask(key) {
    const Q = S.quicklog;
    if (!Q || !issueByKey(key)) return;
    Q.task = key; Q.sub = ''; Q.comboOpen = false;
    const sum = summaryOf(key);
    $('#qlTaskInput').value = '';
    $('#qlTaskKey').textContent = key;
    $('#qlTaskTitle').textContent = sum;
    $('#qlTaskTitle').dataset.tip = sum;
    $('#qlTaskPick').hidden = false; $('#qlTaskBox').hidden = true;
    $('#qlTaskInput').closest('.field__box').classList.remove('is-invalid');
    $('#qlError').hidden = true;
    renderQlCombo();
    renderQlSub();
    $('#qlSubSel').focus();
  }
  function clearQlTask() {
    const Q = S.quicklog;
    if (!Q) return;
    Q.task = null; Q.sub = ''; Q.comboOpen = false;
    $('#qlTaskPick').hidden = true; $('#qlTaskBox').hidden = false;
    renderQlSub(); renderQlCombo();
    $('#qlTaskInput').focus();
  }
  async function doQuickLog() {
    const Q = S.quicklog;
    if (!Q || statusBusy) return;
    const err = $('#qlError'), timeBox = $('#qlTime').closest('.field__box');
    const raw = $('#qlTime').value.trim(), sec = raw ? parseDur(raw) : Q.seconds;
    timeBox.classList.toggle('is-invalid', sec === null);
    if (!Q.task || !issueByKey(Q.task)) { err.hidden = false; err.textContent = 'Chưa chọn task.'; $('#qlTaskInput').focus(); return; }
    if (sec === null) { err.hidden = false; err.textContent = 'Chưa hiểu thời gian này. Nhập kiểu 1h30, 90p hoặc 1h.'; $('#qlTime').focus(); return; }
    let subKey = null, createdKey = null, newSummary = null, newPrefix = '';
    if (Q.sub === '__new') {
      const nameBox = $('#qlNewName').closest('.field__box');
      const name = $('#qlNewName').value.trim();
      nameBox.classList.toggle('is-invalid', !name);
      if (!name) { err.hidden = false; err.textContent = 'Chưa có tên sub-task mới.'; $('#qlNewName').focus(); return; }
      newPrefix = $('#qlNewPrefix').value;
      newSummary = withPrefix(newPrefix, name);
    } else if (Q.sub) subKey = Q.sub;
    err.hidden = true;
    statusBusy = true;
    const btn = $('#qlGo'); btn.disabled = true;
    const task = Q.task, date = Q.date, comment = $('#qlComment').value.trim();
    try {
      if (newSummary !== null) {
        const r1 = await invoke('cmd_create_subtask', { parent: task, summary: newSummary, estimateSeconds: 0 });
        applyData(r1.data);
        createdKey = r1.newSubKey; subKey = createdKey;
      }
      const target = subKey || task;
      const r2 = await invoke('cmd_add_log', { issue: target, date, started: hhmm(new Date()), seconds: sec, comment });
      applyData(r2.data);
      const wid = r2.worklogId;
      closeModals();
      afterLogChange();
      showToast('Đã log ' + fmtDur(sec) + ' cho ' + target + (createdKey ? ' (sub-task mới)' : '') + (date === D.today ? '' : ' · ' + short(dt(date))), async () => {
        try {
          if (wid) { const r = await invoke('cmd_delete_log', { id: wid }); applyData(r.data); }
          if (createdKey) { const r = await invoke('cmd_delete_subtask', { key: createdKey }); applyData(r.data); }
          afterLogChange();
        } catch (ex) { showToast('Không hoàn tác được: ' + errMsg(ex)); }
      });
    } catch (ex) {
      err.hidden = false; err.textContent = errMsg(ex);
      if (createdKey) { try { applyData((await invoke('cmd_delete_subtask', { key: createdKey })).data); } catch (_) {} }
    } finally { statusBusy = false; btn.disabled = false; syncQl(); }
  }
  $('#qlTaskInput').addEventListener('focus', () => { if (S.quicklog) { S.quicklog.comboOpen = true; S.quicklog.comboIndex = 0; renderQlCombo(); } });
  $('#qlTaskInput').addEventListener('input', () => {
    if (!S.quicklog) return;
    S.quicklog.comboIndex = 0; S.quicklog.comboOpen = true;
    $('#qlTaskInput').closest('.field__box').classList.remove('is-invalid');
    $('#qlError').hidden = true;
    renderQlCombo();
  });
  $('#qlTaskInput').addEventListener('keydown', e => {
    const Q = S.quicklog; if (!Q) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!Q.comboOpen) { Q.comboOpen = true; Q.comboIndex = 0; renderQlCombo(); return; }
      const items = $$('.opt', $('#qlList')); if (!items.length) return;
      Q.comboIndex = (Q.comboIndex + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      renderQlCombo();
      const act = $('#qlopt-' + Q.comboIndex); if (act) act.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault(); e.stopPropagation();
      const items = $$('.opt', $('#qlList'));
      const cur = items[Q.comboIndex];
      if (Q.comboOpen && cur) pickQlTask(cur.dataset.key);
      else { const k = $('#qlTaskInput').value.trim().toUpperCase(); if (issueByKey(k)) pickQlTask(k); }
    } else if (e.key === 'Escape') { e.stopPropagation(); Q.comboOpen = false; renderQlCombo(); }
  });
  $('#qlList').addEventListener('click', e => { const li = e.target.closest('.opt'); if (li) pickQlTask(li.dataset.key); });
  $('#qlTaskClear').addEventListener('click', clearQlTask);
  $('#qlSubSel').addEventListener('change', () => {
    const Q = S.quicklog; if (!Q) return;
    Q.sub = $('#qlSubSel').value;
    renderQlSub();
    if (Q.sub === '__new') $('#qlNewName').focus();
  });
  $('#qlNewName').addEventListener('input', () => { $('#qlNewName').closest('.field__box').classList.remove('is-invalid'); $('#qlError').hidden = true; });
  $('#quicklog').addEventListener('click', e => {
    if (e.target.id === 'quicklog') { closeModals(); return; }
    if (!e.target.closest('#qlCombo')) closeQlCombo();
    const tc = e.target.closest('[data-ql-time]');
    if (tc) { S.quicklog.seconds = +tc.dataset.qlTime; $('#qlTime').value = fmtDur(S.quicklog.seconds); $('#qlTime').closest('.field__box').classList.remove('is-invalid'); syncQl(); return; }
    if (e.target.closest('#qlDateBtn')) {
      if (S.quicklog) openDatePicker($('#qlDateBtn'), S.quicklog.date, v => { if (S.quicklog) { S.quicklog.date = v; $('#qlDateBtn').textContent = dateBtnLabel(v); } });
      return;
    }
    if (e.target.closest('#qlGo')) doQuickLog();
    else if (e.target.closest('#qlCancel')) closeModals();
  });
  $('#qlTime').addEventListener('input', () => {
    if (!S.quicklog) return;
    const sec = parseDur($('#qlTime').value.trim());
    $('#qlTime').closest('.field__box').classList.toggle('is-invalid', $('#qlTime').value.trim() ? sec === null : false);
    $('#qlError').hidden = true;
    if (sec) { S.quicklog.seconds = sec; syncQl(); }
  });
  $('#qlTime').addEventListener('blur', () => { if (!S.quicklog) return; const sec = parseDur($('#qlTime').value.trim()); if (sec) { $('#qlTime').value = fmtDur(sec); S.quicklog.seconds = sec; syncQl(); } });
  $('#quicklog').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.id !== 'qlTaskInput') { e.preventDefault(); doQuickLog(); } });

  // ---------------------------------------------------------------- menu tài khoản
  function hideAccountMenu() { $('#accountMenu').hidden = true; $('#accountBtn').setAttribute('aria-expanded', 'false'); }
  $('#accountBtn').addEventListener('click', e => {
    e.stopPropagation();
    const m = $('#accountMenu'), open = m.hidden;
    m.hidden = !open;
    $('#accountBtn').setAttribute('aria-expanded', String(open));
    if (open) { const r = $('#accountBtn').getBoundingClientRect(); m.style.left = r.left + 'px'; m.style.bottom = (window.innerHeight - r.top + 6) + 'px'; }
  });
  $('#accountMenu').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    hideAccountMenu();
    const act = b.dataset.act;
    if (act === 'sync') { syncNow(); return; }
    if (act === 'resetdemo') { resetDemo(); return; }
    goLogin();
  });

  async function goLogin() {
    const url = D && D.mode === 'jira' && D.server ? D.server : lastUrl;
    try { await invoke('cmd_logout'); } catch (_) {}
    S.loginError = null; S.loginBusy = false; S.inited = false;
    $('#loginToken').value = '';
    if (url) $('#loginUrl').value = url;
    D = null;
    show('login');
    $('#loginToken').focus();
  }

  async function resetDemo() {
    if (statusBusy) return;
    statusBusy = true;
    try {
      const data = await invoke('cmd_reset_demo');
      S.inited = false;
      applyData(data);
      if (S.screen === 'login') show('log'); else refreshCurrent();
      showToast('Đã đặt lại dữ liệu mẫu');
    } catch (ex) { showToast('Không đặt lại được dữ liệu mẫu: ' + errMsg(ex)); }
    finally { statusBusy = false; }
  }

  async function syncNow() {
    if (S.syncing || !D || D.mode !== 'jira') return;
    S.syncing = true;
    const st = $('#titleStatus'), btn = $('#syncBtn');
    if (st) { st.hidden = false; st.textContent = 'Đang đồng bộ…'; }
    if (btn) btn.classList.add('is-busy');
    try {
      const data = await invoke('cmd_sync');
      applyData(data);
      refreshCurrent();
      if (st) { st.textContent = 'Đồng bộ lúc ' + data.syncedAt; setTimeout(() => { if (st.textContent === 'Đồng bộ lúc ' + data.syncedAt) st.hidden = true; }, 4000); }
      showToast('Đã đồng bộ ' + data.issues.length + ' task, ' + data.subtasks.length + ' sub-task, ' + data.worklogs.length + ' log');
    } catch (ex) {
      if (st) { st.textContent = 'Lỗi đồng bộ'; setTimeout(() => { st.hidden = true; }, 4000); }
      showToast('Không đồng bộ được: ' + errMsg(ex));
    } finally { S.syncing = false; if (btn) btn.classList.remove('is-busy'); }
  }

  // ---------------------------------------------------------------- đóng popover + modal
  function closeModals() {
    $('#remind').hidden = true;
    $('#assign').hidden = true;
    $('#newsub').hidden = true;
    $('#logwork').hidden = true;
    $('#quicklog').hidden = true;
    S.remind = null;
    S.assign = null;
    S.newsub = null;
    S.logwork = null;
    S.quicklog = null;
  }
  function closePops() {
    S.log.comboOpen = false;
    $('#comboPop').hidden = true;
    $('#issueInput').setAttribute('aria-expanded', 'false');
    closeDatePicker();
    $('#accountMenu').hidden = true;
    $('#accountBtn').setAttribute('aria-expanded', 'false');
    closeModals();
  }
  document.addEventListener('click', e => {
    if (e.target.closest('.modal__card') || e.target.classList.contains('modal')) return;   // modal tự xử
    if (!e.target.closest('#combo')) { S.log.comboOpen = false; $('#comboPop').hidden = true; $('#issueInput').setAttribute('aria-expanded', 'false'); }
    if (!e.target.closest('#dp') && !e.target.closest('[data-dp-open]')) closeDatePicker();
    if (!e.target.closest('#accountMenu') && !e.target.closest('#accountBtn')) { $('#accountMenu').hidden = true; $('#accountBtn').setAttribute('aria-expanded', 'false'); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePops(); hideToast(); } });

  // ---------------------------------------------------------------- tooltip tự vẽ (data-tip) thay title mặc định
  const tipEl = $('#tip');
  let tipTarget = null, tipTimer = null;
  function placeTip(target) {
    const r = target.getBoundingClientRect();
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
    let top = r.top - h - 8;
    if (top < 8) top = Math.min(innerHeight - h - 8, r.bottom + 8);
    tipEl.style.left = Math.round(left) + 'px'; tipEl.style.top = Math.round(top) + 'px';
  }
  function showTip(target) {
    const txt = target && target.dataset ? target.dataset.tip : '';
    if (!txt) { hideTip(); return; }
    tipTarget = target; tipEl.textContent = txt; tipEl.hidden = false; placeTip(target);
  }
  function hideTip() { clearTimeout(tipTimer); tipTarget = null; if (tipEl) tipEl.hidden = true; }
  document.addEventListener('mouseover', e => {
    if (S.drag) return;
    const t = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (!t) { if (tipTarget) hideTip(); return; }
    if (t === tipTarget) return;
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => showTip(t), 200);
  });
  document.addEventListener('mouseout', e => {
    const t = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (t && !t.contains(e.relatedTarget)) hideTip();
  });
  document.addEventListener('focusin', e => { const t = e.target.closest ? e.target.closest('[data-tip]') : null; if (t) showTip(t); });
  document.addEventListener('focusout', () => hideTip());
  document.addEventListener('mousedown', hideTip, true);
  // cuộn / đổi cỡ: tooltip ẩn, date picker bám theo nút thay vì đóng (đóng khi bấm ra ngoài hoặc chọn ngày)
  window.addEventListener('scroll', () => { hideTip(); if (DP.anchor) positionDp(); }, true);
  window.addEventListener('resize', () => { hideTip(); if (DP.anchor) positionDp(); });

  // ---------------------------------------------------------------- sidebar
  $$('.side__item').forEach(b => b.addEventListener('click', () => show(b.dataset.view)));
  $('#sideToggle').addEventListener('click', () => {
    const mini = $('#app').classList.toggle('app--mini'), b = $('#sideToggle');
    b.setAttribute('aria-pressed', String(mini));
    b.setAttribute('aria-label', mini ? 'Mở rộng menu' : 'Thu gọn menu');
    b.dataset.tip = mini ? 'Mở rộng menu' : 'Thu gọn menu';
    b.innerHTML = icon(mini ? 'panel-left-open' : 'panel-left-close');
  });

  // ---------------------------------------------------------------- desktop: cửa sổ, đồng bộ, sự kiện backend, khởi động
  $('#syncBtn').addEventListener('click', () => syncNow());

  // Mở link Jira bằng trình duyệt hệ thống, không điều hướng webview
  document.addEventListener('click', e => {
    const a = e.target.closest ? e.target.closest('[data-jira-link]') : null;
    if (!a) return;
    e.preventDefault();
    invoke('cmd_open_external', { url: a.getAttribute('href') }).catch(err => showToast('Không mở được trình duyệt: ' + errMsg(err)));
  }, true);

  // Nút điều khiển cửa sổ trong titlebar tự vẽ
  function bindWindowControls() {
    if (!T || !T.window) return;
    let win = null;
    try { win = T.window.getCurrentWindow(); } catch (_) { win = null; }
    if (!win) return;
    $$('[data-win]').forEach(b => b.addEventListener('click', async () => {
      try {
        const a = b.dataset.win;
        if (a === 'min') await win.minimize();
        else if (a === 'max') await win.toggleMaximize();
        else if (a === 'close') await win.close();
      } catch (_) {}
    }));
  }

  // Sự kiện từ backend: nhắc log tới giờ, phím tắt toàn cục / tray mở nhanh popup nhắc
  function openRemindFromBackend() {
    if (!D || S.screen === 'login') return;
    if ($('#remind').hidden) { closePops(); openReminder(false); }
    else $('#remindText').focus();
  }
  function bindBackendEvents() {
    if (!T || !T.event) return;
    T.event.listen('reminder-due', () => openRemindFromBackend());
    T.event.listen('hotkey-remind', () => openRemindFromBackend());
    T.event.listen('reminder-changed', () => {
      if (!D) return;
      renderSide();
      if (S.screen === 'settings') renderSettings();
    });
  }

  async function boot() {
    bindWindowControls();
    bindBackendEvents();
    try {
      const b = await invoke('cmd_boot');
      if (b && b.auth && b.auth.url) { lastUrl = b.auth.url; $('#loginUrl').value = b.auth.url; }
      if (b && b.auth && b.auth.loggedIn && b.data) {
        enterApp(b.data);
      } else {
        D = null; S.inited = false;
        show('login');
      }
    } catch (ex) {
      D = null; S.inited = false;
      S.loginError = 'Không khởi động được: ' + errMsg(ex);
      show('login');
    }
  }
  boot();
})();
