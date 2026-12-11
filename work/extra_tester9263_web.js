  /* ============================================================
     Windows Simulator Tester 26341.9263 — Fault Injection Edition.

     A deliberately "broken" tester build for feedback/QA drills.
     Every fault is a SIMULATION: visual overlays + body classes,
     never a real infinite loop, never touches the real system.
     All faults are one-click recoverable and auto-expire after a
     short window, so the desktop can never be permanently trapped.

     Three new systems, all non-invasive:
       1. Fault Lab — inject freeze / BSOD crash / missing DLL /
          missing critical file / visual artifacts / screen tearing.
          Includes a chaos mode that fires several at once.
       2. Known Issues — a full "known problems" ledger with severity,
          status, reproduction steps and acknowledgement state. The
          same ledger is also rendered in What's New.
       3. Diagnostics — a real scanner that detects currently active
          faults, keeps scan history, reads live CPU stats from the
          existing /api/sys/stats endpoint and exports reports.

     Everything from 8130 / 8709 / 9876 / 0564 / 2901 / 5013 / 9513 /
     0283 / 8832 is carried forward untouched.
     ============================================================ */
  (function () {
  var VTESTER9263 = {
    version: '36.0.26341.9263',
    release: 'Fault Injection Edition',
    types: ['faultlab9263', 'knownissues9263', 'diagnostics9263'],
    key: 'win11_tester9263_state'
  };

  var V9263_GROUPS = {
    faults: ['faultFreeze', 'faultCrash', 'faultDll', 'faultMissing', 'faultArtifacts', 'faultTearing', 'faultChaos'],
    issues: ['issueLedger', 'issueAck'],
    diag: ['diagScan', 'diagHistory', 'diagLive']
  };
  var V9263_ORDER = ['faults', 'issues', 'diag'];
  var V9263_DEFAULT = {};
  V9263_ORDER.forEach(function (g) {
    V9263_GROUPS[g].forEach(function (k) { V9263_DEFAULT[k] = true; });
  });
  var V9263_KEYS = Object.keys(V9263_DEFAULT);
  var V9263_ARGS = ['faultlab9263', 'issues9263', 'diag9263', 'chaos9263', 'recover9263', 'audit9263'];

  /* zh-CN fallback so 9263 screens never show raw keys before i18n is ready. */
  var V9263_FALLBACK = {
    app_faultlab9263: '故障实验室',
    app_knownissues9263: '已知问题',
    app_diagnostics9263: '诊断中心',
    v9263_hub_sub: '故意注入的故障、完整病历与真诊断——专为反馈演练而生。',
    v9263_demo_note: '演示故障：仅模拟界面表现，不会卡死浏览器，也不会访问真实系统。每项故障都有恢复入口，并在短时间内自动恢复。',
    v9263_recover_all: '恢复系统', v9263_recover: '恢复', v9263_inject: '注入',
    v9263_active: '当前故障', v9263_none: '（系统正常，没有激活的故障）',
    v9263_chaos: '混沌模式', v9263_chaos_on: '混沌模式已开启', v9263_chaos_off: '混沌模式已关闭',
    v9263_auto: '自动恢复倒计时', v9263_auto_note: '故障在 {n} 秒后自动恢复',
    v9263_sev: '严重级别', v9263_status: '状态', v9263_repro: '复现步骤',
    v9263_ack: '标记已阅', v9263_acked: '已阅', v9263_scan: '立即扫描',
    v9263_scan_run: '重新扫描', v9263_history: '扫描历史', v9263_report: '诊断报告',
    v9263_export: '导出 JSON', v9263_live: '实时数据', v9263_audit: '审计快照',
    v9263_findings: '检测到的异常', v9263_clean: '未发现异常',
    v9263_freeze: '界面卡死', v9263_freeze_d: '显示"无响应"遮罩与忙碌光标，可强制结束恢复。',
    v9263_crash: '系统崩溃', v9263_crash_d: '模拟蓝屏（BSOD）与停止代码，可重启恢复。',
    v9263_dll: '找不到 DLL', v9263_dll_d: '弹出"丢失 .dll"启动错误，可重试或取消。',
    v9263_missing: '找不到关键文件', v9263_missing_d: '模拟启动时的关键系统文件缺失错误。',
    v9263_artifacts: '花屏', v9263_artifacts_d: '随机色块、色彩偏移与噪点覆盖。',
    v9263_tearing: '画面撕裂', v9263_tearing_d: '横向条带错位滚动，模拟刷新率不同步。',
    wn9263_title: 'Tester 26341.9263 — Fault Injection Edition',
    wn_desc9263: 'A deliberately broken tester build with a fault lab, a full known-issues ledger and a real diagnostics center — for feedback and QA drills.',
    wn_v9263: 'FAULT LAB · KNOWN ISSUES · DIAGNOSTICS',
    wn9263_fault: 'Fault Lab', wn9263_fault_d: 'Inject freeze, BSOD crash, missing DLL, missing critical file, artifacts and screen tearing. All simulated, one-click recoverable and auto-expiring.',
    wn9263_issue: 'Known Issues', wn9263_issue_d: 'A full ledger of every injected fault with severity, status and reproduction steps — the same list appears here in What\'s New.',
    wn9263_diag: 'Diagnostics', wn9263_diag_d: 'Scan for active faults, keep scan history, read live CPU stats and export a report. A real tool inside a broken build.',
    wn9263_honest: 'Honest identity', wn9263_honest_d: 'Badges, BUILD_INFO, What\'s New and the local server all report the real 26341.9263 build. Earlier releases remain available.',
    wn9263_ki: 'Known issues (intentional)', wn9263_ki_note: 'These faults are injected on purpose for QA drills. None of them damage the real system; all recover automatically.',
    welcome_body_9263: 'Setup is complete. Windows Simulator Tester 26341.9263 adds a fault lab, a known-issues ledger and a diagnostics center. Injected faults are simulations and recover automatically.',
    c4_g_super9263: '9263: fault lab'
  };

  function v9263T(k, fallback, ctx) {
    var v = (typeof _t === 'function' ? _t(k) : '') || k;
    if ((!v || v === k) && Object.prototype.hasOwnProperty.call(V9263_FALLBACK, k)) v = V9263_FALLBACK[k];
    if (fallback && (!v || v === k)) v = fallback;
    if (ctx && typeof ctx === 'object') {
      Object.keys(ctx).forEach(function (key) {
        v = String(v).split('{' + key + '}').join(String(ctx[key]));
      });
    }
    return v;
  }
  function v9263Esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v9263Toast(msg) { if (typeof toast === 'function') { try { toast(msg); } catch (e) {} } }
  function v9263Log(msg, kind) { if (typeof t4123Log === 'function') { try { t4123Log(msg, kind || 'ok'); } catch (e) {} } }
  function v9263Api(path, data, cb) {
    if (typeof fetch !== 'function') { if (cb) cb({ ok: false, error: 'no fetch' }); return; }
    var opt = data ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {};
    try {
      fetch(path, opt).then(function (r) { return r.json(); })
        .then(function (j) { if (cb) cb(j); })
        .catch(function (e) { if (cb) cb({ ok: false, error: String(e && e.message || e) }); });
    } catch (e) { if (cb) cb({ ok: false, error: String(e && e.message || e) }); }
  }
  var V9263_DOC = (typeof document !== 'undefined') ? document : null;
  var V9263_AUTO_MS = 45000;

  /* ---------------- Fault catalogue ---------------- */
  var V9263_CATALOG = [
    { id: 'freeze', label: 'v9263_freeze', desc: 'v9263_freeze_d', sev: 'High', cls: 'v9263-fz', modal: true },
    { id: 'crash', label: 'v9263_crash', desc: 'v9263_crash_d', sev: 'Critical', cls: 'v9263-bs', modal: true },
    { id: 'dll', label: 'v9263_dll', desc: 'v9263_dll_d', sev: 'High', cls: 'v9263-dl', modal: true },
    { id: 'missing', label: 'v9263_missing', desc: 'v9263_missing_d', sev: 'Critical', cls: 'v9263-mf', modal: true },
    { id: 'artifacts', label: 'v9263_artifacts', desc: 'v9263_artifacts_d', sev: 'Medium', cls: 'v9263-art', modal: false },
    { id: 'tearing', label: 'v9263_tearing', desc: 'v9263_tearing_d', sev: 'Medium', cls: 'v9263-tr', modal: false }
  ];
  var V9263_DLLS = ['msvcp140.dll', 'vcruntime140.dll', 'api-ms-win-crt-runtime-l1-1-0.dll', 'd3dx9_43.dll', 'xinput1_3.dll', 'MSVCR110.dll'];
  var V9263_BSOD = [
    { code: '0x000000D1', name: 'DRIVER_IRQL_NOT_LESS_OR_EQUAL' },
    { code: '0x000000EF', name: 'CRITICAL_PROCESS_DIED' },
    { code: '0x00000050', name: 'PAGE_FAULT_IN_NONPAGED_AREA' }
  ];
  var V9263_MISSING = ['bootmgr is missing', '\\Windows\\System32\\config\\system is missing or corrupt', 'NTLDR is missing — press Ctrl+Alt+Del to restart'];

  var V9263_ISSUES = [
    { id: 'KI-9263-01', title: '界面卡死 / App hangs on launch', sev: 'Critical', status: 'Open', fault: 'freeze', repro: '打开故障实验室 → 注入「界面卡死」，或运行 chaos9263。' },
    { id: 'KI-9263-02', title: '蓝屏崩溃 / Stop code on desktop', sev: 'Critical', status: 'Investigating', fault: 'crash', repro: '注入「系统崩溃」，观察停止代码，点击「重启恢复」。' },
    { id: 'KI-9263-03', title: '找不到 DLL / Missing .dll at startup', sev: 'High', status: 'Open', fault: 'dll', repro: '注入「找不到 DLL」，弹窗显示缺失的动态链接库。' },
    { id: 'KI-9263-04', title: '找不到关键文件 / Critical file missing', sev: 'High', status: 'By Design', fault: 'missing', repro: '注入「找不到关键文件」，复现启动期关键文件错误。' },
    { id: 'KI-9263-05', title: '花屏 / GPU artifacts', sev: 'Medium', status: 'Open', fault: 'artifacts', repro: '注入「花屏」，桌面出现色块、噪点与色彩偏移。' },
    { id: 'KI-9263-06', title: '画面撕裂 / Screen tearing', sev: 'Medium', status: 'Investigating', fault: 'tearing', repro: '注入「画面撕裂」，横向条带错位滚动。' }
  ];

  /* ---------------- State ---------------- */
  function v9263Blank() {
    return {
      flags: {},
      faults: { active: {}, history: [] },
      issues: { ack: {} },
      diag: { scans: [], last: null },
      chaos: { on: false, fired: 0, timer: null },
      audit: { injections: 0, clears: 0, scans: 0, exports: 0 }
    };
  }
  var V9263 = { s: v9263Blank(), renderWrapper: false, overlay: null, timers: {} };

  function v9263Save() {
    var copy = JSON.parse(JSON.stringify(V9263.s));
    copy.chaos.timer = null;
    try { localStorage.setItem(VTESTER9263.key, JSON.stringify(copy)); } catch (e) {}
  }
  function v9263Load() {
    V9263.s = v9263Blank();
    V9263_KEYS.forEach(function (k) { V9263.s.flags[k] = true; });
    try {
      var raw = JSON.parse(localStorage.getItem(VTESTER9263.key) || '{}');
      if (!raw || typeof raw !== 'object') return;
      V9263_KEYS.forEach(function (k) {
        if (raw.flags && typeof raw.flags[k] === 'boolean') V9263.s.flags[k] = raw.flags[k];
      });
      if (raw.faults && typeof raw.faults === 'object') {
        if (raw.faults.active && typeof raw.faults.active === 'object') V9263.s.faults.active = raw.faults.active;
        if (Array.isArray(raw.faults.history)) V9263.s.faults.history = raw.faults.history.slice(-100);
      }
      if (raw.issues && raw.issues.ack && typeof raw.issues.ack === 'object') V9263.s.issues.ack = raw.issues.ack;
      if (raw.diag && typeof raw.diag === 'object') {
        if (Array.isArray(raw.diag.scans)) V9263.s.diag.scans = raw.diag.scans.slice(-30);
        if (raw.diag.last) V9263.s.diag.last = raw.diag.last;
      }
      if (raw.chaos && typeof raw.chaos.on === 'boolean') V9263.s.chaos.on = raw.chaos.on;
      if (raw.audit && typeof raw.audit === 'object') {
        ['injections', 'clears', 'scans', 'exports'].forEach(function (k) {
          if (typeof raw.audit[k] === 'number') V9263.s.audit[k] = raw.audit[k];
        });
      }
    } catch (e) {}
  }
  function v9263Flag(k) { return V9263.s.flags[k] !== false; }
  function v9263SetFlag(k, on) { V9263.s.flags[k] = !!on; v9263Save(); }

  /* ---------------- Fault engine (safe / recoverable) ---------------- */
  function v9263FindFault(id) {
    for (var i = 0; i < V9263_CATALOG.length; i++) if (V9263_CATALOG[i].id === id) return V9263_CATALOG[i];
    return null;
  }
  function v9263ActiveIds() { return Object.keys(V9263.s.faults.active); }
  function v9263IsActive(id) { return !!V9263.s.faults.active[id]; }
  function v9263ClearTimer(id) {
    if (V9263.timers[id] && typeof clearTimeout === 'function') { try { clearTimeout(V9263.timers[id]); } catch (e) {} }
    delete V9263.timers[id];
  }
  function v9263ArmTimer(id, ms) {
    v9263ClearTimer(id);
    if (typeof setTimeout !== 'function') return;
    V9263.timers[id] = setTimeout(function () { v9263ClearFault(id, 'auto'); }, ms || V9263_AUTO_MS);
  }
  function v9263Inject(id, source, silent) {
    var f = v9263FindFault(id);
    if (!f) return false;
    V9263.s.faults.active[id] = { at: Date.now(), source: source || 'manual' };
    V9263.s.faults.history.push({ fault: id, action: 'inject', at: Date.now(), source: source || 'manual' });
    if (V9263.s.faults.history.length > 100) V9263.s.faults.history = V9263.s.faults.history.slice(-100);
    V9263.s.audit.injections++;
    v9263ApplyVisual();
    v9263Save();
    v9263ArmTimer(id, V9263_AUTO_MS);
    if (!silent) v9263Log('9263: injected fault ' + id, 'warn');
    return true;
  }
  function v9263ClearFault(id, source) {
    if (!V9263.s.faults.active[id]) return false;
    delete V9263.s.faults.active[id];
    v9263ClearTimer(id);
    V9263.s.faults.history.push({ fault: id, action: 'clear', at: Date.now(), source: source || 'manual' });
    V9263.s.audit.clears++;
    v9263ApplyVisual();
    v9263Save();
    return true;
  }
  function v9263ClearAll(source) {
    var ids = v9263ActiveIds();
    ids.forEach(function (id) { v9263ClearFault(id, source || 'recover-all'); });
    if (ids.length) v9263Toast(v9263T('v9263_recover_all') + ' · ' + ids.length);
    return ids.length;
  }

  function v9263OverlayHtml() {
    var ids = v9263ActiveIds();
    if (!ids.length) return '';
    var modal = null;
    for (var i = V9263_CATALOG.length - 1; i >= 0; i--) {
      if (V9263_CATALOG[i].modal && ids.indexOf(V9263_CATALOG[i].id) >= 0) { modal = V9263_CATALOG[i].id; break; }
    }
    if (!modal) return '';
    if (modal === 'freeze') {
      return '<div class="v9263-modal v9263-freeze-modal"><div class="v9263-spin"></div>' +
        '<h2>' + v9263Esc(v9263T('v9263_freeze')) + '</h2>' +
        '<p>Not Responding · 演示故障</p>' +
        '<button class="btn primary" data-v9263-recover="freeze">' + v9263Esc(v9263T('v9263_recover_all')) + '</button></div>';
    }
    if (modal === 'crash') {
      var b = V9263_BSOD[Math.floor(Date.now() / 1000) % V9263_BSOD.length];
      return '<div class="v9263-modal v9263-bsod-modal"><h1>:(</h1>' +
        '<h2>Your PC ran into a problem and needs to restart.</h2>' +
        '<p>' + v9263Esc(b.name) + '</p><p>Stop code: ' + v9263Esc(b.code) + '</p>' +
        '<p>演示故障 · 不影响真实系统</p>' +
        '<button class="btn primary" data-v9263-recover="crash">Restart · ' + v9263Esc(v9263T('v9263_recover_all')) + '</button></div>';
    }
    if (modal === 'dll') {
      var dll = V9263_DLLS[Math.floor(Date.now() / 1000) % V9263_DLLS.length];
      return '<div class="v9263-modal v9263-dll-modal"><h2>启动错误</h2>' +
        '<p>程序无法启动，因为计算机中丢失 <b>' + v9263Esc(dll) + '</b>。</p>' +
        '<p>尝试重新安装该程序以解决此问题。</p>' +
        '<div class="v9263-btns"><button class="btn" data-v9263-recover="dll">重试</button>' +
        '<button class="btn primary" data-v9263-recover="dll">' + v9263Esc(v9263T('v9263_recover')) + '</button></div></div>';
    }
    if (modal === 'missing') {
      var m = V9263_MISSING[Math.floor(Date.now() / 1000) % V9263_MISSING.length];
      return '<div class="v9263-modal v9263-missing-modal"><h2>Reboot and Select Proper Boot Device</h2>' +
        '<p>' + v9263Esc(m) + '</p><p>演示故障 · 关键文件缺失</p>' +
        '<button class="btn primary" data-v9263-recover="missing">' + v9263Esc(v9263T('v9263_recover_all')) + '</button></div>';
    }
    return '';
  }
  function v9263EnsureOverlay() {
    if (!V9263_DOC || !V9263_DOC.body) return null;
    if (!V9263.overlay) {
      var el = V9263_DOC.createElement('div');
      el.id = 'v9263Overlay';
      el.className = 'v9263-overlay';
      V9263_DOC.body.appendChild(el);
      V9263.overlay = el;
    }
    return V9263.overlay;
  }
  function v9263ApplyVisual() {
    if (!V9263_DOC || !V9263_DOC.body) return;
    var body = V9263_DOC.body;
    V9263_CATALOG.forEach(function (f) { body.classList.remove(f.cls); });
    v9263ActiveIds().forEach(function (id) {
      var f = v9263FindFault(id);
      if (f) body.classList.add(f.cls);
    });
    var overlay = v9263EnsureOverlay();
    if (!overlay) return;
    var html = v9263OverlayHtml();
    overlay.innerHTML = html;
    overlay.style.display = html ? 'block' : 'none';
    if (html && typeof overlay.querySelectorAll === 'function') {
      var btns = overlay.querySelectorAll('[data-v9263-recover]');
      Array.prototype.forEach.call(btns, function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-v9263-recover');
          v9263ClearFault(id, 'overlay-button');
        });
      });
    }
  }

  /* ---------------- Chaos ---------------- */
  function v9263ChaosTick() {
    if (!V9263.s.chaos.on) return;
    var pool = V9263_CATALOG.map(function (f) { return f.id; });
    var n = 1 + Math.floor(Math.random() * 3);
    for (var i = 0; i < n; i++) {
      var id = pool[Math.floor(Math.random() * pool.length)];
      v9263Inject(id, 'chaos', true);
    }
    V9263.s.chaos.fired += n;
    v9263Save();
    v9263Log('9263: chaos fired ' + n + ' faults', 'warn');
  }
  function v9263SetChaos(on) {
    V9263.s.chaos.on = !!on;
    if (V9263.s.chaos.timer && typeof clearInterval === 'function') {
      try { clearInterval(V9263.s.chaos.timer); } catch (e) {}
    }
    V9263.s.chaos.timer = null;
    if (V9263.s.chaos.on && typeof setInterval === 'function') {
      V9263.s.chaos.timer = setInterval(v9263ChaosTick, 12000);
    }
    v9263Save();
    v9263Toast(v9263T(V9263.s.chaos.on ? 'v9263_chaos_on' : 'v9263_chaos_off'));
  }

  /* ---------------- Diagnostics ---------------- */
  function v9263Scan(opts) {
    var active = v9263ActiveIds();
    var findings = active.map(function (id) {
      var f = v9263FindFault(id);
      var issue = null;
      for (var i = 0; i < V9263_ISSUES.length; i++) if (V9263_ISSUES[i].fault === id) issue = V9263_ISSUES[i];
      return {
        fault: id,
        label: f ? v9263T(f.label) : id,
        severity: f ? f.sev : 'Unknown',
        issue: issue ? issue.id : '',
        evidence: 'active body class ' + (f ? f.cls : '') + ' / overlay state',
        recommendation: v9263T('v9263_recover') + ' → ' + id
      };
    });
    var report = {
      build: VTESTER9263.version,
      at: new Date().toISOString(),
      activeCount: active.length,
      active: active.slice(),
      findings: findings,
      clean: findings.length === 0,
      simulated: true,
      live: null
    };
    V9263.s.diag.scans.push({ at: report.at, activeCount: active.length, active: active.slice() });
    if (V9263.s.diag.scans.length > 30) V9263.s.diag.scans = V9263.s.diag.scans.slice(-30);
    V9263.s.diag.last = report;
    V9263.s.audit.scans++;
    v9263Save();
    if (!opts || !opts.silent) {
      v9263Api('/api/sys/stats', null, function (r) {
        if (r && r.ok) {
          report.live = { cpu: r.cpu_count, memory: r.memory };
          v9263Save();
        }
      });
    }
    return report;
  }
  function v9263FullAudit() {
    return {
      build: VTESTER9263.version,
      active: v9263ActiveIds(),
      issues: V9263_ISSUES.length,
      acknowledged: Object.keys(V9263.s.issues.ack).length,
      scans: V9263.s.diag.scans.length,
      chaos: V9263.s.chaos.on,
      audit: JSON.parse(JSON.stringify(V9263.s.audit))
    };
  }
  function v9263Export() {
    var data = { build: VTESTER9263.version, exportedAt: new Date().toISOString(), issues: V9263_ISSUES,
                 state: JSON.parse(JSON.stringify(V9263.s)), audit: v9263FullAudit() };
    V9263.s.audit.exports++;
    v9263Save();
    var text = JSON.stringify(data, null, 2);
    try { localStorage.setItem('win11_tester9263_export', text); } catch (e) {}
    return text;
  }

  /* ---------------- Render helpers ---------------- */
  function v9263Head(title, sub, tag) {
    return '<div class="v9263-head"><h1>' + v9263Esc(title) + '</h1><p>' + v9263Esc(sub) + '</p>' +
      '<span class="v9263-tag">' + v9263Esc(tag) + '</span></div>';
  }
  function v9263Section(title, inner) {
    return '<section class="v9263-sec"><h3>' + v9263Esc(title) + '</h3><div class="v9263-sec-body">' + inner + '</div></section>';
  }
  function v9263Note(text) { return '<div class="v9263-note">' + v9263Esc(text) + '</div>'; }

  function v9263RenderFaultLab(body) {
    if (!body) return null;
    var active = v9263ActiveIds();
    var cards = V9263_CATALOG.map(function (f) {
      var on = v9263IsActive(f.id);
      return '<div class="v9263-fcard ' + (on ? 'on' : '') + '">' +
        '<div class="v9263-fcard-top"><b>' + v9263Esc(v9263T(f.label)) + '</b>' +
        '<span class="v9263-sev s-' + v9263Esc(f.sev.toLowerCase()) + '">' + v9263Esc(f.sev) + '</span></div>' +
        '<p>' + v9263Esc(v9263T(f.desc)) + '</p>' +
        '<div class="v9263-btns">' +
        '<button class="btn" data-v9263-inject="' + f.id + '">' + v9263Esc(v9263T('v9263_inject')) + '</button>' +
        '<button class="btn primary" data-v9263-clear="' + f.id + '">' + v9263Esc(v9263T('v9263_recover')) + '</button>' +
        '</div></div>';
    }).join('');
    var act = active.length
      ? active.map(function (id) {
          var f = v9263FindFault(id);
          var sec = Math.max(0, Math.ceil(((V9263.s.faults.active[id] || {}).at + V9263_AUTO_MS - Date.now()) / 1000));
          return '<span class="v9263-chip">' + v9263Esc(id) + ' · ' + v9263T('v9263_auto_note', null, { n: sec }) + '</span>';
        }).join('')
      : '<span class="v9263-empty">' + v9263Esc(v9263T('v9263_none')) + '</span>';
    body.innerHTML = v9263Head(v9263T('app_faultlab9263'), v9263T('v9263_hub_sub'), 'LAB') +
      v9263Section(v9263T('v9263_active'), '<div class="v9263-chips">' + act + '</div>' +
        '<div class="v9263-btns"><button class="btn" id="v9263Chaos">' +
        v9263Esc(v9263T('v9263_chaos')) + ' · ' + (V9263.s.chaos.on ? 'ON' : 'OFF') + '</button>' +
        '<button class="btn primary" id="v9263RecoverAll">' + v9263Esc(v9263T('v9263_recover_all')) + '</button></div>') +
      v9263Section(v9263T('wn9263_fault'), '<div class="v9263-grid">' + cards + '</div>') +
      v9263Note(v9263T('v9263_demo_note'));

    function bind(attr, fn) {
      var els = body.querySelectorAll('[' + attr + ']');
      Array.prototype.forEach.call(els, function (el) {
        el.addEventListener('click', function () { fn(el.getAttribute(attr)); v9263RenderFaultLab(body); });
      });
    }
    bind('data-v9263-inject', function (id) { v9263Inject(id, 'lab'); });
    bind('data-v9263-clear', function (id) { v9263ClearFault(id, 'lab'); });
    var chaosBtn = body.querySelector('#v9263Chaos');
    if (chaosBtn) chaosBtn.addEventListener('click', function () { v9263SetChaos(!V9263.s.chaos.on); v9263RenderFaultLab(body); });
    var recBtn = body.querySelector('#v9263RecoverAll');
    if (recBtn) recBtn.addEventListener('click', function () { v9263ClearAll('button'); v9263RenderFaultLab(body); });
    return body;
  }

  function v9263RenderIssues(body) {
    if (!body) return null;
    var rows = V9263_ISSUES.map(function (iss) {
      var acked = !!V9263.s.issues.ack[iss.id];
      return '<div class="v9263-issue ' + (acked ? 'acked' : '') + '">' +
        '<div class="v9263-issue-top"><b>' + v9263Esc(iss.id) + ' · ' + v9263Esc(iss.title) + '</b>' +
        '<span class="v9263-sev s-' + iss.sev.toLowerCase() + '">' + v9263Esc(iss.sev) + '</span></div>' +
        '<div class="v9263-issue-meta"><span>' + v9263Esc(v9263T('v9263_status')) + ': ' + v9263Esc(iss.status) + '</span>' +
        '<span>' + v9263Esc(v9263T('v9263_sev')) + ': ' + v9263Esc(iss.sev) + '</span></div>' +
        '<p><b>' + v9263Esc(v9263T('v9263_repro')) + ':</b> ' + v9263Esc(iss.repro) + '</p>' +
        '<button class="btn" data-v9263-ack="' + v9263Esc(iss.id) + '">' +
        v9263Esc(acked ? v9263T('v9263_acked') : v9263T('v9263_ack')) + '</button></div>';
    }).join('');
    body.innerHTML = v9263Head(v9263T('app_knownissues9263'), v9263T('wn9263_ki_note'), 'LEDGER') +
      v9263Section(v9263T('wn9263_ki'), '<div class="v9263-issues">' + rows + '</div>') +
      v9263Note(v9263T('v9263_demo_note'));
    var els = body.querySelectorAll('[data-v9263-ack]');
    Array.prototype.forEach.call(els, function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-v9263-ack');
        V9263.s.issues.ack[id] = !V9263.s.issues.ack[id];
        v9263Save(); v9263RenderIssues(body);
      });
    });
    return body;
  }

  function v9263RenderDiag(body) {
    if (!body) return null;
    var last = V9263.s.diag.last;
    var findings = last && last.findings && last.findings.length
      ? last.findings.map(function (x) {
          return '<div class="v9263-finding"><b>' + v9263Esc(x.label) + '</b> <span>' +
            v9263Esc(x.severity) + '</span><br><small>' + v9263Esc(x.evidence) + '</small></div>';
        }).join('')
      : '<div class="v9263-empty">' + v9263Esc(v9263T('v9263_clean')) + '</div>';
    var hist = V9263.s.diag.scans.slice(-6).reverse().map(function (s) {
      return '<div class="v9263-hrow">' + v9263Esc(s.at) + ' · ' + s.activeCount + '</div>';
    }).join('') || '<div class="v9263-empty">—</div>';
    var report = last ? JSON.stringify(last, null, 2) : '—';
    body.innerHTML = v9263Head(v9263T('app_diagnostics9263'), v9263T('v9263_hub_sub'), 'SCAN') +
      v9263Section(v9263T('v9263_scan'), '<div class="v9263-btns"><button class="btn primary" id="v9263Scan">' +
        v9263Esc(v9263T('v9263_scan_run')) + '</button><button class="btn" id="v9263Export">' +
        v9263Esc(v9263T('v9263_export')) + '</button></div>' +
        '<div class="v9263-live" data-sys="1">' + v9263Esc(v9263T('v9263_live')) + ' · —</div>') +
      v9263Section(v9263T('v9263_findings'), '<div class="v9263-findings">' + findings + '</div>') +
      v9263Section(v9263T('v9263_history'), '<div class="v9263-history">' + hist + '</div>') +
      v9263Section(v9263T('v9263_report'), '<pre class="v9263-report">' + v9263Esc(report) + '</pre>');
    var sb = body.querySelector('#v9263Scan');
    if (sb) sb.addEventListener('click', function () { v9263Scan(); v9263RenderDiag(body); });
    var eb = body.querySelector('#v9263Export');
    if (eb) eb.addEventListener('click', function () { v9263Export(); v9263Toast(v9263T('v9263_export')); });
    if (typeof fetch === 'function') {
      v9263Api('/api/sys/stats', null, function (r) {
        if (!r || !r.ok) return;
        var el = body.querySelector('[data-sys]');
        if (el) el.textContent = v9263T('v9263_live') + ' · CPU ' + (r.cpu_count || '?') + ' cores · ' + (r.memory || 'n/a');
      });
    }
    return body;
  }

  var V9263_RENDER = {
    faultlab9263: v9263RenderFaultLab,
    knownissues9263: v9263RenderIssues,
    diagnostics9263: v9263RenderDiag
  };

  /* ---------------- Non-invasive hooks ---------------- */
  if (typeof AppWindows !== 'undefined' && typeof AppWindows._renderContent === 'function') {
    var v9263ContentOld = AppWindows._renderContent;
    AppWindows._renderContent = function (win, type, opts) {
      var out = v9263ContentOld.apply(this, arguments);
      if (V9263_RENDER[type]) {
        try { v9263RenderDiagTick(); } catch (e) {}
        return V9263_RENDER[type](win.querySelector('.win-body'), opts);
      }
      return out;
    };
    V9263.renderWrapper = true;
  }
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(VTESTER9263.types);
  if (typeof V231_CATS !== 'undefined') {
    VTESTER9263.types.forEach(function (t) { V231_CATS[t] = 'system'; });
  }
  if (typeof C4_GROUPS !== 'undefined') {
    C4_GROUPS.super9263 = V9263_ARGS.slice();
    if (typeof C4_GROUP_LABEL !== 'undefined') C4_GROUP_LABEL.super9263 = 'c4_g_super9263';
  }
  if (typeof C4_ARGS !== 'undefined') {
    V9263_ARGS.forEach(function (a) { if (C4_ARGS.indexOf(a) < 0) C4_ARGS.push(a); });
  }
  if (typeof t4123RunArg === 'function') {
    var v9263ArgOld = t4123RunArg;
    var V9263_APP_ARGS = {
      faultlab9263: 'faultlab9263', issues9263: 'knownissues9263', diag9263: 'diagnostics9263'
    };
    t4123RunArg = function (cmd, value) {
      var c = String(cmd || '');
      if (V9263_ARGS.indexOf(c) >= 0 && V9263_APP_ARGS[c]) {
        if (typeof AppWindows !== 'undefined' && AppWindows.open) AppWindows.open(V9263_APP_ARGS[c]);
        v9263Log('9263: opened ' + V9263_APP_ARGS[c]);
      }
      if (c === 'chaos9263') {
        v9263SetChaos(String(value || 'on') !== 'off');
      } else if (c === 'recover9263') {
        v9263ClearAll('command');
      } else if (c === 'audit9263') {
        v9263Log('9263 audit: ' + v9263ActiveIds().length + ' faults, ' +
          V9263.s.diag.scans.length + ' scans');
      } else if (c === 'faultlab9263' && value && v9263FindFault(String(value))) {
        v9263Inject(String(value), 'command');
      } else return v9263ArgOld.apply(this, arguments);
    };
  }
  function v9263RenderDiagTick() {
    var els = V9263_DOC && V9263_DOC.body ? V9263_DOC.body.querySelectorAll('[data-v9263-countdown]') : [];
    Array.prototype.forEach.call(els, function (el) {
      var id = el.getAttribute('data-v9263-countdown');
      var a = V9263.s.faults.active[id];
      if (a) {
        var sec = Math.max(0, Math.ceil((a.at + V9263_AUTO_MS - Date.now()) / 1000));
        el.textContent = v9263T('v9263_auto_note', null, { n: sec });
      }
    });
  }

  /* ---------------- Boot ---------------- */
  v9263Load();
  if (V9263_DOC) {
    if (V9263_DOC.readyState === 'loading') {
      V9263_DOC.addEventListener('DOMContentLoaded', function () { v9263ApplyVisual(); });
    } else {
      v9263ApplyVisual();
    }
    v9263ActiveIds().forEach(function (id) { v9263ArmTimer(id, V9263_AUTO_MS); });
    if (V9263.s.chaos.on && typeof setInterval === 'function') {
      V9263.s.chaos.timer = setInterval(v9263ChaosTick, 12000);
    }
  }

  window.__simulator9263 = {
    version: VTESTER9263.version,
    release: VTESTER9263.release,
    apps: VTESTER9263.types.slice(),
    render: V9263_RENDER,
    flags: { all: V9263_KEYS.slice(), groups: V9263_ORDER.slice(), is: v9263Flag, set: v9263SetFlag, count: function () {
      return V9263_KEYS.filter(function (k) { return v9263Flag(k); }).length;
    } },
    faults: {
      catalog: V9263_CATALOG.map(function (f) { return f.id; }),
      inject: v9263Inject, clear: v9263ClearFault, clearAll: v9263ClearAll,
      active: v9263ActiveIds, isActive: v9263IsActive,
      chaos: v9263SetChaos, apply: v9263ApplyVisual
    },
    issues: {
      ids: V9263_ISSUES.map(function (i) { return i.id; }),
      list: V9263_ISSUES.slice(),
      ack: function (id, on) { V9263.s.issues.ack[id] = on !== false; v9263Save(); }
    },
    diag: { scan: v9263Scan, report: function () { return V9263.s.diag.last; }, history: function () { return V9263.s.diag.scans.slice(); } },
    audit: v9263FullAudit, export: v9263Export,
    state: V9263
  };
})();
