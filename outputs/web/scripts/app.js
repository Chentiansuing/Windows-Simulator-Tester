(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ===== i18n 辅助 ===== */
  function _t(k, ctx) {
    if (window.__i18n && typeof window.__i18n.t === 'function') {
      return window.__i18n.t(k, ctx);
    }
    return k;
  }
  function _apply() {
    if (window.__i18n && typeof window.__i18n.apply === 'function') {
      window.__i18n.apply();
    }
  }

  var state = {
    disk: [], selected: null, edition: '', account: 'personal',
    userName: 'Administrator', deviceName: 'DESKTOP-7F3K9Q', installStart: 0,
    quickTiles: { wifi: true, bt: true, airplane: false, night: false, focus: false },
    theme: { mode: 'light', accent: '#0067c0', wall: 1 },
    uiDensity: 'comfortable', // v26.0：舒适 / 紧凑
    aeroGlass: true, // v26.1：Aero 玻璃开关
    aeroMode: 'acrylic', // v32.0：Aero 2.0 材质
    uiPreset: 'fluent', // v29.0：主题预设
    shellStyle: 'win11', // v30.0：原版全宽任务栏 / 悬浮任务栏
    volume: 62, brightness: 80,
    notes: '', npFile: '', folderSeq: 0, photoIndex: 1, storeInstalled: {},
    tempFiles: {}, tempDir: '', tempApi: false,
    update: { phase: 'idle', pct: 0, installed: false, available: true, checked: false, last: '', paused: 0 },
    recovery: { phase: 'idle', pct: 0, mode: '' },
    verTab: 'editions',
    openWindows: {}, // id -> win element
    winZCounter: 1000,
    // v6.0：虚拟桌面、资源管理器增强、新应用与 Edge 数据
    desktops: [{ id: 1, name: '' }], currentDesk: 1, deskSeq: 1,
    expFolders: {}, expView: 'icons', expSort: 'name', tempDeleted: {},
    paint: { color: '#1b2430', size: 6, tool: 'brush' },
    player: { index: 0, playing: false, pct: 0 },
    bookmarks: [
      { title: 'Microsoft', url: 'https://www.microsoft.com/windows/windows-11' },
      { title: 'Bing', url: 'https://www.bing.com' },
      { title: 'GitHub', url: 'https://github.com' }
    ],
    downloads: [{ name: 'Windows11.iso', done: true }],
    // v8.0：安装速度档位、辅助功能、深色模式、实时日志
    v8: {
      speed: 'standard',
      access: { narrator: false, magnifier: false, contrast: false, bigtext: false },
      encrypt: true,
      dark: false,
      log: [], logSeq: 0, logPaused: false,
      instStartAt: 0, instEndAt: 0
    },
    // v9.0：无人值守、安装源、清理、人脸、音效等
    v9: {
      source: '',
      unattend: { on: false, edition: true, key: true, partition: true, oobe: true },
      unattendRunning: false, unattendPaused: false, unattendStep: '',
      faceDone: false, m2Done: false,
      sound: false,
      bootMenuUsed: false, firstBoot: true,
      bloat: { 1: true, 2: true, 3: false, 4: true, 5: false },
      cleaned: 0
    }
  };

  var timers = [];
  var toastTimer = 0;
  var modalOpen = false;
  var okHandler = null;
  var screens = $$('.screen');

  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() {
    timers.forEach(clearTimeout); timers = [];
    try { if (state._raf) cancelAnimationFrame(state._raf); } catch(e){}
    if (state._clockTimer) { clearInterval(state._clockTimer); state._clockTimer = 0; }
    // v24.0：统一清理全局定时器句柄并归零，避免陈旧 ID 造成"以为在运行"的误判
    try { if (typeof _v9BmTimer !== 'undefined' && _v9BmTimer) { clearInterval(_v9BmTimer); _v9BmTimer = 0; } v9BootDetach(); } catch (e) {}
    try { if (typeof perfTimer !== 'undefined' && perfTimer) { clearInterval(perfTimer); perfTimer = 0; } } catch (e) {}
    try { if (typeof V15 !== 'undefined' && V15.focusTick) { clearInterval(V15.focusTick); V15.focusTick = 0; } } catch (e) {}
    try {
      if (typeof V18 !== 'undefined' && V18.capTimer) { clearInterval(V18.capTimer); V18.capTimer = 0; }
      if (typeof V18Focus !== 'undefined' && V18Focus.timer) { clearInterval(V18Focus.timer); V18Focus.timer = 0; }
    } catch (e) {}
    try {
      if (typeof V19 !== 'undefined') {
        if (V19.voiceTimer) { clearInterval(V19.voiceTimer); V19.voiceTimer = 0; }
        if (V19.gbTimer) { clearInterval(V19.gbTimer); V19.gbTimer = 0; }
      }
    } catch (e) {}
    try { if (typeof V20 !== 'undefined' && V20.recTimer) { clearInterval(V20.recTimer); V20.recTimer = 0; } } catch (e) {}
  }
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }
  function go(id) {
    if (!document.getElementById('s-' + id)) return;
    clearTimers();
    screens.forEach(function (s) { s.classList.toggle('active', s.id === 's-' + id); });
    // 安装界面的 Shift+F10 使用独立窗口层；回到桌面后移回桌面层，保持开始菜单在最上方。
    var targetLayer = id === 'desktop' ? $('#winLayer') : $('#setupWinLayer');
    if (targetLayer) {
      Object.values(state.openWindows).forEach(function (w) {
        if (w.parentElement !== targetLayer) targetLayer.appendChild(w);
      });
    }
    try { history.replaceState(null, '', '#' + id); } catch (e) { }
    closeStart(); closeNotif();
    updateVersionBadge(id);
    _apply();
    var h = hooks[id];
    if (h) h();
  }
  function closeStart() { var sm = $('#startMenu'); if (sm) sm.classList.remove('open'); }
  function closeNotif() { var nc = $('#notifCenter'); if (nc) nc.classList.remove('open'); }

  function openModal(opt) {
    $('#mTitle').textContent = opt.title || '';
    $('#mBody').innerHTML = opt.body || '';
    var ok = $('#mOk'), cancel = $('#mCancel');
    ok.textContent = opt.ok || _t('modal_default_ok');
    if (opt.cancel === null) { cancel.style.display = 'none'; }
    else { cancel.style.display = ''; cancel.textContent = opt.cancel || _t('modal_default_cancel'); }
    okHandler = opt.onOk || null;
    modalOpen = true;
    $('#modal').classList.add('open');
    if (opt.after) opt.after();
  }
  function closeModal() { modalOpen = false; okHandler = null; $('#modal').classList.remove('open'); }

  function updateVersionBadge() {
    var badge = $('#versionBadge');
    if (!badge) return;
    badge.textContent = '36.0 26300';
  }

  /* ============================================================
   * v4.0：主题、偏好与桌面个性化
   * ============================================================ */
  var PREFS_KEY = 'windows11_sim_prefs';
  var TEMP_KEY = 'windows11_sim_temp';
  var savePrefsTimer = 0;

  function loadPrefs() {
    try {
      var raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p.theme && p.theme.mode) state.theme.mode = p.theme.mode === 'dark' ? 'dark' : 'light';
        if (p.theme && p.theme.accent) state.theme.accent = p.theme.accent;
        if (p.theme && p.theme.wall) state.theme.wall = p.theme.wall;
        if (p.uiDensity === 'compact' || p.uiDensity === 'comfortable') state.uiDensity = p.uiDensity;
        if (typeof p.aeroGlass === 'boolean') state.aeroGlass = p.aeroGlass;
        if (['glass', 'acrylic', 'mica', 'solid'].indexOf(p.aeroMode) >= 0) state.aeroMode = p.aeroMode;
        if (typeof p.uiPreset === 'string') state.uiPreset = p.uiPreset;
        if (p.shellStyle === 'win11' || p.shellStyle === 'floating') state.shellStyle = p.shellStyle;
        if (typeof p.volume === 'number') state.volume = p.volume;
        if (typeof p.brightness === 'number') state.brightness = p.brightness;
        if (p.quick) {
          state.quickTiles.wifi = !!p.quick.wifi;
          state.quickTiles.bt = !!p.quick.bt;
          state.quickTiles.airplane = !!p.quick.airplane;
          state.quickTiles.night = !!p.quick.night;
        }
        if (typeof p.notes === 'string') state.notes = p.notes;
        if (typeof p.npFile === 'string' && p.npFile) state.npFile = p.npFile;
        if (p.store) state.storeInstalled = p.store;
        if (typeof p.photoIndex === 'number') state.photoIndex = p.photoIndex;
        if (p.update && p.update.installed) state.update.installed = true;
      }
    } catch (e) { /* 忽略损坏的本地偏好 */ }
    state.tempFiles = fsLocalAll();
  }
  function prefsSnapshot() {
    return {
      theme: state.theme, uiDensity: state.uiDensity, aeroGlass: state.aeroGlass,
      aeroMode: state.aeroMode, uiPreset: state.uiPreset, shellStyle: state.shellStyle,
      volume: state.volume, brightness: state.brightness,
      quick: { wifi: state.quickTiles.wifi, bt: state.quickTiles.bt,
               airplane: state.quickTiles.airplane, night: state.quickTiles.night },
      notes: state.notes, npFile: state.npFile,
      store: state.storeInstalled, photoIndex: state.photoIndex,
      update: { installed: state.update.installed }
    };
  }
  function savePrefs() {
    var prefs = prefsSnapshot();
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* 隐私模式忽略 */ }
    // v5.0：同时把设置写入服务器的 Temp 目录（延迟合并，避免滑块频繁请求）
    clearTimeout(savePrefsTimer);
    savePrefsTimer = setTimeout(function () {
      fsSave('settings.json', JSON.stringify(prefs, null, 2), null);
    }, 900);
  }

  /* ============================================================
   * v5.0：Temp 目录文件存储（服务器 API 优先，localStorage 兜底）
   * ============================================================ */
  function fsLocalAll() {
    try {
      var raw = localStorage.getItem(TEMP_KEY);
      var obj = raw ? JSON.parse(raw) : null;
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }
  function fsLocalSet(name, content) {
    try {
      var all = fsLocalAll();
      all[name] = content;
      localStorage.setItem(TEMP_KEY, JSON.stringify(all));
    } catch (e) { /* 配额或隐私模式 */ }
  }
  function fsSave(name, content, cb) {
    fsLocalSet(name, content);
    state.tempFiles[name] = content;
    var finished = false;
    function finish(ok, res) {
      if (finished) return;
      finished = true;
      if (cb) cb(ok, res);
    }
    try {
      fetch('api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ name: name, content: content })
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (j) {
        state.tempApi = true;
        if (j && j.dir) state.tempDir = j.dir;
        finish(true, j);
      }).catch(function () { finish(false, null); });
    } catch (e) { finish(false, null); }
    setTimeout(function () { finish(false, null); }, 1600);
  }
  function fsList(cb) {
    fetch('api/list', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        state.tempApi = true;
        if (j && j.dir) state.tempDir = j.dir;
        (j && j.files ? j.files : []).forEach(function (f) {
          var n = typeof f === 'string' ? f : (f && f.name);
          if (n && n !== 'settings.json' && !state.tempDeleted[n] && !(n in state.tempFiles)) state.tempFiles[n] = '';
        });
        if (cb) cb();
      })
      .catch(function () { if (cb) cb(); });
  }
  function fsLoad(name, cb) {
    fetch('api/load?name=' + encodeURIComponent(name), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        state.tempApi = true;
        state.tempFiles[name] = j && typeof j.content === 'string' ? j.content : '';
        if (cb) cb(state.tempFiles[name]);
      })
      .catch(function () {
        var all = fsLocalAll();
        if (typeof all[name] === 'string') state.tempFiles[name] = all[name];
        if (cb) cb(state.tempFiles[name] || '');
      });
  }
  function tempPathOf(name) {
    var dir = state.tempDir || '%TEMP%\\windows11-sim';
    return dir + '\\' + name;
  }
  function mixHex(hex, target, ratio) {
    var h = String(hex || '#0067c0').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    var tr = parseInt(target.slice(0, 2), 16), tg = parseInt(target.slice(2, 4), 16), tb = parseInt(target.slice(4, 6), 16);
    var m = function (a, c) { return Math.round(a + (c - a) * ratio).toString(16).padStart(2, '0'); };
    return '#' + m(r, tr) + m(g, tg) + m(b, tb);
  }
  function applyTheme() {
    var t = state.theme;
    document.body.dataset.theme = t.mode === 'dark' ? 'dark' : 'light';
    document.body.dataset.night = state.quickTiles.night ? '1' : '0';
    document.body.dataset.density = state.uiDensity === 'compact' ? 'compact' : 'comfortable';
    document.body.dataset.aero = state.aeroGlass ? 'on' : 'off';
    document.body.dataset.aeroMode = state.aeroGlass ? state.aeroMode : 'solid';
    document.body.dataset.preset = state.uiPreset || 'fluent';
    document.body.dataset.shell = state.shellStyle === 'floating' ? 'floating' : 'win11';
    var root = document.documentElement.style;
    root.setProperty('--accent', t.accent);
    root.setProperty('--accent-hover', mixHex(t.accent, 'ffffff', 0.16));
    root.setProperty('--accent-press', mixHex(t.accent, '000000', 0.12));
    var wall = $('#wall');
    if (wall) wall.dataset.wall = String(t.wall || 1);
    syncQuickPanel();
  }
  function syncQuickPanel() {
    $$('#quickPanel .qp-tile').forEach(function (b) {
      // v9.0：音效磁贴状态来自 state.v9.sound
      var on = b.dataset.qc === 'sound' ? state.v9.sound : !!state.quickTiles[b.dataset.qc];
      b.classList.toggle('on', on);
    });
    var st = $('#qsStatus');
    if (st) st.textContent = state.quickTiles.wifi ? _t('qs_connected') : _t('qs_disconnected');
    var br = $('#qsBright'), vol = $('#qsVol');
    if (br) { br.value = state.brightness; $('#qsBrightVal').textContent = String(state.brightness); }
    if (vol) { vol.value = state.volume; $('#qsVolVal').textContent = String(state.volume); }
  }

  /* ============================================================
   * 窗口管理系统
   * ============================================================ */
  var AppWindows = {
    _focusedId: null,
    // v24.0：应用级关窗清理钩子，各版本模块可注册以释放窗口专属定时器/状态
    _onDispose: null,
    _layer: function () {
      var active = $('.screen.active');
      return active && active.id === 's-desktop' ? $('#winLayer') : $('#setupWinLayer');
    },
    open: function (type, opts) {
      opts = opts || {};
      // 默认同类型单例；只有显式 multi:true 时才重复打开。
      var existingId = opts.id && state.openWindows[opts.id] ? opts.id : null;
      if (!existingId && !opts.multi) {
        Object.keys(state.openWindows).some(function (id) {
          if (state.openWindows[id].dataset.type === type) { existingId = id; return true; }
          return false;
        });
      }
      if (existingId) {
        this.focus(existingId);
        return state.openWindows[existingId];
      }
      var id = opts.id || type + '-' + Date.now() + '-' + Math.floor(Math.random() * 999);

      var layer = this._layer();
      if (!layer) return null;

      var win = document.createElement('div');
      win.className = 'app-window focused';
      win.dataset.id = id;
      win.dataset.type = type;
      win.dataset.desk = String(state.currentDesk);

      var size = {
        w: Math.min(opts.width || 820, Math.max(360, layer.clientWidth - 24)),
        h: Math.min(opts.height || 540, Math.max(220, layer.clientHeight - 24))
      };
      var all = Object.values(state.openWindows);
      var offsetX = (all.length % 8) * 26;
      var offsetY = (all.length % 8) * 22;
      var baseLeft = Math.max(20, Math.round((layer.clientWidth - size.w) / 2 + offsetX - 100));
      var baseTop = Math.max(20, Math.round((layer.clientHeight - size.h) / 2 + offsetY - 60));

      win.style.width = size.w + 'px';
      win.style.height = size.h + 'px';
      win.style.left = baseLeft + 'px';
      win.style.top = baseTop + 'px';
      win.style.zIndex = ++state.winZCounter;

      var title = opts.title || this._defaultTitle(type);
      var icon = opts.icon || this._defaultIcon(type);

      win.innerHTML =
        '<div class="win-bar">' +
          '<div class="win-icon">' + icon + '</div>' +
          '<div class="win-title">' + title + '</div>' +
          '<div class="win-ctrls">' +
            '<button class="win-btn min" title="' + _t('win_min') + '">' + this._svg('min') + '</button>' +
            '<button class="win-btn max" title="' + _t('win_max') + '">' + this._svg('max') + '</button>' +
            '<button class="win-btn close" title="' + _t('win_close') + '">' + this._svg('close') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="win-body"></div>' +
        '<div class="win-resize" title=""></div>';

      layer.appendChild(win);
      state.openWindows[id] = win;

      this._bindWindow(win, id);
      this._renderContent(win, type, opts);
      this.focus(id);
      this._onWindowChange();

      return win;
    },

    _defaultTitle: function (type) {
      var map = {
        explorer: _t('icon_pc'), cmd: '管理员: C:\\Windows\\System32\\cmd.exe',
        edge: 'Microsoft Edge', recycle: _t('icon_recycle'), settings: _t('app_settings'),
        terminal: 'Windows Terminal', setup: _t('setup_title'),
        calc: _t('app_calc'), notepad: _t('app_notepad'), photos: _t('app_photos'),
        store: _t('app_store'), paint: _t('app_paint'), clock: _t('app_clock'),
        player: _t('app_player'), camera: _t('app_camera'), mail: _t('app_mail'),
        weather: _t('app_weather')
      };
      return map[type] || type;
    },
    _defaultIcon: function (type) {
      var s = { width: 16, height: 16, viewBox: '0 0 24 24' };
      if (type === 'cmd' || type === 'terminal')
        return '<svg viewBox="0 0 16 16"><rect x="1" y="1" width="14" height="14" rx="1.5" fill="#0c0c0c"/><path d="M3.5 5.5l3 2.5-3 2.5M7.5 10.5h4" stroke="#4ec9b0" stroke-width="1.3" stroke-linecap="round"/></svg>';
      if (type === 'explorer')
        return '<svg viewBox="0 0 24 24"><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4l1.6 2H19.5A1.5 1.5 0 0 1 21 9.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5v-10Z" fill="#f5c04a" stroke="#c99a2e" stroke-width="1.2"/></svg>';
      if (type === 'edge')
        return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#0f9bd7"/><path d="M5 15c1.5-4 4.5-6 8-6 4 0 6 2 6 4.5 0 3.5-3.5 5.5-7 5.5-3 0-5.5-1-7-4Z" fill="#31c3f0"/></svg>';
      if (type === 'recycle')
        return '<svg viewBox="0 0 24 24" fill="none"><path d="M5 8h14l-1.2 11.4a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z" stroke="#4a5a6b" stroke-width="1.5"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8" stroke="#4a5a6b" stroke-width="1.5"/></svg>';
      if (type === 'settings')
        return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" fill="#0067c0"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" stroke="#0067c0" stroke-width="1.5" stroke-linecap="round"/></svg>';
      if (type === 'setup')
        return '<svg viewBox="0 0 24 24"><rect x="2" y="2" width="9" height="9" fill="#0067c0"/><rect x="13" y="2" width="9" height="9" fill="#0067c0"/><rect x="2" y="13" width="9" height="9" fill="#0067c0"/><rect x="13" y="13" width="9" height="9" fill="#0067c0"/></svg>';
      if (type === 'calc')
        return '<svg viewBox="0 0 16 16"><rect x="2.5" y="1.5" width="11" height="13" rx="1.6" fill="#4c9a2a"/><rect x="4.4" y="3.4" width="7.2" height="2.4" rx=".5" fill="#fff" opacity=".9"/><g fill="#fff"><circle cx="5.2" cy="8.4" r=".85"/><circle cx="8" cy="8.4" r=".85"/><circle cx="10.8" cy="8.4" r=".85"/><circle cx="5.2" cy="11.2" r=".85"/><circle cx="8" cy="11.2" r=".85"/><circle cx="10.8" cy="11.2" r=".85"/></g></svg>';
      if (type === 'notepad')
        return '<svg viewBox="0 0 16 16"><path d="M4 1.6h5l3 3v9.8H4V1.6Z" fill="#5c2d91"/><path d="M9 1.6v3h3" fill="#3f1d66"/><path d="M6 7h4M6 9h4M6 11h2.5" stroke="#fff" stroke-width="1" stroke-linecap="round"/></svg>';
      if (type === 'photos')
        return '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="10" rx="1.4" fill="#2b88d8"/><circle cx="5.6" cy="6.3" r="1.05" fill="#fff"/><path d="M2.6 12.1l3.3-3.2 2.2 2.1 2.2-2.6 3 3.1" stroke="#fff" stroke-width="1.2" stroke-linejoin="round" fill="none"/></svg>';
      if (type === 'store')
        return '<svg viewBox="0 0 16 16"><path d="M3.6 5h8.8l-.8 8.2H4.4L3.6 5Z" fill="#0067b8"/><path d="M6 5V3.9a2 2 0 0 1 4 0V5" stroke="#fff" stroke-width="1.2" fill="none"/></svg>';
      if (type === 'paint')
        return '<svg viewBox="0 0 16 16" fill="none"><path d="M8 2a6 6 0 0 0 0 12c1 0 1.6-.7 1.6-1.5 0-.5-.3-.9-.3-1.4 0-.7.6-1.3 1.4-1.3H12A2 2 0 0 0 14 7.8C14 4.6 11.3 2 8 2Z" stroke="#c2410c" stroke-width="1.2"/><circle cx="5.6" cy="6" r=".8" fill="#c2410c"/><circle cx="8.2" cy="4.8" r=".8" fill="#c2410c"/><circle cx="10.7" cy="6.2" r=".8" fill="#c2410c"/></svg>';
      if (type === 'clock')
        return '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke="#0f6cbd" stroke-width="1.3"/><path d="M8 4.6V8l2.4 1.6" stroke="#0f6cbd" stroke-width="1.3" stroke-linecap="round"/></svg>';
      if (type === 'player')
        return '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" fill="#c42b1c"/><path d="M6.5 5.2l4.2 2.8-4.2 2.8V5.2Z" fill="#fff"/></svg>';
      if (type === 'camera')
        return '<svg viewBox="0 0 16 16" fill="none"><rect x="1.6" y="4.4" width="12.8" height="9.2" rx="2" fill="#2b88d8"/><path d="M5.6 4.4l1-1.6h2.8l1 1.6" fill="#2b88d8"/><circle cx="8" cy="9" r="2.6" stroke="#fff" stroke-width="1.3"/></svg>';
      if (type === 'mail')
        return '<svg viewBox="0 0 16 16" fill="none"><rect x="1.8" y="3.4" width="12.4" height="9.2" rx="1.6" fill="#0f6cbd"/><path d="M2.4 4.4L8 8.8l5.6-4.4" stroke="#fff" stroke-width="1.2"/></svg>';
      if (type === 'weather')
        return '<svg viewBox="0 0 16 16" fill="none"><circle cx="6" cy="6" r="2.4" fill="#f5c04a"/><path d="M5.4 11.4h5.4a2.4 2.4 0 0 0 .2-4.8A3.2 3.2 0 0 0 5.4 7.4a2 2 0 0 0 0 4Z" fill="#bcd7f0"/></svg>';
      return '<svg viewBox="0 0 16 16"><rect x="1" y="1" width="14" height="14" rx="2" fill="#0067c0"/></svg>';
    },
    _svg: function (kind) {
      if (kind === 'close')
        return '<svg viewBox="0 0 10 10"><path d="M1 1l8 8M9 1l-8 8" stroke="currentColor" stroke-width="1.4"/></svg>';
      if (kind === 'min')
        return '<svg viewBox="0 0 10 10"><rect x="1.5" y="4.5" width="7" height="1" fill="currentColor"/></svg>';
      if (kind === 'max')
        return '<svg viewBox="0 0 10 10"><rect x="1.5" y="1.5" width="7" height="7" stroke="currentColor" stroke-width="1" fill="none"/></svg>';
      return '';
    },

    _bindWindow: function (win, id) {
      var self = this;
      var bar = win.querySelector('.win-bar');
      var startX, startY, origLeft, origTop, dragging = false;
      // v24.0：document 级监听器统一登记，关窗时解绑，避免 detached DOM 泄漏
      var docHandlers = [];
      function onDoc(type, fn) { docHandlers.push([type, fn]); document.addEventListener(type, fn); }
      win._dispose = function () {
        docHandlers.forEach(function (h) { document.removeEventListener(h[0], h[1]); });
        docHandlers = [];
      };

      bar.addEventListener('mousedown', function (e) {
        if (e.target.closest('.win-btn')) return;
        if (win.dataset.maxed === '1') return;
        self.focus(id);
        dragging = true;
        startX = e.clientX; startY = e.clientY;
        origLeft = win.offsetLeft; origTop = win.offsetTop;
        e.preventDefault();
      });
      onDoc('mousemove', function (e) {
        if (!dragging) return;
        var layer = win.parentElement;
        var maxX = layer.clientWidth - 40, maxY = layer.clientHeight - 40;
        win.style.left = Math.max(0, Math.min(maxX, origLeft + e.clientX - startX)) + 'px';
        win.style.top = Math.max(0, Math.min(maxY, origTop + e.clientY - startY)) + 'px';
      });
      onDoc('mouseup', function () { dragging = false; });

      // v3.0：双击标题栏最大化 / 还原
      bar.addEventListener('dblclick', function (e) {
        if (e.target.closest('.win-btn')) return;
        self.toggleMax(id);
      });

      // v3.0：右下角拖拽缩放
      var grip = win.querySelector('.win-resize');
      if (grip) {
        var rzStartX, rzStartY, rzW, rzH, resizing = false;
        grip.addEventListener('mousedown', function (e) {
          e.stopPropagation(); e.preventDefault();
          self.focus(id);
          resizing = true;
          rzStartX = e.clientX; rzStartY = e.clientY;
          rzW = win.offsetWidth; rzH = win.offsetHeight;
        });
        onDoc('mousemove', function (e) {
          if (!resizing) return;
          var w = Math.max(420, rzW + e.clientX - rzStartX);
          var h = Math.max(280, rzH + e.clientY - rzStartY);
          win.style.width = w + 'px';
          win.style.height = h + 'px';
          win.dataset.maxed = '0';
        });
        onDoc('mouseup', function () { resizing = false; });
      }

      win.addEventListener('mousedown', function () { self.focus(id); });

      win.querySelector('.win-btn.close').addEventListener('click', function (e) {
        e.stopPropagation(); self.close(id);
      });
      win.querySelector('.win-btn.min').addEventListener('click', function (e) {
        e.stopPropagation(); self.minimize(id);
      });
      win.querySelector('.win-btn.max').addEventListener('click', function (e) {
        e.stopPropagation(); self._showSnapPicker(id, this);
      });
    },

    focus: function (id) {
      var win = state.openWindows[id];
      if (!win) return;
      Object.values(state.openWindows).forEach(function (w) { w.classList.remove('focused'); });
      win.classList.add('focused');
      win.classList.remove('minimized');
      win.style.zIndex = ++state.winZCounter;
      this._focusedId = id;
      this._onWindowChange();
      // 聚焦窗口里的第一个可聚焦元素；若用户已点到某个输入框，不再抢占焦点
      var body = win.querySelector('.win-body');
      if (body) {
        var input = body.querySelector('input, textarea');
        if (input) later(function () {
          try {
            var ae = document.activeElement;
            if (ae && body.contains(ae) &&
                (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' ||
                 ae.tagName === 'SELECT' || ae.isContentEditable)) return;
            input.focus();
          } catch(e){}
        }, 50);
      }
    },
    close: function (id) {
      var win = state.openWindows[id];
      if (!win) return;
      if (win._dispose) win._dispose();
      // v24.0：清理该窗口的应用级状态（任务管理器进程缓存、全局定时器等）
      try { if (typeof V15 !== 'undefined' && V15.procs) delete V15.procs[id]; } catch (e) {}
      try { if (typeof AppWindows._onDispose === 'function') AppWindows._onDispose(win, id); } catch (e) {}
      win.remove();
      delete state.openWindows[id];
      if (this._focusedId === id) this._focusedId = null;
      this._onWindowChange();
    },
    minimize: function (id) {
      var win = state.openWindows[id];
      if (!win) return;
      win.classList.add('minimized');
      this._focusedId = null;
      this._onWindowChange();
    },
    toggleMax: function (id) {
      var win = state.openWindows[id];
      if (!win) return;
      if (win.dataset.maxed === '1') {
        win.style.width = win.dataset._w; win.style.height = win.dataset._h;
        win.style.left = win.dataset._l; win.style.top = win.dataset._t;
        win.dataset.maxed = '0';
        win.dataset._snapped = '0';
        win.dataset.snap = '';
      } else {
        if (win.dataset._snapped !== '1') {
          win.dataset._w = win.style.width; win.dataset._h = win.style.height;
          win.dataset._l = win.style.left; win.dataset._t = win.style.top;
        }
        var layer = win.parentElement;
        win.style.width = (layer.clientWidth - 20) + 'px';
        win.style.height = (layer.clientHeight - 20) + 'px';
        win.style.left = '10px'; win.style.top = '10px';
        win.dataset.maxed = '1';
        win.dataset.snap = 'full';
      }
    },
    // v6.0：贴靠布局（左/右半屏、四分之一、最大化）
    snap: function (id, mode) {
      var win = state.openWindows[id];
      if (!win) return;
      var layer = win.parentElement;
      if (!layer) return;
      var W = layer.clientWidth, H = layer.clientHeight, m = 10;
      if (win.dataset.maxed !== '1' && win.dataset._snapped !== '1') {
        win.dataset._w = win.style.width; win.dataset._h = win.style.height;
        win.dataset._l = win.style.left; win.dataset._t = win.style.top;
      }
      win.dataset._snapped = '1';
      win.dataset.snap = mode;
      win.dataset.maxed = mode === 'full' ? '1' : '0';
      var halfW = Math.round((W - 3 * m) / 2);
      var halfH = Math.round((H - 3 * m) / 2);
      var x = m, y = m, w = W - 2 * m, h = H - 2 * m;
      if (mode === 'left') { w = halfW; }
      else if (mode === 'right') { w = halfW; x = W - m - halfW; }
      else if (mode === 'tl') { w = halfW; h = halfH; }
      else if (mode === 'bl') { w = halfW; h = halfH; y = H - m - halfH; }
      else if (mode === 'tr') { w = halfW; h = halfH; x = W - m - halfW; }
      else if (mode === 'br') { w = halfW; h = halfH; x = W - m - halfW; y = H - m - halfH; }
      win.style.left = x + 'px'; win.style.top = y + 'px';
      win.style.width = w + 'px'; win.style.height = h + 'px';
      this.focus(id);
    },
    restore: function (id) {
      var win = state.openWindows[id];
      if (!win) return;
      if (win.dataset._w) {
        win.style.width = win.dataset._w; win.style.height = win.dataset._h;
        win.style.left = win.dataset._l; win.style.top = win.dataset._t;
      }
      win.dataset.maxed = '0';
      win.dataset._snapped = '0';
      win.dataset.snap = '';
    },
    _showSnapPicker: function (id, anchor) {
      var picker = $('#snapPicker'), desk = $('#s-desktop');
      if (!picker || !desk) return;
      state._snapTarget = id;
      picker.classList.add('open');
      var r = anchor.getBoundingClientRect(), base = desk.getBoundingClientRect();
      var w = picker.offsetWidth || 214, h = picker.offsetHeight || 240;
      var left = Math.max(8, Math.min(r.left - base.left - w + 34, desk.clientWidth - w - 8));
      var top = Math.min(r.bottom - base.top + 6, desk.clientHeight - h - 60);
      picker.style.left = left + 'px';
      picker.style.top = Math.max(8, top) + 'px';
    },
    // v6.0：虚拟桌面 - 仅显示当前桌面的窗口
    syncDesk: function () {
      Object.keys(state.openWindows).forEach(function (id) {
        var w = state.openWindows[id];
        w.classList.toggle('hidden-desk', String(w.dataset.desk || 1) !== String(state.currentDesk));
      });
    },
    closeAll: function () {
      var self = this;
      Object.keys(state.openWindows).forEach(function (id) {
        var win = state.openWindows[id];
        if (win._dispose) win._dispose();
        try { if (typeof V15 !== 'undefined' && V15.procs) delete V15.procs[id]; } catch (e) {}
        try { if (typeof AppWindows._onDispose === 'function') AppWindows._onDispose(win, id); } catch (e) {}
        win.remove();
      });
      state.openWindows = {};
      self._focusedId = null;
      self._onWindowChange();
    },

    _onWindowChange: function () {
      var self = this;
      this.syncDesk();
      var types = {};
      Object.values(state.openWindows).forEach(function (w) {
        if (String(w.dataset.desk || 1) !== String(state.currentDesk)) return;
        var t = w.dataset.type;
        if (!types[t]) types[t] = [];
        types[t].push(w.dataset.id);
      });
      // 任务栏 running icon 高亮
      $$('.tb-btn.running').forEach(function (btn) {
        var winType = btn.dataset.winType;
        if (!winType) return;
        btn.classList.toggle('active', !!types[winType]);
      });
      // v3.0：任务栏显示已打开窗口（v6.0 只显示当前桌面）
      var host = $('#tbWins');
      if (!host) return;
      host.innerHTML = '';
      Object.keys(state.openWindows).forEach(function (id) {
        var w = state.openWindows[id];
        if (String(w.dataset.desk || 1) !== String(state.currentDesk)) return;
        var type = w.dataset.type;
        var title = (w.querySelector('.win-title') || {}).textContent || self._defaultTitle(type);
        var b = document.createElement('button');
        b.className = 'tb-win' +
          (w.classList.contains('minimized') ? ' min' : '') +
          (self._focusedId === id && !w.classList.contains('minimized') ? ' active' : '');
        b.dataset.id = id;
        b.title = title;
        b.innerHTML = self._defaultIcon(type) + '<span>' + title + '</span>';
        host.appendChild(b);
      });
    },

    // v3.0：语言切换后刷新已打开窗口的标题与按钮提示
    retitleAll: function () {
      var self = this;
      Object.keys(state.openWindows).forEach(function (id) {
        var w = state.openWindows[id];
        var t = w.querySelector('.win-title');
        if (t) t.textContent = self._defaultTitle(w.dataset.type);
        var mn = w.querySelector('.win-btn.min'), mx = w.querySelector('.win-btn.max'), cl = w.querySelector('.win-btn.close');
        if (mn) mn.title = _t('win_min');
        if (mx) mx.title = _t('win_max');
        if (cl) cl.title = _t('win_close');
      });
      this._onWindowChange();
    },

    /* ========== 窗口内容渲染 ========== */
    _renderContent: function (win, type, opts) {
      var body = win.querySelector('.win-body');
      if (type === 'explorer') this._renderExplorer(body, opts);
      else if (type === 'cmd' || type === 'terminal') this._renderCmd(body, win);
      else if (type === 'edge') this._renderEdge(body);
      else if (type === 'recycle') this._renderRecycle(body);
      else if (type === 'settings') this._renderSettings(body, opts.page);
      else if (type === 'setup') this._renderSetupUpgrade(body, win);
      else if (type === 'calc') this._renderCalc(body);
      else if (type === 'notepad') this._renderNotepad(body, opts);
      else if (type === 'photos') this._renderPhotos(body);
      else if (type === 'store') this._renderStore(body);
      else if (type === 'paint') this._renderPaint(body);
      else if (type === 'clock') this._renderClock(body);
      else if (type === 'player') this._renderMedia(body);
      else if (type === 'camera') v13RenderCamera(body);
      else if (type === 'mail') v13RenderMail(body);
      else if (type === 'weather') v13RenderWeather(body);
    },

    _renderExplorer: function (body, opts) {
      var self = this;
      var navItems = [
        { id: 'quick', label: _t('exp_quick'), icon: '<svg viewBox="0 0 16 16"><path d="M8 2l2 4 4.5.6-3.4 3.2.9 4.6L8 12.5 4 14.4l.9-4.6L1.5 6.6 6 6Z" fill="#f5c04a"/></svg>' },
        { id: 'pc', label: _t('icon_pc'), icon: '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="9" rx="1" stroke="#0067c0" stroke-width="1.2" fill="none"/><path d="M6 13h4M8 12v1.5" stroke="#0067c0" stroke-width="1.2"/></svg>' },
        { id: 'desktop', label: _t('exp_desktop'), icon: '<svg viewBox="0 0 16 16"><rect x="3" y="2" width="10" height="7" rx="1" stroke="#4a5a6b" stroke-width="1.2" fill="none"/><path d="M6 13h4M8 9v4" stroke="#4a5a6b" stroke-width="1.2"/></svg>' },
        { id: 'docs', label: _t('exp_docs'), icon: '<svg viewBox="0 0 16 16"><path d="M4 2h5l3 3v9H4V2Z" stroke="#4a5a6b" stroke-width="1.2" fill="none"/></svg>' },
        { id: 'dl', label: _t('exp_dl'), icon: '<svg viewBox="0 0 16 16" fill="none"><path d="M8 2v7M5.5 6.5L8 9l2.5-2.5M3 13h10" stroke="#4a5a6b" stroke-width="1.3" stroke-linecap="round"/></svg>' },
        { id: 'pics', label: _t('exp_pics'), icon: '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="10" rx="1" stroke="#4a5a6b" stroke-width="1.2" fill="none"/><circle cx="5.5" cy="6.5" r="1" fill="#4a5a6b"/><path d="M2.5 12l3.5-3 3 2.5 2.5-2 2 2.5" stroke="#4a5a6b" stroke-width="1.2" fill="none"/></svg>' },
        { id: 'music', label: _t('exp_music'), icon: '<svg viewBox="0 0 16 16" fill="none"><path d="M5 11V5l8-1v6" stroke="#4a5a6b" stroke-width="1.3" stroke-linecap="round"/><circle cx="5" cy="11" r="1.6" fill="#4a5a6b"/><circle cx="13" cy="10" r="1.6" fill="#4a5a6b"/></svg>' },
        { id: 'temp', label: _t('exp_temp'), icon: '<svg viewBox="0 0 16 16" fill="none"><path d="M4 2.5h8v11H4z" stroke="#4a5a6b" stroke-width="1.2"/><path d="M6 5.5h4M6 8h4M6 10.5h2.5" stroke="#4a5a6b" stroke-width="1.1" stroke-linecap="round"/></svg>' }
      ];

      var driveIcon = '<svg viewBox="0 0 32 32"><rect x="4" y="4" width="24" height="24" rx="4" fill="#0067c0"/><text x="16" y="21" text-anchor="middle" fill="#fff" font-size="12" font-weight="600">C:</text></svg>';
      var driveIconD = '<svg viewBox="0 0 32 32"><rect x="4" y="4" width="24" height="24" rx="4" fill="#4c9a2a"/><text x="16" y="21" text-anchor="middle" fill="#fff" font-size="12" font-weight="600">D:</text></svg>';
      var folderIcon = '<svg viewBox="0 0 32 32"><path d="M3 9a2 2 0 0 1 2-2h7l2 3h13a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z" fill="#f5c04a" stroke="#c99a2e" stroke-width="1"/></svg>';
      var pcIcon = AppWindows._defaultIcon('explorer');
      var rcIcon = '<svg viewBox="0 0 24 24" fill="none"><path d="M5 8h14l-1.2 11.4a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z" stroke="#4a5a6b" stroke-width="1.5"/></svg>';
      var setupIcon = '<svg viewBox="0 0 32 32"><rect x="4" y="4" width="24" height="24" rx="6" fill="#0067c0"/><g fill="#fff"><rect x="11" y="11" width="4.5" height="4.5"/><rect x="16.5" y="11" width="4.5" height="4.5"/><rect x="11" y="16.5" width="4.5" height="4.5"/><rect x="16.5" y="16.5" width="4.5" height="4.5"/></g></svg>';
      var docIcon = '<svg viewBox="0 0 32 32"><path d="M7 4h13l5 5v19H7V4Z" fill="#2b579a"/><path d="M7 4h13v5h5" stroke="#1e3f6b" stroke-width="1" fill="none"/></svg>';
      var txtIcon = '<svg viewBox="0 0 32 32"><path d="M7 4h13l5 5v19H7V4Z" fill="#f5f7fa" stroke="#8b98aa" stroke-width="1"/><path d="M10 12h11M10 16h11M10 20h8" stroke="#6b7888" stroke-width="1.4" stroke-linecap="round"/></svg>';
      var xlsIcon = '<svg viewBox="0 0 32 32"><rect x="5" y="4" width="22" height="24" rx="1" fill="#217346"/><text x="16" y="23" text-anchor="middle" fill="#fff" font-size="14" font-weight="700">X</text></svg>';
      var exeIcon = '<svg viewBox="0 0 32 32"><rect x="5" y="4" width="22" height="24" rx="4" fill="#0067c0"/><text x="16" y="22" text-anchor="middle" fill="#fff" font-size="9" font-weight="600">EXE</text></svg>';
      var jpgIcon = '<svg viewBox="0 0 32 32"><rect x="3" y="4" width="26" height="24" rx="2" fill="#f0a04a"/><rect x="6" y="7" width="20" height="14" fill="#5ab4d9"/><circle cx="10" cy="11" r="2" fill="#ffd75e"/><path d="M6 21l6-5 4 3 3-2 6 4" stroke="#fff" stroke-width="1.2" fill="none"/></svg>';
      var mp3Icon = '<svg viewBox="0 0 32 32"><rect x="5" y="4" width="22" height="24" rx="4" fill="#c42b1c"/><circle cx="16" cy="20" r="4" fill="#fff"/></svg>';
      var isoIcon = '<svg viewBox="0 0 32 32"><rect x="4" y="4" width="24" height="24" rx="3" fill="#5c2d91"/><text x="16" y="21" text-anchor="middle" fill="#fff" font-size="8" font-weight="600">ISO</text></svg>';

      var contentMap = {
        pc: [
          { name: _t('exp_local_disk') + ' (C:)', type: 'drive', target: 'c', icon: driveIcon },
          { name: _t('exp_data_disk') + ' (D:)', type: 'drive', target: 'd', icon: driveIconD }
        ],
        c: [
          { name: 'Windows', type: 'folder', target: 'c-win', icon: folderIcon },
          { name: 'Users', type: 'folder', target: 'c-users', icon: folderIcon },
          { name: 'Program Files', type: 'folder', target: 'c-pf', icon: folderIcon }
        ],
        'c-win': [
          { name: 'System32', type: 'folder', target: 'c-sys', icon: folderIcon },
          { name: 'explorer.exe', type: 'file', icon: exeIcon },
          { name: 'notepad.exe', type: 'file', icon: exeIcon }
        ],
        'c-sys': [
          { name: 'cmd.exe', type: 'file', icon: exeIcon },
          { name: 'kernel32.dll', type: 'file', icon: exeIcon }
        ],
        'c-users': [
          { name: state.userName || 'Administrator', type: 'folder', target: 'c-user', icon: folderIcon }
        ],
        'c-user': [
          { name: _t('exp_desktop'), type: 'folder', target: 'desktop', icon: folderIcon },
          { name: _t('exp_docs'), type: 'folder', target: 'docs', icon: folderIcon },
          { name: _t('exp_dl'), type: 'folder', target: 'dl', icon: folderIcon },
          { name: _t('exp_pics'), type: 'folder', target: 'pics', icon: folderIcon },
          { name: _t('exp_appdata'), type: 'folder', target: 'c-appdata', icon: folderIcon }
        ],
        'c-appdata': [
          { name: 'Local', type: 'folder', target: 'c-local', icon: folderIcon }
        ],
        'c-local': [
          { name: _t('exp_temp'), type: 'folder', target: 'temp', icon: folderIcon }
        ],
        'c-pf': [],
        d: [
          { name: _t('folder_new'), type: 'folder', target: 'd-new', icon: folderIcon },
          { name: 'backup', type: 'folder', target: 'd-backup', icon: folderIcon }
        ],
        'd-new': [],
        'd-backup': [
          { name: 'Windows11.iso', type: 'file', icon: isoIcon }
        ],
        desktop: [
          { name: _t('icon_pc'), type: 'shortcut', target: 'pc', icon: pcIcon },
          { name: _t('icon_recycle'), type: 'shortcut', app: 'recycle', icon: rcIcon },
          { name: _t('icon_reinstall'), type: 'shortcut', app: 'setup', icon: setupIcon }
        ],
        docs: [
          { name: '演示文档.docx', type: 'file', icon: docIcon },
          { name: '工作计划.xlsx', type: 'file', icon: xlsIcon },
          { name: '说明.txt', type: 'file', app: 'notepad', icon: docIcon }
        ],
        dl: [
          { name: 'setup.exe', type: 'file', icon: exeIcon }
        ],
        pics: [
          { name: _t('ph_caption_1') + '.jpg', type: 'file', app: 'photos', icon: jpgIcon },
          { name: _t('ph_caption_2') + '.jpg', type: 'file', app: 'photos', icon: jpgIcon }
        ],
        music: [
          { name: '歌曲.mp3', type: 'file', icon: mp3Icon }
        ],
        temp: [],
        quick: []
      };
      var titles = {
        quick: _t('exp_quick'), pc: _t('icon_pc'), desktop: _t('exp_desktop'),
        docs: _t('exp_docs'), dl: _t('exp_dl'), pics: _t('exp_pics'), music: _t('exp_music'),
        temp: _t('exp_temp'),
        c: _t('exp_local_disk') + ' (C:)', d: _t('exp_data_disk') + ' (D:)',
        'c-win': 'Windows', 'c-users': 'Users', 'c-pf': 'Program Files',
        'c-sys': 'System32', 'c-user': state.userName || 'Administrator',
        'c-appdata': _t('exp_appdata'), 'c-local': 'Local',
        'd-new': _t('folder_new'), 'd-backup': 'backup'
      };
      var parents = {
        c: 'pc', d: 'pc', 'c-win': 'c', 'c-users': 'c', 'c-pf': 'c', 'c-sys': 'c-win',
        'c-user': 'c-users', 'c-appdata': 'c-user', 'c-local': 'c-appdata', temp: 'c-local',
        'd-new': 'd', 'd-backup': 'd'
      };

      // v6.0：合并本次会话中新建的文件夹
      Object.keys(state.expFolders).forEach(function (fid) {
        var f = state.expFolders[fid];
        if (!contentMap[fid]) contentMap[fid] = [];
        titles[fid] = f.name;
        parents[fid] = f.parent;
        if (!contentMap[f.parent]) contentMap[f.parent] = [];
        var has = contentMap[f.parent].some(function (x) { return x.target === fid; });
        if (!has) contentMap[f.parent].push({ name: f.name, type: 'folder', target: fid, icon: folderIcon });
      });

      var startPath = contentMap[opts.path] ? opts.path : 'pc';
      var tabs = [{ current: startPath, stack: [startPath] }];
      var active = 0;
      var selName = '', selPath = '';

      function tab() { return tabs[active]; }

      function pathOf(id) {
        var segs = [];
        var cur = id;
        while (cur) { segs.unshift({ id: cur, label: titles[cur] || cur }); cur = parents[cur]; }
        return segs;
      }

      function tempItems() {
        return Object.keys(state.tempFiles).sort().filter(function (n) {
          return n !== 'settings.json';
        }).map(function (n) {
          return { name: n, type: 'file', file: n, icon: txtIcon };
        });
      }

      function renderTabs() {
        var host = body.querySelector('.exp-tabs'); if (!host) return;
        host.innerHTML = tabs.map(function (t, i) {
          var label = titles[t.current] || t.current;
          return '<div class="exp-tab' + (i === active ? ' active' : '') + '" data-tab="' + i + '" title="' + label + '">' +
            '<span>' + label + '</span>' +
            '<button class="tab-close" data-tabclose="' + i + '" title="' + _t('exp_close_tab') + '">×</button></div>';
        }).join('') + '<button class="exp-newtab" id="expNewTab" title="' + _t('exp_tab_new') + '">+</button>';
      }

      function visibleItems() {
        var t = tab();
        if (t.current === 'temp') contentMap.temp = tempItems();
        var items = (contentMap[t.current] || []).slice();
        var qEl = body.querySelector('#expSearch');
        var q = qEl ? qEl.value.trim().toLowerCase() : '';
        if (q) items = items.filter(function (it) { return String(it.name).toLowerCase().indexOf(q) >= 0; });
        var sort = state.expSort || 'name';
        items.sort(function (a, b) {
          var af = a.type === 'file' ? 1 : 0, bf = b.type === 'file' ? 1 : 0;
          if (af !== bf) return af - bf;
          if (sort === 'type' && a.type !== b.type) return String(a.type) < String(b.type) ? -1 : 1;
          return String(a.name).localeCompare(String(b.name));
        });
        return items;
      }

      function renderList() {
        var t = tab();
        var items = visibleItems();
        var container = body.querySelector('.explorer__files');
        container.className = 'explorer__files' + (state.expView === 'list' ? ' list' : '');
        container.innerHTML = items.map(function (it) {
          var sel = selName && selPath === t.current && selName === it.name ? ' sel' : '';
          return '<div class="explorer__file' + sel + '" data-name="' + it.name + '"' +
            ' data-target="' + (it.target || '') + '" data-app="' + (it.app || '') + '"' +
            ' data-file="' + (it.file || '') + '">' +
            '<div class="fi-icon">' + it.icon + '</div>' +
            '<div class="fi-name">' + it.name + '</div></div>';
        }).join('');
        var pathEl = body.querySelector('.explorer__path');
        pathEl.innerHTML = pathOf(t.current).map(function (s) {
          return '<span class="seg" data-path="' + s.id + '">' + s.label + '</span>';
        }).join('<span class="sep">›</span>');
        var empty = body.querySelector('.explorer__empty');
        var qEl = body.querySelector('#expSearch');
        container.style.display = items.length ? '' : 'none';
        empty.style.display = items.length ? 'none' : '';
        empty.textContent = qEl && qEl.value.trim() ? _t('exp_no_match') : _t('exp_empty');
        var back = body.querySelector('#expBack');
        if (back) back.disabled = t.stack.length < 2;
        var viewBtn = body.querySelector('#expView');
        if (viewBtn) viewBtn.textContent = state.expView === 'list' ? _t('exp_view_icons') : _t('exp_view_list');
        var sortSel = body.querySelector('#expSort');
        if (sortSel) sortSel.value = state.expSort;
        body.querySelectorAll('.nav-item').forEach(function (x) {
          x.classList.toggle('active', x.dataset.id === t.current);
        });
        renderTabs();
      }

      function navigate(id) {
        if (!id || (!contentMap[id] && id !== 'temp')) return;
        var t = tab();
        t.current = id;
        selName = '';
        if (t.stack[t.stack.length - 1] !== id) t.stack.push(id);
        renderList();
      }

      function newFolder() {
        var t = tab();
        if (t.current === 'temp' || t.current === 'quick') { toast(_t('exp_protected')); return; }
        state.folderSeq++;
        var id = 'fx' + Date.now() + '-' + state.folderSeq;
        var name = _t('folder_new') + (state.folderSeq > 1 ? ' (' + state.folderSeq + ')' : '');
        state.expFolders[id] = { name: name, parent: t.current };
        contentMap[id] = [];
        titles[id] = name; parents[id] = t.current;
        (contentMap[t.current] = contentMap[t.current] || []).unshift({ name: name, type: 'folder', target: id, icon: folderIcon });
        renderList();
        toast(_t('exp_folder_created', { name: name }));
      }

      function deleteSelected() {
        var t = tab();
        if (!selName || selPath !== t.current) { toast(_t('exp_protected')); return; }
        var items = contentMap[t.current] || [];
        var idx = -1, item = null;
        items.forEach(function (x, i) { if (x.name === selName) { idx = i; item = x; } });
        if (!item) return;
        if (item.target && state.expFolders[item.target]) {
          var removed = item.target;
          Object.keys(state.expFolders).forEach(function (fid) {
            if (fid === removed || state.expFolders[fid].parent === removed) delete state.expFolders[fid];
          });
          items.splice(idx, 1);
          selName = ''; renderList();
          toast(_t('exp_deleted', { name: item.name }));
          return;
        }
        if (item.file && Object.prototype.hasOwnProperty.call(state.tempFiles, item.file)) {
          delete state.tempFiles[item.file];
          state.tempDeleted[item.file] = true;
          try {
            var all = fsLocalAll();
            delete all[item.file];
            localStorage.setItem(TEMP_KEY, JSON.stringify(all));
          } catch (e) { /* 忽略本地存储异常 */ }
          selName = ''; renderList();
          toast(_t('exp_deleted', { name: item.name }));
          return;
        }
        toast(_t('exp_protected'));
      }

      body.className = 'explorer';
      body.innerHTML =
        '<div class="exp-tabs"></div>' +
        '<div class="explorer__body">' +
          '<div class="explorer__nav">' +
            '<div class="nav-hd">' + _t('exp_quick') + '</div>' +
            navItems.map(function (n) {
              return '<div class="nav-item" data-id="' + n.id + '">' + n.icon + '<span>' + n.label + '</span></div>';
            }).join('') +
          '</div>' +
          '<div class="explorer__main">' +
            '<div class="explorer__ribbon">' +
              '<button id="expBack" title="' + _t('exp_back') + '">‹ ' + _t('exp_back') + '</button>' +
              '<button>' + _t('exp_file') + '</button><button>' + _t('exp_home') + '</button>' +
              '<button>' + _t('exp_share') + '</button><button>' + _t('exp_view') + '</button>' +
            '</div>' +
            '<div class="exp-tools">' +
              '<button id="expNewFolder">' + _t('exp_new_folder') + '</button>' +
              '<button id="expDelete">' + _t('exp_delete') + '</button>' +
              '<span class="grow"></span>' +
              '<select id="expSort" title="' + _t('exp_sort') + '">' +
                '<option value="name">' + _t('exp_sort') + ': ' + _t('exp_sort_name') + '</option>' +
                '<option value="type">' + _t('exp_sort') + ': ' + _t('exp_sort_type') + '</option>' +
              '</select>' +
              '<button id="expView">' + _t('exp_view_list') + '</button>' +
              '<input id="expSearch" placeholder="' + _t('exp_search_ph') + '" autocomplete="off" spellcheck="false">' +
            '</div>' +
            '<div class="explorer__path"></div>' +
            '<div class="explorer__content">' +
              '<div class="explorer__files"></div>' +
              '<div class="explorer__empty">' + _t('exp_empty') + '</div>' +
            '</div>' +
          '</div>' +
        '</div>';

      // 标签页
      body.querySelector('.exp-tabs').addEventListener('click', function (e) {
        var close = e.target.closest('[data-tabclose]');
        if (close) {
          e.stopPropagation();
          var idx = Number(close.dataset.tabclose);
          if (tabs.length <= 1) {
            tabs[0] = { current: 'pc', stack: ['pc'] };
            active = 0;
          } else {
            tabs.splice(idx, 1);
            if (active >= tabs.length) active = tabs.length - 1;
            else if (active > idx) active--;
          }
          renderList();
          return;
        }
        var tabEl = e.target.closest('[data-tab]');
        if (tabEl) { active = Number(tabEl.dataset.tab); renderList(); return; }
        if (e.target.closest('#expNewTab')) {
          tabs.push({ current: 'quick', stack: ['quick'] });
          active = tabs.length - 1;
          renderList();
        }
      });

      body.querySelectorAll('.nav-item').forEach(function (ni) {
        ni.addEventListener('click', function () {
          var t = tab();
          t.current = ni.dataset.id;
          t.stack = [ni.dataset.id];
          selName = '';
          renderList();
        });
      });
      var backBtn = body.querySelector('#expBack');
      if (backBtn) backBtn.addEventListener('click', function () {
        var t = tab();
        if (t.stack.length < 2) return;
        t.stack.pop();
        t.current = t.stack[t.stack.length - 1];
        selName = '';
        renderList();
      });
      body.querySelector('.explorer__path').addEventListener('click', function (e) {
        var seg = e.target.closest('.seg'); if (!seg) return;
        var t = tab();
        var idx = -1;
        for (var i = 0; i < t.stack.length; i++) if (t.stack[i] === seg.dataset.path) idx = i;
        if (idx >= 0) { t.stack = t.stack.slice(0, idx + 1); t.current = t.stack[t.stack.length - 1]; renderList(); }
        else navigate(seg.dataset.path);
      });

      // v6.0：工具栏（新建、删除、排序、视图、搜索）
      body.querySelector('#expNewFolder').addEventListener('click', newFolder);
      body.querySelector('#expDelete').addEventListener('click', deleteSelected);
      body.querySelector('#expSort').addEventListener('change', function () {
        state.expSort = this.value; renderList();
      });
      body.querySelector('#expView').addEventListener('click', function () {
        state.expView = state.expView === 'list' ? 'icons' : 'list';
        renderList();
      });
      body.querySelector('#expSearch').addEventListener('input', function () { renderList(); });

      var filesEl = body.querySelector('.explorer__files');
      filesEl.addEventListener('click', function (e) {
        var f = e.target.closest('.explorer__file'); if (!f) return;
        selName = f.dataset.name; selPath = tab().current;
        body.querySelectorAll('.explorer__file.sel').forEach(function (x) { x.classList.remove('sel'); });
        f.classList.add('sel');
      });
      filesEl.addEventListener('dblclick', function (e) {
        var f = e.target.closest('.explorer__file'); if (!f) return;
        if (f.dataset.target) { navigate(f.dataset.target); return; }
        if (f.dataset.file) {
          var nm = f.dataset.file;
          fsLoad(nm, function (txt) {
            AppWindows.open('notepad', { multi: true, file: nm, content: txt });
          });
          return;
        }
        if (f.dataset.app) { AppWindows.open(f.dataset.app, { multi: f.dataset.app !== 'setup' }); return; }
        toast(_t('toast_demo_unavailable', { name: f.dataset.name || _t('exp_file') }));
      });

      renderList();
      fsList(function () { if (body.isConnected) renderList(); });
    },

    _renderCmd: function (body, win) {
      body.className = 'terminal';
      body.innerHTML =
        '<div class="term-out" id="cmdOut"></div>' +
        '<div class="term-line">' +
          '<span class="term-prompt">' + (state.deviceName || 'DESKTOP') + ' C:\\Windows\\System32&gt;</span>' +
          '<input class="term-input" id="cmdInput" spellcheck="false" autocomplete="off">' +
        '</div>';
      var out = body.querySelector('#cmdOut');
      var input = body.querySelector('#cmdInput');
      var hist = []; var hIdx = -1;

      function log(text, cls) {
        var div = document.createElement('div');
        if (cls) div.className = cls;
        div.textContent = text;
        out.appendChild(div);
        out.scrollTop = out.scrollHeight;
      }
      function logHTML(html, cls) {
        var div = document.createElement('div');
        if (cls) div.className = cls;
        div.innerHTML = html;
        out.appendChild(div);
        out.scrollTop = out.scrollHeight;
      }

      log('Microsoft Windows [版本 10.0.22631.3672]', 'term-title');
      log('(c) Microsoft Corporation. 保留所有权利。');
      log('');

      function runCmd(raw) {
        logHTML('<span class="term-prompt">' + (state.deviceName || 'DESKTOP') + ' C:\\Windows\\System32&gt;</span>' + raw);
        if (!raw.trim()) return;
        hist.push(raw); hIdx = hist.length;
        var parts = raw.trim().split(/\s+/);
        var cmd = parts[0].toLowerCase();
        var args = parts.slice(1).join(' ');

        var cmds = {
          help: function () {
            var list = ['help        显示可用命令列表', 'ver         显示 Windows 版本', 'cls         清除屏幕',
              'dir         列出当前目录', 'whoami      显示当前用户名', 'hostname    显示计算机名',
              'ipconfig    网络配置信息', 'systeminfo  系统信息概览', 'tasklist    运行中的进程',
              'echo text   输出文本', 'date        显示当前日期', 'time        显示当前时间',
              'cd [path]   切换目录', 'exit        关闭命令提示符'];
            list.forEach(function (l) { log(l, 'term-help'); });
          },
          ver: function () { log('Microsoft Windows [版本 10.0.22631.3672]'); },
          winver: function () { v9ShowWinver(); log('winver: 已打开“关于 Windows”对话框'); },
          updatehistory: function () { v9ShowUpdateHistory(); log('updatehistory: 已打开更新历史记录'); },
          cls: function () { out.innerHTML = ''; },
          dir: function () {
            log(' 驱动器 C 中的卷没有标签。');
            log(' 卷的序列号是 3A7F-8D21');
            log('');
            log(' C:\\Windows\\System32 的目录');
            log('');
            log('2024/01/15  10:23    <DIR>          .');
            log('2024/01/15  10:23    <DIR>          ..');
            log('2024/01/14  22:15         1,234,567 explorer.exe');
            log('2024/01/14  22:15         3,456,789 cmd.exe');
            log('2024/01/14  22:15           456,789 notepad.exe');
            log('2024/01/14  22:15         8,901,234 kernel32.dll');
            log('              4 个文件     14,049,379 字节');
            log('              2 个目录  123,456,789,012 可用字节');
          },
          whoami: function () { log((state.deviceName || 'DESKTOP') + '\\' + (state.userName || 'Administrator')); },
          hostname: function () { log(state.deviceName || 'DESKTOP-7F3K9Q'); },
          ipconfig: function () {
            log('Windows IP 配置');
            log('');
            log('无线网络适配器 Wi-Fi:', 'term-title');
            log('   连接特定 DNS 后缀 . . . . . . . : localdomain');
            log('   IPv4 地址 . . . . . . . . . . . : 192.168.1.105');
            log('   子网掩码  . . . . . . . . . . . : 255.255.255.0');
            log('   默认网关  . . . . . . . . . . . : 192.168.1.1');
            log('');
            log('以太网适配器 蓝牙网络连接:', 'term-title');
            log('   媒体状态  . . . . . . . . . . . : 媒体已断开');
          },
          systeminfo: function () {
            log('主机名:                 ' + (state.deviceName || 'DESKTOP-7F3K9Q'));
            log('OS 名称:                Microsoft Windows 11 Pro');
            log('OS 版本:                10.0.22631');
            log('系统类型:               x64-based PC');
            log('总物理内存:             16,384 MB');
            log('可用物理内存:           8,192 MB');
            log('处理器:                 Intel(R) Core(TM) i5-13400F @ 2.50GHz');
            log('系统启动时间:           2026/11/15 09:23:14');
          },
          tasklist: function () {
            log('映像名称                       PID  会话名             会话#       内存使用');
            log('========================= ======== ================ =========== ============');
            var procs = [
              ['System', '4', 'Services', '0', '124,560 K'],
              ['explorer.exe', '3216', 'Console', '1', '456,789 K'],
              ['msedge.exe', '4892', 'Console', '1', '123,456 K'],
              ['msedge.exe', '5012', 'Console', '1', '234,567 K'],
              ['chrome.exe', '6234', 'Console', '1', '345,678 K'],
              ['WeChat.exe', '7123', 'Console', '1', '198,765 K'],
              ['Code.exe', '8234', 'Console', '1', '567,890 K'],
              ['cmd.exe', '9012', 'Console', '1', '12,345 K'],
            ];
            procs.forEach(function (p) { log(p.join('   ')); });
          },
          echo: function () { log(args || ''); },
          date: function () {
            var d = new Date();
            log(d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate());
          },
          time: function () {
            var d = new Date();
            log(String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0') + ':' + String(d.getSeconds()).padStart(2,'0'));
          },
          cd: function () { log('C:\\Windows\\System32' + (args ? '\\' + args : '')); },
          exit: function () { AppWindows.close(win.dataset.id); },
          calc: function () { AppWindows.open('edge', { id: 'edge-' + Date.now() }); },
          notepad: function () { toast('Notepad demo mode'); },
        };

        if (cmds[cmd]) cmds[cmd]();
        else log("'" + cmd + "' 不是内部或外部命令，也不是可运行的程序或批处理文件。", 'term-warn');
      }

      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          runCmd(input.value);
          input.value = '';
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (hist.length) { hIdx = Math.max(0, hIdx - 1); input.value = hist[hIdx]; }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (hist.length) { hIdx = Math.min(hist.length, hIdx + 1); input.value = hIdx >= hist.length ? '' : hist[hIdx]; }
        }
      });

      later(function () { try { input.focus(); } catch(e){} }, 100);
    },

    _renderEdge: function (body) {
      body.className = 'edge';
      var tabs = [{ title: _t('edge_newtab'), url: '', history: [''], hi: 0 }];
      var active = 0;

      function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
      }
      function tab() { return tabs[active]; }
      function hostOf(u) {
        try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; }
      }
      function norm(v) {
        v = String(v || '').trim();
        if (!v) return '';
        if (/^(https?:)?\/\//i.test(v)) return v.replace(/^\/\//, 'https://');
        if (/^[\w-]+(\.[\w-]+)+([\/?#].*)?$/.test(v)) return 'https://' + v;
        return 'https://www.bing.com/search?q=' + encodeURIComponent(v);
      }
      function real(url) {
        url = url || 'https://www.bing.com';
        try {
          var w = window.open(url, '_blank');
          if (w) {
            try { w.opener = null; } catch (e) {}
          } else {
            toast(_t('edge_popup'));
          }
        } catch (e) { toast(_t('edge_popup')); }
      }
      function renderTabs() {
        var host = body.querySelector('.edge__tabs'); if (!host) return;
        host.innerHTML = tabs.map(function (t, i) {
          return '<div class="edge__tab' + (i === active ? ' active' : '') + '" data-tab="' + i + '" title="' + esc(t.title) + '">' +
            '<span>' + esc(t.title || _t('edge_newtab')) + '</span>' +
            '<button class="tab-close" data-tabclose="' + i + '">×</button></div>';
        }).join('') + '<button class="edge__newtab" id="ebNewTab" title="' + _t('edge_newtab') + '">+</button>';
      }
      // v6.0：书签栏与下载面板
      function renderBookmarks() {
        var host = body.querySelector('.edge__bookmarks'); if (!host) return;
        host.innerHTML = state.bookmarks.map(function (b, i) {
          return '<button data-bm="' + i + '" title="' + esc(b.url) + '">' + esc(b.title) + '</button>';
        }).join('');
      }
      function renderDownloads() {
        var host = body.querySelector('#ebDl'); if (!host) return;
        host.innerHTML = '<b>' + _t('edge_downloads') + '</b>' +
          (state.downloads.length ? state.downloads.map(function (d) {
            return '<div class="edge-dl-item"><span>' + esc(d.name) + '</span><em>' + (d.done ? '100%' : '…') + '</em></div>';
          }).join('') : '<div class="edge-dl-item">' + _t('edge_dl_empty') + '</div>');
      }
      function addBookmark() {
        var t = tab();
        if (!t.url) { toast(_t('edge_bookmark_add')); return; }
        var exists = state.bookmarks.some(function (b) { return b.url === t.url; });
        if (!exists) state.bookmarks.push({ title: hostOf(t.url), url: t.url });
        renderBookmarks();
        toast(_t('edge_bookmarked'));
      }
      function renderPage() {
        var t = tab();
        var content = body.querySelector('#ebContent');
        var input = body.querySelector('#ebUrl');
        if (input) input.value = t.url;
        var back = body.querySelector('[data-eb="back"]');
        var fwd = body.querySelector('[data-eb="forward"]');
        if (back) back.disabled = t.hi <= 0;
        if (fwd) fwd.disabled = t.hi >= t.history.length - 1;
        if (!t.url) {
          content.innerHTML =
            '<div class="edge__newtab">' +
              '<div class="eb-logo">Microsoft Edge</div>' +
              '<div class="eb-search">' +
                '<svg viewBox="0 0 16 16" fill="none"><circle cx="7" cy="7" r="4.6" stroke="currentColor" stroke-width="1.4"/><path d="M10.6 10.6L14 14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>' +
                '<input id="ebSearch" placeholder="' + _t('edge_search_ph') + '">' +
              '</div>' +
              '<div style="margin-top:26px;color:#8b98aa;font-size:12px;">' + _t('edge_real_hint') + '</div>' +
              '<div class="eb-links">' +
                '<button class="eb-link" data-real="https://www.microsoft.com/windows/windows-11">' + _t('edge_link_learn') + '</button>' +
                '<button class="eb-link" data-real="https://www.bing.com">Bing</button>' +
                '<button class="eb-link" data-real="https://github.com">GitHub</button>' +
              '</div>' +
            '</div>';
        } else {
          content.innerHTML =
            '<div class="edge__blocked"><div class="bl-card">' +
              '<div class="bl-ico"><svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"/><path d="M3 12h18M12 3c2.6 2.5 4 5.5 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.5-4-9s1.4-6.5 4-9Z" stroke="currentColor" stroke-width="1.4"/></svg></div>' +
              '<b>' + _t('edge_blocked_title') + '</b>' +
              '<span>' + esc(t.url) + '</span>' +
              '<div style="margin-top:8px;font-size:11.5px;color:#8b98aa;line-height:1.6;">' + _t('edge_real_hint') + '</div>' +
              '<div class="bl-actions"><button class="btn primary" data-real="' + esc(t.url) + '">' + _t('edge_real') + '</button></div>' +
            '</div></div>';
        }
        renderTabs();
      }
      function go(v) {
        var t = tab();
        var url = norm(v);
        if (!url) return;
        t.url = url;
        t.title = hostOf(url) || _t('edge_newtab');
        t.history = t.history.slice(0, t.hi + 1);
        t.history.push(url); t.hi = t.history.length - 1;
        renderPage();
      }

      body.innerHTML =
        '<div class="edge__tabs"></div>' +
        '<div class="edge__bookmarks"></div>' +
        '<div class="edge__bar">' +
          '<button class="eb-nav" data-eb="back" title="后退"><svg viewBox="0 0 16 16" fill="none"><path d="M10 4L6 8l4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>' +
          '<button class="eb-nav" data-eb="forward" title="前进"><svg viewBox="0 0 16 16" fill="none"><path d="M6 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>' +
          '<button class="eb-nav" data-eb="refresh" title="刷新"><svg viewBox="0 0 16 16" fill="none"><path d="M3 8a5 5 0 1 1 1.5 3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M3 4v4h4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button>' +
          '<div class="eb-url"><svg viewBox="0 0 16 16"><rect x="7" y="3" width="2" height="4"/><rect x="11" y="7" width="2" height="6"/><rect x="3" y="7" width="2" height="6"/><path d="M7 7h2l2 6H5l2-6Z" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>' +
            '<input id="ebUrl" spellcheck="false" autocomplete="off" placeholder="' + _t('edge_search_ph') + '"></div>' +
          '<button class="eb-nav" data-eb="bookmark" title="' + _t('edge_bookmark_add') + '"><svg viewBox="0 0 16 16" fill="none"><path d="M4.5 2.5h7v11l-3.5-2.6L4.5 13.5v-11Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg></button>' +
          '<button class="eb-nav" data-eb="downloads" title="' + _t('edge_downloads') + '"><svg viewBox="0 0 16 16" fill="none"><path d="M8 2.5v6.5M5.5 6.5L8 9l2.5-2.5M3 12.5h10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button>' +
          '<button class="eb-real" data-eb="real">' + _t('edge_real') + '</button>' +
        '</div>' +
        '<div class="edge__content" id="ebContent"></div>' +
        '<div class="edge__dl" id="ebDl"></div>';

      body.addEventListener('click', function (e) {
        var close = e.target.closest('[data-tabclose]');
        if (close) {
          e.stopPropagation();
          var idx = Number(close.dataset.tabclose);
          if (tabs.length <= 1) {
            tabs = [{ title: _t('edge_newtab'), url: '', history: [''], hi: 0 }];
            active = 0;
          } else {
            tabs.splice(idx, 1);
            if (active >= tabs.length) active = tabs.length - 1;
            else if (active > idx) active--;
          }
          renderPage();
          return;
        }
        var tabEl = e.target.closest('[data-tab]');
        if (tabEl) { active = Number(tabEl.dataset.tab); renderPage(); return; }
        if (e.target.closest('#ebNewTab')) {
          tabs.push({ title: _t('edge_newtab'), url: '', history: [''], hi: 0 });
          active = tabs.length - 1;
          renderPage();
          return;
        }
        var realBtn = e.target.closest('[data-real]');
        if (realBtn) { real(realBtn.dataset.real); return; }
        var bm = e.target.closest('[data-bm]');
        if (bm) { go(state.bookmarks[Number(bm.dataset.bm)].url); return; }
        var eb = e.target.closest('[data-eb]');
        if (eb) {
          var t = tab();
          if (eb.dataset.eb === 'back' && t.hi > 0) { t.hi--; t.url = t.history[t.hi]; t.title = t.url ? hostOf(t.url) : _t('edge_newtab'); renderPage(); }
          else if (eb.dataset.eb === 'forward' && t.hi < t.history.length - 1) { t.hi++; t.url = t.history[t.hi]; t.title = t.url ? hostOf(t.url) : _t('edge_newtab'); renderPage(); }
          else if (eb.dataset.eb === 'refresh') renderPage();
          else if (eb.dataset.eb === 'bookmark') addBookmark();
          else if (eb.dataset.eb === 'downloads') {
            renderDownloads();
            var dl = body.querySelector('#ebDl');
            if (dl) dl.classList.toggle('open');
          }
          else if (eb.dataset.eb === 'real') real(t.url || 'https://www.bing.com');
        }
      });
      body.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        if (e.target.id === 'ebUrl') {
          e.preventDefault(); e.stopPropagation();
          go(e.target.value);
        } else if (e.target.id === 'ebSearch') {
          e.preventDefault(); e.stopPropagation();
          real(norm(e.target.value));
        }
      });

      renderBookmarks();
      renderDownloads();
      renderPage();
    },

    _renderRecycle: function (body) {
      body.className = 'recycle';
      body.innerHTML =
        '<svg viewBox="0 0 64 64" fill="none">' +
          '<path d="M15 20h34l-3.1 33.8a4 4 0 0 1-4 3.2H22.1a4 4 0 0 1-4-3.2L15 20Z" fill="rgba(200,215,235,.4)" stroke="#b0c4de" stroke-width="2"/>' +
          '<path d="M11 18h42" stroke="#b0c4de" stroke-width="2.4" stroke-linecap="round"/>' +
          '<path d="M26 18v-3a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3" stroke="#b0c4de" stroke-width="2"/>' +
        '</svg>' +
        '<div class="rc-title">回收站为空</div>' +
        '<div class="rc-sub">当你删除文件后，它们会临时存放在这里。</div>';
    },

    _renderSettings: function (body, page) {
      var self = this;
      page = page || 'home';
      body.className = 'settings';
      body.dataset.settingsPage = page;

      var nav = [
        ['home', _t('set_home'), '<svg viewBox="0 0 16 16" fill="none"><path d="M2.5 7.5 8 2.5l5.5 5v6H10v-3.5H6V13.5H2.5v-6Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>'],
        ['update', _t('set_update'), '<svg viewBox="0 0 16 16" fill="none"><path d="M13 8a5 5 0 1 1-1.5-3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M13 2.5V5h-2.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'],
        ['system', _t('set_system'), '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="3" fill="currentColor"/><path d="M8 2v2M8 12v2M2 8h2M12 8h2M4.2 4.2l1.4 1.4M10.4 10.4l1.4 1.4M4.2 11.8l1.4-1.4M10.4 5.6l1.4-1.4" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>'],
        ['multitask', _t('set_multitask'), '<svg viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="7" height="5" rx="1" stroke="currentColor" stroke-width="1.3"/><rect x="6.5" y="8" width="7" height="5" rx="1" fill="#fff" stroke="currentColor" stroke-width="1.3"/></svg>'],
        ['bt', _t('set_bt'), '<svg viewBox="0 0 16 16"><path d="M3 5h10v6H3zM6 2.5l1 1.5H9l1-1.5" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M7 11.5h2v2H7z" fill="currentColor"/></svg>'],
        ['net', _t('set_net'), '<svg viewBox="0 0 16 16" fill="none"><path d="M2 6.5C3.7 5 5.7 4.2 8 4.2s4.3.8 6 2.3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M4 9c1.1-.9 2.5-1.4 4-1.4S10.9 8.1 12 9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="8" cy="11.7" r="1" fill="currentColor"/></svg>'],
        ['personal', _t('set_personal'), '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.4"/><path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>'],
        ['apps', _t('set_apps'), '<svg viewBox="0 0 16 16"><rect x="2.5" y="3" width="11" height="10" rx="1.2" stroke="currentColor" stroke-width="1.4" fill="none"/><rect x="4.5" y="5.5" width="4" height="2.5" rx=".4" fill="currentColor"/><rect x="4.5" y="9" width="7" height="1.5" rx=".3" fill="currentColor"/><rect x="4.5" y="11" width="5" height="1" rx=".2" fill="currentColor"/></svg>'],
        ['account', _t('set_account'), '<svg viewBox="0 0 16 16"><circle cx="8" cy="6" r="3.5" stroke="currentColor" stroke-width="1.4" fill="none"/><path d="M2.5 14c1-2.5 3.5-4 5.5-4s4.5 1.5 5.5 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/></svg>'],
        ['time', _t('set_time'), '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.4"/><path d="M8 4v4l3 2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>'],
        ['privacy', _t('set_privacy'), '<svg viewBox="0 0 16 16"><path d="M8 2l5 2v4c0 3-2.5 5-5 6-2.5-1-5-3-5-6V4l5-2Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" fill="none"/></svg>'],
        ['versions', _t('set_versions'), '<svg viewBox="0 0 16 16" fill="none"><path d="M5.5 4h8M5.5 8h8M5.5 12h8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="2.7" cy="4" r="1" fill="currentColor"/><circle cx="2.7" cy="8" r="1" fill="currentColor"/><circle cx="2.7" cy="12" r="1" fill="currentColor"/></svg>'],
        ['recovery', _t('set_recovery'), '<svg viewBox="0 0 16 16" fill="none"><path d="M3 8a5 5 0 1 0 1.5-3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M3 2.5V5h2.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'],
        ['about', _t('about_title'), '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.4"/><path d="M8 7v4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="4.8" r="1" fill="currentColor"/></svg>']
      ];

      function row(title, desc, extra, pageId) {
        return '<div class="settings__row' + (pageId ? ' clickable" data-page="' + pageId : '') + '">' +
          '<div class="sr-left"><div><div class="sr-title">' + title + '</div>' +
          (desc ? '<div class="sr-desc">' + desc + '</div>' : '') + '</div></div>' +
          (extra || (pageId ? '<span>›</span>' : '')) + '</div>';
      }
      function card(pageId, title, desc, icon) {
        return '<button class="set-card" data-page="' + pageId + '">' +
          '<span class="sc-ico">' + icon + '</span>' +
          '<span><span class="sc-t" style="display:block">' + title + '</span>' +
          '<span class="sc-d" style="display:block">' + desc + '</span></span></button>';
      }

      var main = '';
      if (page === 'home') {
        var updStatus = state.update.installed ? _t('upd_installed')
          : (state.update.phase === 'available' ? _t('upd_available') : _t('upd_uptodate'));
        var recStatus = state.recovery.phase === 'idle' ? _t('rec_reset_desc') : _t('rec_reset');
        var initial = (state.userName || 'A').charAt(0).toUpperCase();
        main =
          '<h2>' + _t('set_home') + '</h2>' +
          '<div class="set-home-hero"><span class="avatar">' + initial + '</span><div>' +
            '<div class="sh-name">' + _t('set_home_hello', { name: state.userName || 'Administrator' }) + '</div>' +
            '<div class="sh-dev">' + _t('set_home_device') + ' · ' + state.deviceName + '</div></div></div>' +
          '<div class="set-home-hd">' + _t('set_home_quick') + '</div>' +
          '<div class="set-cards">' +
            card('update', _t('set_update'), updStatus,
              '<svg viewBox="0 0 16 16" fill="none"><path d="M13 8a5 5 0 1 1-1.5-3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M13 2.5V5h-2.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>') +
            card('personal', _t('set_personal'), _t('set_theme_desc'),
              '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.4"/><path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>') +
            card('recovery', _t('set_recovery'), recStatus,
              '<svg viewBox="0 0 16 16" fill="none"><path d="M3 8a5 5 0 1 0 1.5-3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M3 2.5V5h2.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>') +
            card('versions', _t('set_versions'), _t('set_versions_desc'),
              '<svg viewBox="0 0 16 16" fill="none"><path d="M5.5 4h8M5.5 8h8M5.5 12h8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="2.7" cy="4" r="1" fill="currentColor"/><circle cx="2.7" cy="8" r="1" fill="currentColor"/><circle cx="2.7" cy="12" r="1" fill="currentColor"/></svg>') +
            card('system', _t('set_system'), _t('set_system_sub'),
              '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="3" fill="currentColor"/><path d="M8 2v2M8 12v2M2 8h2M12 8h2" stroke="currentColor" stroke-width="1.3"/></svg>') +
            card('about', _t('about_title'), _t('about_desc'),
              '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.4"/><path d="M8 7v4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="4.8" r="1" fill="currentColor"/></svg>') +
          '</div>' +
          '<div class="set-home-tip">' + _t('set_home_tip') + '</div>';
      } else if (page === 'update') {
        var u = state.update;
        var paused = u.paused && u.paused > Date.now();
        var title = '', desc = '', action = '', bar = -1, good = false;
        if (u.phase === 'checking') {
          title = _t('upd_checking'); desc = _t('upd_available_desc');
        } else if (u.phase === 'available') {
          title = _t('upd_available'); desc = _t('upd_available_desc');
          action = '<button class="btn primary" data-upd="download">' + _t('upd_download') + '</button>' +
                   '<button class="btn" data-upd="pause">' + _t('upd_pause') + '</button>';
        } else if (u.phase === 'downloading') {
          title = _t('upd_downloading', { pct: Math.round(u.pct) }); desc = _t('upd_available_desc'); bar = u.pct;
        } else if (u.phase === 'installing') {
          title = _t('upd_installing', { pct: Math.round(u.pct) }); desc = _t('upd_available_desc'); bar = u.pct;
        } else if (u.phase === 'ready') {
          title = _t('upd_ready'); desc = _t('upd_available_desc');
          action = '<button class="btn primary" data-upd="restart">' + _t('upd_restart') + '</button>';
        } else if (paused) {
          title = _t('upd_paused', { date: new Date(u.paused).toLocaleDateString() });
          desc = _t('upd_opt_desc');
          action = '<button class="btn primary" data-upd="check">' + _t('upd_check') + '</button>';
        } else if (u.installed) {
          title = _t('upd_installed'); desc = _t('upd_installed_desc'); good = true;
          action = '<button class="btn primary" data-upd="check">' + _t('upd_check') + '</button>';
        } else {
          title = _t('upd_uptodate'); desc = _t('upd_uptodate_desc', { time: u.last || _t('upd_never') }); good = true;
          action = '<button class="btn primary" data-upd="check">' + _t('upd_check') + '</button>';
        }
        var updIcon = '<svg viewBox="0 0 24 24" fill="none"><path d="M20 12a8 8 0 1 1-2.3-5.7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M20 4v4h-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        main =
          '<h2>' + _t('set_update') + '</h2><p class="s-sub">' + _t('upd_sub') + '</p>' +
          '<div class="upd-hero"><span class="uh-ico' + (good ? ' good' : '') + '">' + updIcon + '</span>' +
            '<div class="upd-info"><b>' + title + '</b><span>' + desc + '</span>' +
              (bar >= 0 ? '<div class="upd-bar"><i style="width:' + Math.max(0, Math.min(100, Math.round(bar))) + '%"></i></div>' : '') +
            '</div>' + action + '</div>' +
          '<div class="switch-row"><div class="txt"><b>' + _t('upd_opt') + '</b><span>' + _t('upd_opt_desc') + '</span></div><div class="switch on"></div></div>' +
          '<div class="settings__row"><div class="sr-left"><div><div class="sr-title">' + _t('upd_feature') + '</div>' +
            '<div class="sr-desc">' + _t('upd_feature_desc') + '</div></div></div>' +
            '<span class="sr-val">' + (u.installed ? _t('upd_installed_25h2') : _t('about_os')) + '</span></div>' +
          '<h2 style="font-size:14px;margin-top:24px;">' + _t('upd_history') + '</h2>' +
          '<div class="about-rows">' +
            '<div class="about-row"><span>' + _t('upd_hist_1') + '</span></div>' +
            '<div class="about-row"><span>' + _t('upd_hist_2') + '</span></div>' +
          '</div>';
      } else if (page === 'recovery') {
        var r = state.recovery;
        var rbody;
        if (r.phase === 'idle') {
          rbody = '<div class="rec-opts">' +
            '<button class="rec-opt" data-rec="cloud"><b>' + _t('rec_cloud') + '</b><span>' + _t('rec_cloud_desc') + '</span></button>' +
            '<button class="rec-opt" data-rec="local"><b>' + _t('rec_local') + '</b><span>' + _t('rec_local_desc') + '</span></button>' +
            '</div><div class="rec-warn">' + _t('rec_warn') + '</div>';
        } else {
          var rlabel = r.phase === 'downloading' ? _t('rec_downloading', { pct: Math.round(r.pct) })
            : r.phase === 'preparing' ? _t('rec_preparing') : _t('rec_ready');
          rbody = '<div class="rec-progress"><div class="rec-stage">' + rlabel + '</div>' +
            (r.phase !== 'ready' ? '<div class="upd-bar"><i style="width:' + Math.max(0, Math.min(100, Math.round(r.pct))) + '%"></i></div>' : '') +
            '<div class="rec-actions">' +
              (r.phase === 'ready' ? '<button class="btn primary" data-rec="reboot">' + _t('rec_restart') + '</button>' : '') +
              '<button class="btn" data-rec="cancel">' + _t('rec_cancel') + '</button>' +
            '</div></div>';
        }
        main =
          '<h2>' + _t('set_recovery') + '</h2><p class="s-sub">' + _t('rec_sub') + '</p>' +
          '<div class="rec-panel"><b>' + _t('rec_reset') + '</b><i>' + _t('rec_reset_desc') + '</i>' + rbody + '</div>';
      } else if (page === 'versions') {
        var eds = ['ver_home', 'ver_pro', 'ver_edu', 'ver_ent'];
        var vrows = [
          ['ver_bitlocker', [1, 1, 1, 1]],
          ['ver_remote', [0, 1, 1, 1]],
          ['ver_hyperv', [0, 1, 1, 1]],
          ['ver_domain', [0, 1, 0, 1]],
          ['ver_gp', [0, 1, 1, 1]],
          ['ver_ram', ['ver_ram_home', 'ver_ram_pro', 'ver_ram_edu', 'ver_ram_ent']]
        ];
        var table = '<table class="ver-table"><thead><tr><th>' + _t('ver_col_feature') + '</th>' +
          eds.map(function (e) { return '<th>' + _t(e) + '</th>'; }).join('') + '</tr></thead><tbody>';
        vrows.forEach(function (vr) {
          table += '<tr><td>' + _t(vr[0]) + '</td>' + vr[1].map(function (v) {
            if (typeof v === 'string') return '<td>' + _t(v) + '</td>';
            return v ? '<td><span class="yes">' + _t('ver_yes') + '</span></td>'
                     : '<td><span class="no">' + _t('ver_no') + '</span></td>';
          }).join('') + '</tr>';
        });
        table += '</tbody></table>';
        var sims = [
          ['ver_v50', 'ver_v50_d', 1], ['ver_v40', 'ver_v40_d', 0], ['ver_v31', 'ver_v31_d', 0],
          ['ver_v30', 'ver_v30_d', 0], ['ver_v21', 'ver_v21_d', 0], ['ver_v20', 'ver_v20_d', 0]
        ];
        var list = sims.map(function (s) {
          return '<div class="ver-item"><span class="v-dot' + (s[2] ? '' : ' old') + '"></span><div><b>' +
            _t(s[0]) + '</b><span>' + _t(s[1]) + '</span></div></div>';
        }).join('');
        main =
          '<h2>' + _t('set_versions') + '</h2><p class="s-sub">' + _t('set_versions_desc') + '</p>' +
          '<div class="ver-tabs">' +
            '<button data-ver-tab="editions" class="' + (state.verTab !== 'sim' ? 'on' : '') + '">' + _t('ver_tab_editions') + '</button>' +
            '<button data-ver-tab="sim" class="' + (state.verTab === 'sim' ? 'on' : '') + '">' + _t('ver_tab_sim') + '</button>' +
          '</div>' +
          (state.verTab === 'sim' ? '<div class="ver-list">' + list + '</div>' : table);
      } else if (page === 'personal') {
        var accents = ['#0067c0', '#8b5cf6', '#e3008c', '#0f7b3f', '#c2410c'];
        var walls = [[1, 'set_wallpaper_1'], [2, 'set_wallpaper_2'], [3, 'set_wallpaper_3'], [4, 'set_wallpaper_4'], [5, 'set_wallpaper_5'], [6, 'set_wallpaper_6'], [7, 'set_wallpaper_7']];
        var presets = [
          ['fluent', 'v29_preset_fluent', '#0067c0', 1, 'comfortable', true],
          ['aurora', 'v29_preset_aurora', '#8b5cf6', 5, 'comfortable', true],
          ['sunset', 'v29_preset_sunset', '#c2410c', 2, 'comfortable', true],
          ['emerald', 'v29_preset_emerald', '#0f7b3f', 4, 'comfortable', true],
          ['mono', 'v29_preset_mono', '#4a5a6b', 3, 'compact', false]
        ];
        main =
          '<h2>' + _t('set_personal') + '</h2><p class="s-sub">' + _t('set_theme_desc') + '</p>' +
          (function () {
            var wn = walls.filter(function (w) { return Number(state.theme.wall) === w[0]; })[0];
            var pn = presets.filter(function (p) { return state.uiPreset === p[0]; })[0];
            var row = function (k, v) { return '<span>' + k + '：<em>' + v + '</em></span>'; };
            return '<div class="set-live-preview">' +
              '<div class="set-preview-wall" data-wall="' + (Number(state.theme.wall) || 1) + '"></div>' +
              '<div class="set-preview-info"><b>' + _t('set_preview') + '</b>' +
              row(_t('set_wallpaper'), wn ? _t(wn[1]) : '1') +
              row(_t('set_theme'), state.theme.mode === 'dark' ? _t('set_theme_dark') : _t('set_theme_light')) +
              row(_t('set_shell'), state.shellStyle === 'floating' ? _t('set_shell_floating') : _t('set_shell_win11')) +
              row(_t('set_density'), state.uiDensity === 'compact' ? _t('set_density_compact') : _t('set_density_comfortable')) +
              row(_t('set_aero'), state.aeroGlass ? _t('set_aero_on') : _t('set_aero_off')) +
              row(_t('set_aero_mode'), _t('v32_mode_' + (state.aeroGlass ? state.aeroMode : 'solid'))) +
              row(_t('set_preset'), pn ? _t(pn[1]) : 'Custom') +
              '</div></div>';
          })() +
          '<div class="set-block"><b>' + _t('set_theme') + '</b><i>' + _t('set_theme_desc') + '</i>' +
            '<div class="set-seg">' +
              '<button data-theme-mode="light" class="' + (state.theme.mode === 'light' ? 'on' : '') + '">' + _t('set_theme_light') + '</button>' +
              '<button data-theme-mode="dark" class="' + (state.theme.mode === 'dark' ? 'on' : '') + '">' + _t('set_theme_dark') + '</button>' +
            '</div></div>' +
          '<div class="set-block"><b>' + _t('set_shell') + '</b><i>' + _t('set_shell_desc') + '</i>' +
            '<div class="set-seg">' +
              '<button data-shell="win11" class="' + (state.shellStyle === 'floating' ? '' : 'on') + '">' + _t('set_shell_win11') + '</button>' +
              '<button data-shell="floating" class="' + (state.shellStyle === 'floating' ? 'on' : '') + '">' + _t('set_shell_floating') + '</button>' +
            '</div></div>' +
          '<div class="set-block"><b>' + _t('set_preset') + '</b><i>' + _t('set_preset_desc') + '</i>' +
            '<div class="v29-presets">' + presets.map(function (p) {
              return '<button type="button" class="v29-preset' + (state.uiPreset === p[0] ? ' on' : '') + '" data-preset="' + p[0] + '" title="' + _t(p[1]) + '">' +
                '<span class="v29-preset-dot" style="background:' + p[2] + '"></span>' +
                '<span data-i18n="' + p[1] + '">' + _t(p[1]) + '</span></button>';
            }).join('') + '</div></div>' +
          '<div class="set-block"><b>' + _t('set_aero') + '</b><i>' + _t('set_aero_desc') + '</i>' +
            '<div class="set-seg">' +
              '<button data-aero="on" class="' + (state.aeroGlass ? 'on' : '') + '">' + _t('set_aero_on') + '</button>' +
              '<button data-aero="off" class="' + (state.aeroGlass ? '' : 'on') + '">' + _t('set_aero_off') + '</button>' +
            '</div></div>' +
          '<div class="set-block"><b>' + _t('set_aero_mode') + '</b><i>' + _t('set_aero_mode_desc') + '</i>' +
            '<div class="set-seg">' +
              ['glass', 'acrylic', 'mica', 'solid'].map(function (m) {
                var on = state.aeroGlass && state.aeroMode === m;
                return '<button data-aero-mode="' + m + '" class="' + (on ? 'on' : '') + '">' + _t('v32_mode_' + m) + '</button>';
              }).join('') +
            '</div></div>' +
          '<div class="set-block"><b>' + _t('set_density') + '</b><i>' + _t('set_density_desc') + '</i>' +
            '<div class="set-seg">' +
              '<button data-density="comfortable" class="' + (state.uiDensity === 'compact' ? '' : 'on') + '">' + _t('set_density_comfortable') + '</button>' +
              '<button data-density="compact" class="' + (state.uiDensity === 'compact' ? 'on' : '') + '">' + _t('set_density_compact') + '</button>' +
            '</div></div>' +
          '<div class="set-block"><b>' + _t('set_accent') + '</b><i>' + _t('set_accent_desc') + '</i>' +
            '<div class="set-swatches">' + accents.map(function (c) {
              return '<button class="set-swatch' + (state.theme.accent === c ? ' on' : '') + '" data-accent="' + c + '" style="background:' + c + '" title="' + c + '"></button>';
            }).join('') + '</div></div>' +
          '<div class="set-block"><b>' + _t('set_wallpaper') + '</b><i>&nbsp;</i>' +
            '<div class="set-walls">' + walls.map(function (w) {
              return '<button class="set-wall' + (Number(state.theme.wall) === w[0] ? ' on' : '') + '" data-wall="' + w[0] + '" title="' + _t(w[1]) + '"></button>';
            }).join('') + '</div></div>' +
          '<div class="set-block"><b>' + _t('set_anim') + '</b><i>' + _t('set_anim_desc') + '</i>' +
            '<div class="set-seg">' +
              '<button data-anim="full" class="' + (v14IsStill() ? '' : 'on') + '">' + _t('set_anim_full') + '</button>' +
              '<button data-anim="reduced" class="' + (v14IsStill() ? 'on' : '') + '">' + _t('set_anim_reduced') + '</button>' +
            '</div></div>' +
          '<div class="settings__row clickable" data-page="time"><div class="sr-left"><div><div class="sr-title">' + _t('set_lang') + '</div><div class="sr-desc">' + _t('set_time_desc') + '</div></div></div><span>›</span></div>';
      } else if (page === 'time') {
        var i18nLib = window.__i18n || {};
        var meta = i18nLib.meta || [];
        var codes = i18nLib.supported || ['zh-CN', 'zh-TW', 'en-US', 'ja-JP', 'ko-KR'];
        var cur = i18nLib.current || 'zh-CN';
        var fallbackLabel = { 'zh-CN': '简体中文', 'zh-TW': '繁體中文', 'en-US': 'English', 'ja-JP': '日本語', 'ko-KR': '한국어' };
        var labelOf = {};
        meta.forEach(function (m) { labelOf[m.code] = m.label; });
        main =
          '<h2>' + _t('set_time') + '</h2><p class="s-sub">' + _t('set_time_desc') + '</p>' +
          '<div class="set-block"><b>' + _t('set_lang') + '</b><i>' + _t('set_lang_desc') + '</i>' +
            '<div class="set-langs">' + codes.map(function (c) {
              return '<button class="set-lang' + (c === cur ? ' on' : '') + '" data-setlang="' + c + '">' +
                (labelOf[c] || fallbackLabel[c] || c) + '</button>';
            }).join('') + '</div></div>' +
          row(_t('set_region'), '', '<span class="sr-val">' + _t('set_region_value') + '</span>') +
          row(_t('set_keyboard'), '', '<span class="sr-val">' + _t('set_keyboard_value') + '</span>');
      } else if (page === 'privacy') {
        var priv = [['p_loc', 'p_loc_d'], ['p_find', 'p_find_d'], ['p_diag', 'p_diag_d'], ['p_ink', 'p_ink_d'], ['p_tailor', 'p_tailor_d'], ['p_ad', 'p_ad_d'], ['p_local', 'p_local_d']];
        main =
          '<h2>' + _t('set_privacy') + '</h2><p class="s-sub">' + _t('set_privacy_desc') + '</p>' +
          priv.map(function (p, i) {
            return '<div class="switch-row"><div class="txt"><b>' + _t(p[0]) + '</b><span>' + _t(p[1]) + '</span></div>' +
              '<div class="switch' + (i === 5 || i === 3 ? '' : ' on') + '"></div></div>';
          }).join('');
      } else if (page === 'apps') {
        var appList = [['app_explorer', 'explorer'], ['app_edge', 'edge'], ['app_settings', 'settings'], ['app_calc', 'calc'], ['app_notepad', 'notepad'], ['app_photos', 'photos']];
        main =
          '<h2>' + _t('set_apps') + '</h2><p class="s-sub">' + _t('set_apps_count') + '</p>' +
          appList.map(function (a) {
            return '<div class="settings__row clickable" data-open-app="' + a[1] + '"><div class="sr-left"><div>' +
              '<div class="sr-title">' + _t(a[0]) + '</div><div class="sr-desc">' + _t('set_apps_desc') + '</div></div></div><span>›</span></div>';
          }).join('');
      } else if (page === 'multitask') {
        main =
          '<h2>' + _t('set_multitask') + '</h2><p class="s-sub">' + _t('set_multitask_desc') + '</p>' +
          row(_t('set_taskview'), _t('set_taskview_desc'), '<div class="switch on"></div>') +
          row(_t('set_snap'), _t('set_snap_desc'), '<div class="switch on"></div>') +
          row(_t('set_alt'), _t('set_alt_desc'), '<div class="switch on"></div>') +
          row(_t('set_desks'), _t('set_desks_desc', { n: state.desktops.length }),
            '<button class="btn" data-mt="newdesk">' + _t('set_new_desk') + '</button>') +
          row(_t('set_widgets'), _t('set_widgets_desc'), '<div class="switch on"></div>') +
          row(_t('set_open_tv'), '', '<button class="btn" data-mt="tv">' + _t('set_open_tv') + '</button>');
      } else if (page === 'about') {
        var langBtn = document.querySelector('.lang-switch button.on');
        var lang = langBtn ? langBtn.textContent : '简体中文';
        main =
          '<h2>' + _t('about_title') + '</h2>' +
          '<div class="about-hero">' +
            '<div class="about-logo"><svg viewBox="0 0 64 64"><g fill="#fff"><rect x="2" y="2" width="27" height="27"/><rect x="35" y="2" width="27" height="27"/><rect x="2" y="35" width="27" height="27"/><rect x="35" y="35" width="27" height="27"/></g></svg></div>' +
            '<div><div class="about-name">Windows 11</div><div class="about-ver">' + _t('about_version') + ' 36.0.26310.3105 · ' + _t('about_edition') + ': ' + (state.edition || 'Pro') + '</div></div>' +
          '</div>' +
          '<div class="about-rows">' +
            '<div class="about-row"><b>' + _t('about_os') + '</b><span>25H2</span></div>' +
            '<div class="about-row"><b>' + _t('about_device') + '</b><span>' + state.deviceName + '</span></div>' +
            '<div class="about-row"><b>' + _t('about_user') + '</b><span>' + (state.userName || 'Administrator') + '</span></div>' +
            '<div class="about-row"><b>' + _t('about_language') + '</b><span>' + lang + '</span></div>' +
            '<div class="about-row"><b>' + _t('about_build') + '</b><span>26200.6.0 · ' + _t('about_sim') + '</span></div>' +
          '</div>' +
          '<div class="about-actions"><button class="btn" data-page="system">' + _t('about_back') + '</button>' +
            '<button class="btn primary" id="aboutRestart">' + _t('about_restart') + '</button></div>' +
          '<div class="about-note">' + _t('about_note') + '</div>';
      } else if (page === 'bt') {
        main = '<h2>' + _t('set_bt') + '</h2><p class="s-sub">' + _t('set_bt_desc') + '</p>' +
          '<div class="set-empty">' + _t('set_bt_empty') + '</div>';
      } else if (page === 'net') {
        main = '<h2>' + _t('set_net') + '</h2><p class="s-sub">' + _t('set_net_desc') + '</p>' +
          row(_t('qs_wifi'), _t('set_net_status'), '<span class="sr-val">' + (state.quickTiles.wifi ? 'On' : 'Off') + '</span>');
      } else if (page === 'account') {
        main = '<h2>' + _t('set_account') + '</h2><p class="s-sub">' + _t('set_account_desc') + '</p>' +
          row(_t('about_user'), state.userName || 'Administrator', '<span class="sr-val">' + _t('set_account_type') + '</span>') +
          row(_t('about_device'), state.deviceName, '');
      } else {
        main =
          '<h2>' + _t('set_system') + '</h2><p class="s-sub">' + _t('set_system_sub') + '</p>' +
          row(_t('set_display'), _t('set_display_desc'), '<span class="sr-val">' + state.brightness + '%</span>') +
          row(_t('set_sound'), _t('set_sound_desc'), '<span class="sr-val">' + state.volume + '%</span>') +
          row(_t('set_fullscreen'), _t('set_fullscreen_desc'), '<button class="btn" data-fullscreen>' + _t('set_fullscreen_btn') + '</button>') +
          row(_t('set_notifications'), _t('set_notif_desc'), '') +
          row(_t('set_power'), _t('set_power_desc'), '') +
          row(_t('set_storage'), _t('set_storage_desc'), '') +
          row(_t('set_backup'), _t('set_backup_desc'), '<button class="btn" data-backup>' + _t('set_backup_btn') + '</button>') +
          row(_t('set_versions'), _t('set_versions_desc'), '', 'versions') +
          row(_t('about_title'), _t('about_desc'), '', 'about');
      }

      body.innerHTML =
        '<div class="settings__nav">' +
          nav.map(function (it) {
            return '<div class="s-item' + (page === it[0] ? ' active' : '') + '" data-nav="' + it[0] + '">' + it[2] + it[1] + '</div>';
          }).join('') +
        '</div>' +
        '<div class="settings__main">' + main + '</div>';

      function renderUpd() { self._renderSettings(body, 'update'); }
      function renderRec() { self._renderSettings(body, 'recovery'); }
      function updStep() {
        if (!body.isConnected || body.dataset.settingsPage !== 'update') return;
        var uu = state.update;
        if (uu.phase === 'downloading') {
          uu.pct = Math.min(100, uu.pct + 4 + Math.random() * 7);
          if (uu.pct >= 100) { uu.phase = 'installing'; uu.pct = 0; }
          renderUpd();
          if (uu.phase === 'downloading') body._updTimer = setTimeout(updStep, 240);
          else body._updTimer = setTimeout(updStep, 300);
          return;
        }
        if (uu.phase === 'installing') {
          uu.pct = Math.min(100, uu.pct + 5 + Math.random() * 8);
          if (uu.pct >= 100) { uu.phase = 'ready'; uu.pct = 100; }
          renderUpd();
          if (uu.phase === 'installing') body._updTimer = setTimeout(updStep, 240);
        }
      }
      function recStep() {
        if (!body.isConnected || body.dataset.settingsPage !== 'recovery') return;
        var rr = state.recovery;
        if (rr.phase === 'downloading') {
          rr.pct = Math.min(100, rr.pct + 3 + Math.random() * 6);
          if (rr.pct >= 100) rr.phase = 'preparing';
          renderRec();
          if (rr.phase === 'downloading') body._recTimer = setTimeout(recStep, 220);
          else body._recTimer = setTimeout(function () {
            if (!body.isConnected || body.dataset.settingsPage !== 'recovery') return;
            state.recovery.phase = 'ready';
            renderRec();
          }, 1600);
          return;
        }
        if (rr.phase === 'preparing') {
          rr.phase = 'ready';
          renderRec();
        }
      }

      body.onclick = function (e) {
        var navEl = e.target.closest('.s-item');
        if (navEl) { self._renderSettings(body, navEl.dataset.nav); return; }
        var pg = e.target.closest('[data-page]');
        if (pg) { self._renderSettings(body, pg.dataset.page); return; }

        var vt = e.target.closest('[data-ver-tab]');
        if (vt) { state.verTab = vt.dataset.verTab; self._renderSettings(body, 'versions'); return; }

        var mode = e.target.closest('[data-theme-mode]');
        if (mode) {
          state.theme.mode = mode.dataset.themeMode;
          applyTheme(); savePrefs(); toast(_t('set_saved'));
          self._renderSettings(body, 'personal');
          return;
        }
        var material = e.target.closest('[data-aero-mode]');
        if (material) {
          var mode = material.dataset.aeroMode;
          if (['glass', 'acrylic', 'mica', 'solid'].indexOf(mode) >= 0) {
            state.aeroMode = mode; state.aeroGlass = mode !== 'solid'; state.uiPreset = 'custom';
          }
          applyTheme(); savePrefs(); toast(_t('set_saved'));
          self._renderSettings(body, 'personal');
          return;
        }
        var shell = e.target.closest('[data-shell]');
        if (shell) {
          state.shellStyle = shell.dataset.shell === 'floating' ? 'floating' : 'win11';
          applyTheme(); savePrefs(); toast(_t('set_saved'));
          self._renderSettings(body, 'personal');
          return;
        }
        var preset = e.target.closest('[data-preset]');
        if (preset) {
          var map = {
            fluent: ['#0067c0', 1, 'comfortable', true],
            aurora: ['#8b5cf6', 5, 'comfortable', true],
            sunset: ['#c2410c', 2, 'comfortable', true],
            emerald: ['#0f7b3f', 4, 'comfortable', true],
            mono: ['#4a5a6b', 3, 'compact', false]
          };
          var cfg = map[preset.dataset.preset];
          if (cfg) {
            state.theme.accent = cfg[0]; state.theme.wall = cfg[1];
            state.uiDensity = cfg[2]; state.aeroGlass = cfg[3];
            state.uiPreset = preset.dataset.preset;
          }
          applyTheme(); savePrefs(); toast(_t('set_saved'));
          self._renderSettings(body, 'personal');
          return;
        }
        var aero = e.target.closest('[data-aero]');
        if (aero) {
          state.aeroGlass = aero.dataset.aero !== 'off';
          state.uiPreset = 'custom';
          applyTheme(); savePrefs(); toast(_t('set_saved'));
          self._renderSettings(body, 'personal');
          return;
        }
        var accent = e.target.closest('[data-accent]');
        if (accent) {
          state.theme.accent = accent.dataset.accent;
          state.uiPreset = 'custom';
          applyTheme(); savePrefs(); toast(_t('set_saved'));
          self._renderSettings(body, 'personal');
          return;
        }
        var wall = e.target.closest('[data-wall]');
        if (wall) {
          state.theme.wall = Number(wall.dataset.wall);
          state.uiPreset = 'custom';
          applyTheme(); savePrefs(); toast(_t('set_saved'));
          self._renderSettings(body, 'personal');
          return;
        }
        var density = e.target.closest('[data-density]');
        if (density) {
          state.uiDensity = density.dataset.density === 'compact' ? 'compact' : 'comfortable';
          state.uiPreset = 'custom';
          applyTheme(); savePrefs(); toast(_t('set_saved'));
          self._renderSettings(body, 'personal');
          return;
        }
        var lang = e.target.closest('[data-setlang]');
        if (lang && window.__i18n) {
          window.__i18n.switch(lang.dataset.setlang);
          var wrap = lang.parentElement;
          Array.prototype.forEach.call(wrap.children, function (b) { b.classList.toggle('on', b === lang); });
          return;
        }
        var openApp = e.target.closest('[data-open-app]');
        if (openApp) { AppWindows.open(openApp.dataset.openApp, { multi: true }); return; }

        if (e.target.closest('[data-fullscreen]')) { toggleFullscreen(); return; }
        if (e.target.closest('[data-backup]')) {
          fsSave('settings.json', JSON.stringify(prefsSnapshot(), null, 2), function (ok) {
            toast(ok ? _t('set_backup_done', { path: tempPathOf('settings.json') }) : _t('np_saved_local'));
          });
          return;
        }

        var mt = e.target.closest('[data-mt]');
        if (mt) {
          if (mt.dataset.mt === 'newdesk') {
            createDesktop();
            self._renderSettings(body, 'multitask');
          } else if (mt.dataset.mt === 'tv') {
            openTaskView();
          }
          return;
        }

        var updBtn = e.target.closest('[data-upd]');
        if (updBtn) {
          clearTimeout(body._updTimer);
          var act = updBtn.dataset.upd;
          if (act === 'check') {
            state.update.phase = 'checking';
            state.update.installed = false;
            state.update.paused = 0;
            state.update.last = new Date().toLocaleString();
            renderUpd();
            body._updTimer = setTimeout(function () {
              if (!body.isConnected || body.dataset.settingsPage !== 'update') return;
              state.update.phase = 'available';
              renderUpd();
            }, 1400);
          } else if (act === 'download') {
            state.update.phase = 'downloading'; state.update.pct = 0;
            renderUpd();
            body._updTimer = setTimeout(updStep, 220);
          } else if (act === 'pause') {
            state.update.paused = Date.now() + 7 * 86400000;
            state.update.phase = 'idle';
            renderUpd();
          } else if (act === 'restart') {
            state.update.installed = true;
            state.update.phase = 'idle';
            state.update.pct = 0;
            savePrefs();
            toast(_t('toast_update_done'));
            runPower('restart');
          }
          return;
        }

        var recBtn = e.target.closest('[data-rec]');
        if (recBtn) {
          clearTimeout(body._recTimer);
          var ract = recBtn.dataset.rec;
          if (ract === 'cloud' || ract === 'local') {
            state.recovery = { phase: ract === 'cloud' ? 'downloading' : 'preparing', pct: 0, mode: ract };
            renderRec();
            body._recTimer = setTimeout(recStep, 220);
          } else if (ract === 'cancel') {
            state.recovery = { phase: 'idle', pct: 0, mode: '' };
            renderRec();
          } else if (ract === 'reboot') {
            state.recovery.phase = 'resetting';
            renderRec();
            var ps = $('#powerScreen'), txt = $('#psText'), hint = $('#psHint');
            if (ps) {
              ps.classList.add('open'); ps.classList.remove('asleep');
              if (txt) txt.textContent = _t('rec_resetting');
              if (hint) hint.textContent = '';
            }
            later(function () {
              if (ps) ps.classList.remove('open', 'asleep');
              state.update = { phase: 'idle', pct: 0, installed: false, available: true, checked: false, last: '', paused: 0 };
              state.recovery = { phase: 'idle', pct: 0, mode: '' };
              resetExperience();
              toast(_t('toast_reset_done'));
            }, 2400);
          }
          return;
        }

        if (e.target.closest('#aboutRestart')) {
          self.closeAll();
          resetExperience();
        }
      };
    },

    /* ---- 计算器（v4.0） ---- */
    _renderCalc: function (body) {
      body.className = 'calc';
      body.tabIndex = 0;
      body.innerHTML =
        '<div class="calc__disp"><div class="calc__expr" id="calcExpr"></div><div class="calc__num" id="calcNum">0</div></div>' +
        '<div class="calc__keys">' +
          '<button class="calc__k op" data-k="C">C</button>' +
          '<button class="calc__k op" data-k="back">⌫</button>' +
          '<button class="calc__k op" data-k="%">%</button>' +
          '<button class="calc__k op" data-k="/">÷</button>' +
          '<button class="calc__k" data-k="7">7</button><button class="calc__k" data-k="8">8</button>' +
          '<button class="calc__k" data-k="9">9</button><button class="calc__k op" data-k="*">×</button>' +
          '<button class="calc__k" data-k="4">4</button><button class="calc__k" data-k="5">5</button>' +
          '<button class="calc__k" data-k="6">6</button><button class="calc__k op" data-k="-">−</button>' +
          '<button class="calc__k" data-k="1">1</button><button class="calc__k" data-k="2">2</button>' +
          '<button class="calc__k" data-k="3">3</button><button class="calc__k op" data-k="+">+</button>' +
          '<button class="calc__k" data-k="sign">±</button><button class="calc__k" data-k="0">0</button>' +
          '<button class="calc__k" data-k=".">.</button><button class="calc__k eq" data-k="=">=</button>' +
        '</div>';

      var cur = '0', acc = null, op = null, fresh = true, expr = '';
      var numEl = body.querySelector('#calcNum');
      var exprEl = body.querySelector('#calcExpr');

      function fmt(n) {
        if (!isFinite(n)) return 'Error';
        var s = String(Math.round(n * 1e10) / 1e10);
        return s.length > 14 ? String(Number(n.toPrecision(10))) : s;
      }
      function calculate(a, b, o) {
        if (o === '+') return a + b;
        if (o === '-') return a - b;
        if (o === '*') return a * b;
        if (o === '/') return b === 0 ? NaN : a / b;
        return b;
      }
      function update() {
        numEl.textContent = cur;
        exprEl.textContent = expr;
      }
      function press(k) {
        if (/^[0-9]$/.test(k)) {
          if (fresh) { cur = k; fresh = false; }
          else cur = cur === '0' ? k : (cur.length < 14 ? cur + k : cur);
        } else if (k === '.') {
          if (fresh) { cur = '0.'; fresh = false; }
          else if (cur.indexOf('.') < 0) cur += '.';
        } else if (k === 'C') {
          cur = '0'; acc = null; op = null; fresh = true; expr = '';
        } else if (k === 'back') {
          if (!fresh) cur = cur.length > 1 ? cur.slice(0, -1) : '0';
          if (cur === '-') cur = '0';
        } else if (k === 'sign') {
          cur = cur.charAt(0) === '-' ? cur.slice(1) : (cur === '0' ? '0' : '-' + cur);
        } else if (k === '%') {
          cur = fmt(parseFloat(cur) / 100); fresh = true;
        } else if (k === '+' || k === '-' || k === '*' || k === '/') {
          var val = parseFloat(cur);
          if (acc !== null && op && !fresh) { acc = calculate(acc, val, op); cur = fmt(acc); }
          else acc = val;
          op = k; fresh = true;
          expr = fmt(acc) + ' ' + ({ '+': '+', '-': '−', '*': '×', '/': '÷' }[k]);
        } else if (k === '=') {
          if (op && acc !== null) {
            var v = calculate(acc, parseFloat(cur), op);
            expr = fmt(acc) + ' ' + ({ '+': '+', '-': '−', '*': '×', '/': '÷' }[op]) + ' ' + cur + ' =';
            cur = fmt(v); acc = null; op = null; fresh = true;
          }
        }
        update();
      }

      body.querySelector('.calc__keys').addEventListener('click', function (e) {
        var b = e.target.closest('[data-k]'); if (!b) return;
        press(b.dataset.k);
      });
      body.addEventListener('keydown', function (e) {
        var k = e.key;
        if (/^[0-9.]$/.test(k) || k === '+' || k === '-' || k === '*' || k === '/') { press(k); e.preventDefault(); e.stopPropagation(); }
        else if (k === 'Enter' || k === '=') { press('='); e.preventDefault(); e.stopPropagation(); }
        else if (k === 'Backspace') { press('back'); e.preventDefault(); e.stopPropagation(); }
        else if (k === 'Escape' || k === 'c' || k === 'C') { press('C'); e.preventDefault(); e.stopPropagation(); }
      });
      later(function () { try { body.focus(); } catch (e) {} }, 60);
    },

    /* ---- 记事本（v4.0） ---- */
    _renderNotepad: function (body, opts) {
      opts = opts || {};
      var fileName = opts.file || state.npFile || 'notes.txt';
      var content = typeof opts.content === 'string' ? opts.content
        : (state.tempFiles[fileName] != null ? state.tempFiles[fileName] : (state.notes || ''));
      state.npFile = fileName;

      body.className = 'np';
      body.innerHTML =
        '<div class="np__bar">' +
          '<button class="np__btn" id="npNew" data-i18n="np_new">新建</button>' +
          '<button class="np__btn" id="npSave" data-i18n="np_save">保存</button>' +
          '<button class="np__btn" id="npOpen" data-i18n="np_open">打开</button>' +
          '<input class="np__name" id="npName" data-i18n-ph="np_name_ph" placeholder="文件名" spellcheck="false">' +
        '</div>' +
        '<textarea class="np__area" id="npArea" data-i18n-ph="np_placeholder" placeholder="在此输入内容…" spellcheck="false"></textarea>' +
        '<div class="np__status">' +
          '<span id="npChars"></span><span id="npLines"></span><span class="np__path" id="npPath"></span>' +
        '</div>';

      var area = body.querySelector('#npArea');
      var chars = body.querySelector('#npChars');
      var lines = body.querySelector('#npLines');
      var nameEl = body.querySelector('#npName');
      var pathEl = body.querySelector('#npPath');
      area.value = content || '';
      nameEl.value = fileName;

      function stat() {
        var v = area.value;
        chars.textContent = v.length + ' ' + _t('np_chars');
        lines.textContent = (v ? v.split('\n').length : 0) + ' ' + _t('np_lines');
        pathEl.textContent = tempPathOf(nameEl.value || state.npFile);
        pathEl.title = pathEl.textContent;
      }
      function cleanName() {
        var nm = (nameEl.value || '').trim().replace(/[\\/:*?"<>|]/g, '_');
        if (!nm) nm = 'notes.txt';
        if (!/\.[A-Za-z0-9]{1,6}$/.test(nm)) nm += '.txt';
        nameEl.value = nm;
        return nm;
      }
      function save() {
        var nm = cleanName();
        state.npFile = nm;
        state.notes = area.value;
        stat();
        toast(_t('np_saving'));
        fsSave(nm, area.value, function (ok) {
          toast(ok ? _t('np_saved_temp', { path: tempPathOf(nm) }) : _t('np_saved_local'));
        });
      }
      function openPicker() {
        var names = Object.keys(state.tempFiles).filter(function (n) { return n !== 'settings.json'; }).sort();
        if (!names.length) { toast(_t('np_no_files')); return; }
        var list = names.map(function (n) {
          var safe = String(n).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
          });
          return '<button class="np-file" data-openfile="' + safe + '">' +
            '<svg viewBox="0 0 16 16" fill="none"><path d="M3.5 1.8h5.2l3 3v9.4H3.5V1.8Z" stroke="currentColor" stroke-width="1.2"/><path d="M5.6 7h4.4M5.6 9.3h4.4M5.6 11.6h2.8" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>' +
            safe + '</button>';
        }).join('');
        openModal({
          title: _t('np_open_title'),
          body: '<div class="np-files">' + list + '</div>',
          cancel: null,
          after: function () {
            $$('#mBody [data-openfile]').forEach(function (btn) {
              btn.addEventListener('click', function () {
                var nm = btn.dataset.openfile;
                fsLoad(nm, function (txt) {
                  area.value = txt;
                  state.notes = txt;
                  state.npFile = nm;
                  nameEl.value = nm;
                  stat();
                  closeModal();
                  toast(_t('np_loaded', { name: nm }));
                });
              });
            });
          }
        });
      }

      var notesTimer = 0;
      function autosave() {
        clearTimeout(notesTimer);
        notesTimer = setTimeout(function () { savePrefs(); }, 700);
      }
      area.addEventListener('input', function () { state.notes = area.value; stat(); autosave(); });
      area.addEventListener('blur', function () { savePrefs(); });
      nameEl.addEventListener('change', stat);
      nameEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); save(); }
      });
      body.querySelector('#npSave').addEventListener('click', save);
      body.querySelector('#npOpen').addEventListener('click', openPicker);
      body.querySelector('#npNew').addEventListener('click', function () {
        area.value = ''; state.notes = ''; savePrefs(); stat(); toast(_t('np_cleared')); area.focus();
      });
      stat();
      later(function () { try { area.focus(); } catch (e) {} }, 80);
    },

    /* ---- 照片（v4.0） ---- */
    _renderPhotos: function (body) {
      body.className = 'photos';
      var total = 3;
      if (!state.photoIndex || state.photoIndex < 1 || state.photoIndex > total) state.photoIndex = 1;
      body.innerHTML =
        '<div class="photos__stage">' +
          '<div class="ph-art" id="phArt" data-art="1"></div>' +
          '<div class="photos__cap" id="phCap"></div>' +
        '</div>' +
        '<div class="photos__bar">' +
          '<button class="photos__btn" id="phPrev" data-i18n="ph_prev">上一张</button>' +
          '<span class="photos__idx" id="phIdx"></span>' +
          '<button class="photos__btn" id="phNext" data-i18n="ph_next">下一张</button>' +
        '</div>';

      function show() {
        body.querySelector('#phArt').dataset.art = String(state.photoIndex);
        body.querySelector('#phCap').textContent = _t('ph_caption_' + state.photoIndex);
        body.querySelector('#phIdx').textContent = state.photoIndex + ' / ' + total;
      }
      body.querySelector('#phPrev').addEventListener('click', function () {
        state.photoIndex = state.photoIndex > 1 ? state.photoIndex - 1 : total; show();
      });
      body.querySelector('#phNext').addEventListener('click', function () {
        state.photoIndex = state.photoIndex < total ? state.photoIndex + 1 : 1; show();
      });
      show();
    },

    /* ---- Microsoft Store（v4.0） ---- */
    _renderStore: function (body) {
      var apps = [
        ['store_app_1', '#2b88d8', 'Photos'],
        ['store_app_2', '#4c9a2a', 'Calc'],
        ['store_app_3', '#5c2d91', 'NP'],
        ['store_app_4', '#c42b1c', 'MP'],
        ['store_app_5', '#3a6ea5', 'W'],
        ['store_app_6', '#8a5600', 'M']
      ];
      body.className = 'store';
      body.innerHTML =
        '<div class="store__hero"><b>Microsoft Store</b><span data-i18n="store_sub">精选应用、游戏和设备</span></div>' +
        '<div class="store__hd" data-i18n="store_featured">精选应用</div>' +
        '<div class="store__grid">' + apps.map(function (a, i) {
          var done = !!state.storeInstalled[a[2]];
          return '<div class="store__card"><div class="store__app">' +
            '<span class="store__ico" style="background:' + a[1] + '">' + a[2] + '</span>' +
            '<span class="store__name">' + _t(a[0]) + '</span></div>' +
            '<button class="store__get' + (done ? ' done' : '') + '" data-store="' + a[2] + '">' +
            (done ? _t('store_installed') : _t('store_get')) + '</button></div>';
        }).join('') + '</div>';

      body.querySelector('.store__grid').addEventListener('click', function (e) {
        var b = e.target.closest('[data-store]'); if (!b || b.classList.contains('done')) return;
        state.storeInstalled[b.dataset.store] = true;
        b.classList.add('done');
        b.textContent = _t('store_installed');
        var card = b.closest('.store__card');
        var name = card ? card.querySelector('.store__name').textContent : b.dataset.store;
        toast(_t('store_install_done', { name: name }));
      });
    },

    /* ---- 画图（v6.0） ---- */
    _renderPaint: function (body) {
      var colors = ['#1b2430', '#0067c0', '#c42b1c', '#0f7b3f', '#f5c04a', '#8b5cf6'];
      body.className = 'paint';
      body.innerHTML =
        '<div class="paint__bar">' +
          '<button data-paint="brush" class="' + (state.paint.tool !== 'eraser' ? 'on' : '') + '">' + _t('paint_brush') + '</button>' +
          '<button data-paint="eraser" class="' + (state.paint.tool === 'eraser' ? 'on' : '') + '">' + _t('paint_eraser') + '</button>' +
          '<div class="paint__colors">' + colors.map(function (c) {
            return '<button class="paint__sw' + (state.paint.color === c ? ' on' : '') + '" data-color="' + c + '" style="background:' + c + '"></button>';
          }).join('') + '</div>' +
          '<label class="paint__size">' + _t('paint_size') + '<input type="range" id="paintSize" min="1" max="30" value="' + state.paint.size + '"></label>' +
          '<span class="grow"></span>' +
          '<button data-paint="clear">' + _t('paint_clear') + '</button>' +
          '<button data-paint="save">' + _t('paint_save') + '</button>' +
        '</div>' +
        '<div class="paint__stage"><canvas id="paintCanvas" width="760" height="460"></canvas></div>';

      var canvas = body.querySelector('#paintCanvas');
      var ctx = canvas.getContext('2d');
      function clearCanvas() { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      clearCanvas();

      var drawing = false, last = null;
      function pos(e) {
        var r = canvas.getBoundingClientRect();
        return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height };
      }
      function stroke(a, b) {
        ctx.strokeStyle = state.paint.tool === 'eraser' ? '#fff' : state.paint.color;
        ctx.lineWidth = state.paint.size;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      canvas.addEventListener('pointerdown', function (e) {
        drawing = true; last = pos(e);
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
        e.preventDefault();
      });
      canvas.addEventListener('pointermove', function (e) {
        if (!drawing) return;
        var p = pos(e); stroke(last, p); last = p;
      });
      canvas.addEventListener('pointerup', function () { drawing = false; });
      canvas.addEventListener('pointerleave', function () { drawing = false; });

      body.querySelector('.paint__bar').addEventListener('click', function (e) {
        var tool = e.target.closest('[data-paint]');
        if (tool) {
          var act = tool.dataset.paint;
          if (act === 'brush' || act === 'eraser') {
            state.paint.tool = act;
            body.querySelectorAll('[data-paint="brush"],[data-paint="eraser"]').forEach(function (b) {
              b.classList.toggle('on', b.dataset.paint === act);
            });
          } else if (act === 'clear') {
            clearCanvas();
          } else if (act === 'save') {
            try {
              var a = document.createElement('a');
              a.href = canvas.toDataURL('image/png');
              a.download = 'paint-' + Date.now() + '.png';
              document.body.appendChild(a); a.click(); a.remove();
            } catch (err) { /* 忽略 */ }
            toast(_t('paint_saved'));
          }
          return;
        }
        var sw = e.target.closest('[data-color]');
        if (sw) {
          state.paint.color = sw.dataset.color;
          state.paint.tool = 'brush';
          body.querySelectorAll('.paint__sw').forEach(function (b) { b.classList.toggle('on', b.dataset.color === state.paint.color); });
          body.querySelectorAll('[data-paint="brush"],[data-paint="eraser"]').forEach(function (b) {
            b.classList.toggle('on', b.dataset.paint === 'brush');
          });
        }
      });
      body.querySelector('#paintSize').addEventListener('input', function () { state.paint.size = Number(this.value); });
    },

    /* ---- 时钟：秒表与计时器（v6.0） ---- */
    _renderClock: function (body) {
      body.className = 'clock-app';
      var st = state.clock || (state.clock = { tab: 'stopwatch' });
      var swElapsed = 0, swStart = 0, swRunning = false;
      var tmLeftMs = 5 * 60000, tmRunning = false, tmEnd = 0, tmMinutes = 5;

      body.innerHTML =
        '<div class="clock__tabs">' +
          '<button data-clk-tab="stopwatch" class="' + (st.tab !== 'timer' ? 'on' : '') + '">' + _t('clock_stopwatch') + '</button>' +
          '<button data-clk-tab="timer" class="' + (st.tab === 'timer' ? 'on' : '') + '">' + _t('clock_timer') + '</button>' +
        '</div>' +
        '<div class="clock__body" id="clkBody"></div>';

      function fmtSw(ms) {
        var total = ms / 1000;
        var m = Math.floor(total / 60), s = total - m * 60;
        return String(m).padStart(2, '0') + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
      }
      function fmtTm(ms) {
        var total = Math.max(0, Math.round(ms / 1000));
        var m = Math.floor(total / 60), s = total % 60;
        return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
      }
      function render() {
        var host = body.querySelector('#clkBody'); if (!host) return;
        if (st.tab === 'timer') {
          var deg = Math.max(0, Math.min(360, (1 - tmLeftMs / Math.max(1000, tmMinutes * 60000)) * 360));
          host.innerHTML =
            '<div class="clock__ring" id="clkRing" style="background:conic-gradient(var(--accent) ' + deg + 'deg, rgba(0,0,0,.06) 0)">' +
              '<div id="clkRingText">' + fmtTm(tmLeftMs) + '</div></div>' +
            '<div class="clock__mins">' +
              '<input id="clkMin" type="number" min="1" max="99" value="' + tmMinutes + '">' + _t('clock_minutes') +
            '</div>' +
            '<div class="clock__actions">' +
              '<button class="primary" data-clk="tm-toggle">' + (tmRunning ? _t('clock_pause') : _t('clock_start')) + '</button>' +
              '<button data-clk="tm-reset">' + _t('clock_reset') + '</button>' +
            '</div>';
          var minEl = host.querySelector('#clkMin');
          if (minEl) minEl.addEventListener('change', function () {
            tmMinutes = Math.max(1, Math.min(99, Number(this.value) || 5));
            this.value = String(tmMinutes);
            if (!tmRunning) { tmLeftMs = tmMinutes * 60000; render(); }
          });
        } else {
          host.innerHTML =
            '<div class="clock__time" id="clkSw">' + fmtSw(swElapsed + (swRunning ? Date.now() - swStart : 0)) + '</div>' +
            '<div class="clock__sub">' + _t('clock_stopwatch') + '</div>' +
            '<div class="clock__actions">' +
              '<button class="primary" data-clk="sw-toggle">' + (swRunning ? _t('clock_pause') : _t('clock_start')) + '</button>' +
              '<button data-clk="sw-reset">' + _t('clock_reset') + '</button>' +
            '</div>';
        }
      }
      body.addEventListener('click', function (e) {
        var tabBtn = e.target.closest('[data-clk-tab]');
        if (tabBtn) {
          st.tab = tabBtn.dataset.clkTab;
          body.querySelectorAll('[data-clk-tab]').forEach(function (b) {
            b.classList.toggle('on', b.dataset.clkTab === st.tab);
          });
          render();
          return;
        }
        var b = e.target.closest('[data-clk]'); if (!b) return;
        var act = b.dataset.clk;
        if (act === 'sw-toggle') {
          if (swRunning) { swElapsed += Date.now() - swStart; swRunning = false; }
          else { swStart = Date.now(); swRunning = true; }
          render();
        } else if (act === 'sw-reset') {
          swElapsed = 0; swRunning = false; swStart = 0; render();
        } else if (act === 'tm-toggle') {
          if (tmRunning) { tmLeftMs = Math.max(0, tmEnd - Date.now()); tmRunning = false; }
          else { tmEnd = Date.now() + tmLeftMs; tmRunning = true; }
          render();
        } else if (act === 'tm-reset') {
          tmRunning = false; tmLeftMs = tmMinutes * 60000; render();
        }
      });
      var tick = setInterval(function () {
        if (!body.isConnected) { clearInterval(tick); return; }
        if (st.tab === 'timer') {
          if (!tmRunning) return;
          tmLeftMs = Math.max(0, tmEnd - Date.now());
          var ring = body.querySelector('#clkRing'), txt = body.querySelector('#clkRingText');
          if (ring) {
            var deg = Math.max(0, Math.min(360, (1 - tmLeftMs / Math.max(1000, tmMinutes * 60000)) * 360));
            ring.style.background = 'conic-gradient(var(--accent) ' + deg + 'deg, rgba(0,0,0,.06) 0)';
          }
          if (txt) txt.textContent = fmtTm(tmLeftMs);
          if (tmLeftMs <= 0) {
            tmRunning = false;
            toast(_t('clock_done'));
            render();
          }
        } else if (swRunning) {
          var el = body.querySelector('#clkSw');
          if (el) el.textContent = fmtSw(swElapsed + (Date.now() - swStart));
        }
      }, 100);
      render();
    },

    /* ---- 媒体播放器（v6.0） ---- */
    _renderMedia: function (body) {
      var tracks = [
        { title: 'Aurora', artist: 'Windows Sounds', dur: 208 },
        { title: 'Bloom', artist: 'Fluent Studio', dur: 186 },
        { title: 'Midnight Drive', artist: 'Redmond Beats', dur: 231 }
      ];
      var p = state.player;
      if (p.index >= tracks.length) p.index = 0;
      var bars = '';
      for (var bi = 0; bi < 9; bi++) bars += '<i></i>';

      body.className = 'media';
      body.innerHTML =
        '<div class="media__main">' +
          '<div class="media__cover"><span>♪</span></div>' +
          '<div class="media__title" id="mdTitle"></div>' +
          '<div class="media__artist" id="mdArtist"></div>' +
          '<div class="media__viz" id="mdViz">' + bars + '</div>' +
          '<div class="media__progress"><span id="mdCur">0:00</span>' +
            '<div class="media__track"><i id="mdBar"></i></div><span id="mdDur">0:00</span></div>' +
          '<div class="media__controls">' +
            '<button data-md="prev" title="' + _t('media_prev') + '">⏮</button>' +
            '<button class="play" data-md="play" id="mdPlay" title="' + _t('media_play') + '">▶</button>' +
            '<button data-md="next" title="' + _t('media_next') + '">⏭</button>' +
          '</div>' +
        '</div>' +
        '<div class="media__playlist"><div class="media__pl-hd">' + _t('media_tracks') + '</div>' +
          tracks.map(function (t, i) {
            return '<div class="media__item" data-track="' + i + '"><span>' + t.title + ' · ' + t.artist + '</span><em>' + fmt(t.dur) + '</em></div>';
          }).join('') +
        '</div>';

      function fmt(sec) {
        var s = Math.max(0, Math.round(sec));
        return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      }
      function render() {
        var tr = tracks[p.index];
        var titleEl = body.querySelector('#mdTitle');
        if (!titleEl) return;
        titleEl.textContent = tr.title;
        body.querySelector('#mdArtist').textContent = tr.artist;
        body.querySelector('#mdDur').textContent = fmt(tr.dur);
        body.querySelector('#mdCur').textContent = fmt(tr.dur * p.pct / 100);
        body.querySelector('#mdBar').style.width = Math.min(100, p.pct) + '%';
        var playBtn = body.querySelector('#mdPlay');
        if (playBtn) {
          playBtn.textContent = p.playing ? '❚❚' : '▶';
          playBtn.title = p.playing ? _t('media_pause') : _t('media_play');
        }
        var viz = body.querySelector('#mdViz');
        if (viz) viz.classList.toggle('play', p.playing);
        body.querySelectorAll('.media__item').forEach(function (it, i) {
          it.classList.toggle('on', i === p.index);
        });
      }
      body.addEventListener('click', function (e) {
        var b = e.target.closest('[data-md]');
        if (b) {
          var act = b.dataset.md;
          if (act === 'play') p.playing = !p.playing;
          else if (act === 'next') { p.index = (p.index + 1) % tracks.length; p.pct = 0; p.playing = true; }
          else if (act === 'prev') { p.index = (p.index + tracks.length - 1) % tracks.length; p.pct = 0; p.playing = true; }
          render();
          return;
        }
        var it = e.target.closest('[data-track]');
        if (it) { p.index = Number(it.dataset.track); p.pct = 0; p.playing = true; render(); }
      });
      var tick = setInterval(function () {
        if (!body.isConnected) { clearInterval(tick); return; }
        if (!p.playing) return;
        p.pct += 0.4;
        if (p.pct >= 100) { p.pct = 0; p.index = (p.index + 1) % tracks.length; }
        render();
      }, 300);
      render();
    },

    _renderSetupUpgrade: function (body, win) {
      var self = this;
      body.className = 'upg';
      body.innerHTML =
        '<h3>' + _t('upg_title') + '</h3>' +
        '<p>' + _t('upg_sub') + '</p>' +
        '<div class="upg-opts">' +
          '<div class="upg-opt" data-upg="keep">' +
            '<div class="uo-ico"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2v8M5 7.5L8 11l3-3.5M2.5 13.5h11" stroke="#0067c0" stroke-width="1.5" stroke-linecap="round"/></svg></div>' +
            '<div><div class="uo-t">' + _t('upg_keep') + '</div><div class="uo-d">' + _t('upg_keep_d') + '</div></div>' +
          '</div>' +
          '<div class="upg-opt" data-upg="custom">' +
            '<div class="uo-ico"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6" stroke="#0067c0" stroke-width="1.5"/><path d="M8 5v6M5 8h6" stroke="#0067c0" stroke-width="1.5" stroke-linecap="round"/></svg></div>' +
            '<div><div class="uo-t">' + _t('upg_custom') + '</div><div class="uo-d">' + _t('upg_custom_d') + '</div></div>' +
          '</div>' +
        '</div>' +
        '<p class="upg-note">' + _t('upg_note') + '</p>';

      body.onclick = function (e) {
        var opt = e.target.closest('.upg-opt'); if (!opt) return;
        if (opt.dataset.upg === 'custom') {
          self.close(win.dataset.id);
          resetExperience();
          return;
        }
        runUpgrade(body);
      };
    },
  };

  window.__appWindows = AppWindows;

  /* v3.0：桌面上的"升级安装"流程（保留文件、设置和应用） */
  function runUpgrade(body) {
    var stages = [['upg_stage_1', 0], ['upg_stage_2', 30], ['upg_stage_3', 68]];
    body.className = 'upg-progress';
    body.innerHTML =
      '<div class="ring"></div>' +
      '<div class="upg-pct"><span id="upgPct">0</span><em>%</em></div>' +
      '<div class="upg-stage" id="upgStage">' + _t(stages[0][0]) + '</div>' +
      '<div class="upg-bar"><i id="upgBar"></i></div>' +
      '<div class="upg-note">' + _t('upg_note') + '</div>';

    var pct = 0;
    var timer = setInterval(function () {
      if (!document.body.contains(body)) { clearInterval(timer); return; }
      pct = Math.min(100, pct + 1.5 + Math.random() * 2.5);
      var p = document.getElementById('upgPct');
      var bar = document.getElementById('upgBar');
      var st = document.getElementById('upgStage');
      if (!p || !bar) { clearInterval(timer); return; }
      p.textContent = String(Math.round(pct));
      bar.style.width = pct + '%';
      var idx = 0;
      for (var i = stages.length - 1; i >= 0; i--) { if (pct >= stages[i][1]) { idx = i; break; } }
      var txt = _t(stages[idx][0]);
      if (st && st.textContent !== txt) st.textContent = txt;
      if (pct >= 100) {
        clearInterval(timer);
        toast(_t('upg_done'));
        var w = body.closest('.app-window');
        later(function () { if (w) AppWindows.close(w.dataset.id); }, 1400);
      }
    }, 160);
  }

  /* ============================================================
   * 磁盘
   * ============================================================ */
  function initDisk() {
    state.disk = [
      { id: 'p1', nameKey: 'disk_name_recover', total: 0.5, free: 0, kind: 'recover' },
      { id: 'p2', nameKey: 'disk_name_efi', total: 0.1, free: 0, kind: 'system' },
      { id: 'p3', nameKey: 'disk_name_msr', total: 0.016, free: 0, kind: 'reserved' },
      { id: 'p4', nameKey: 'disk_name_primary', total: 29.0, free: 12.4, kind: 'primary' },
      { id: 'u1', nameKey: 'disk_name_unalloc', total: 34.4, free: 34.4, kind: 'unallocated', unallocated: true }
    ];
    state.selected = null;
  }
  function diskName(p) { return p.nameKey ? _t(p.nameKey) : (p.name || ''); }
  function diskType(p) { return p.kind && p.kind !== 'unallocated' ? _t('disk_type_' + p.kind) : ''; }
  function fmtSize(gb) { if (!gb || gb < 0.05) return '0 B'; return gb.toFixed(1) + ' GB'; }
  function renderDisk() {
    var rows = $('#diskRows'); if (!rows) return;
    rows.innerHTML = state.disk.map(function (p, i) {
      var cls = 'disk-row' + (state.selected === p.id ? ' sel' : '');
      var main = p.unallocated ? _t('disk_drive_unalloc') : _t('disk_drive_part', { n: i + 1 });
      var sub = p.unallocated ? '' : '<em>' + diskName(p) + '</em>';
      return '<div class="' + cls + '" data-id="' + p.id + '">' +
        '<div class="disk-name"><span>' + main + '</span>' + sub + '</div>' +
        '<div>' + fmtSize(p.total) + '</div>' +
        '<div>' + fmtSize(p.free) + '</div>' +
        '<div>' + diskType(p) + '</div></div>';
    }).join('');
    var next = $('#diskNext'), info = $('#diskInfo');
    var p = state.disk.filter(function (x) { return x.id === state.selected; })[0];
    var ok = !!p && p.kind === 'primary';
    if (next) next.disabled = !ok;
    if (info) {
      if (!p) info.textContent = _t('disk_info_none');
      else if (p.unallocated) info.textContent = _t('disk_info_unalloc');
      else info.textContent = _t('disk_info_selected', { name: diskName(p), size: fmtSize(p.total), type: diskType(p) });
    }
  }
  function selectPartition(id) { state.selected = id; renderDisk(); }
  function addUnallocated(gb) {
    if (gb <= 0.05) return;
    var exist = state.disk.filter(function (x) { return x.unallocated; })[0];
    if (exist) { exist.total += gb; exist.free += gb; }
    else state.disk.push({ id: 'u' + Date.now(), nameKey: 'disk_name_unalloc', total: gb, free: gb, kind: 'unallocated', unallocated: true });
  }
  function removePartition(id) {
    var idx = -1;
    for (var i = 0; i < state.disk.length; i++) if (state.disk[i].id === id) idx = i;
    if (idx < 0) return;
    var p = state.disk[idx]; if (p.unallocated) return;
    state.disk.splice(idx, 1);
    addUnallocated(p.total);
    if (state.selected === id) state.selected = null;
    renderDisk();
  }
  function doNewPartition(sizeMB) {
    var un = state.disk.filter(function (x) { return x.unallocated; })[0]; if (!un) return;
    var hasSys = state.disk.some(function (x) { return x.kind === 'system'; });
    var sizeGB = Math.min(sizeMB / 1024, un.total);
    var base = 'n' + Date.now(); var added = []; var overhead = 0;
    if (!hasSys) {
      added.push({ id: base + 'a', nameKey: 'disk_name_recover', total: 0.5, free: 0, kind: 'recover' });
      added.push({ id: base + 'b', nameKey: 'disk_name_efi', total: 0.1, free: 0, kind: 'system' });
      added.push({ id: base + 'c', nameKey: 'disk_name_msr', total: 0.016, free: 0, kind: 'reserved' });
      overhead = 0.616;
    }
    var mainSize = Math.max(1, sizeGB - overhead);
    var main = { id: base + 'd', nameKey: 'disk_name_primary', total: mainSize, free: mainSize, kind: 'primary' };
    added.push(main);
    var idx = state.disk.indexOf(un);
    state.disk.splice(idx, 1);
    state.disk.splice.apply(state.disk, [idx, 0].concat(added));
    addUnallocated(un.total - sizeGB);
    state.selected = main.id;
    renderDisk();
    toast(_t('toast_created_primary', { size: fmtSize(mainSize) }));
  }

  /* ============================================================
   * 安装 / 重启（v7.0：13 阶段 + 速度/时间 + 暂停/继续/取消）
   * ============================================================ */
  var INST_STAGES_KEYS = [
    'inst_stage_prep', 'inst_stage_phase1', 'inst_stage_phase2',
    'inst_stage_phase3', 'inst_stage_phase4', 'inst_stage_phase5',
    'inst_stage_phase6', 'inst_stage_phase7',
    'inst_stage_oobe1', 'inst_stage_oobe2', 'inst_stage_oobe3',
    'inst_stage_oobe4', 'inst_stage_oobe5', 'inst_stage_done'
  ];
  var INST_STAGES_PCT = [0, 4, 12, 28, 42, 52, 60, 68, 74, 82, 88, 94, 98, 100];
  var INST_ERRORS = [
    { code: '0x80300001', n: 'err_0x80300001_n', d: 'err_0x80300001_d' },
    { code: '0x80070057', n: 'err_0x80070057_n', d: 'err_0x80070057_d' },
    { code: '0x8007025d', n: 'err_0x8007025d_n', d: 'err_0x8007025d_d' },
    { code: '0x80004005', n: 'err_0x80004005_n', d: 'err_0x80004005_d' },
    { code: '0xC1900101', n: 'err_0xC1900101_n', d: 'err_0xC1900101_d' },
  ];
  var INST_SPEEDS = ['12 MB/s', '18 MB/s', '24 MB/s', '30 MB/s', '15 MB/s', '9 MB/s', '22 MB/s'];

  function startInstall() {
    var p = null;
    for (var i = 0; i < state.disk.length; i++) if (state.disk[i].id === state.selected) p = state.disk[i];
    var instTargetName = p ? (diskName(p) + '（' + fmtSize(p.total) + '）') : _t('inst_target_primary');
    $('#instTarget').textContent = instTargetName;

    // v8.0：按安装速度档位决定时长
    var DUR_MAP = { standard: 60000, fast: 20000, demo: 8000 };
    var dur = DUR_MAP[state.v8.speed] || 60000;
    var bar = $('#instBar'), pct = $('#instPct'), stage = $('#instStage');
    state.installStart = performance.now();
    state.installPaused = false; state.installPauseOffset = 0;
    state.installFrozen = 0;
    state.v8.instStartAt = Date.now();
    state.v8.instEndAt = 0;
    // v8.1：标题栏实时显示安装进度
    state._origTitle = document.title;
    // v8.0：重置并开始记录安装日志
    state.v8.log = []; state.v8.logSeq = 0;
    v8Log('Windows Setup 8.1 — build 26100.1742');
    v8Log('Install type: custom (clean install)');
    v8Log('Target: ' + instTargetName);
    v8Log('Simulation speed: ' + state.v8.speed);
    bar.style.width = '0%'; pct.textContent = '0';
    stage.textContent = _t('inst_stage_prep');

    // v7.0：增加安装信息栏 + 暂停/继续/取消按钮（如果存在）
    var infoBar = $('#instInfoBar');
    if (infoBar) infoBar.style.display = '';
    var pauseBtn = $('#instPause'), cancelBtn = $('#instCancel');
    if (pauseBtn) { pauseBtn.disabled = false; pauseBtn.textContent = _t('inst_pause'); }
    if (cancelBtn) cancelBtn.disabled = false;

    var pausedFrom = 0;
    if (pauseBtn) pauseBtn.onclick = function () {
      state.installPaused = !state.installPaused;
      if (state.installPaused) {
        pausedFrom = performance.now(); pauseBtn.textContent = _t('inst_resume');
      } else {
        state.installPauseOffset += performance.now() - pausedFrom; pauseBtn.textContent = _t('inst_pause');
        // v24.0：暂停时已停帧，继续时重启动画循环
        if (!state._raf) state._raf = requestAnimationFrame(frame);
      }
    };
    if (cancelBtn) cancelBtn.onclick = function () {
      $('#mTitle').textContent = _t('inst_cancel');
      $('#mBody').innerHTML = '<p>' + _t('inst_cancel_conf') + '</p>';
      $('#mOk').textContent = _t('inst_cancel'); $('#mCancel').style.display = ''; $('#mCancel').textContent = _t('modal_default_cancel');
      okHandler = function () { clearTimers(); $('#instCancel').disabled = true; $('#instPause').disabled = true; go('disk'); return true; };
      modalOpen = true; $('#modal').classList.add('open');
    };

    // v8.0：约 8% 概率触发错误（演示模式不触发，避免打断演示）
    var willError = state.v8.speed !== 'demo' && Math.random() < 0.08;
    var errorAt = 0.4 + Math.random() * 0.4;
    var speedIdx = 0;

    function fmtTime(ms) {
      var s = Math.max(0, Math.round(ms / 1000));
      return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }

    // v24.0：缓存高频查询的 DOM 引用，并节流标题写入（仅在整数百分比变化时写）
    var elSpeed = $('#instSpeed'), elUsed = $('#instUsed'), elRemain = $('#instRemain');
    var lastTitlePct = -1;
    function frame(now) {
      // v24.0：暂停时停帧，由继续按钮重启，避免 60fps 空转
      if (state.installPaused) { state._raf = 0; return; }
      var elapsed = now - state.installStart - state.installPauseOffset;
      var t = Math.min(1, elapsed / dur);
      var v = Math.round((1 - Math.pow(1 - t, 1.7)) * 100);
      bar.style.width = v + '%'; pct.textContent = String(v);
      if (v !== lastTitlePct) {
        lastTitlePct = v;
        document.title = v + '% · ' + (state._origTitle || 'Windows 11 安装程序');
      }

      var idx = 0;
      for (var j = INST_STAGES_PCT.length - 1; j >= 0; j--) { if (v >= INST_STAGES_PCT[j]) { idx = j; break; } }
      var stageText = _t(INST_STAGES_KEYS[idx]);
      if (stage.textContent !== stageText) { stage.textContent = stageText; v8Log(stageText + ' (' + v + '%)'); }

      // v7.0：速度、已用、剩余时间
      if (v % 8 === 0) speedIdx = Math.floor(Math.random() * INST_SPEEDS.length);
      if (elSpeed) elSpeed.textContent = INST_SPEEDS[speedIdx];
      if (elUsed) elUsed.textContent = fmtTime(elapsed);
      var remain = (dur - elapsed) * (1 - v / 100);
      if (elRemain) elRemain.textContent = fmtTime(remain);

      // v11.0：故障注入 → 蓝屏（安装到 47% 时触发一次）
      if (state.v11 && state.v11.inject && !state.v11.bsodShown && v >= 47) {
        state.v11.bsodShown = true;
        v8Log('FATAL: CRITICAL_PROCESS_DIED at ' + v + '% (injected)', 'err');
        clearTimers();
        state._raf = 0;
        document.title = state._origTitle || document.title;
        setTimeout(function () { go('bsod'); }, 500);
        return;
      }

      // v7.0：模拟错误（小概率）
      if (willError && t > errorAt && v > 15) {
        var err = INST_ERRORS[Math.floor(Math.random() * INST_ERRORS.length)];
        state._lastError = err;
        v8Log('FATAL: installation failed with error ' + err.code, 'err');
        v8Log('See CBS.log / setupact.log for details', 'warn');
        document.title = state._origTitle || document.title;
        clearTimers();
        setTimeout(function () { go('installerr'); }, 600);
        return;
      }

      if (t < 1) { state._raf = requestAnimationFrame(frame); }
      else {
        bar.style.width = '100%'; pct.textContent = '100';
        stage.textContent = _t('inst_stage_done');
        $('#instRemain').textContent = '00:00';
        state._raf = 0;
        state.v8.instEndAt = Date.now();
        v8Log('Installation completed successfully');
        v8Log('Image applied on ' + instTargetName + ' — rebooting');
        document.title = state._origTitle || document.title;
        if (pauseBtn) pauseBtn.disabled = true;
        if (cancelBtn) cancelBtn.disabled = true;
        later(function () { go('restart'); }, 1800);
      }
    }
    state._raf = requestAnimationFrame(frame);
  }

  // v7.0：安装错误页渲染
  function renderInstallError() {
    var err = state._lastError || INST_ERRORS[Math.floor(Math.random() * INST_ERRORS.length)];
    $('#errCode').textContent = err.code;
    $('#errTitle').textContent = _t(err.n);
    $('#errDesc').textContent = _t(err.d);
  }

  function startRestart() {
    var n = 10;
    var c = $('#restartCount'), num = $('#restartNum');
    c.textContent = String(n); num.textContent = String(n);
    _apply(); c.textContent = String(n); num.textContent = String(n);
    function tick() {
      n--; var val = String(Math.max(n, 0));
      c.textContent = val; num.textContent = val;
      if (n <= 0) go('prepare1');
      else later(tick, 1000);
    }
    later(tick, 1000);
  }

  /* ============================================================
   * 桌面
   * ============================================================ */
  function startClock() {
    // v24.0：缓存 DateTimeFormat 实例与语言，避免每秒重复构造（构造成本远高于 format）
    var dateFmt = null, fmtLang = '';
    function longDate(d) {
      var lang = document.documentElement.lang || 'zh-CN';
      if (!dateFmt || fmtLang !== lang) {
        try { dateFmt = new Intl.DateTimeFormat(lang, { month: 'long', day: 'numeric', weekday: 'long' }); }
        catch (e) { dateFmt = null; }
        fmtLang = lang;
      }
      return dateFmt ? dateFmt.format(d) : '';
    }
    function upd() {
      var d = new Date();
      var pad = function (v) { return String(v).length < 2 ? '0' + v : String(v); };
      var hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
      var ds = d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate());
      var ct = $('#clockTime'), cd = $('#clockDate');
      if (ct) ct.textContent = hm;
      if (cd) cd.textContent = ds;
      var lt = $('#lockTime'), ld = $('#lockDate');
      if (lt) lt.textContent = hm;
      if (ld) {
        var formatted = longDate(d);
        ld.textContent = formatted || ds;
      }
    }
    upd(); state._clockTimer = setInterval(upd, 1000);
  }
  function enterDesktop() {
    var name = state.userName || 'Administrator';
    $('#smUser').textContent = name;
    $('#smAvatar').textContent = name.charAt(0).toUpperCase();
    var lk = $('#lockUser'), la = $('#lockAvatar');
    if (lk) lk.textContent = name;
    if (la) la.textContent = name.charAt(0).toUpperCase();
    var lu = $('#lsUser'), lsa = $('#lsAvatar');
    if (lu) lu.textContent = name;
    if (lsa) lsa.textContent = name.charAt(0).toUpperCase();
    startClock();
    _apply();
    applyTheme();
    buildAllApps();
    renderCalendar(calYear, calMonth);
    renderWidgetsCalendar();
    syncQuickPanel();
    fsList(function () { /* Temp 目录文件在资源管理器中按需刷新 */ });
    var wt = $('#welcomeToast');
    if (wt) wt.classList.add('show');
    later(function () { if (wt) wt.classList.remove('show'); }, 9000);
    updateVersionBadge();
  }

  function resetExperience() {
    AppWindows.closeAll();
    initDisk(); renderDisk();
    state.edition = ''; state.selected = null; state.userName = 'Administrator'; state.deviceName = 'DESKTOP-7F3K9Q'; state.account = 'personal';
    state.update = { phase: 'idle', pct: 0, installed: false, available: true, checked: false, last: '', paused: 0 };
    state.recovery = { phase: 'idle', pct: 0, mode: '' };
    $('#keyInput').value = ''; $('#keyNext').disabled = true;
    $('#editionNext').disabled = true; $('#licenseCheck').checked = false; $('#licenseNext').disabled = true;
    $('#typeNext').disabled = true;
    $$('#typeList .opt').forEach(function (o) { o.classList.remove('sel'); });
    $$('#editionList .opt').forEach(function (o) { o.classList.remove('sel'); });
    $$('#accList .opt').forEach(function (o) { o.classList.remove('sel'); });
    $('#accNext').disabled = true;
    $('#startSearch').value = ''; toggleAllApps(false); filterStartApps();
    closeQuick(); closeNotif(); closeStart();
    var cm = $('#ctxMenu'); if (cm) cm.classList.remove('open');
    var pm = $('#powerMenu'); if (pm) pm.classList.remove('open');
    var ps = $('#powerScreen'); if (ps) ps.classList.remove('open', 'asleep');
    var lk = $('#lockScreen'); if (lk) lk.classList.remove('open', 'stage-signin');
    // v6.0：重置多桌面、贴靠、搜索、小组件与新应用状态
    var tvEl = $('#taskView'); if (tvEl) tvEl.classList.remove('open');
    var soEl = $('#searchOverlay'); if (soEl) soEl.classList.remove('open');
    var spEl = $('#snapPicker'); if (spEl) spEl.classList.remove('open');
    var wpEl = $('#widgetsPanel'); if (wpEl) wpEl.classList.remove('open');
    var atEl = $('#altTab'); if (atEl) atEl.classList.remove('open');
    altOpen = false;
    state.desktops = [{ id: 1, name: '' }]; state.currentDesk = 1; state.deskSeq = 1;
    state.expFolders = {}; state.expView = 'icons'; state.expSort = 'name'; state.tempDeleted = {};
    state.player = { index: 0, playing: false, pct: 0 };
    state.paint = { color: '#1b2430', size: 6, tool: 'brush' };
    $('#deviceInput').value = state.deviceName;
    $('#localUser').value = ''; $('#localPass').value = ''; $('#localPass2').value = '';
    $('#localErr').style.display = 'none'; $('#msEmail').value = '';
    $('#wifiStatus').textContent = ''; $('#netNext').disabled = true;
    $$('#wifiList .wifi').forEach(function (w) { w.classList.remove('on'); });
    go('boot');
  }

  /* ============================================================
   * v9.0 大型更新：音效 / 动态通知 / 无人值守 / 清理 / 人脸 / 2FA / 启动菜单
   * ============================================================ */
  var _v9Audio = null;
  function v9Sfx(type) {
    if (!state.v9.sound) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!_v9Audio) _v9Audio = new AC();
      if (_v9Audio.state === 'suspended') _v9Audio.resume();
      var t0 = _v9Audio.currentTime;
      var notes = {
        click: [{ f: 880, d: 0.05, g: 0.05 }],
        error: [{ f: 320, d: 0.12, g: 0.08 }, { f: 240, d: 0.16, g: 0.08 }],
        done:  [{ f: 523, d: 0.12, g: 0.06 }, { f: 659, d: 0.12, g: 0.06 }, { f: 784, d: 0.22, g: 0.06 }],
        boot:  [{ f: 392, d: 0.3, g: 0.05 }, { f: 587, d: 0.4, g: 0.05 }]
      }[type] || [{ f: 880, d: 0.05, g: 0.05 }];
      var at = t0;
      notes.forEach(function (n) {
        var osc = _v9Audio.createOscillator(), gain = _v9Audio.createGain();
        osc.type = 'sine'; osc.frequency.value = n.f;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(n.g, at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + n.d);
        osc.connect(gain); gain.connect(_v9Audio.destination);
        osc.start(at); osc.stop(at + n.d + 0.02);
        at += n.d * 0.85;
      });
    } catch (e) { /* 音频不可用时静默 */ }
  }
  // 全局点击音效
  document.addEventListener('click', function (e) {
    var el = e.target.closest('button, .opt, .switch, .chip, .wifi, .dicon, .qp-tile');
    if (el) v9Sfx('click');
  });

  // v9.0：动态通知推送（插入通知中心顶部）
  function v9PushNotif(titleKey, bodyKey, icon) {
    var body = document.querySelector('#notifCenter .nc-body');
    if (!body) return;
    var empty = body.querySelector('.nn-empty');
    if (empty) empty.style.display = 'none';
    var item = document.createElement('div');
    item.className = 'nc-notif v9-new';
    item.innerHTML = '<div class="nn-icon">' + (icon || '★') + '</div><div><div class="nn-title">' +
      _t(titleKey) + '</div><div class="nn-body">' + _t(bodyKey) + '</div></div>';
    body.insertBefore(item, body.firstChild);
  }

  // v9.0：winver / 更新历史 模态框
  function v9ShowWinver() {
    openModal({
      title: _t('wv_title'),
      body: '<div class="wv-box">' +
        '<svg width="44" height="44" viewBox="0 0 64 64"><g fill="#0067c0"><rect x="2" y="2" width="27" height="27" rx="1.5"/><rect x="35" y="2" width="27" height="27" rx="1.5"/><rect x="2" y="35" width="27" height="27" rx="1.5"/><rect x="35" y="35" width="27" height="27" rx="1.5"/></g></svg>' +
        '<div class="wv-rows">' +
        '<div><span>' + _t('wv_os') + '</span><b>' + _t('wv_os_v') + '</b></div>' +
        '<div><span>' + _t('wv_version') + '</span><b>' + _t('wv_version_v') + '</b></div>' +
        '<div><span>' + _t('wv_build') + '</span><b>' + _t('wv_build_v') + '</b></div>' +
        '</div>' +
        '<p class="wv-sim">' + _t('wv_sim') + '</p>' +
        '</div>',
      ok: _t('wv_ok'), cancel: null, onOk: function () { return true; }
    });
  }
  function v9ShowUpdateHistory() {
    openModal({
      title: _t('uh_title'),
      body: '<div class="uh-list">' +
        '<div class="uh-item"><span class="uh-ic">★</span><b>' + _t('uh_v13_t') + '</b><i>2026/11/21</i></div>' +
        '<div class="uh-item"><span class="uh-ic">★</span><b>' + _t('uh_v12_t') + '</b><i>2026/11/21</i></div>' +
        '<div class="uh-item"><span class="uh-ic">★</span><b>' + _t('uh_v11_t') + '</b><i>2026/11/21</i></div>' +
        '<div class="uh-item"><span class="uh-ic">★</span><b>' + _t('uh_v10_t') + '</b><i>2026/11/19</i></div>' +
        '<div class="uh-item"><span class="uh-ic">✓</span><b>' + _t('uh_1') + '</b><i>2026/11/10</i></div>' +
        '<div class="uh-item"><span class="uh-ic">✓</span><b>' + _t('uh_2') + '</b><i>2026/11/08</i></div>' +
        '<div class="uh-item"><span class="uh-ic">✓</span><b>' + _t('uh_3') + '</b><i>2026/11/05</i></div>' +
        '<div class="uh-item"><span class="uh-ic">✓</span><b>' + _t('uh_4') + '</b><i>2026/11/02</i></div>' +
        '</div>',
      ok: _t('uh_ok'), cancel: null, onOk: function () { return true; }
    });
  }

  // v9.0：磁盘清理
  var CL_CATS = [
    { k: 'cl_cat_temp', size: 1240 }, { k: 'cl_cat_old', size: 5320 },
    { k: 'cl_cat_bin', size: 860 }, { k: 'cl_cat_thumb', size: 240 },
    { k: 'cl_cat_logs', size: 180 }, { k: 'cl_cat_cache', size: 2960 }
  ];
  function v9RenderCleanup(scanned) {
    var host = $('#clList'); if (!host) return;
    if (!scanned) {
      host.innerHTML = '<div class="cl-empty">' +
        '<div class="cl-scan-ic">🔍</div>' +
        '<button class="btn primary" id="clScan">' + _t('cl_scan') + '</button></div>';
      var b = $('#clScan');
      if (b) b.addEventListener('click', function () { v9DoScan(); });
      var tot = $('#clTotal'); if (tot) tot.style.display = 'none';
      var cb = $('#clClean'); if (cb) cb.disabled = true;
      return;
    }
    var html = '';
    CL_CATS.forEach(function (c, i) {
      html += '<div class="switch-row cl-row" data-cl="' + i + '">' +
        '<div class="txt"><b>' + _t(c.k) + '</b><span>' + (c.size >= 1024 ? (c.size / 1024).toFixed(1) + ' GB' : c.size + ' MB') + '</span></div>' +
        '<div class="switch on"></div></div>';
    });
    host.innerHTML = html;
    var total = CL_CATS.reduce(function (a, c) { return a + c.size; }, 0);
    var tot = $('#clTotal'); if (tot) tot.style.display = '';
    var ts = $('#clTotalSize');
    if (ts) ts.textContent = total >= 1024 ? (total / 1024).toFixed(1) + ' GB' : total + ' MB';
    var cb = $('#clClean'); if (cb) { cb.disabled = false; cb.textContent = _t('cl_clean'); }
  }
  function v9DoScan() {
    var host = $('#clList'); if (!host) return;
    host.innerHTML = '<div class="cl-scanning"><div class="cl-scan-bar"><i id="clScanBar"></i></div>' +
      '<span>' + _t('cl_scanning') + '</span></div>';
    var p = 0;
    var timer = setInterval(function () {
      p += 8 + Math.random() * 14;
      var bar = $('#clScanBar');
      if (bar) bar.style.width = Math.min(100, p) + '%';
      if (p >= 100) {
        clearInterval(timer);
        v9RenderCleanup(true);
        v8Log('Disk cleanup scan complete: ' + CL_CATS.length + ' categories found');
      }
    }, 110);
    timers.push(timer);
  }

  // v9.0：人脸识别
  var _v9FaceTimer = 0;
  function v9FaceScan() {
    var stage = $('#faceStage'), status = $('#faceStatus'), btn = $('#faceScan');
    if (!stage) return;
    stage.classList.add('scanning');
    if (status) status.textContent = _t('face_scanning');
    if (btn) { btn.disabled = true; btn.textContent = _t('face_scanning'); }
    v8Log('Windows Hello: scanning facial features...');
    var p = 0;
    if (_v9FaceTimer) clearInterval(_v9FaceTimer);
    _v9FaceTimer = setInterval(function () {
      p += 5 + Math.random() * 8;
      if (p >= 100) {
        clearInterval(_v9FaceTimer); _v9FaceTimer = 0;
        // 85% 概率识别成功
        if (Math.random() < 0.85) {
          stage.classList.remove('scanning');
          stage.classList.add('ok');
          if (status) { status.textContent = '✓ ' + _t('face_success'); status.classList.add('ok'); }
          if (btn) { btn.disabled = false; btn.textContent = _t('face_ok'); btn.onclick = function () { go('hello'); }; }
          state.v9.faceDone = true;
          v9Sfx('done');
          v8Log('Windows Hello: face recognition succeeded');
        } else {
          stage.classList.remove('scanning');
          if (status) { status.textContent = _t('face_fail'); status.classList.add('fail'); }
          if (btn) { btn.disabled = false; btn.textContent = _t('face_retry'); }
          v9Sfx('error');
          v8Log('Windows Hello: no face detected', 'warn');
        }
      }
    }, 120);
  }

  // v9.0：无人值守安装引擎（按屏幕就绪驱动，避免与自动跳转竞争）
  var _v9UaQueue = [], _v9UaI = 0, _v9UaPoll = 0, _v9UaWait = 0;
  function v9UaStart() {
    state.v9.unattend.on = true;
    state.v9.unattendRunning = true;
    state.v9.unattendPaused = false;
    var strip = $('#uaStrip');
    if (strip) strip.classList.add('show');
    v9Sfx('boot');
    v8Log('Unattended setup started (answer file: unattend.xml)');
    _v9UaI = 0;
    _v9UaQueue = [
      { id: 'unattend', t: 'boot_check', fn: function () { go('bootcheck'); } },
      { id: 'bootcheck', t: 'boot_check', fn: function () {
          // 无人值守默认使用“快速”速度档
          var chip = $('#speedChips .chip[data-speed="fast"]');
          if (chip) chip.click(); else state.v8.speed = 'fast';
        } },
      { id: 'lang', t: 'ua_step_lang', fn: function () { var b = $('#s-lang .btn.primary'); if (b) b.click(); } },
      { id: 'key', t: 'ua_step_key', fn: function () { var b = $('#btnNoKey'); if (b) b.click(); } },
      { id: 'edition', t: 'ua_edition', fn: function () {
          var ed = document.querySelector('#editionList .opt[data-edition="pro"]') || document.querySelector('#editionList .opt');
          if (ed) ed.click();
          var nx = $('#editionNext');
          if (nx && !nx.disabled) nx.click();
        } },
      { id: 'license', t: 'ua_step_license', fn: function () {
          var lc = $('#licenseCheck'); if (lc && !lc.checked) lc.click();
          var ln = $('#licenseNext'); if (ln && !ln.disabled) ln.click();
        } },
      { id: 'type', t: 'ua_step_type', fn: function () {
          var ct = document.querySelector('#typeList .opt[data-type="custom"]');
          if (ct) ct.click();
          var tn = $('#typeNext'); if (tn && !tn.disabled) tn.click();
        } },
      { id: 'disk', t: 'title_disk', fn: function () {
          // 自动选择第一个主分区
          var rows = $$('#diskRows .disk-row');
          for (var i = 0; i < rows.length; i++) {
            var p = state.disk.filter(function (x) { return x.id === rows[i].dataset.id; })[0];
            if (p && p.kind === 'primary') { selectPartition(p.id); break; }
          }
          var nx = $('#diskNext'); if (nx && !nx.disabled) nx.click();
        } },
      { id: 'restore', t: 'restore_title', fn: function () { var sk = $('#restoreSkip'); if (sk) sk.click(); } },
      { id: 'install', t: 'inst_stage_prep', fn: function () { /* 等待安装完成自动跳转 */ } },
      { id: 'restart', t: 'rst_title', fn: function () { var rb = $('#btnRestartNow'); if (rb) rb.click(); } },
      { id: 'region', t: 'ua_step_region', fn: function () { var b = $('#s-region .btn.primary'); if (b) b.click(); } },
      { id: 'keyboard', t: 'ua_step_keyboard', fn: function () {
          var b = $('#s-keyboard .btn.primary'); if (b) b.click();
          later(function () { var b2 = $('#s-keyboard2 .btn.primary'); if (b2) b2.click(); }, 400);
        } },
      { id: 'keyboard2', t: 'ua_step_keyboard', fn: function () {
          var b = $('#s-keyboard2 .btn.primary'); if (b) b.click();
        } },
      { id: 'hello', t: 'hello_pin_create', fn: function () { var sk = $('#helloSkip'); if (sk) sk.click(); } },
      { id: 'cloud', t: 'cloud_title', fn: function () { var sk = $('#s-cloud .link'); if (sk) sk.click(); } },
      { id: 'updatesetup', t: 'upd_title', fn: function () { var sk = $('#updSkip'); if (sk) sk.click(); } },
      { id: 'privacy', t: 'privacy_title', fn: function () { var b = $('#s-privacy .btn.primary'); if (b) b.click(); } },
      { id: 'encrypt', t: 'encrypt_title', fn: function () { var b = $('#s-encrypt .btn.primary'); if (b) b.click(); } },
      { id: 'access', t: 'access_title', fn: function () { var b = $('#s-access .btn.primary'); if (b) b.click(); } },
      { id: 'connect', t: 'connect_title', fn: function () { var b = $('#s-connect .btn.primary'); if (b) b.click(); } },
      { id: 'bloat', t: 'bl_title', fn: function () { var sa = $('#blSkipAll'); if (sa) sa.click(); } },
      { id: 'custom', t: 'custom_title', fn: function () { var b = $('#s-custom .btn.primary'); if (b) b.click(); } },
      { id: 'done', t: 'done_title', fn: function () { var st = $('#s-done .btn.primary'); if (st) st.click(); } }
    ];
    v9UaRun();
  }
  function v9UaSetStep(text) {
    state.v9.unattendStep = text;
    var el = $('#uaStep');
    if (el) el.textContent = _t('ua_running', { n: _t(text) || text });
  }
  function v9UaRun() {
    if (_v9UaPoll) { clearTimeout(_v9UaPoll); _v9UaPoll = 0; }
    if (!state.v9.unattendRunning) return;
    if (_v9UaI >= _v9UaQueue.length) { v9UaFinish(); return; }
    var step = _v9UaQueue[_v9UaI];
    var cur = (location.hash || '').replace('#', '');
    if (cur !== step.id) {
      // 若当前屏幕对应队列中更后面的步骤（如专业版自动跳过许可/类型页），直接前进到该步
      for (var j = _v9UaI + 1; j < _v9UaQueue.length; j++) {
        if (_v9UaQueue[j].id === cur) { _v9UaI = j; _v9UaWait = 0; v9UaRun(); return; }
      }
      _v9UaWait++;
      // 超时 60 秒自动跳过该步，避免卡死
      if (_v9UaWait > 240) { _v9UaWait = 0; _v9UaI++; v9UaRun(); return; }
      _v9UaPoll = setTimeout(v9UaRun, 250);
      return;
    }
    _v9UaWait = 0;
    v9UaSetStep(step.t);
    try { step.fn(); } catch (e) { }
    _v9UaI++;
    _v9UaPoll = setTimeout(v9UaRun, 500);
  }
  function v9UaFinish() {
    state.v9.unattendRunning = false;
    state.v9.unattend.on = false;
    var strip = $('#uaStrip');
    if (strip) strip.classList.remove('show');
    v9Sfx('done');
    v8Log('Unattended setup completed');
    toast(_t('ua_finished'));
    v9PushNotif('done_title', 'done_desc', '✓');
  }
  function v9UaStop() {
    state.v9.unattendRunning = false;
    if (_v9UaPoll) { clearTimeout(_v9UaPoll); _v9UaPoll = 0; }
    var strip = $('#uaStrip');
    if (strip) strip.classList.remove('show');
    v8Log('Unattended setup cancelled by user', 'warn');
    toast(_t('ua_skip_this'));
  }

  // v9.0：双系统启动菜单
  var _v9BmTimer = 0;
  var _v9BmKeyHandler = null;
  function v9BootDetach() {
    if (_v9BmKeyHandler) {
      document.removeEventListener('keydown', _v9BmKeyHandler, true);
      _v9BmKeyHandler = null;
    }
  }
  function v9StartBootMenu() {
    var items = $$('#bmList .bm-item');
    var sel = 0;
    items.forEach(function (x, i) { x.classList.toggle('on', i === 0); });
    var n = 10;
    var timerEl = $('#bmTimer');
    if (timerEl) timerEl.textContent = _t('bm_timer', { s: n });
    if (_v9BmTimer) clearInterval(_v9BmTimer);
    v9BootDetach();
    _v9BmTimer = setInterval(function () {
      n--;
      if (timerEl) timerEl.textContent = _t('bm_timer', { s: Math.max(n, 0) });
      if (n <= 0) { clearInterval(_v9BmTimer); v9BootDetach(); go('prepare1'); }
    }, 1000);
    timers.push(_v9BmTimer);
    function pick() {
      clearInterval(_v9BmTimer);
      v9BootDetach();
      var os = items[sel].dataset.os;
      v8Log('Boot manager: ' + (os === 'win10' ? 'Windows 10' : 'Windows 11') + ' selected');
      go('prepare1');
    }
    items.forEach(function (x, i) {
      x.onclick = function () { sel = i; items.forEach(function (y, j) { y.classList.toggle('on', j === i); }); };
      x.ondblclick = pick;
    });
    var keyHandler = function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach(function (y, j) { y.classList.toggle('on', j === sel); });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        pick();
      }
    };
    _v9BmKeyHandler = keyHandler;
    document.addEventListener('keydown', keyHandler, true);
  }

  // v9.0：首次开机动画
  function v9PlayBootAnim() {
    var msg = $('#baMsg'), hint = $('#baHint');
    if (msg) msg.textContent = _t('ba_preparing');
    if (hint) hint.textContent = _t('ba_hint');
    v9Sfx('boot');
    later(function () {
      if (msg) msg.textContent = _t('ba_welcome');
      if (hint) hint.textContent = '';
    }, 2200);
    later(function () {
      state.v9.firstBoot = false;
      go('desktop');
      v9PushNotif('done_title', 'done_desc', '✓');
    }, 3400);
  }

  /* ============================================================
   * v8.0 特大更新：日志引擎 / 深色模式 / 辅助功能 / 更新检查 / 导航历史
   * ============================================================ */
  function v8Log(text, level) {
    if (!text) return;
    var s = state.v8;
    s.logSeq++;
    var d = new Date();
    var p2 = function (n) { return String(n).length < 2 ? '0' + n : String(n); };
    var ts = p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()) + '.' + String(d.getMilliseconds()).padStart(3, '0');
    var entry = { ts: ts, text: String(text), level: level || 'info' };
    s.log.push(entry);
    if (s.log.length > 500) s.log.shift();
    var ov = $('#logOverlay');
    // v24.0：日志面板打开时追加单行而非全量重建（最多 500 行，重建代价高）
    if (ov && ov.classList.contains('open')) {
      var body = $('#logBody');
      var fEl = $('#logFilter');
      var f = fEl ? fEl.value.trim().toLowerCase() : '';
      var matches = !f || (entry.text + ' ' + entry.level).toLowerCase().indexOf(f) >= 0;
      if (body && !f && body.textContent !== _t('log_empty')) {
        var cls = entry.level === 'err' ? 'lg-err' : (entry.level === 'warn' ? 'lg-warn' : '');
        var tag = entry.level === 'err' ? 'ERR' : (entry.level === 'warn' ? 'WRN' : 'INF');
        var line = document.createElement('span');
        if (cls) line.className = cls;
        line.textContent = ts + '  [' + tag + ']  ' + entry.text;
        body.appendChild(document.createTextNode('\n'));
        body.appendChild(line);
        while (body.childNodes.length > 1000) body.removeChild(body.firstChild);
        var auto = $('#logAuto');
        if (!auto || auto.checked) body.scrollTop = body.scrollHeight;
      } else {
        v8RenderLog();
      }
    }
  }
  function v8LogText() {
    return state.v8.log.map(function (x) {
      return x.ts + '  [' + (x.level === 'err' ? 'ERR' : x.level === 'warn' ? 'WRN' : 'INF') + ']  ' + x.text;
    }).join('\n');
  }
  function v8RenderLog() {
    var body = $('#logBody'); if (!body) return;
    var fEl = $('#logFilter');
    var f = fEl ? fEl.value.trim().toLowerCase() : '';
    var rows = state.v8.log.filter(function (x) {
      return !f || (x.text + ' ' + x.level).toLowerCase().indexOf(f) >= 0;
    });
    if (!rows.length) { body.textContent = _t('log_empty'); return; }
    body.innerHTML = rows.map(function (x) {
      var cls = x.level === 'err' ? 'lg-err' : (x.level === 'warn' ? 'lg-warn' : '');
      var tag = x.level === 'err' ? 'ERR' : (x.level === 'warn' ? 'WRN' : 'INF');
      var t = (x.ts + '  [' + tag + ']  ' + x.text).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      return '<span class="' + cls + '">' + t + '</span>';
    }).join('\n');
    var auto = $('#logAuto');
    if (!auto || auto.checked) body.scrollTop = body.scrollHeight;
  }
  function v8OpenLog() {
    var ov = $('#logOverlay'); if (!ov) return;
    ov.classList.add('open');
    var badge = $('#logBadge');
    if (badge) {
      badge.textContent = state.v8.logPaused ? _t('log_paused') : _t('log_live');
      badge.classList.toggle('paused', !!state.v8.logPaused);
    }
    v8RenderLog();
  }
  function v8CloseLog() { var ov = $('#logOverlay'); if (ov) ov.classList.remove('open'); }

  function v8ExportLog() {
    var name = 'setup-log.txt';
    var content = v8LogText() || _t('log_empty');
    fetch('/api/save', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name, content: content })
    }).then(function (r) { return r.json(); }).then(function () {
      toast(_t('log_exported'));
    }).catch(function () {
      toast(_t('log_exported'));
    });
  }

  function v8ApplyDark() {
    document.body.classList.toggle('v8-dark', !!state.v8.dark);
    var b = $('#v8Theme');
    if (b) b.textContent = state.v8.dark ? '☀️' : '🌙';
    try { localStorage.setItem('win11_v8_dark', state.v8.dark ? '1' : '0'); } catch (e) {}
  }

  function v8SyncAccess() {
    var a = state.v8.access;
    $$('#accessList [data-access]').forEach(function (row) {
      var sw = row.querySelector('.switch');
      if (sw) sw.classList.toggle('on', !!a[row.dataset.access]);
    });
    var pv = $('#accessPreview');
    if (pv) {
      pv.classList.toggle('bigtext', !!a.bigtext);
      pv.classList.toggle('contrast', !!a.contrast);
    }
  }

  // v8.1：设备加密开关同步
  function v8SyncEncrypt() {
    var tgl = $('#encryptToggle'), st = $('#encryptState');
    if (!tgl) return;
    var on = tgl.classList.contains('on');
    if (st) {
      st.textContent = on ? _t('encrypt_on') : _t('encrypt_off');
      st.classList.toggle('off', !on);
    }
    state.v8.encrypt = on;
  }

  var v8UpdTimer = 0;
  function v8RunUpdates() {
    var items = $$('#updList .upd-item');
    var bar = $('#updBar'), pct = $('#updPct'), status = $('#updStatus'), next = $('#updNext');
    items.forEach(function (it) {
      it.classList.remove('done', 'active');
      var ic = it.querySelector('.upd-ic'); if (ic) ic.textContent = '◌';
    });
    if (bar) bar.style.width = '0%';
    if (pct) pct.textContent = '0%';
    if (next) next.disabled = true;
    if (status) status.textContent = _t('upd_checking');
    if (v8UpdTimer) { clearInterval(v8UpdTimer); v8UpdTimer = 0; }
    var total = items.length || 1;
    var idx = 0;
    v8Log('Windows Update: checking for updates...');
    later(function () {
      if (status) status.textContent = _t('upd_found', { n: total });
      v8Log('Windows Update: ' + total + ' update(s) found');
      step();
    }, 900);
    function step() {
      if (idx >= total) {
        if (bar) bar.style.width = '100%';
        if (pct) pct.textContent = '100%';
        if (status) status.textContent = _t('upd_done');
        if (next) next.disabled = false;
        v8Log('Windows Update: all updates installed');
        return;
      }
      items.forEach(function (x) { x.classList.remove('active'); });
      var it = items[idx];
      it.classList.add('active');
      var ic = it.querySelector('.upd-ic'); if (ic) ic.textContent = '↓';
      var p = 0;
      v8UpdTimer = setInterval(function () {
        p += 9 + Math.random() * 12;
        if (p >= 100) {
          p = 100;
          clearInterval(v8UpdTimer); v8UpdTimer = 0;
          it.classList.remove('active');
          it.classList.add('done');
          if (ic) ic.textContent = '✓';
          v8Log('Installed: ' + it.textContent.trim().slice(0, 60));
          idx++;
          step();
          return;
        }
        var overall = Math.round(((idx + p / 100) / total) * 100);
        if (bar) bar.style.width = overall + '%';
        if (pct) pct.textContent = overall + '%';
        if (status) status.textContent = (p > 55) ? _t('upd_installing') : _t('upd_downloading', { p: Math.round(p) });
      }, 120);
    }
  }

  var v8OrigGo = go;
  go = function (id) {
    if (!document.getElementById('s-' + id)) return;
    if (v8UpdTimer) { clearInterval(v8UpdTimer); v8UpdTimer = 0; }
    var st = state._navStack || (state._navStack = []);
    var cur = (location.hash || '').replace('#', '');
    if (cur && cur !== id && !state._navBack) { st.push(cur); if (st.length > 40) st.shift(); }
    state._navBack = false;
    v8OrigGo(id);
  };
  function v8Back() {
    var st = state._navStack || [];
    if (!st.length) return;
    var prev = st.pop();
    state._navBack = true;
    v8OrigGo(prev);
  }

  /* ============================================================
   * hooks
   * ============================================================ */
  var hooks = {
    boot: function () {
      _apply();
      updateVersionBadge('boot');
      v8Log('Boot loader started — Windows Setup 8.1');
      // v8.1：启动动画后进入欢迎页（不再直接进检查页）
      later(function () {
        v8Log('Boot loader finished, showing welcome screen');
        go('welcome');
      }, 2200);
    },
    welcome: function () {
      _apply();
      v8Log('Welcome screen: install now / repair');
    },
    restore: function () {
      _apply();
      var tgl = $('#restoreToggle'), prog = $('#restoreProg'), bar = $('#restoreBar'),
          status = $('#restoreStatus'), next = $('#restoreNext'), skip = $('#restoreSkip');
      if (!tgl) return;
      var on = tgl.classList.contains('on');
      if (prog) prog.style.display = 'none';
      if (next) { next.disabled = !on; next.textContent = _t('restore_ok'); }
      if (skip) skip.style.display = '';
      if (on) {
        if (next) next.disabled = true;
        if (prog) prog.style.display = '';
        v8Log('Creating system restore point "before setup"');
        var p = 0;
        var steps = [_t('restore_scan'), _t('restore_creating'), _t('restore_write')];
        var si = 0;
        if (status) status.textContent = steps[0];
        var timer = setInterval(function () {
          p += 6 + Math.random() * 10;
          if (si < 2 && p > (si + 1) * 33) { si++; if (status) status.textContent = steps[si]; }
          if (p >= 100) {
            p = 100; clearInterval(timer);
            if (status) status.textContent = _t('restore_done');
            v8Log('Restore point created successfully');
            if (next) next.disabled = false;
            return;
          }
          if (bar) bar.style.width = p + '%';
        }, 130);
        timers.push(timer);
      } else {
        v8Log('Restore point creation skipped');
      }
    },
    encrypt: function () {
      _apply();
      v8SyncEncrypt();
    },
    whatsnew: function () {
      _apply();
      var tag = $('#wnVerTag');
      if (tag) tag.textContent = 'v' + (_t('version_vsplit') || '36.0 26300');
    },
    hist: function () {
      _apply();
      // 渲染已保存的安装配置列表
      var list = (function () {
        try { return JSON.parse(localStorage.getItem('win11_hist') || '[]'); } catch(e) { return []; }
      })();
      var host = $('#histList');
      if (!host) return;
      if (!list.length) {
        host.innerHTML = '<div class="hist-list"><div class="hist-item" style="justify-content:center; color:#6b7280;">📦 ' + _t('hist_none') + '</div></div>';
        $('#histRestoreBtn').disabled = true;
        $('#histRestoreBtn').textContent = _t('hist_restore');
        host.onclick = null;
        return;
      }
      var html = '<div class="hist-list">';
      list.forEach(function (item, i) {
        html += '<div class="hist-item" data-idx="' + i + '">' +
          '<div class="hi-ic">💾</div>' +
          '<div class="hi-info">' +
          '<div class="hi-name">' + _t('hist_name', { i: i + 1 }) + ' — ' + (item.edition || '专业版') + '</div>' +
          '<div class="hi-meta">' + _t('hist_time', { t: item.time || '未知时间' }) + ' · ' + _t('hist_source', { s: item.source || '本地保存' }) + '</div>' +
          '</div>' +
          '<button class="link hist-del" data-del="' + i + '" title="删除">✕</button>' +
          '</div>';
      });
      html += '</div>';
      host.innerHTML = html;
      var btn = $('#histRestoreBtn'); btn.disabled = true;
      function sel(idx) {
        $$('#histList .hist-item').forEach(function (x) { x.classList.remove('sel'); });
        var el = document.querySelector('#histList .hist-item[data-idx="' + idx + '"]');
        if (el) el.classList.add('sel');
        btn.disabled = false;
      }
      host.onclick = function (e) {
        var del = e.target.closest('.hist-del');
        if (del) {
          e.stopPropagation();
          var i = parseInt(del.dataset.del, 10);
          list.splice(i, 1);
          try { localStorage.setItem('win11_hist', JSON.stringify(list)); } catch(e) {}
          hooks.hist();
          return;
        }
        var item = e.target.closest('#histList .hist-item');
        if (item) { sel(parseInt(item.dataset.idx, 10)); }
      };
      btn.onclick = function () {
        var active = document.querySelector('#histList .hist-item.sel');
        if (!active) return;
        var idx = parseInt(active.dataset.idx, 10);
        var item = list[idx];
        if (item && item.edition) {
          state.edition = item.edition;
          state.deviceName = item.deviceName || state.deviceName;
        }
        toast(_t('toast_hist_restored') || '安装配置已恢复');
        go('bootcheck');
      };
    },
    compare: function () {
      _apply();
    },
    source: function () {
      _apply();
      $$('#srcList .opt').forEach(function (o) { o.classList.remove('sel'); });
      $('#srcNext').disabled = true;
    },
    unattend: function () {
      _apply();
      $$('#uaPresets [data-ua]').forEach(function (row) {
        var sw = row.querySelector('.switch');
        if (sw) sw.classList.toggle('on', !!state.v9.unattend[row.dataset.ua]);
      });
    },
    cleanup: function () {
      _apply();
      v9RenderCleanup(false);
    },
    face: function () {
      _apply();
      var stage = $('#faceStage'), status = $('#faceStatus'), btn = $('#faceScan');
      if (stage) { stage.classList.remove('scanning', 'ok'); }
      if (status) { status.classList.remove('ok', 'fail'); status.textContent = _t('face_hint'); }
      if (btn) {
        btn.disabled = false;
        btn.textContent = state.v9.faceDone ? _t('face_ok') : _t('face_scan');
        btn.onclick = function () {
          if (state.v9.faceDone) { go('hello'); return; }
          v9FaceScan();
        };
      }
    },
    msauth: function () {
      _apply();
      var d = $('#m2Desc');
      if (d) d.textContent = _t('m2_desc', { e: $('#msEmail') && $('#msEmail').value.trim() || 'you@example.com' });
      var c = $('#m2Code'); if (c) c.value = '';
      var v = $('#m2Verify'); if (v) v.disabled = true;
      var e2 = $('#m2Err'); if (e2) e2.style.display = 'none';
      v8Log('Microsoft account: 2FA code sent to ' + (($('#msEmail') && $('#msEmail').value.trim()) || 'inbox'));
    },
    bloat: function () {
      _apply();
      v9SyncBloat();
    },
    bootmenu: function () {
      _apply();
      v9StartBootMenu();
    },
    bootanim: function () {
      _apply();
      v9PlayBootAnim();
    },
    scan: function () {
      _apply();
      var score = 96 + Math.floor(Math.random() * 5);
      var sc = $('#scanScore'); if (sc) sc.textContent = String(score);
      var sv = $('#scanScoreVal'); if (sv) sv.textContent = _t('scan_score_val', { n: score });
      v8Log('System scan: compatibility score ' + score + '/100');
    },
    access: function () {
      _apply();
      v8SyncAccess();
    },
    updatesetup: function () {
      _apply();
      v8RunUpdates();
    },
    bootcheck: function () {
      _apply();
      var checks = $$('#bootCheck .boot-item');
      var pass = $('#bootPass');
      checks.forEach(function (el) { el.classList.remove('pass'); });
      if (pass) pass.style.display = 'none';
      checks.forEach(function (el, i) {
        later(function () { el.classList.add('pass'); }, (i + 1) * 220);
      });
      later(function () {
        if (pass) pass.style.display = '';
        v8Log('System requirements check passed (CPU / RAM / Storage / Secure Boot / TPM 2.0)');
      }, checks.length * 220 + 320);
      later(function () { go('lang'); }, checks.length * 220 + 5200);
    },
    disk: function () { _apply(); renderDisk(); },
    install: function () { _apply(); startInstall(); },
    installerr: function () { _apply(); renderInstallError(); },
    restart: function () {
      _apply();
      // v9.0：首次安装后 35% 概率出现双系统启动菜单
      if (!state.v9.bootMenuUsed && Math.random() < 0.35) {
        state.v9.bootMenuUsed = true;
        v8Log('Boot manager appeared (dual-boot detected)');
        later(function () { go('bootmenu'); }, 400);
        return;
      }
      startRestart();
    },
    prepare1: function () { _apply(); later(function () { go('region'); }, 2800); },
    region: function () { _apply(); },
    keyboard: function () { _apply(); },
    keyboard2: function () {
      _apply();
      // v7.0 特大更新：跳过旧的 device/account 流程，直接进 netcheck
      // （旧 network 页保留但不经过它）
      later(function () { go('netcheck'); }, 100);
    },
    network: function () { _apply(); },
    netcheck: function () {
      _apply();
      var sub = $('#netcheckSub');
      var connected = Math.random() < 0.85;
      if (sub) sub.textContent = _t('net_checking');
      later(function () {
        if (connected) {
          if (sub) sub.textContent = _t('net_have');
        } else {
          if (sub) sub.textContent = _t('net_none_desc');
        }
        later(function () { go('hello'); }, 1000);
      }, 1800);
    },
    limited: function () { _apply(); },
    hello: function () {
      _apply();
      var pin = $('#helloPin'), pin2 = $('#helloPin2');
      if (pin) pin.value = '';
      if (pin2) pin2.value = '';
      checkHelloPin();
    },
    cloud: function () { _apply(); },
    privacy: function () { _apply(); },
    connect: function () { _apply(); },
    final: function () {
      _apply();
      $('#finalName').textContent = state.userName || 'Administrator';
      later(function () { go('done'); }, 2400);
    },
    done: function () {
      _apply();
      var nm = state.userName || 'Administrator';
      $('#doneName').textContent = nm;
      // v8.0：填充安装摘要
      var edEl = document.querySelector('#editionList .opt.sel .opt__t');
      var edition = edEl ? edEl.textContent : (state.edition || 'Windows 11');
      var p = null;
      for (var i = 0; i < state.disk.length; i++) if (state.disk[i].id === state.selected) p = state.disk[i];
      if (!p) { for (var k = 0; k < state.disk.length; k++) if (state.disk[k].total > 0) { p = state.disk[k]; break; } }
      var durMs = (state.v8.instEndAt || Date.now()) - (state.v8.instStartAt || Date.now());
      var dsec = Math.max(1, Math.round(durMs / 1000));
      var durStr = String(Math.floor(dsec / 60)).padStart(2, '0') + ':' + String(dsec % 60).padStart(2, '0');
      var se = $('#sumEdition'); if (se) se.textContent = edition;
      var sd = $('#sumDevice'); if (sd) sd.textContent = state.deviceName;
      var sp = $('#sumPartition'); if (sp) sp.textContent = p ? (diskName(p) + ' · ' + fmtSize(p.total)) : '—';
      var sdu = $('#sumDuration'); if (sdu) sdu.textContent = durStr;
      v8Log('OOBE completed — device name ' + state.deviceName);
      // v7.0 特大更新：安装完成自动保存配置
      (function saveConfig() {
        try {
          var list = JSON.parse(localStorage.getItem('win11_hist') || '[]');
          var exists = list.some(function (x) { return x.edition === state.edition && x.deviceName === state.deviceName; });
          if (!exists && state.edition) {
            var now = new Date();
            var t = now.getFullYear() + '/' + String(now.getMonth() + 1).padStart(2, '0') + '/' + String(now.getDate()).padStart(2, '0');
            list.unshift({
              edition: state.edition, deviceName: state.deviceName,
              time: t, source: '自动保存'
            });
            list = list.slice(0, 5);
            localStorage.setItem('win11_hist', JSON.stringify(list));
          }
        } catch(e) {}
      })();
      // v8.0：停留在完成页，让用户查看安装摘要；点击“开始使用”再进入桌面
    },
    device: function () { _apply(); $('#deviceInput').value = state.deviceName; },
    acc: function () { _apply(); },
    acctype: function () { _apply(); },
    msaccount: function () { _apply(); },
    local: function () { _apply(); },
    custom: function () { _apply(); },
    desktop: function () {
      // v9.0：安装完成后首次进入桌面先播放开机动画
      if (state.v9.firstBoot) { go('bootanim'); return; }
      _apply(); enterDesktop();
    }
  };

  document.addEventListener('langchange', function () {
    var active = $('.screen.active');
    var id = active ? active.id.replace(/^s-/, '') : '';
    if (id === 'disk') renderDisk();
    else if (id === 'install') {
      var pctEl = $('#instPct');
      var pctNum = parseInt((pctEl || {}).textContent || '0', 10);
      var idx = 0;
      for (var i = INST_STAGES_PCT.length - 1; i >= 0; i--) { if (pctNum >= INST_STAGES_PCT[i]) { idx = i; break; } }
      var stg = $('#instStage'); if (stg) stg.textContent = _t(INST_STAGES_KEYS[idx]);
      var err = $('#errStage'); if (err) err.textContent = _t(INST_STAGES_KEYS[idx]);
      var selected = state.disk.filter(function (x) { return x.id === state.selected; })[0];
      var tgt = $('#instTarget');
      if (tgt && selected) tgt.textContent = diskName(selected) + '（' + fmtSize(selected.total) + '）';
    }
    else if (id === 'installerr') renderInstallError();
    else if (id === 'final') $('#finalName').textContent = state.userName || 'Administrator';
    else if (id === 'desktop') {
      var n = state.userName || 'Administrator'; $('#smUser').textContent = n; $('#smAvatar').textContent = n.charAt(0).toUpperCase();
      buildAllApps();
      renderCalendar(calYear, calMonth);
      renderWidgetsCalendar();
      syncQuickPanel();
      filterStartApps();
      var tvLang = $('#taskView'); if (tvLang && tvLang.classList.contains('open')) renderTaskView();
      var soLang = $('#searchOverlay'); if (soLang && soLang.classList.contains('open')) renderSearch();
    }
    AppWindows.retitleAll();
    Object.keys(state.openWindows).forEach(function (wid) {
      var w = state.openWindows[wid];
      if (w.dataset.type === 'settings') {
        var b = w.querySelector('.settings, .win-body');
        if (b) AppWindows._renderSettings(b, b.dataset.settingsPage || 'home');
      }
    });
  });

  /* ============================================================
   * 事件绑定
   * ============================================================ */
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]');
    if (g && !g.disabled) { go(g.dataset.go); return; }
    var j = e.target.closest('[data-jump]');
    if (j) { go(j.dataset.jump); return; }
    var cs = e.target.closest('[data-close-setup]');
    if (cs) { confirmExit(); return; }
  });

  function confirmExit() {
    $('#mTitle').textContent = _t('toast_close_title');
    $('#mBody').innerHTML = '<p>' + _t('toast_close_body') + '</p>';
    $('#mOk').textContent = _t('btn_close_ok'); $('#mCancel').style.display = ''; $('#mCancel').textContent = _t('btn_close_cancel');
    okHandler = function () { AppWindows.closeAll(); go('boot'); };
    modalOpen = true; $('#modal').classList.add('open');
  }

  var btnCloseSetup = $('#btnCloseSetup'); if (btnCloseSetup) btnCloseSetup.addEventListener('click', confirmExit);
  var btnRepair = $('#btnRepair'); if (btnRepair) btnRepair.addEventListener('click', function () { toast(_t('toast_demo_repair')); });

  /* 密钥输入修复：25 字符后解锁 + 可选：按 Enter 自动进 edition */
  var keyInput = $('#keyInput');
  if (keyInput) {
    keyInput.addEventListener('input', function () {
      var raw = keyInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 25);
      var out = raw.replace(/(.{5})/g, '$1-').replace(/-$/, '');
      keyInput.value = out;
      $('#keyNext').disabled = raw.length < 25;
    });
  }
  $('#btnNoKey').addEventListener('click', function () { keyInput.value = ''; $('#keyNext').disabled = true; go('edition'); });

  /* 版本 */
  $('#editionList').addEventListener('click', function (e) {
    var opt = e.target.closest('.opt'); if (!opt) return;
    $$('#editionList .opt').forEach(function (o) { o.classList.remove('sel'); });
    opt.classList.add('sel'); state.edition = opt.dataset.edition; $('#editionNext').disabled = false;
  });
  $('#editionNext').addEventListener('click', function () { go('license'); });

  /* 许可：必须滚动到底部才能勾选（贴近真实安装程序） */
  var KEY_EDITIONS = {
    'VK7JGNPHTMC97JM9MPGT3V66T': 'Windows 11 专业版',
    'W269NWFGWXYVC9B4J6C9T83GX': 'Windows 11 专业版',
    'TX9XD98N7V6WMQ6BX7FGH8Q99': 'Windows 11 家庭版',
    'NPPR9FWDCXD2C8JH872K2YT43': 'Windows 11 企业版',
    'NW6C2QMPVWD7KKK3GKT6VCFB2': 'Windows 11 教育版'
  };
  var termsBox = document.querySelector('#s-license .terms');
  function resetLicenseScroll() {
    var cb = $('#licenseCheck'), hint = $('#licenseScrollHint');
    if (cb) { cb.checked = false; cb.disabled = true; }
    if (hint) hint.style.display = '';
    var nx = $('#licenseNext'); if (nx) nx.disabled = true;
    if (termsBox) termsBox.scrollTop = 0;
  }
  if (termsBox) {
    termsBox.addEventListener('scroll', function () {
      if (termsBox.scrollTop + termsBox.clientHeight >= termsBox.scrollHeight - 8) {
        var cb = $('#licenseCheck'); if (cb) cb.disabled = false;
        var hint = $('#licenseScrollHint'); if (hint) hint.style.display = 'none';
      }
    });
  }
  var v12OrigLicenseHook = hooks.license;
  hooks.license = function () { if (v12OrigLicenseHook) v12OrigLicenseHook(); resetLicenseScroll(); };

  /* 产品密钥：格式校验 + 按密钥识别版本 */
  keyInput.addEventListener('input', function () {
    var raw = keyInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 25);
    var out = raw.replace(/(.{5})/g, '$1-').replace(/-$/, '');
    keyInput.value = out;
    $('#keyNext').disabled = raw.length < 25;
    state._keyRaw = raw;
  });
  $('#keyNext').onclick = null;
  $('#keyNext').addEventListener('click', function () {
    var raw = state._keyRaw || keyInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (raw.length !== 25) return;
    var edition = KEY_EDITIONS[raw];
    if (!edition) {
      openModal({
        title: _t('key_invalid_title'),
        body: '<p>' + _t('key_invalid_desc') + '</p>',
        ok: _t('modal_default_ok'),
        cancel: null
      });
      return;
    }
    $$('#editionList .opt').forEach(function (o) {
      if (o.dataset.edition === edition) {
        o.classList.add('sel');
        state.edition = edition;
        $('#editionNext').disabled = false;
      } else o.classList.remove('sel');
    });
    toast(_t('key_edition_ok', { n: edition }));
    go('edition');
  });

  /* 许可 */
  $('#licenseCheck').addEventListener('change', function () { $('#licenseNext').disabled = !this.checked || this.disabled; });
  $('#licenseNext').addEventListener('click', function () { if (!$('#licenseCheck').disabled) go('type'); });

  /* 安装类型 */
  $('#typeList').addEventListener('click', function (e) {
    var opt = e.target.closest('.opt'); if (!opt) return;
    if (opt.dataset.type === 'upgrade' || opt.dataset.type === 'keepfiles') { toast(_t('type_hint_upgrade2')); return; }
    $$('#typeList .opt').forEach(function (o) { o.classList.remove('sel'); });
    opt.classList.add('sel'); $('#typeNext').disabled = false;
  });
  $('#typeNext').addEventListener('click', function () { go('disk'); });

  /* 磁盘 */
  $('#diskRows').addEventListener('click', function (e) {
    var row = e.target.closest('.disk-row'); if (!row || row.classList.contains('head')) return;
    selectPartition(row.dataset.id);
  });
  $('#btnRefresh').addEventListener('click', function () { renderDisk(); toast(_t('toast_refresh')); });
  $('#btnNew').addEventListener('click', function () {
    var un = state.disk.filter(function (x) { return x.unallocated; })[0];
    if (!un) { toast(_t('toast_no_unalloc')); return; }
    var def = Math.floor(un.total * 1024);
    $('#mTitle').textContent = _t('modal_new_title');
    $('#mBody').innerHTML = '<p>' + _t('modal_new_body') + '</p>' +
      '<div class="fld"><label class="fld__label">' + _t('modal_new_label') + '</label>' +
      '<input class="inp" id="newSize" type="number" value="' + def + '" min="1024"></div>';
    $('#mOk').textContent = _t('modal_new_ok'); $('#mCancel').style.display = ''; $('#mCancel').textContent = _t('modal_default_cancel');
    okHandler = function () {
      var el = document.getElementById('newSize'); var v = parseInt(el ? el.value : '', 10);
      if (!v || v < 1024) { toast(_t('modal_new_err')); return false; }
      doNewPartition(Math.min(v, def)); return true;
    };
    modalOpen = true; $('#modal').classList.add('open');
  });
  $('#btnDelete').addEventListener('click', function () {
    var p = state.disk.filter(function (x) { return x.id === state.selected; })[0];
    if (!p) { toast(_t('toast_select_part_first')); return; }
    if (p.unallocated) { toast(_t('toast_unalloc_no_delete')); return; }
    $('#mTitle').textContent = _t('modal_delete_title');
    $('#mBody').innerHTML = '<p>' + _t('modal_delete_body', { name: diskName(p) }) + '</p>';
    $('#mOk').textContent = _t('modal_delete_ok'); $('#mCancel').style.display = ''; $('#mCancel').textContent = _t('modal_default_cancel');
    okHandler = function () { removePartition(p.id); toast(_t('toast_deleted')); };
    modalOpen = true; $('#modal').classList.add('open');
  });
  $('#btnFormat').addEventListener('click', function () {
    var p = state.disk.filter(function (x) { return x.id === state.selected; })[0];
    if (!p) { toast(_t('toast_select_part_first')); return; }
    if (p.unallocated) { toast(_t('toast_unalloc_no_format')); return; }
    if (p.kind !== 'primary') { toast(_t('toast_system_part_no_format')); return; }
    $('#mTitle').textContent = _t('modal_format_title');
    $('#mBody').innerHTML = '<p>' + _t('modal_format_body', { name: diskName(p) }) + '</p>';
    $('#mOk').textContent = _t('modal_format_ok'); $('#mCancel').style.display = ''; $('#mCancel').textContent = _t('modal_default_cancel');
    okHandler = function () { p.free = p.total; renderDisk(); toast(_t('toast_formatted', { size: fmtSize(p.total) })); };
    modalOpen = true; $('#modal').classList.add('open');
  });
  $('#btnDriver').addEventListener('click', function () { v11OpenDrv(); });
  // v7.0 特大更新：GPT 转换 + 扩展分区
  $('#btnGpt').addEventListener('click', function () {
    $('#mTitle').textContent = _t('disk_gpt_convert');
    $('#mBody').innerHTML = '<p>' + _t('disk_guid_warn') + '</p>' +
      '<p style="margin-top:10px;color:#6b7280;font-size:12px;">' + _t('disk_gpt') + ' 格式支持 UEFI 安全启动和超过 2TB 的磁盘。</p>';
    $('#mOk').textContent = _t('disk_gpt_convert'); $('#mCancel').style.display = ''; $('#mCancel').textContent = _t('modal_default_cancel');
    okHandler = function () { toast(_t('toast_gpt_converted') || '磁盘已转换为 GPT'); renderDisk(); };
    modalOpen = true; $('#modal').classList.add('open');
  });
  $('#btnExtend').addEventListener('click', function () {
    var p = state.disk.filter(function (x) { return x.id === state.selected; })[0];
    if (!p) { toast(_t('toast_select_part_first')); return; }
    $('#mTitle').textContent = _t('disk_extend');
    $('#mBody').innerHTML = '<p>' + _t('disk_primary_req') + '</p>' +
      '<div class="fld"><label class="fld__label">' + _t('disk_apply_size') + '</label>' +
      '<input class="inp" id="extendSize" type="number" value="4096" min="512"></div>';
    $('#mOk').textContent = _t('disk_apply_ok'); $('#mCancel').style.display = ''; $('#mCancel').textContent = _t('modal_default_cancel');
    okHandler = function () {
      var el = document.getElementById('extendSize'); var v = parseInt(el ? el.value : '', 10);
      if (!v || v < 512) { toast('无效大小'); return false; }
      p.free += v * 1024 * 1024; renderDisk(); toast('分区已扩展');
    };
    modalOpen = true; $('#modal').classList.add('open');
  });
  $('#diskNext').addEventListener('click', function () { go('restore'); });

  /* 重启 */
  $('#btnRestartNow').addEventListener('click', function () { go('prepare1'); });

  /* 键盘布局 */
  $('#kbList').addEventListener('click', function (e) {
    var opt = e.target.closest('.opt'); if (!opt) return;
    $$('#kbList .opt').forEach(function (o) { o.classList.remove('sel'); }); opt.classList.add('sel');
  });
  $('#kb2List').addEventListener('click', function (e) {
    var opt = e.target.closest('.opt'); if (!opt) return;
    $$('#kb2List .opt').forEach(function (o) { o.classList.remove('sel'); }); opt.classList.add('sel');
  });

  /* Wi-Fi */
  $('#wifiList').addEventListener('click', function (e) {
    var w = e.target.closest('.wifi'); if (!w) return;
    // v10.0：加密网络先要求输入安全密钥
    if (w.dataset.lock === '1') { v10AskWifi(w); return; }
    v10WifiConnect(w);
  });

  /* v7.0：Windows Hello PIN */
  var helloPin = $('#helloPin'), helloPin2 = $('#helloPin2'), helloNext = $('#helloNext'), helloErr = $('#helloErr');
  function checkHelloPin() {
    if (!helloPin || !helloPin2 || !helloNext) return;
    var v1 = helloPin.value.trim(), v2 = helloPin2.value.trim();
    helloNext.disabled = !(v1.length >= 4 && v1 === v2);
    if (helloErr) {
      if (v1.length > 0 && v2.length > 0 && v1 !== v2) { helloErr.textContent = _t('hello_pin_mismatch') || '两次输入的 PIN 不一致'; helloErr.style.display = ''; }
      else { helloErr.style.display = 'none'; }
    }
  }
  if (helloPin) helloPin.addEventListener('input', checkHelloPin);
  if (helloPin2) helloPin2.addEventListener('input', checkHelloPin);
  if (helloNext) helloNext.addEventListener('click', function () {
    var v1 = helloPin.value.trim(), v2 = helloPin2.value.trim();
    if (v1.length >= 4 && v1 === v2) { go('cloud'); }
  });

  /* v7.0：安装错误页按钮 */
  var errRetry = $('#errRetry'), errCustom = $('#errCustom'), errDump = $('#errDump');
  if (errRetry) errRetry.addEventListener('click', function () {
    state.selected = null; clearTimers(); go('disk');
  });
  if (errCustom) errCustom.addEventListener('click', function () { go('disk'); });
  if (errDump) errDump.addEventListener('click', function () { v8OpenLog(); });

  /* 设备名 */
  $('#deviceInput').addEventListener('input', function () { $('#deviceNext').disabled = !this.value.trim(); });
  $('#deviceNext').addEventListener('click', function () {
    var v = $('#deviceInput').value.trim(); if (!v) { toast(_t('toast_device_empty')); return; }
    state.deviceName = v; go('acctype');
  });

  /* 账户类型 */
  $('#accList').addEventListener('click', function (e) {
    var opt = e.target.closest('.opt'); if (!opt) return;
    $$('#accList .opt').forEach(function (o) { o.classList.remove('sel'); }); opt.classList.add('sel');
    state.account = opt.dataset.acc; $('#accNext').disabled = false;
  });
  $('#accNext').addEventListener('click', function () {
    if (state.account === 'work') { toast(_t('toast_work_demo')); return; }
    go('msaccount');
  });

  /* 微软账户 */
  $('#msNext').addEventListener('click', function () {
    var v = $('#msEmail').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { toast(_t('toast_invalid_email')); return; }
    var name = v.split('@')[0].replace(/[^A-Za-z0-9\u4e00-\u9fa5]/g, '');
    state.userName = name ? name.charAt(0).toUpperCase() + name.slice(1) : 'Administrator';
    go('privacy');
  });

  /* 本地账户 */
  $('#localNext').addEventListener('click', function () {
    var u = $('#localUser').value.trim(); var p1 = $('#localPass').value; var p2 = $('#localPass2').value;
    var err = $('#localErr');
    if (!u) { err.textContent = _t('err_local_user'); err.style.display = ''; return; }
    if (p1 !== p2) { err.textContent = _t('err_local_mismatch'); err.style.display = ''; return; }
    err.style.display = 'none'; state.userName = u; go('privacy');
  });

  /* 隐私开关 */
  document.addEventListener('click', function (e) {
    var sw = e.target.closest('.switch'); if (!sw) return;
    sw.classList.toggle('on');
    // v8.0：辅助功能开关同步到预览
    var row = sw.closest('[data-access]');
    if (row) {
      state.v8.access[row.dataset.access] = sw.classList.contains('on');
      v8SyncAccess();
    }
  });

  /* ============ v9.0 事件绑定 ============ */
  // 欢迎页：立即安装 → 先选安装源
  if ($('#welcomeInstall')) $('#welcomeInstall').addEventListener('click', function () { go('bootcheck'); });
  if ($('#welcomeUnattend')) $('#welcomeUnattend').addEventListener('click', function () { go('unattend'); });

  // 安装源
  if ($('#srcList')) $('#srcList').addEventListener('click', function (e) {
    var opt = e.target.closest('.opt'); if (!opt) return;
    $$('#srcList .opt').forEach(function (o) { o.classList.remove('sel'); });
    opt.classList.add('sel');
    state.v9.source = opt.dataset.src;
    $('#srcNext').disabled = false;
    v8Log('Installation source selected: ' + (_t('src_' + opt.dataset.src) || opt.dataset.src));
  });
  if ($('#srcNext')) $('#srcNext').addEventListener('click', function () {
    if (state.v9.source) toast(_t('src_selected', { n: _t('src_' + state.v9.source) }));
    go('image');
  });

  // 无人值守
  if ($('#uaPresets')) $('#uaPresets').addEventListener('click', function (e) {
    var row = e.target.closest('[data-ua]'); if (!row) return;
    var sw = row.querySelector('.switch'); if (!sw) return;
    sw.classList.toggle('on');
    state.v9.unattend[row.dataset.ua] = sw.classList.contains('on');
  });
  if ($('#uaStart')) $('#uaStart').addEventListener('click', function () { v9UaStart(); });
  if ($('#uaStop')) $('#uaStop').addEventListener('click', v9UaStop);
  if ($('#uaPause')) $('#uaPause').addEventListener('click', function () {
    state.v9.unattendPaused = !state.v9.unattendPaused;
    this.textContent = state.v9.unattendPaused ? _t('ua_continue') : _t('inst_pause');
  });

  // 磁盘清理
  if ($('#btnCleanup')) $('#btnCleanup').addEventListener('click', function () { go('cleanup'); });
  if ($('#clSkip')) $('#clSkip').addEventListener('click', function () { go('disk'); });
  if ($('#clClean')) $('#clClean').addEventListener('click', function () {
    var btn = this;
    btn.disabled = true; btn.textContent = _t('cl_cleaning');
    var freed = 0;
    var rows = $$('#clList .cl-row');
    rows.forEach(function (r) {
      if (r.querySelector('.switch').classList.contains('on')) {
        freed += CL_CATS[Number(r.dataset.cl)].size;
        r.style.opacity = '.45';
      }
    });
    state.v9.cleaned = freed;
    v8Log('Disk cleanup: freed ' + freed + ' MB');
    later(function () {
      toast(_t('cl_done', { s: freed >= 1024 ? (freed / 1024).toFixed(1) + ' GB' : freed + ' MB' }));
      go('disk');
    }, 900);
  });

  // 人脸识别
  if ($('#facePin')) $('#facePin').addEventListener('click', function () { go('hello'); });

  // 两步验证
  var m2Code = $('#m2Code'), m2Verify = $('#m2Verify'), m2Err = $('#m2Err');
  if (m2Code) m2Code.addEventListener('input', function () {
    this.value = this.value.replace(/\D/g, '').slice(0, 6);
    if (m2Verify) m2Verify.disabled = this.value.length !== 6;
    if (m2Err) m2Err.style.display = 'none';
  });
  if (m2Verify) m2Verify.addEventListener('click', function () {
    var v = m2Code ? m2Code.value.trim() : '';
    if (v.length !== 6) { if (m2Err) { m2Err.textContent = _t('m2_wrong'); m2Err.style.display = ''; } return; }
    state.v9.m2Done = true;
    v9Sfx('done');
    v8Log('Microsoft account: 2FA verification passed');
    go('privacy');
  });
  if ($('#m2Resend')) $('#m2Resend').addEventListener('click', function () {
    toast(_t('m2_sent'));
    v8Log('Microsoft account: verification code resent');
  });

  // 软件推荐
  function v9SyncBloat() {
    var n = 0;
    $$('#blList [data-bl]').forEach(function (row) {
      var on = !!state.v9.bloat[row.dataset.bl];
      var sw = row.querySelector('.switch');
      if (sw) sw.classList.toggle('on', on);
      if (on) n++;
    });
    var btn = $('#blNext');
    if (btn) btn.textContent = n ? _t('bl_install', { n: n }) : _t('connect_skip');
  }
  if ($('#blList')) $('#blList').addEventListener('click', function (e) {
    var row = e.target.closest('[data-bl]'); if (!row) return;
    var sw = row.querySelector('.switch'); if (!sw) return;
    sw.classList.toggle('on');
    state.v9.bloat[row.dataset.bl] = sw.classList.contains('on');
    v9SyncBloat();
  });
  if ($('#blSkipAll')) $('#blSkipAll').addEventListener('click', function () {
    Object.keys(state.v9.bloat).forEach(function (k) { state.v9.bloat[k] = false; });
    v9SyncBloat();
    v8Log('Recommended software: all skipped');
    go('custom');
  });
  if ($('#blNext')) $('#blNext').addEventListener('click', function () {
    var n = 0;
    Object.keys(state.v9.bloat).forEach(function (k) { if (state.v9.bloat[k]) n++; });
    if (n) {
      toast(_t('bl_done'));
      v8Log('Recommended software: ' + n + ' item(s) installed');
    }
    go('custom');
  });

  // 快速设置：音效开关（独立监听，避免与快捷开关逻辑耦合）
  var qpGrid = $('#quickPanel .qp-grid');
  if (qpGrid) qpGrid.addEventListener('click', function (e) {
    var b = e.target.closest('[data-qc="sound"]'); if (!b) return;
    state.v9.sound = !state.v9.sound;
    b.classList.toggle('on', state.v9.sound);
    try { localStorage.setItem('win11_v9_sound', state.v9.sound ? '1' : '0'); } catch (err) {}
    if (state.v9.sound) v9Sfx('click');
    toast(_t('snd_name') + '：' + (state.v9.sound ? _t('snd_on') : _t('snd_off')));
  });

  /* ============ v8.1 事件绑定 ============ */
  // 欢迎页
  if ($('#welcomeWhatsNew')) $('#welcomeWhatsNew').addEventListener('click', function () { go('whatsnew'); });
  if ($('#welcomeImport')) $('#welcomeImport').addEventListener('click', function () {
    var list = [];
    try { list = JSON.parse(localStorage.getItem('win11_hist') || '[]'); } catch (e) {}
    if (list.length) { go('hist'); }
    else { toast(_t('welcome_no_config')); }
  });
  if ($('#welcomeRepair')) $('#welcomeRepair').addEventListener('click', function () {
    openModal({
      title: _t('repair_title'),
      body: '<p>' + _t('repair_desc') + '</p>' +
        '<div class="repair-list">' +
        '<div class="repair-item" data-rp="startup"><b>' + _t('repair_startup') + '</b><span>' + _t('repair_startup_d') + '</span></div>' +
        '<div class="repair-item" data-rp="restore"><b>' + _t('repair_restore') + '</b><span>' + _t('repair_restore_d') + '</span></div>' +
        '<div class="repair-item" data-rp="cmd"><b>' + _t('repair_cmd') + '</b><span>' + _t('repair_cmd_d') + '</span></div>' +
        '<div class="repair-item" data-rp="uninstall"><b>' + _t('repair_uninstall') + '</b><span>' + _t('repair_uninstall_d') + '</span></div>' +
        '</div>',
      ok: _t('repair_exit'),
      cancel: null,
      onOk: function () { return true; },
      after: function () {
        $$('#modal .repair-item').forEach(function (el) {
          el.addEventListener('click', function () {
            var key = el.dataset.rp;
            var name = _t('repair_' + key);
            toast(_t('repair_running', { n: name }));
            v8Log('Repair tool: ' + name);
            later(function () {
              var doneKey = 'repair_' + key + '_ok';
              toast(_t(doneKey));
              v8Log('Repair finished: ' + _t(doneKey));
            }, 1400);
          });
        });
      }
    });
  });

  // 系统还原点
  if ($('#restoreToggle')) $('#restoreToggle').addEventListener('click', function () {
    this.classList.toggle('on');
    hooks.restore();
  });
  if ($('#restoreSkip')) $('#restoreSkip').addEventListener('click', function () {
    v8Log('Restore point skipped — proceeding to install');
    go('install');
  });
  if ($('#restoreNext')) $('#restoreNext').addEventListener('click', function () { go('install'); });

  // 设备加密
  if ($('#encryptToggle')) $('#encryptToggle').addEventListener('click', function () {
    this.classList.toggle('on');
    v8SyncEncrypt();
    v8Log('Device encryption ' + (this.classList.contains('on') ? 'enabled' : 'disabled'));
  });
  if ($('#encryptMore')) $('#encryptMore').addEventListener('click', function () {
    var d = $('#encryptDetail'); if (!d) return;
    var open = d.style.display === 'none' || !d.style.display;
    d.style.display = open ? '' : 'none';
    this.textContent = open ? _t('encrypt_less') : _t('encrypt_more');
  });
  if ($('#encryptBackup')) $('#encryptBackup').addEventListener('click', function () {
    toast(_t('encrypt_backup') + ' ✓');
  });

  // 新功能页
  if ($('#wnClose')) $('#wnClose').addEventListener('click', function () { v8Back(); });
  if ($('#doneWhatsNew')) $('#doneWhatsNew').addEventListener('click', function () { go('whatsnew'); });

  /* v8.0 事件绑定 ============ */
  if ($('#scanOpen')) $('#scanOpen').addEventListener('click', function () { go('scan'); });

  if ($('#speedChips')) $('#speedChips').addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    $$('#speedChips .chip').forEach(function (x) { x.classList.remove('on'); });
    b.classList.add('on');
    state.v8.speed = b.dataset.speed || 'standard';
    toast(_t('speed_title') + '：' + b.textContent);
  });

  if ($('#instOpenLog')) $('#instOpenLog').addEventListener('click', v8OpenLog);
  if ($('#logClose')) $('#logClose').addEventListener('click', v8CloseLog);
  if ($('#logPause')) $('#logPause').addEventListener('click', function () {
    state.v8.logPaused = !state.v8.logPaused;
    this.textContent = state.v8.logPaused ? _t('inst_resume') : _t('inst_pause');
    var badge = $('#logBadge');
    if (badge) {
      badge.textContent = state.v8.logPaused ? _t('log_paused') : _t('log_live');
      badge.classList.toggle('paused', state.v8.logPaused);
    }
  });
  if ($('#logExport')) $('#logExport').addEventListener('click', v8ExportLog);
  if ($('#logFilter')) $('#logFilter').addEventListener('input', function () { v8RenderLog(); });

  if ($('#v8Theme')) $('#v8Theme').addEventListener('click', function () {
    state.v8.dark = !state.v8.dark;
    v8ApplyDark();
  });
  function v8ToggleHelp() {
    var ov = $('#helpOverlay'); if (!ov) return;
    ov.classList.toggle('open');
  }
  if ($('#v8Help')) $('#v8Help').addEventListener('click', v8ToggleHelp);
  if ($('#helpClose')) $('#helpClose').addEventListener('click', v8ToggleHelp);

  if ($('#updSkip')) $('#updSkip').addEventListener('click', function () {
    if (v8UpdTimer) { clearInterval(v8UpdTimer); v8UpdTimer = 0; }
    go('privacy');
  });
  if ($('#updNext')) $('#updNext').addEventListener('click', function () { go('privacy'); });

  if ($('#sumExport')) $('#sumExport').addEventListener('click', function () {
    var edEl = document.querySelector('#editionList .opt.sel .opt__t');
    var edition = edEl ? edEl.textContent : (state.edition || 'Windows 11');
    var p = null;
    for (var i = 0; i < state.disk.length; i++) if (state.disk[i].id === state.selected) p = state.disk[i];
    var report = [
      'Windows 11 Setup Simulator 8.0 — Installation Report',
      'Generated: ' + new Date().toString(),
      '',
      'Edition       : ' + edition,
      'Device name   : ' + state.deviceName,
      'User name     : ' + state.userName,
      'Install target: ' + (p ? (diskName(p) + ' (' + fmtSize(p.total) + ')') : 'n/a'),
      'Speed profile : ' + state.v8.speed,
      'Started       : ' + new Date(state.v8.instStartAt || Date.now()).toString(),
      'Finished      : ' + new Date(state.v8.instEndAt || Date.now()).toString(),
      '',
      '--- Setup log ---',
      v8LogText()
    ].join('\n');
    fetch('/api/save', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'install-report.txt', content: report })
    }).then(function (r) { return r.json(); })
      .then(function () { toast(_t('sum_exported')); })
      .catch(function () { toast(_t('sum_exported')); });
  });

  /* 键盘快捷键 */
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'l' || e.key === 'L')) {
      e.preventDefault();
      var lo = $('#logOverlay');
      if (lo && lo.classList.contains('open')) v8CloseLog(); else v8OpenLog();
      return;
    }
    if (e.key === 'Escape') {
      var lo2 = $('#logOverlay'), ho = $('#helpOverlay');
      if (lo2 && lo2.classList.contains('open')) { v8CloseLog(); return; }
      if (ho && ho.classList.contains('open')) { ho.classList.remove('open'); return; }
      v8Back();
    }
  });

  /* v8.0 初始化深色模式偏好 / v9.0 初始化音效偏好 */
  (function initV8Prefs() {
    try {
      if (localStorage.getItem('win11_v8_dark') === '1') state.v8.dark = true;
      if (localStorage.getItem('win11_v9_sound') === '1') state.v9.sound = true;
    } catch (e) {}
    v8ApplyDark();
    var sTile = $('#quickPanel [data-qc="sound"]');
    if (sTile) sTile.classList.toggle('on', state.v9.sound);
  })();

  /* 桌面图标 */
  $('#icoPC').addEventListener('dblclick', function () {
    AppWindows.open('explorer', { title: _t('icon_pc') });
  });
  $('#icoRecycle').addEventListener('dblclick', function () {
    AppWindows.open('recycle', { title: _t('icon_recycle') });
  });
  $('#icoSetup').addEventListener('dblclick', function () { AppWindows.open('setup'); });

  /* v4.0：启动应用（未实现的仍给出演示提示） */
  function openAppType(type) {
    if (!type) return;
    if (type === 'setup') { AppWindows.open('setup'); return; }
    AppWindows.open(type);
  }

  /* v3.1：开始菜单应用搜索（v4.0 同时覆盖所有应用列表） */
  function filterStartApps() {
    var input = $('#startSearch'), empty = $('#startNoResults');
    if (!input || !empty) return;
    var q = input.value.trim().toLowerCase(), visible = 0;
    $$('#startMenu .sm-app, #startMenu .sm-allapp').forEach(function (app) {
      var match = !q || app.textContent.toLowerCase().indexOf(q) >= 0;
      app.hidden = !match;
      if (match) visible++;
    });
    empty.hidden = visible !== 0;
  }
  function openStartSearch() {
    closeNotif();
    closeQuick();
    $('#startMenu').classList.add('open');
    var input = $('#startSearch');
    input.value = ''; filterStartApps();
    later(function () { try { input.focus(); } catch (e) {} }, 60);
  }
  function closeQuick() { var qp = $('#quickPanel'); if (qp) qp.classList.remove('open'); }

  /* v4.0：所有应用列表（由已固定的应用生成并按首字母分组） */
  var showAllApps = false;
  function buildAllApps() {
    var wrap = $('#allAppsList'); if (!wrap) return;
    var list = $$('#startMenu .sm-app').map(function (a) {
      var ico = a.querySelector('.i14');
      var labelEl = a.querySelector('[data-i18n]');
      var name = labelEl ? labelEl.textContent.trim() : a.textContent.trim();
      return {
        name: name, open: a.dataset.open,
        icon: ico ? ico.outerHTML.replace('<span class="i14', '<span class="i14 i14--sm') : ''
      };
    }).filter(function (x) { return x.open && x.name; });
    list.sort(function (a, b) { return a.name.localeCompare(b.name); });
    var html = '', letter = '';
    list.forEach(function (x) {
      var l = x.name.charAt(0).toUpperCase();
      if (l !== letter) { letter = l; html += '<div class="sm-letter">' + l + '</div>'; }
      html += '<div class="sm-allapp" data-open="' + x.open + '">' + x.icon + x.name + '</div>';
    });
    wrap.innerHTML = html;
  }
  function toggleAllApps(force) {
    showAllApps = typeof force === 'boolean' ? force : !showAllApps;
    var list = $('#allAppsList'), grid = $('#startMenu .sm-grid'), btn = $('#allAppsBtn');
    if (!list || !grid || !btn) return;
    if (showAllApps) buildAllApps();
    list.hidden = !showAllApps;
    grid.style.display = showAllApps ? 'none' : '';
    btn.dataset.i18n = showAllApps ? 'start_back' : 'start_all_apps';
    btn.textContent = showAllApps ? _t('start_back') : _t('start_all_apps');
    filterStartApps();
  }

  /* 任务栏已打开窗口按钮（v3.0） */
  document.addEventListener('click', function (e) {
    var tw = e.target.closest('.tb-win');
    if (!tw) return;
    var id = tw.dataset.id, w = state.openWindows[id];
    if (!w) return;
    if (w.classList.contains('minimized') || !w.classList.contains('focused')) AppWindows.focus(id);
    else AppWindows.minimize(id);
  });

  /* 任务栏按钮（运行中的） */
  $$('.tb-btn.running').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var t = btn.dataset.winType; if (!t) return;
      // 查找已有实例
      var existing = null;
      Object.values(state.openWindows).forEach(function (w) { if (w.dataset.type === t) existing = w; });
      if (existing) {
        if (existing.classList.contains('minimized') || !existing.classList.contains('focused')) {
          AppWindows.focus(existing.dataset.id);
        } else {
          AppWindows.minimize(existing.dataset.id);
        }
      } else {
        AppWindows.open(t, { multi: true });
      }
    });
  });
  $$('.tb-btn:not(.running):not(#startBtn):not(#searchBtn):not(#widgetsBtn):not(#taskViewBtn)').forEach(function (btn) {
    btn.addEventListener('click', function () { toast(_t('toast_demo_unavailable', { name: btn.getAttribute('title') || '' })); });
  });
  // 开始菜单里的应用磁贴与所有应用列表
  $('#startMenu').addEventListener('click', function (e) {
    var app = e.target.closest('.sm-app, .sm-allapp'); if (!app) return;
    openAppType(app.dataset.open);
    closeStart();
  });
  var allAppsBtn = $('#allAppsBtn');
  if (allAppsBtn) allAppsBtn.addEventListener('click', function (e) {
    e.stopPropagation(); toggleAllApps();
  });

  /* 开始菜单与搜索 */
  $('#startBtn').addEventListener('click', function (e) {
    e.stopPropagation();
    if ($('#startMenu').classList.contains('open')) closeStart();
    else openStartSearch();
  });
  $('#startSearch').addEventListener('input', filterStartApps);
  $('#startSearch').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var first = $$('#startMenu .sm-app, #startMenu .sm-allapp').filter(function (app) { return !app.hidden; })[0];
    if (first) { e.preventDefault(); e.stopPropagation(); first.click(); }
  });
  $('#startMenu').addEventListener('click', function (e) { e.stopPropagation(); });
  $('#s-desktop').addEventListener('click', function (e) {
    if (!e.target.closest('.taskbar') && !e.target.closest('.dicon') && !e.target.closest('.app-window') && !e.target.closest('.start-menu')) {
      closeStart(); closeNotif(); closeQuick(); closeWidgets();
    }
  });

  /* v4.0：电源菜单 */
  var powerMenu = $('#powerMenu');
  $('#smPower').addEventListener('click', function (e) {
    e.stopPropagation();
    if (powerMenu) powerMenu.classList.toggle('open');
  });
  if (powerMenu) powerMenu.addEventListener('click', function (e) {
    var b = e.target.closest('[data-power]'); if (!b) return;
    powerMenu.classList.remove('open');
    closeStart();
    runPower(b.dataset.power);
  });
  function runPower(kind) {
    if (kind === 'lock') { openLockScreen(); return; }
    var ps = $('#powerScreen'), txt = $('#psText'), hint = $('#psHint');
    if (!ps) return;
    ps.classList.add('open'); ps.classList.remove('asleep');
    if (txt) txt.textContent = _t(kind === 'off' ? 'pw_shutting' : kind === 'restart' ? 'pw_restarting' : 'pw_sleeping');
    if (hint) hint.textContent = _t(kind === 'off' ? 'pw_off_hint' : 'pw_wake');
    if (kind === 'restart') {
      later(function () { ps.classList.remove('open', 'asleep'); AppWindows.closeAll(); }, 1900);
    } else if (kind === 'sleep') {
      later(function () { ps.classList.add('asleep'); }, 1100);
    } else {
      later(function () { ps.classList.add('asleep'); AppWindows.closeAll(); }, 1700);
    }
  }
  var powerScreen = $('#powerScreen');
  if (powerScreen) powerScreen.addEventListener('click', function () {
    if (!this.classList.contains('asleep')) return;
    this.classList.remove('open', 'asleep');
  });
  var lockScreen = $('#lockScreen');
  if (lockScreen) lockScreen.addEventListener('click', function (e) {
    if (e.target.closest('#lockSignin')) return;
    if (this.classList.contains('stage-signin')) return;
    showLockSignin();
  });
  var lockGoBtn = $('#lockGo'); if (lockGoBtn) lockGoBtn.addEventListener('click', signIn);
  var lockBackBtn = $('#lockBack');
  if (lockBackBtn) lockBackBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    var lk = $('#lockScreen'); if (lk) lk.classList.remove('stage-signin');
  });
  var lockPassEl = $('#lockPass');
  if (lockPassEl) lockPassEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); signIn(); }
  });

  /* v5.0：全屏（F11 / 快速设置 / 设置） */
  function toggleFullscreen() {
    var d = document, el = d.documentElement;
    try {
      var active = d.fullscreenElement || d.webkitFullscreenElement;
      if (!active) {
        var req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (!req) { toast(_t('toast_full_fail')); return; }
        var p = req.call(el);
        if (p && p.catch) p.catch(function () { toast(_t('toast_full_fail')); });
        toast(_t('toast_full_on'));
      } else {
        var exit = d.exitFullscreen || d.webkitExitFullscreen;
        if (exit) exit.call(d);
        toast(_t('toast_full_off'));
      }
    } catch (e) { toast(_t('toast_full_fail')); }
  }
  document.addEventListener('click', function (e) {
    if (powerMenu && !e.target.closest('#powerMenu') && !e.target.closest('#smPower')) powerMenu.classList.remove('open');
  });

  /* 通知中心 */
  var notifBtn = $('#notifBtn');
  if (notifBtn) {
    notifBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      closeQuick();
      $('#notifCenter').classList.toggle('open');
    });
  }
  document.addEventListener('click', function (e) {
    var nc = $('#notifCenter');
    if (nc && nc.classList.contains('open') && !e.target.closest('#notifCenter') && !e.target.closest('#notifBtn')) {
      nc.classList.remove('open');
    }
    var qp = $('#quickPanel');
    if (qp && qp.classList.contains('open') && !e.target.closest('#quickPanel') && !e.target.closest('#qsBtn')) {
      qp.classList.remove('open');
    }
  });

  /* v4.0：快速设置 */
  var qsBtn = $('#qsBtn');
  if (qsBtn) qsBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    closeStart(); closeNotif();
    $('#quickPanel').classList.toggle('open');
    syncQuickPanel();
  });
  var quickPanel = $('#quickPanel');
  if (quickPanel) {
    quickPanel.addEventListener('click', function (e) { e.stopPropagation(); });
    quickPanel.querySelector('.qp-grid').addEventListener('click', function (e) {
      var b = e.target.closest('[data-qc]'); if (!b) return;
      var k = b.dataset.qc;
      // v9.0：音效磁贴由独立处理器管理（state.v9.sound），不纳入快捷开关状态
      if (k === 'sound') return;
      state.quickTiles[k] = !state.quickTiles[k];
      if (k === 'airplane' && state.quickTiles.airplane) {
        state.quickTiles.wifi = false; state.quickTiles.bt = false;
      } else if ((k === 'wifi' || k === 'bt') && state.quickTiles[k]) {
        state.quickTiles.airplane = false;
      }
      applyTheme(); savePrefs(); syncQuickPanel();
    });
    var br = $('#qsBright'), vol = $('#qsVol');
    if (br) br.addEventListener('input', function () {
      state.brightness = Number(br.value); $('#qsBrightVal').textContent = br.value; savePrefs();
    });
    if (vol) vol.addEventListener('input', function () {
      state.volume = Number(vol.value); $('#qsVolVal').textContent = vol.value; savePrefs();
    });
    var qsAll = $('#qsAll');
    if (qsAll) qsAll.addEventListener('click', function () {
      quickPanel.classList.remove('open');
      AppWindows.open('settings');
    });
    var qsFull = $('#qsFull');
    if (qsFull) qsFull.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleFullscreen();
    });
  }

  /* v4.0：日历 */
  var calYear = new Date().getFullYear(), calMonth = new Date().getMonth();
  function renderCalendar(y, m) {
    var grid = $('#calGrid'), week = $('#calWeek'), label = $('#calMonth');
    if (!grid || !week || !label) return;
    var locale = document.documentElement.lang || 'zh-CN';
    var first = new Date(y, m, 1);
    try {
      label.textContent = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }).format(first);
    } catch (e) { label.textContent = y + '/' + (m + 1); }
    var wd = [];
    for (var i = 0; i < 7; i++) {
      try { wd.push(new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(new Date(2024, 0, 7 + i))); }
      catch (e) { wd.push('SMTWTFS'.charAt(i)); }
    }
    week.innerHTML = wd.map(function (x) { return '<span>' + x + '</span>'; }).join('');
    var start = first.getDay();
    var days = new Date(y, m + 1, 0).getDate();
    var prevDays = new Date(y, m, 0).getDate();
    var today = new Date();
    var cells = '';
    for (var p = start - 1; p >= 0; p--) cells += '<div class="cal__day dim">' + (prevDays - p) + '</div>';
    for (var d = 1; d <= days; d++) {
      var isToday = d === today.getDate() && m === today.getMonth() && y === today.getFullYear();
      cells += '<div class="cal__day' + (isToday ? ' today' : '') + '">' + d + '</div>';
    }
    var tail = 1;
    while ((start + days) % 7 !== 0) { cells += '<div class="cal__day dim">' + (tail++) + '</div>'; start++; }
    grid.innerHTML = cells;
  }
  var calPrev = $('#calPrev'), calNext = $('#calNext'), calToday = $('#calToday');
  if (calPrev) calPrev.addEventListener('click', function (e) {
    e.stopPropagation(); calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderCalendar(calYear, calMonth);
  });
  if (calNext) calNext.addEventListener('click', function (e) {
    e.stopPropagation(); calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderCalendar(calYear, calMonth);
  });
  if (calToday) calToday.addEventListener('click', function (e) {
    e.stopPropagation();
    var n = new Date(); calYear = n.getFullYear(); calMonth = n.getMonth(); renderCalendar(calYear, calMonth);
  });

  /* ============================================================
   * v6.0：任务视图、虚拟桌面、窗口切换、贴靠、搜索、小组件、锁屏
   * ============================================================ */
  function closeTaskView() { var tv = $('#taskView'); if (tv) tv.classList.remove('open'); }

  function switchDesktop(id) {
    var exists = state.desktops.some(function (d) { return d.id === id; });
    if (!exists) return;
    state.currentDesk = id;
    AppWindows._focusedId = null;
    AppWindows._onWindowChange();
    renderTaskView();
  }
  function createDesktop() {
    state.deskSeq++;
    state.desktops.push({ id: state.deskSeq, name: '' });
    state.currentDesk = state.deskSeq;
    AppWindows._focusedId = null;
    AppWindows._onWindowChange();
    renderTaskView();
    toast(_t('toast_desk_created'));
  }
  function closeDesktop(id) {
    if (state.desktops.length <= 1) return;
    Object.keys(state.openWindows).forEach(function (wid) {
      var w = state.openWindows[wid];
      if (String(w.dataset.desk || 1) === String(id)) AppWindows.close(wid);
    });
    state.desktops = state.desktops.filter(function (d) { return d.id !== id; });
    if (state.currentDesk === id) state.currentDesk = state.desktops[0].id;
    AppWindows._onWindowChange();
    renderTaskView();
    toast(_t('toast_desk_closed'));
  }
  function renderTaskView() {
    var tvDesks = $('#tvDesks'), tvWins = $('#tvWins');
    if (!tvDesks || !tvWins) return;
    tvDesks.innerHTML = state.desktops.map(function (d, i) {
      return '<div class="tv-desk' + (d.id === state.currentDesk ? ' active' : '') + '" data-desk="' + d.id + '">' +
        '<div class="tv-thumb"></div><div class="tv-desk-name"><span>' + _t('tv_desk', { n: i + 1 }) + '</span>' +
        (state.desktops.length > 1 ? '<button class="tv-desk-close" data-closedesk="' + d.id + '" title="' + _t('tv_close_desk') + '">×</button>' : '') +
        '</div></div>';
    }).join('');
    var html = '';
    Object.keys(state.openWindows).forEach(function (id) {
      var w = state.openWindows[id];
      if (String(w.dataset.desk || 1) !== String(state.currentDesk)) return;
      var title = (w.querySelector('.win-title') || {}).textContent || AppWindows._defaultTitle(w.dataset.type);
      html += '<div class="tv-win" data-win="' + id + '">' +
        '<button class="tw-close" data-winclose="' + id + '" title="' + _t('win_close') + '">×</button>' +
        '<div class="tw-hd">' + AppWindows._defaultIcon(w.dataset.type) + '<span>' + title + '</span></div>' +
        '<div class="tw-prev"></div></div>';
    });
    tvWins.innerHTML = html || '<div class="tv-empty">' + _t('tv_empty') + '</div>';
  }
  function openTaskView() {
    closeStart(); closeNotif(); closeQuick(); closeWidgets(); closeSearch();
    var tv = $('#taskView'); if (!tv) return;
    renderTaskView();
    tv.classList.add('open');
  }

  var taskViewEl = $('#taskView');
  if (taskViewEl) {
    taskViewEl.addEventListener('click', function (e) {
      if (e.target === this) { closeTaskView(); return; }
      var cd = e.target.closest('[data-closedesk]');
      if (cd) { e.stopPropagation(); closeDesktop(Number(cd.dataset.closedesk)); return; }
      var d = e.target.closest('[data-desk]');
      if (d) { switchDesktop(Number(d.dataset.desk)); return; }
      var wc = e.target.closest('[data-winclose]');
      if (wc) { e.stopPropagation(); AppWindows.close(wc.dataset.winclose); renderTaskView(); return; }
      var win = e.target.closest('[data-win]');
      if (win) { closeTaskView(); AppWindows.focus(win.dataset.win); }
    });
  }
  var tvClose = $('#tvClose'); if (tvClose) tvClose.addEventListener('click', closeTaskView);
  var tvNewDesk = $('#tvNewDesk'); if (tvNewDesk) tvNewDesk.addEventListener('click', createDesktop);
  var taskViewBtn = $('#taskViewBtn');
  if (taskViewBtn) taskViewBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    var tv = $('#taskView');
    if (tv && tv.classList.contains('open')) closeTaskView();
    else openTaskView();
  });

  /* ---- Ctrl+Tab 窗口切换 ---- */
  var altOpen = false, altIndex = 0, altIds = [];
  function altCandidates() {
    var ids = Object.keys(state.openWindows).filter(function (id) {
      var w = state.openWindows[id];
      return String(w.dataset.desk || 1) === String(state.currentDesk);
    });
    ids.sort(function (a, b) {
      return Number(state.openWindows[b].style.zIndex || 0) - Number(state.openWindows[a].style.zIndex || 0);
    });
    return ids;
  }
  function renderAltTab() {
    var host = $('#altList'); if (!host) return;
    host.innerHTML = altIds.map(function (id, i) {
      var w = state.openWindows[id]; if (!w) return '';
      var title = (w.querySelector('.win-title') || {}).textContent || AppWindows._defaultTitle(w.dataset.type);
      return '<div class="at-card' + (i === altIndex ? ' sel' : '') + '" data-alt="' + i + '">' +
        '<div class="ac-prev"></div><div class="ac-name">' + AppWindows._defaultIcon(w.dataset.type) + '<span>' + title + '</span></div></div>';
    }).join('');
  }
  function openAltTab() {
    altIds = altCandidates();
    if (!altIds.length) return;
    altOpen = true; altIndex = 0;
    renderAltTab();
    $('#altTab').classList.add('open');
  }
  function commitAltTab() {
    if (!altOpen) return;
    var id = altIds[altIndex];
    altOpen = false;
    $('#altTab').classList.remove('open');
    if (id && state.openWindows[id]) AppWindows.focus(id);
  }
  function cancelAltTab() { altOpen = false; $('#altTab').classList.remove('open'); }
  var altTabEl = $('#altTab');
  if (altTabEl) altTabEl.addEventListener('click', function (e) {
    var card = e.target.closest('[data-alt]');
    if (card) { altIndex = Number(card.dataset.alt); commitAltTab(); return; }
    if (e.target === this) cancelAltTab();
  });

  /* ---- 全局搜索 ---- */
  var searchTab = 'all', searchResults = [];
  var SETTINGS_PAGES = ['home', 'update', 'system', 'multitask', 'bt', 'net', 'personal',
    'apps', 'account', 'time', 'privacy', 'versions', 'recovery', 'about'];
  function searchApps() {
    return $$('#startMenu .sm-app').map(function (a) {
      var labelEl = a.querySelector('[data-i18n]');
      return { kind: 'app', key: a.dataset.open, label: labelEl ? labelEl.textContent.trim() : a.textContent.trim() };
    }).filter(function (x) { return x.key && x.label; });
  }
  function searchSettings() {
    return SETTINGS_PAGES.map(function (p) {
      var label = p === 'about' ? _t('about_title') : _t('set_' + p);
      var descKey = 'set_' + p + '_desc';
      var desc = _t(descKey);
      return { kind: 'setting', key: p, label: label, desc: desc === descKey ? '' : desc };
    });
  }
  function searchFiles() {
    var out = [];
    Object.keys(state.tempFiles).forEach(function (n) {
      if (n !== 'settings.json') out.push({ kind: 'file', key: n, label: n, desc: _t('exp_temp'), file: n });
    });
    ['演示文档.docx', '工作计划.xlsx', '说明.txt'].forEach(function (n) {
      out.push({ kind: 'file', key: n, label: n, desc: _t('exp_docs'), doc: n });
    });
    return out;
  }
  function renderSearch() {
    var list = $('#searchList'), input = $('#globalSearch');
    if (!list || !input) return;
    var q = input.value.trim().toLowerCase();
    var all = [];
    if (searchTab === 'all' || searchTab === 'apps') all = all.concat(searchApps());
    if (searchTab === 'all' || searchTab === 'settings') all = all.concat(searchSettings());
    if (searchTab === 'all' || searchTab === 'files') all = all.concat(searchFiles());
    if (q) all = all.filter(function (x) { return (x.label + ' ' + (x.desc || '')).toLowerCase().indexOf(q) >= 0; });
    all = all.slice(0, 24);
    searchResults = all;
    list.innerHTML = all.length ? all.map(function (x, i) {
      var ico = x.kind === 'app' ? AppWindows._defaultIcon(x.key)
        : x.kind === 'setting'
          ? '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="2.6" stroke="currentColor" stroke-width="1.3"/><path d="M8 2v2M8 12v2M2 8h2M12 8h2" stroke="currentColor" stroke-width="1.3"/></svg>'
          : '<svg viewBox="0 0 16 16" fill="none"><path d="M4 2h5l3 3v9H4V2Z" stroke="currentColor" stroke-width="1.2"/><path d="M6 7.5h4M6 9.8h4M6 12h2.5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>';
      return '<button class="search-item' + (i === 0 ? ' sel' : '') + '" data-si="' + i + '">' +
        '<span class="si-ico">' + ico + '</span><span><span class="si-t">' + x.label + '</span>' +
        (x.desc ? '<span class="si-d">' + x.desc + '</span>' : '') + '</span></button>';
    }).join('') : '<div class="search-empty">' + _t('search_none') + '</div>';
  }
  function openSearchItem(i) {
    var x = searchResults[i]; if (!x) return;
    closeSearch();
    if (x.kind === 'app') openAppType(x.key);
    else if (x.kind === 'setting') openSettingsPage(x.key);
    else if (x.kind === 'file') {
      if (x.file) AppWindows.open('notepad', { multi: true, file: x.file, content: state.tempFiles[x.file] || '' });
      else AppWindows.open('explorer', { path: 'docs' });
    }
  }
  function openSearch() {
    closeStart(); closeNotif(); closeQuick(); closeWidgets(); closeTaskView();
    var ov = $('#searchOverlay'); if (!ov) return;
    searchTab = 'all';
    $$('#searchOverlay [data-search-tab]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.searchTab === 'all');
    });
    var input = $('#globalSearch');
    if (input) input.value = '';
    renderSearch();
    ov.classList.add('open');
    later(function () { try { if (input) input.focus(); } catch (e) { /* 忽略 */ } }, 80);
  }
  function closeSearch() { var ov = $('#searchOverlay'); if (ov) ov.classList.remove('open'); }

  var searchOverlayEl = $('#searchOverlay');
  if (searchOverlayEl) {
    searchOverlayEl.addEventListener('click', function (e) {
      if (e.target === this) { closeSearch(); return; }
      var tabBtn = e.target.closest('[data-search-tab]');
      if (tabBtn) {
        searchTab = tabBtn.dataset.searchTab;
        $$('#searchOverlay [data-search-tab]').forEach(function (b) {
          b.classList.toggle('on', b.dataset.searchTab === searchTab);
        });
        renderSearch();
        return;
      }
      var item = e.target.closest('[data-si]');
      if (item) openSearchItem(Number(item.dataset.si));
    });
  }
  var globalSearchEl = $('#globalSearch');
  if (globalSearchEl) {
    globalSearchEl.addEventListener('input', renderSearch);
    globalSearchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); openSearchItem(0); }
    });
  }
  var searchBtnEl = $('#searchBtn');
  if (searchBtnEl) searchBtnEl.addEventListener('click', function (e) { e.stopPropagation(); openSearch(); });
  var searchCloseEl = $('#searchClose'); if (searchCloseEl) searchCloseEl.addEventListener('click', closeSearch);

  /* ---- 小组件 ---- */
  function renderWidgetsCalendar() {
    var big = $('#wgCalBig'), date = $('#wgCalDate'), grid = $('#wgCalGrid');
    if (!big || !grid) return;
    var n = new Date();
    big.textContent = String(n.getDate());
    if (date) {
      try {
        date.textContent = new Intl.DateTimeFormat(document.documentElement.lang || 'zh-CN',
          { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(n);
      } catch (e) { date.textContent = n.toLocaleDateString(); }
    }
    var start = new Date(n.getFullYear(), n.getMonth(), 1).getDay();
    var days = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate();
    var cells = '';
    for (var i = 0; i < start; i++) cells += '<span></span>';
    for (var d = 1; d <= days; d++) cells += '<span class="' + (d === n.getDate() ? 'today' : '') + '">' + d + '</span>';
    grid.innerHTML = cells;
  }
  function closeWidgets() { var p = $('#widgetsPanel'); if (p) p.classList.remove('open'); }
  function toggleWidgets(force) {
    var p = $('#widgetsPanel'); if (!p) return;
    var open = typeof force === 'boolean' ? force : !p.classList.contains('open');
    if (open) { closeStart(); closeNotif(); closeQuick(); closeTaskView(); closeSearch(); renderWidgetsCalendar(); }
    p.classList.toggle('open', open);
  }
  var widgetsBtn = $('#widgetsBtn');
  if (widgetsBtn) widgetsBtn.addEventListener('click', function (e) { e.stopPropagation(); toggleWidgets(); });
  var wgCloseEl = $('#wgClose'); if (wgCloseEl) wgCloseEl.addEventListener('click', closeWidgets);
  var wgPersonEl = $('#wgPersonalize');
  if (wgPersonEl) wgPersonEl.addEventListener('click', function () { closeWidgets(); openSettingsPage('personal'); });
  var wgPanelEl = $('#widgetsPanel');
  if (wgPanelEl) wgPanelEl.addEventListener('click', function (e) { e.stopPropagation(); });

  /* ---- 贴靠布局 ---- */
  var snapPickerEl = $('#snapPicker');
  if (snapPickerEl) {
    snapPickerEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-snap]'); if (!b) return;
      var id = state._snapTarget;
      snapPickerEl.classList.remove('open');
      if (id && state.openWindows[id]) AppWindows.snap(id, b.dataset.snap);
    });
  }
  document.addEventListener('click', function (e) {
    if (snapPickerEl && snapPickerEl.classList.contains('open') &&
        !e.target.closest('#snapPicker') && !e.target.closest('.win-btn.max')) {
      snapPickerEl.classList.remove('open');
    }
    if (wgPanelEl && wgPanelEl.classList.contains('open') &&
        !e.target.closest('#widgetsPanel') && !e.target.closest('#widgetsBtn')) {
      wgPanelEl.classList.remove('open');
    }
  });

  /* ---- 锁屏两阶段登录 ---- */
  function openLockScreen() {
    var lk = $('#lockScreen'); if (!lk) return;
    lk.classList.add('open');
    lk.classList.remove('stage-signin');
    var nm = state.userName || 'Administrator', initial = nm.charAt(0).toUpperCase();
    ['#lockUser', '#lsUser'].forEach(function (s) { var el = $(s); if (el) el.textContent = nm; });
    ['#lockAvatar', '#lsAvatar'].forEach(function (s) { var el = $(s); if (el) el.textContent = initial; });
    var pass = $('#lockPass'); if (pass) pass.value = '';
  }
  function showLockSignin() {
    var lk = $('#lockScreen'); if (!lk) return;
    lk.classList.add('stage-signin');
    later(function () { var p = $('#lockPass'); if (p) { try { p.focus(); } catch (e) { /* 忽略 */ } } }, 80);
  }
  function signIn() {
    var lk = $('#lockScreen'); if (!lk) return;
    lk.classList.remove('open', 'stage-signin');
    toast(_t('lock_signin'));
  }

  /* v4.0：桌面右键菜单与新建文件夹 */
  var ctxMenu = $('#ctxMenu');
  $('#s-desktop').addEventListener('contextmenu', function (e) {
    if (!ctxMenu) return;
    if (e.target.closest('.app-window') || e.target.closest('.taskbar') ||
        e.target.closest('.start-menu') || e.target.closest('input, textarea')) return;
    e.preventDefault();
    closeStart(); closeNotif(); closeQuick();
    ctxMenu.classList.add('open');
    var w = ctxMenu.offsetWidth, h = ctxMenu.offsetHeight;
    ctxMenu.style.left = Math.max(4, Math.min(e.clientX, this.clientWidth - w - 8)) + 'px';
    ctxMenu.style.top = Math.max(4, Math.min(e.clientY, this.clientHeight - h - 58)) + 'px';
  });
  if (ctxMenu) ctxMenu.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ctx]'); if (!b) return;
    var act = b.dataset.ctx;
    ctxMenu.classList.remove('open');
    if (act === 'refresh') toast(_t('toast_refreshed'));
    else if (act === 'folder') createDesktopFolder();
    else if (act === 'personalize') openSettingsPage('personal');
    else if (act === 'display') openSettingsPage('system');
    else if (act === 'terminal') AppWindows.open('cmd');
  });
  function openSettingsPage(page) {
    var w = AppWindows.open('settings');
    if (!w) return;
    var b = w.querySelector('.settings, .win-body');
    if (b) AppWindows._renderSettings(b, page);
  }
  function createDesktopFolder() {
    state.folderSeq++;
    var name = _t('folder_new') + (state.folderSeq > 1 ? ' (' + state.folderSeq + ')' : '');
    var el = document.createElement('div');
    el.className = 'dicon';
    el.innerHTML =
      '<svg width="38" height="38" viewBox="0 0 48 48"><path d="M5 14a3 3 0 0 1 3-3h10l3 4.5h19a3 3 0 0 1 3 3V38a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V14Z" fill="#f5c04a" stroke="#e0b03c" stroke-width="1.2"/></svg>' +
      '<span></span>';
    el.querySelector('span').textContent = name;
    el.addEventListener('dblclick', function () {
      AppWindows.open('explorer', { title: name, path: 'desktop' });
    });
    var icons = $('#deskIcons');
    if (icons) icons.appendChild(el);
    toast(_t('toast_folder_created', { name: name }));
  }
  document.addEventListener('click', function (e) {
    if (ctxMenu && !e.target.closest('#ctxMenu')) ctxMenu.classList.remove('open');
  });

  /* 弹窗 */
  $('#mOk').addEventListener('click', function () { if (okHandler && okHandler() === false) return; closeModal(); });
  $('#mCancel').addEventListener('click', closeModal);
  $('#modal').addEventListener('click', function (e) { if (e.target === this) closeModal(); });

  /* 全局键盘 */
  document.addEventListener('keydown', function (e) {
    var lockLay = $('#lockScreen');
    if (lockLay && lockLay.classList.contains('open')) {
      if (lockLay.classList.contains('stage-signin')) {
        if (e.key === 'Escape') { e.preventDefault(); lockLay.classList.remove('stage-signin'); }
        return;
      }
      if (e.key === 'Escape') { e.preventDefault(); return; }
      showLockSignin();
      e.preventDefault();
      return;
    }
    if (e.key === 'F11') { e.preventDefault(); toggleFullscreen(); return; }
    // 23.1：Ctrl+A 跳过安装流程直接进入桌面；输入框内保留浏览器全选，桌面内不拦截
    if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A')) {
      var skaTarget = e.target, skaTag = (skaTarget && skaTarget.tagName || '').toLowerCase();
      var skaEditing = skaTag === 'input' || skaTag === 'textarea' || skaTag === 'select' ||
        (skaTarget && skaTarget.isContentEditable);
      var skaDesk = $('#s-desktop');
      if (!skaEditing && skaDesk && !skaDesk.classList.contains('active')) {
        e.preventDefault();
        if (modalOpen) closeModal();
        closeStart(); closeNotif();
        go('desktop');
        toast(_t('toast_skip_desktop'));
        return;
      }
    }
    // v6.0：Ctrl+Shift+F 全局搜索、Ctrl+Tab 窗口切换、Ctrl+Alt+方向键贴靠
    if (e.ctrlKey && e.shiftKey && (e.key === 'F' || e.key === 'f')) {
      e.preventDefault(); openSearch(); return;
    }
    if (e.ctrlKey && e.key === 'Tab') {
      e.preventDefault();
      if (!altOpen) openAltTab();
      else if (altIds.length) { altIndex = (altIndex + 1) % altIds.length; renderAltTab(); }
      return;
    }
    if (e.ctrlKey && e.altKey && AppWindows._focusedId) {
      var fid = AppWindows._focusedId, fw = state.openWindows[fid];
      if (fw) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); AppWindows.snap(fid, 'left'); return; }
        if (e.key === 'ArrowRight') { e.preventDefault(); AppWindows.snap(fid, 'right'); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); AppWindows.snap(fid, 'full'); return; }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (fw.dataset.maxed === '1' || fw.dataset._snapped === '1') AppWindows.restore(fid);
          return;
        }
      }
    }
    var ps = $('#powerScreen');
    if (ps && ps.classList.contains('asleep')) {
      ps.classList.remove('open', 'asleep'); e.preventDefault(); return;
    }
    // Shift+F10 命令提示符（安装中 / 桌面都能用）
    if (e.shiftKey && e.key === 'F10') {
      e.preventDefault();
      AppWindows.open('cmd');
      return;
    }
    if (e.altKey && e.key === 'F4' && AppWindows._focusedId) {
      e.preventDefault(); AppWindows.close(AppWindows._focusedId); return;
    }
    if (e.key === 'Escape') {
      if (modalOpen) { closeModal(); return; }
      var so = $('#searchOverlay'), tvEl2 = $('#taskView'), sp = $('#snapPicker'), wp = $('#widgetsPanel');
      if ((so && so.classList.contains('open')) || (tvEl2 && tvEl2.classList.contains('open')) ||
          (sp && sp.classList.contains('open')) || (wp && wp.classList.contains('open')) || altOpen) {
        closeSearch(); closeTaskView(); closeWidgets(); cancelAltTab();
        if (sp) sp.classList.remove('open');
        return;
      }
      var qp = $('#quickPanel'), cm = $('#ctxMenu'), pm = $('#powerMenu');
      if ($('#startMenu').classList.contains('open') || $('#notifCenter').classList.contains('open') ||
          (qp && qp.classList.contains('open')) || (cm && cm.classList.contains('open')) || (pm && pm.classList.contains('open'))) {
        closeStart(); closeNotif();
        if (qp) qp.classList.remove('open');
        if (cm) cm.classList.remove('open');
        if (pm) pm.classList.remove('open');
        return;
      }
      if (AppWindows._focusedId && state.openWindows[AppWindows._focusedId]) {
        AppWindows.close(AppWindows._focusedId); return;
      }
      return;
    }
    if (modalOpen) { if (e.key === 'Enter') { e.preventDefault(); $('#mOk').click(); } return; }

    var tag = (e.target.tagName || '').toLowerCase();
    var inInput = tag === 'input' || tag === 'select' || tag === 'textarea';
    var nativeEnter = tag === 'select' || tag === 'textarea' || tag === 'button';

    // 文本框里也可按 Enter 进入下一步；按钮、下拉框保留原生键盘行为。
    if (e.key === 'Enter' && !nativeEnter) {
      var a = $('.screen.active');
      var btn = a ? a.querySelector('[data-enter]') : null;
      if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
      return;
    }
    if (!inInput && !e.ctrlKey && !e.altKey && !e.metaKey && (e.key === 'd' || e.key === 'D')) {
      return;
    }
  });
  document.addEventListener('keyup', function (e) {
    if (e.key === 'Control' && altOpen) commitAltTab();
  });

  /* ============================================================
   * v10.0 大型更新
   * 安装助手 / 性能监视器 / Wi-Fi 扫描 / 配置导入导出 /
   * 成就系统 / 安装时间线 / 故障诊断中心 / 分区布局图
   * ============================================================ */
  state.v10 = {
    ach: {}, timeline: [], prev: null,
    diagSym: 0, diagDone: false
  };
  var ACH_KEY = 'win11_v10_ach', TL_KEY = 'win11_v10_timeline';
  var V10_ACH_ICONS = { 1: '🚀', 2: '⚡', 3: '🤖', 4: '🙂', 5: '💽', 6: '🩺', 7: '⏱️', 8: '🧩' };

  (function v10LoadAch() {
    try {
      var raw = localStorage.getItem(ACH_KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') state.v10.ach = o;
      }
      var tlr = localStorage.getItem(TL_KEY);
      if (tlr) {
        var arr = JSON.parse(tlr);
        if (Array.isArray(arr)) state.v10.timeline = arr;
      }
    } catch (e) { /* 忽略损坏数据 */ }
  })();

  function v10SaveAch() {
    try { localStorage.setItem(ACH_KEY, JSON.stringify(state.v10.ach)); } catch (e) { }
  }
  function v10AchCount() {
    var n = 0;
    Object.keys(V10_ACH_ICONS).forEach(function (k) { if (state.v10.ach[k]) n++; });
    return n;
  }
  function v10Unlock(id) {
    if (state.v10.ach[id]) return;
    state.v10.ach[id] = Date.now();
    v10SaveAch();
    var name = _t('ach_n' + id);
    toast(_t('ach_toast', { n: name }));
    v8Log('Achievement unlocked: ' + name);
    v9Sfx('done');
    v10RenderAch();
  }
  function v10RenderAch() {
    var host = $('#achGrid');
    if (!host) return;
    var html = '';
    Object.keys(V10_ACH_ICONS).forEach(function (k) {
      var on = !!state.v10.ach[k];
      html += '<div class="ach-card' + (on ? ' on' : '') + '">' +
        '<span class="ac-ic">' + V10_ACH_ICONS[k] + '</span>' +
        '<div><b>' + _t('ach_n' + k) + '</b><span>' + _t('ach_d' + k) + '</span></div></div>';
    });
    host.innerHTML = html;
    var prog = $('#achProg');
    if (prog) prog.textContent = _t('ach_progress', { a: v10AchCount(), b: 8 });
  }
  function v10OpenAch() {
    v10RenderAch();
    var el = $('#achOverlay'); if (el) el.classList.add('open');
  }

  /* ---- 安装助手 ---- */
  function v10CopilotUpdate(id) {
    var cur = id || (location.hash || '').replace('#', '') || 'boot';
    var nameEl = $('#cpScreen'), hintEl = $('#cpHint');
    if (!nameEl) return;
    var host = document.getElementById('s-' + cur);
    var h = host ? (host.querySelector('h1') || host.querySelector('.dialog__title')) : null;
    nameEl.textContent = h ? h.textContent.trim() : cur;
    var key = 'cp_hint_' + cur, txt = _t(key);
    if (!txt || txt === key) txt = _t('cp_hint_default');
    if (hintEl) hintEl.textContent = txt;
  }
  function v10CopilotToggle(force) {
    var p = $('#copilotPanel'); if (!p) return;
    var open = typeof force === 'boolean' ? force : !p.classList.contains('open');
    p.classList.toggle('open', open);
    var b = $('#v10Copilot'); if (b) b.classList.toggle('on', open);
    if (open) v10CopilotUpdate();
  }

  /* ---- 安装时间线 ---- */
  function v10Note(id) {
    var tl = state.v10.timeline, now = Date.now();
    if (state.v10.prev) state.v10.prev.dur = now - state.v10.prev.at;
    var host = document.getElementById('s-' + id);
    var h = host ? (host.querySelector('h1') || host.querySelector('.dialog__title')) : null;
    var item = { id: id, name: h ? h.textContent.trim() : id, at: now, dur: 0 };
    tl.push(item);
    if (tl.length > 60) tl.shift();
    state.v10.prev = item;
    try { localStorage.setItem(TL_KEY, JSON.stringify(tl)); } catch (e) { }
    v10CopilotUpdate(id);
    // 成就触发点
    if (id === 'desktop') {
      v10Unlock(1);
      if (state.v8.speed === 'demo') v10Unlock(2);
      if (state.v9.unattend.on) v10Unlock(3);
    }
    if (id === 'bootmenu') v10Unlock(5);
    if (id !== 'face' && state.v9.faceDone) v10Unlock(4);
  }
  function v10RenderTimeline() {
    var host = $('#tlList'), tot = $('#tlTotal');
    if (!host) return;
    var tl = state.v10.timeline.filter(function (x) { return x.id !== 'boot'; });
    if (!tl.length) {
      host.innerHTML = '<div class="tl-empty">' + _t('tl_empty') + '</div>';
      if (tot) tot.textContent = '—';
      return;
    }
    var html = '', total = 0;
    tl.forEach(function (item) {
      total += item.dur || 0;
      html += '<div class="tl-item"><span class="tl-dot"></span><b>' + (item.name || item.id) + '</b>' +
        '<i>' + (item.dur ? Math.round(item.dur / 1000) + 's' : '—') + '</i></div>';
    });
    host.innerHTML = html;
    if (tot) tot.textContent = _t('tl_total', { t: Math.round(total / 1000) + 's' });
  }
  function v10OpenTimeline() {
    v10RenderTimeline();
    var el = $('#timeOverlay'); if (el) el.classList.add('open');
  }
  function v10ReplayTimeline() {
    var items = $$('#tlList .tl-item');
    if (!items.length) { toast(_t('tl_empty')); return; }
    items.forEach(function (el) { el.classList.remove('playing'); });
    toast(_t('tl_replaying'));
    v8Log('Timeline replay started (' + items.length + ' steps)');
    var i = 0;
    (function step() {
      if (i >= items.length) { v10Unlock(7); toast(_t('tl_done')); return; }
      items[i].classList.add('playing');
      try { items[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { }
      i++;
      later(step, 420);
    })();
  }

  /* ---- 性能监视器 ---- */
  var PERF_MAX = 40, perfTimer = 0;
  var perfData = { cpu: [], disk: [], net: [] };
  function v10PerfWalk(arr, base, amp) {
    var last = arr.length ? arr[arr.length - 1] : base;
    var v = Math.max(3, Math.min(99, last + (Math.random() - 0.5) * amp));
    arr.push(v);
    if (arr.length > PERF_MAX) arr.shift();
  }
  function v10PerfPush() {
    v10PerfWalk(perfData.cpu, 58, 26);
    v10PerfWalk(perfData.disk, 72, 34);
    v10PerfWalk(perfData.net, 32, 22);
    v10PerfDraw();
  }
  function v10PerfDraw() {
    var svg = $('#perfChart'); if (!svg) return;
    var colors = { cpu: '#0067c0', disk: '#0f7b3f', net: '#c07a00' };
    var keys = ['cpu', 'disk', 'net'];
    // v24.0：持久化 polyline 元素，仅更新 points 属性，避免每 700ms 全量重建 SVG
    if (svg.childNodes.length !== keys.length) {
      var frag = document.createDocumentFragment();
      keys.forEach(function (key) {
        var pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        pl.setAttribute('fill', 'none');
        pl.setAttribute('stroke', colors[key]);
        pl.setAttribute('stroke-width', '1.6');
        pl.setAttribute('stroke-linejoin', 'round');
        frag.appendChild(pl);
      });
      svg.appendChild(frag);
    }
    keys.forEach(function (key, idx) {
      var arr = perfData[key]; if (arr.length < 2) return;
      var pts = arr.map(function (v, i) {
        var x = (i / (PERF_MAX - 1)) * 320;
        var y = 88 - (v / 100) * 82;
        return x.toFixed(1) + ',' + y.toFixed(1);
      }).join(' ');
      var pl = svg.childNodes[idx];
      if (pl) pl.setAttribute('points', pts);
    });
  }
  function v10PerfStart() {
    if (perfTimer) clearInterval(perfTimer);
    perfData = { cpu: [], disk: [], net: [] };
    for (var i = 0; i < 14; i++) {
      v10PerfWalk(perfData.cpu, 58, 26);
      v10PerfWalk(perfData.disk, 72, 34);
      v10PerfWalk(perfData.net, 32, 22);
    }
    v10PerfDraw();
    perfTimer = setInterval(v10PerfPush, 700);
    timers.push(perfTimer);
  }

  /* ---- 分区布局图 ---- */
  function v10RenderDiskMap() {
    var host = $('#diskMap'); if (!host) return;
    var total = 0;
    state.disk.forEach(function (p) { total += p.total; });
    if (!total) { host.innerHTML = ''; return; }
    var colors = ['#0067c0', '#2f9bf0', '#0f7b3f', '#c07a00', '#7a3fbf', '#c42b1c'];
    var html = '';
    state.disk.forEach(function (p, i) {
      var w = Math.max(5, (p.total / total) * 100);
      var isFree = p.kind === 'unallocated' || p.unallocated;
      var cls = 'diskmap__seg' + (isFree ? ' free' : '') + (state.selected === p.id ? ' sel' : '');
      var label = isFree ? _t('diskmap_free') : diskName(p);
      var bg = isFree ? '' : 'background:' + colors[i % colors.length] + ';';
      html += '<div class="' + cls + '" data-id="' + p.id + '" style="width:' + w.toFixed(2) + '%;' + bg + '" title="' + label + '">' + label + '</div>';
    });
    host.innerHTML = html;
  }
  var v10OrigRenderDisk = renderDisk;
  renderDisk = function () {
    var r = v10OrigRenderDisk.apply(null, arguments);
    v10RenderDiskMap();
    return r;
  };

  /* ---- Wi-Fi ---- */
  function v10WifiConnect(w) {
    $$('#wifiList .wifi').forEach(function (x) { x.classList.remove('on'); });
    w.classList.add('on');
    var s = $('#wifiStatus');
    if (s) s.textContent = _t('toast_wifi_connecting', { ssid: w.dataset.ssid });
    var nx = $('#netNext'); if (nx) nx.disabled = true;
    v8Log('Wi-Fi: connecting to ' + w.dataset.ssid);
    later(function () {
      if (s) s.textContent = _t('wifi_connected', { n: w.dataset.ssid });
      if (nx) nx.disabled = false;
    }, 1400);
  }
  function v10AskWifi(w) {
    var ssid = w.dataset.ssid;
    openModal({
      title: _t('wifi_pwd_title'),
      body: '<p>' + _t('wifi_pwd_desc', { n: ssid }) + '</p>' +
        '<input class="inp" id="wifiPwd" type="password" autocomplete="off" placeholder="' + _t('wifi_pwd_ph') + '" style="margin-top:10px;">' +
        '<div class="cfg-hint err" id="wifiPwdErr" style="display:none;">' + _t('wifi_pwd_short') + '</div>',
      ok: _t('wifi_connect'),
      cancel: _t('modal_default_cancel'),
      onOk: function () {
        var el = document.getElementById('wifiPwd');
        var v = el ? el.value : '';
        if (v.length < 8) {
          var er = document.getElementById('wifiPwdErr');
          if (er) er.style.display = '';
          return false;
        }
        v10WifiConnect(w);
        return true;
      }
    });
  }

  /* ---- 配置导出 / 导入 ---- */
  function v10ConfigSnapshot() {
    var p = null;
    for (var i = 0; i < state.disk.length; i++) if (state.disk[i].id === state.selected) p = state.disk[i];
    var ed = document.querySelector('#editionList .opt.sel .opt__t');
    return {
      app: 'Windows 11 Setup Simulator',
      version: '10.0',
      edition: ed ? ed.textContent.trim() : (state.edition || ''),
      deviceName: state.deviceName,
      userName: state.userName,
      partition: p ? { id: p.id, size: p.total } : null,
      source: state.v9.source || '',
      speed: state.v8.speed,
      unattend: state.v9.unattend,
      bloat: state.v9.bloat,
      dark: !!state.v8.dark,
      sound: !!state.v9.sound
    };
  }
  function v10OpenCfg() {
    var ta = $('#cfgText'), hint = $('#cfgHint');
    if (!ta) return;
    try { ta.value = JSON.stringify(v10ConfigSnapshot(), null, 2); } catch (e) { }
    if (hint) { hint.textContent = ''; hint.className = 'cfg-hint'; }
    var el = $('#cfgOverlay'); if (el) el.classList.add('open');
  }
  function v10ApplyCfg() {
    var ta = $('#cfgText'), hint = $('#cfgHint');
    if (!ta) return;
    var obj;
    try { obj = JSON.parse(ta.value); } catch (e) { obj = null; }
    if (!obj || typeof obj !== 'object') {
      if (hint) { hint.textContent = _t('cfg_invalid'); hint.className = 'cfg-hint err'; }
      return;
    }
    if (typeof obj.deviceName === 'string' && obj.deviceName.trim()) {
      state.deviceName = obj.deviceName.trim();
      if ($('#deviceInput')) $('#deviceInput').value = state.deviceName;
    }
    if (typeof obj.userName === 'string' && obj.userName.trim()) state.userName = obj.userName.trim();
    if (obj.source) state.v9.source = obj.source;
    if (obj.speed) state.v8.speed = obj.speed;
    if (obj.unattend && typeof obj.unattend === 'object') {
      Object.keys(state.v9.unattend).forEach(function (k) {
        if (k in obj.unattend) state.v9.unattend[k] = !!obj.unattend[k];
      });
    }
    if (obj.bloat && typeof obj.bloat === 'object') {
      Object.keys(state.v9.bloat).forEach(function (k) {
        if (k in obj.bloat) state.v9.bloat[k] = !!obj.bloat[k];
      });
    }
    if (typeof obj.sound === 'boolean') {
      state.v9.sound = obj.sound;
      var tile = $('#quickPanel [data-qc="sound"]');
      if (tile) tile.classList.toggle('on', obj.sound);
    }
    if (typeof obj.dark === 'boolean') { state.v8.dark = obj.dark; v8ApplyDark(); }
    if (hint) { hint.textContent = _t('cfg_applied'); hint.className = 'cfg-hint ok'; }
    v8Log('Configuration imported from JSON');
  }

  /* ---- 故障诊断 ---- */
  function v10DiagEnter() {
    state.v10.diagSym = 0;
    state.v10.diagDone = false;
    var steps = $('#diagSteps'); if (steps) steps.innerHTML = '';
    var res = $('#diagResult'); if (res) res.style.display = 'none';
    var fix = $('#diagFix'); if (fix) fix.style.display = 'none';
    var run = $('#diagRun'); if (run) { run.disabled = false; run.textContent = _t('diag_run'); }
    $$('#diagSyms .opt').forEach(function (o) { o.classList.remove('sel'); });
  }
  function v10DiagRun() {
    if (!state.v10.diagSym) { toast(_t('diag_none')); return; }
    var steps = $('#diagSteps'); if (!steps) return;
    var keys = ['diag_step1', 'diag_step2', 'diag_step3'];
    steps.innerHTML = keys.map(function (k) {
      return '<div class="diag-step"><span class="ds-ic"></span><span>' + _t(k) + '</span></div>';
    }).join('');
    var els = $$('#diagSteps .diag-step');
    var run = $('#diagRun'); if (run) { run.disabled = true; run.textContent = _t('diag_running'); }
    els.forEach(function (el, i) {
      later(function () { el.classList.add('run'); }, i * 900);
    });
    later(function () {
      els.forEach(function (el) { el.classList.remove('run'); el.classList.add('done'); });
    }, 2900);
    later(function () {
      var res = $('#diagResult'), txt = $('#diagResultText');
      if (res) res.style.display = '';
      if (txt) txt.textContent = _t('diag_r' + state.v10.diagSym);
      var fix = $('#diagFix'); if (fix) fix.style.display = '';
      if (run) { run.disabled = false; run.textContent = _t('diag_run'); }
      v8Log('Diagnostics: symptom #' + state.v10.diagSym + ' analyzed');
    }, 3200);
  }

  /* ---- 事件绑定 ---- */
  if ($('#v10Copilot')) $('#v10Copilot').addEventListener('click', function () { v10CopilotToggle(); });
  if ($('#cpClose')) $('#cpClose').addEventListener('click', function () { v10CopilotToggle(false); });
  if ($('#copilotPanel')) $('#copilotPanel').addEventListener('click', function (e) {
    var b = e.target.closest('[data-cp]'); if (!b) return;
    var act = b.dataset.cp;
    if (act === 'log') v8OpenLog();
    else if (act === 'help') { var ov = $('#helpOverlay'); if (ov) ov.classList.toggle('open'); }
    else if (act === 'ach') v10OpenAch();
    else if (act === 'time') v10OpenTimeline();
  });

  if ($('#instPerfToggle')) $('#instPerfToggle').addEventListener('click', function () {
    var box = $('#instPerf'); if (!box) return;
    var open = box.style.display === 'none';
    box.style.display = open ? '' : 'none';
    this.textContent = open ? _t('perf_hide') : _t('perf_show');
    if (open) { v10PerfStart(); v10PerfDraw(); }
  });

  if ($('#instDiag')) $('#instDiag').addEventListener('click', function () { go('diag'); });
  if ($('#diagSyms')) $('#diagSyms').addEventListener('click', function (e) {
    var opt = e.target.closest('.opt'); if (!opt) return;
    $$('#diagSyms .opt').forEach(function (o) { o.classList.remove('sel'); });
    opt.classList.add('sel');
    state.v10.diagSym = Number(opt.dataset.sym) || 0;
  });
  if ($('#diagRun')) $('#diagRun').addEventListener('click', v10DiagRun);
  if ($('#diagFix')) $('#diagFix').addEventListener('click', function () {
    state.v10.diagDone = true;
    this.style.display = 'none';
    toast(_t('diag_fixed'));
    v8Log('Diagnostic fix applied');
    v9Sfx('done');
    v10Unlock(6);
  });

  if ($('#wifiScan')) $('#wifiScan').addEventListener('click', function () {
    var st = $('#wifiStatus'), btn = this;
    if (st) st.textContent = _t('wifi_scanning');
    btn.disabled = true;
    later(function () {
      var list = $('#wifiList');
      var pool = ['Xiaomi_AX6000', 'CMCC-5G-9A2F', 'Linksys-2.4G'];
      if (list) {
        var exist = $$('#wifiList .wifi').map(function (x) { return x.dataset.ssid; });
        var ssid = null;
        for (var i = 0; i < pool.length; i++) {
          if (exist.indexOf(pool[i]) < 0) { ssid = pool[i]; break; }
        }
        if (ssid) {
          var div = document.createElement('div');
          div.className = 'wifi new';
          div.dataset.ssid = ssid;
          div.innerHTML = '<div class="wifi__l"><span class="wifi__bars"><i></i><i></i><i></i></span>' +
            '<div><div>' + ssid + '<span class="wifi__flag">' + _t('wifi_new') + '</span></div>' +
            '<div class="wifi__meta">' + _t('net_sec') + '</div></div></div>' +
            '<span class="wifi__meta">' + _t('net_good') + '</span>';
          list.appendChild(div);
          v8Log('Wi-Fi scan: found new network ' + ssid);
        }
      }
      var n = $$('#wifiList .wifi').length;
      if (st) st.textContent = _t('wifi_scan_done', { n: n });
      btn.disabled = false;
    }, 1600);
  });

  if ($('#cfgExport')) $('#cfgExport').addEventListener('click', function () {
    v10OpenCfg();
    var txt = '';
    var ta = $('#cfgText'); if (ta) txt = ta.value;
    fsSave('install-config.json', txt, null);
    toast(_t('cfg_saved'));
    v8Log('Configuration exported to Temp/install-config.json');
    v10Unlock(8);
  });
  if ($('#cfgCopy')) $('#cfgCopy').addEventListener('click', function () {
    var ta = $('#cfgText'), hint = $('#cfgHint');
    if (!ta) return;
    function done() {
      if (hint) { hint.textContent = _t('cfg_copied'); hint.className = 'cfg-hint ok'; }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); done(); });
      } else { ta.select(); document.execCommand('copy'); done(); }
    } catch (e) { ta.select(); done(); }
  });
  if ($('#cfgApply')) $('#cfgApply').addEventListener('click', v10ApplyCfg);
  if ($('#cfgClose')) $('#cfgClose').addEventListener('click', function () { $('#cfgOverlay').classList.remove('open'); });

  if ($('#achClose')) $('#achClose').addEventListener('click', function () { $('#achOverlay').classList.remove('open'); });
  if ($('#achReset')) $('#achReset').addEventListener('click', function () {
    state.v10.ach = {};
    v10SaveAch();
    v10RenderAch();
    toast(_t('ach_reset_ok'));
  });

  if ($('#timelineOpen')) $('#timelineOpen').addEventListener('click', v10OpenTimeline);
  if ($('#tlClose')) $('#tlClose').addEventListener('click', function () { $('#timeOverlay').classList.remove('open'); });
  if ($('#tlReplay')) $('#tlReplay').addEventListener('click', v10ReplayTimeline);

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var ids = ['cfgOverlay', 'timeOverlay', 'achOverlay'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el && el.classList.contains('open')) {
        el.classList.remove('open');
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
    }
    var cp = $('#copilotPanel');
    if (cp && cp.classList.contains('open')) {
      v10CopilotToggle(false);
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);

  document.addEventListener('langchange', function () {
    v10CopilotUpdate();
    if ($('#achOverlay') && $('#achOverlay').classList.contains('open')) v10RenderAch();
  });

  // 安装开始时启动性能曲线；进入磁盘页时重绘布局图
  var v10OrigInstallHook = hooks.install;
  hooks.install = function () {
    v10OrigInstallHook();
    v10PerfStart();
  };
  hooks.diag = function () { _apply(); v10DiagEnter(); };
  var v10OrigDiskHook = hooks.disk;
  hooks.disk = function () { v10OrigDiskHook(); v10RenderDiskMap(); };

  // 记录页面进入时间线（在 v8 导航包装之上再包一层）
  var v10OrigGo = go;
  go = function (id) {
    var r = v10OrigGo.apply(null, arguments);
    if (document.getElementById('s-' + id)) v10Note(id);
    return r;
  };

  v10CopilotUpdate();
  v10RenderAch();

  /* ============================================================
   * v11.0 大型更新
   * 镜像选择 / 预检清单 / 驱动加载 / 命令面板 / 步骤地图 /
   * 系统信息 / 耗时对比 / 蓝屏模拟 / 日志导出
   * ============================================================ */
  state.v11 = { image: '', inject: false, bsodShown: false, drvLoaded: false };

  /* ---- 镜像选择 ---- */
  if ($('#imgList')) $('#imgList').addEventListener('click', function (e) {
    var opt = e.target.closest('.opt'); if (!opt) return;
    $$('#imgList .opt').forEach(function (o) { o.classList.remove('sel'); });
    opt.classList.add('sel');
    state.v11.image = opt.dataset.img;
    var nx = $('#imgNext'); if (nx) nx.disabled = false;
    toast(_t('img_selected', { n: _t('img_' + state.v11.image) }));
    v8Log('Installation image selected: ' + _t('img_' + state.v11.image));
  });
  if ($('#imgNext')) $('#imgNext').addEventListener('click', function () {
    if (state.v11.image) go('preflight');
  });

  /* ---- 安装前检查 ---- */
  function v11PreflightRun() {
    var rows = $$('#pfList .pf-row');
    var done = $('#pfDone'); if (done) done.style.display = 'none';
    var nx = $('#pfNext'); if (nx) nx.disabled = true;
    rows.forEach(function (r) {
      r.className = 'pf-row';
      var v = r.querySelector('.pf-val'); if (v) v.textContent = _t('pf_checking');
    });
    var i = 0;
    (function step() {
      if (i >= rows.length) {
        if (done) done.style.display = '';
        if (nx) nx.disabled = false;
        v8Log('Preflight checks completed: ' + rows.length + '/' + rows.length + ' passed');
        return;
      }
      var r = rows[i];
      r.classList.add('run');
      var v = r.querySelector('.pf-val'); if (v) v.textContent = _t('pf_checking');
      later(function () {
        r.classList.remove('run');
        var warn = r.dataset.pf === 'net' && state.v9.source === 'net' && !navigator.onLine;
        r.classList.add(warn ? 'warn' : 'ok');
        if (v) v.textContent = _t(warn ? 'pf_warn' : 'pf_pass');
        i++; step();
      }, 520);
    })();
  }
  hooks.preflight = function () { _apply(); v11PreflightRun(); };

  /* ---- 驱动加载 ---- */
  function v11OpenDrv() {
    var el = $('#drvOverlay'); if (el) el.classList.add('open');
  }
  if ($('#drvList')) $('#drvList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-drvbtn]'); if (!b) return;
    var row = b.closest('.drv-row');
    if (row && row.classList.contains('done')) return;
    var key = b.dataset.drvbtn;
    if (row) row.classList.add('done');
    b.disabled = true; b.textContent = '✓';
    toast(_t('drv_loaded', { n: _t('drv_' + key) }));
    v8Log('Driver loaded: ' + _t('drv_' + key));
    if (!state.v11.drvLoaded) {
      state.v11.drvLoaded = true;
      var un = state.disk.filter(function (x) { return x.unallocated; })[0];
      if (un) {
        un.unallocated = false;
        un.kind = 'primary';
        un.fs = 'NTFS';
        un.nameKey = '';
        un.name = '新加卷';
      } else {
        state.disk.push({ id: 'd' + Date.now(), name: '新加卷', total: 20, free: 20, kind: 'primary' });
      }
      renderDisk();
      v8Log('Storage controller detected, partition table refreshed');
    }
  });
  if ($('#drvClose')) $('#drvClose').addEventListener('click', function () { $('#drvOverlay').classList.remove('open'); });

  /* ---- 命令面板 ---- */
  var v11CmdSel = 0, v11CmdFiltered = [];
  function v11CmdDefs() {
    var defs = [
      { k: 'cmd_go_desktop', ic: '🖥', run: function () { v11CloseCmd(); go('desktop'); } },
      { k: 'cmd_go_install', ic: '⚙', run: function () { v11CloseCmd(); go('install'); } },
      { k: 'cmd_log', ic: '📜', run: function () { v11CloseCmd(); v8OpenLog(); } },
      { k: 'cmd_help', ic: '⌨', run: function () { v11CloseCmd(); var o = $('#helpOverlay'); if (o) o.classList.add('open'); } },
      { k: 'cmd_ach', ic: '🏆', run: function () { v11CloseCmd(); v10OpenAch(); } },
      { k: 'cmd_time', ic: '⏱', run: function () { v11CloseCmd(); v10OpenTimeline(); } },
      { k: 'cmd_map', ic: '🗺', run: function () { v11CloseCmd(); v11OpenMap(); } },
      { k: 'cmd_diag', ic: '🩺', run: function () { v11CloseCmd(); go('diag'); } },
      { k: 'cmd_dark', ic: '🌙', run: function () { v11CloseCmd(); var b = $('#v8Theme'); if (b) b.click(); } },
      { k: 'cmd_sound', ic: '🔊', run: function () { v11CloseCmd(); var t = $('#quickPanel [data-qc="sound"]'); if (t) t.click(); } },
      { k: 'cmd_exportlog', ic: '⤓', run: function () { v11CloseCmd(); v11ExportLog(); } },
      { k: 'cmd_sysinfo', ic: 'ℹ', run: function () { v11CloseCmd(); v11OpenSysinfo(); } },
      { k: 'cmd_cfg', ic: '{}', run: function () { v11CloseCmd(); v10OpenCfg(); } }
    ];
    defs.forEach(function (c) { c.name = _t(c.k); });
    return defs;
  }
  function v11RenderCmd() {
    var inp = $('#cmdInput');
    var q = (inp ? inp.value : '').trim().toLowerCase();
    var all = v11CmdDefs();
    v11CmdFiltered = q ? all.filter(function (c) { return c.name.toLowerCase().indexOf(q) >= 0; }) : all;
    if (v11CmdSel >= v11CmdFiltered.length) v11CmdSel = Math.max(0, v11CmdFiltered.length - 1);
    var host = $('#cmdList'); if (!host) return;
    if (!v11CmdFiltered.length) {
      host.innerHTML = '<div class="cmd__empty">' + _t('cmd_empty') + '</div>';
      return;
    }
    host.innerHTML = v11CmdFiltered.map(function (c, i) {
      return '<div class="cmd__item' + (i === v11CmdSel ? ' sel' : '') + '" data-i="' + i + '">' +
        '<span class="ci-ic">' + c.ic + '</span><span>' + c.name + '</span></div>';
    }).join('');
  }
  function v11OpenCmd() {
    var el = $('#cmdPalette'); if (!el) return;
    el.classList.add('open');
    v11CmdSel = 0;
    var inp = $('#cmdInput'); if (inp) inp.value = '';
    v11RenderCmd();
    setTimeout(function () { if (inp) inp.focus(); }, 30);
  }
  function v11CloseCmd() { var el = $('#cmdPalette'); if (el) el.classList.remove('open'); }

  if ($('#v11Cmd')) $('#v11Cmd').addEventListener('click', v11OpenCmd);
  if ($('#cmdInput')) $('#cmdInput').addEventListener('input', function () { v11CmdSel = 0; v11RenderCmd(); });
  if ($('#cmdList')) $('#cmdList').addEventListener('click', function (e) {
    var item = e.target.closest('.cmd__item'); if (!item) return;
    var c = v11CmdFiltered[Number(item.dataset.i)];
    if (c) c.run();
  });
  if ($('#cmdPalette')) $('#cmdPalette').addEventListener('click', function (e) {
    if (e.target === this) v11CloseCmd();
  });
  document.addEventListener('keydown', function (e) {
    var el = $('#cmdPalette');
    if (!el || !el.classList.contains('open')) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); v11CloseCmd(); }
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      v11CmdSel = Math.min(v11CmdSel + 1, v11CmdFiltered.length - 1);
      v11RenderCmd();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      v11CmdSel = Math.max(v11CmdSel - 1, 0);
      v11RenderCmd();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      var c = v11CmdFiltered[v11CmdSel];
      if (c) c.run();
    }
  }, true);

  /* ---- 步骤地图 ---- */
  function v11OpenMap() {
    var host = $('#mapGrid'); if (!host) return;
    var cur = (location.hash || '').replace('#', '');
    host.innerHTML = screens.map(function (s) {
      var id = s.id.replace(/^s-/, '');
      var h = s.querySelector('h1') || s.querySelector('.dialog__title');
      var name = h ? h.textContent.trim() : id;
      return '<button class="map-item' + (id === cur ? ' cur' : '') + '" data-map="' + id + '">' + name + '</button>';
    }).join('');
    var el = $('#mapOverlay'); if (el) el.classList.add('open');
  }
  if ($('#mapGrid')) $('#mapGrid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-map]'); if (!b) return;
    var id = b.dataset.map;
    $('#mapOverlay').classList.remove('open');
    go(id);
  });
  if ($('#mapClose')) $('#mapClose').addEventListener('click', function () { $('#mapOverlay').classList.remove('open'); });
  if ($('#copilotPanel')) $('#copilotPanel').addEventListener('click', function (e) {
    var b = e.target.closest('[data-cp]'); if (!b) return;
    if (b.dataset.cp === 'map') v11OpenMap();
    else if (b.dataset.cp === 'exportlog') v11ExportLog();
  });

  /* ---- 系统信息 ---- */
  function v11ElapsedMs() {
    if (state.v8.instStartAt && state.v8.instEndAt) return state.v8.instEndAt - state.v8.instStartAt;
    var total = 0;
    (state.v10.timeline || []).forEach(function (x) { total += x.dur || 0; });
    return total;
  }
  function v11OpenSysinfo() {
    var host = $('#sysRows'); if (!host) return;
    var ms = v11ElapsedMs();
    var rows = [
      ['sys_device', state.deviceName || 'DESKTOP-7F3K9Q'],
      ['sys_edition', state.edition || 'Windows 11 专业版'],
      ['sys_build', '26200.1742'],
      ['sys_cpu', 'Intel Core i7-13700H · 14 核 20 线程'],
      ['sys_ram', '16 GB DDR5-4800'],
      ['sys_disk', 'NVMe SSD 512 GB'],
      ['sys_gpu', 'Intel Iris Xe Graphics'],
      ['sys_source', state.v9.source ? _t('src_' + state.v9.source) : '—'],
      ['sys_image', state.v11.image ? _t('img_' + state.v11.image) : '—'],
      ['sys_elapsed', ms ? (ms / 1000).toFixed(1) + 's' : '—']
    ];
    host.innerHTML = rows.map(function (r) {
      return '<div class="sys-row"><span>' + _t(r[0]) + '</span><b>' + r[1] + '</b></div>';
    }).join('');
    var el = $('#sysinfoOverlay'); if (el) el.classList.add('open');
  }
  if ($('#sysinfoOpen')) $('#sysinfoOpen').addEventListener('click', v11OpenSysinfo);
  if ($('#sysClose')) $('#sysClose').addEventListener('click', function () { $('#sysinfoOverlay').classList.remove('open'); });

  /* ---- 耗时对比 ---- */
  function v11RenderBench() {
    var host = $('#benchBox'); if (!host) return;
    var actual = v11ElapsedMs();
    if (!actual) actual = 60000;
    var std = 60000, demo = 8000;
    var max = Math.max(actual, std, demo);
    function row(cls, label, ms) {
      var pct = Math.max(3, Math.round(ms / max * 100));
      return '<div class="bench__row ' + cls + '"><span>' + label + '</span>' +
        '<i><b style="width:' + pct + '%"></b></i><em>' + (ms / 1000).toFixed(1) + 's</em></div>';
    }
    host.innerHTML = '<div class="bench__head">' + _t('bench_title') + '</div>' +
      row('me', _t('bench_this'), actual) +
      row('', _t('bench_standard'), std) +
      row('', _t('bench_demo'), demo) +
      (actual < std ? '<div class="bench__note">' + _t('bench_faster', { n: Math.round(std / Math.max(actual, 1)) }) + '</div>' : '');
  }
  var v11OrigDoneHook = hooks.done;
  hooks.done = function () { if (v11OrigDoneHook) v11OrigDoneHook(); v11RenderBench(); };

  /* ---- 蓝屏模拟 ---- */
  function v11StartBsod() {
    var bar = $('#bsodBar'), pct = $('#bsodPct');
    var codes = ['CRITICAL_PROCESS_DIED', 'IRQL_NOT_LESS_OR_EQUAL', 'KERNEL_SECURITY_CHECK_FAILURE'];
    if ($('#bsodCode')) $('#bsodCode').textContent = codes[Math.floor(Math.random() * codes.length)];
    if (bar) bar.style.width = '0%';
    if (pct) pct.textContent = _t('bsod_progress', { n: 0 });
    var n = 0;
    (function tick() {
      n += Math.ceil(Math.random() * 14);
      if (n > 100) n = 100;
      if (bar) bar.style.width = n + '%';
      if (pct) pct.textContent = _t('bsod_progress', { n: n });
      if (n >= 100) {
        later(function () {
          state.v11.inject = false;
          state.v11.bsodShown = false;
          go('install');
        }, 1200);
        return;
      }
      later(tick, 320);
    })();
  }
  hooks.bsod = function () { _apply(); v11StartBsod(); };

  if ($('#instInject')) $('#instInject').addEventListener('click', function () {
    state.v11.inject = !state.v11.inject;
    this.classList.toggle('on', state.v11.inject);
    toast(_t(state.v11.inject ? 'bsod_on' : 'bsod_off'));
    v8Log('Fault injection ' + (state.v11.inject ? 'enabled' : 'disabled'));
  });

  /* ---- 日志导出 ---- */
  function v11ExportLog() {
    var txt = '';
    try { txt = v8LogText() || ''; } catch (e) { txt = ''; }
    if (!txt) txt = 'Windows 11 Setup Simulator 11.0\n(no log entries)';
    try {
      var blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'windows11-setup-log.txt';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); if (a.parentNode) a.parentNode.removeChild(a); }, 1200);
    } catch (e) { }
    fsSave('setup-log.txt', txt, null);
    toast(_t('log_exported'));
    v8Log('Setup log exported to setup-log.txt');
  }

  /* ============================================================
   * v13.0：全应用可用 / 输入捕获 / 本地时间 / 新 UI
   * ============================================================ */
  state.v13 = { photos: 0, mails: [{ key: 1, time: '' }, { key: 2, time: '' }, { key: 3, time: '' }] };

  function v13NowHM() {
    var d = new Date();
    var h = d.getHours(), m = d.getMinutes();
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  /* ---- 输入捕获（可取消） ---- */
  var v13Cap = { name: '', keys: null, mouse: null, release: null };
  function v13Capturing() {
    var b = $('#capBar');
    return !!(b && b.classList.contains('show'));
  }
  function v13Capture(name, keys, mouse, release) {
    if (!name) return;
    v13Cap.name = name; v13Cap.keys = keys; v13Cap.mouse = mouse; v13Cap.release = release;
    var b = $('#capBar'); if (!b) return;
    var n = $('#capApp');
    if (n) n.textContent = _t('cap_bar', { n: name });
    b.classList.add('show');
    document.body.classList.add('v13-capturing');
    v8Log('Input capture started: ' + name);
  }
  function v13ReleaseCapture() {
    var b = $('#capBar');
    if (!b || !b.classList.contains('show')) return;
    b.classList.remove('show');
    document.body.classList.remove('v13-capturing');
    var cb = v13Cap.release;
    v13Cap.keys = null; v13Cap.mouse = null; v13Cap.release = null;
    if (cb) cb();
    v8Log('Input capture released');
  }
  if ($('#capCancel')) $('#capCancel').addEventListener('click', v13ReleaseCapture);
  document.addEventListener('keydown', function (e) {
    if (!v13Capturing()) return;
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopImmediatePropagation();
      v13ReleaseCapture();
      return;
    }
    e.preventDefault(); e.stopImmediatePropagation();
    if (v13Cap.keys) v13Cap.keys(e);
  }, true);
  document.addEventListener('mousemove', function (e) {
    if (v13Cap.mouse) v13Cap.mouse(e);
  }, true);

  /* ---- 相机 ---- */
  function v13RenderCamera(body) {
    var FILTERS = ['none', 'grayscale(1)', 'sepia(.75)', 'saturate(1.9)', 'hue-rotate(200deg)'];
    var idx = 0, photos = state.v13.photos, recording = false, recTimer = 0, recSec = 0;
    body.innerHTML =
      '<div class="cam">' +
        '<div class="cam__stage" id="camStage">' +
          '<div class="cam__grid"></div>' +
          '<div class="cam__hud" id="camHud">1920×1080 · 30 fps</div>' +
          '<div class="cam__rec" id="camRec"></div>' +
          '<div class="cam__flash" id="camFlash"></div>' +
        '</div>' +
        '<div class="cam__bar">' +
          '<button class="cam__shutter" id="camShutter" aria-label="shutter"></button>' +
          '<div class="cam__meta"><b id="camCount"></b><span id="camFilter"></span></div>' +
          '<button class="btn" id="camRecord"></button>' +
        '</div>' +
        '<p class="cam__hint">' + _t('cam_hint') + '</p>' +
      '</div>';
    var stage = body.querySelector('#camStage');
    var hud = body.querySelector('#camHud');
    var flash = body.querySelector('#camFlash');
    var countEl = body.querySelector('#camCount');
    var filterEl = body.querySelector('#camFilter');
    var recEl = body.querySelector('#camRec');
    var recBtn = body.querySelector('#camRecord');

    function paint() {
      stage.style.filter = FILTERS[idx];
      filterEl.textContent = _t('cam_filter') + ' ' + (idx + 1) + '/' + FILTERS.length;
      countEl.textContent = _t('cam_photos', { n: photos });
    }
    function shoot() {
      photos++; state.v13.photos = photos;
      flash.classList.remove('go');
      void flash.offsetWidth;
      flash.classList.add('go');
      v9Sfx('click');
      paint();
      v8Log('Camera: photo #' + photos);
    }
    function stopRec() {
      recording = false;
      clearInterval(recTimer); recTimer = 0;
      recEl.classList.remove('on');
      recBtn.textContent = _t('cam_record');
      paint();
    }
    function startRec() {
      recording = true; recSec = 0;
      v13Capture(_t('app_camera'), function (e) {
        if (e.code === 'Space') { shoot(); return; }
        if (e.key === 'ArrowLeft') { idx = (idx + FILTERS.length - 1) % FILTERS.length; paint(); }
        if (e.key === 'ArrowRight') { idx = (idx + 1) % FILTERS.length; paint(); }
      }, function (e) {
        var r = stage.getBoundingClientRect();
        var x = Math.max(0, Math.round(e.clientX - r.left));
        var y = Math.max(0, Math.round(e.clientY - r.top));
        hud.textContent = x + ', ' + y + ' px · ' + _t('cam_recording');
      }, stopRec);
      recEl.classList.add('on');
      recBtn.textContent = _t('cam_stop');
      recTimer = setInterval(function () {
        recSec++;
        var mm = Math.floor(recSec / 60), ss = recSec % 60;
        hud.textContent = 'REC ' + (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
      }, 1000);
      paint();
    }
    body.querySelector('#camShutter').addEventListener('click', shoot);
    recBtn.addEventListener('click', function () {
      if (recording) { v13ReleaseCapture(); stopRec(); }
      else startRec();
    });
    paint();
  }

  /* ---- 相机（增强版：12 滤镜 / 模式 / 画质 / 暂停 / 片段） ---- */
  v13RenderCamera = function (body) {
    var FILTERS = [
      { k: 'cam_f_none', css: 'none' },
      { k: 'cam_f_bw', css: 'grayscale(1) contrast(1.05)' },
      { k: 'cam_f_vintage', css: 'sepia(.75) contrast(.92) saturate(1.1)' },
      { k: 'cam_f_vivid', css: 'saturate(1.9) contrast(1.1)' },
      { k: 'cam_f_cool', css: 'hue-rotate(200deg) saturate(1.2)' },
      { k: 'cam_f_warm', css: 'sepia(.35) saturate(1.4) hue-rotate(-12deg)' },
      { k: 'cam_f_invert', css: 'invert(1)' },
      { k: 'cam_f_soft', css: 'blur(1.2px) brightness(1.06)' },
      { k: 'cam_f_contrast', css: 'contrast(1.65) brightness(.95)' },
      { k: 'cam_f_fade', css: 'saturate(.7) brightness(1.15)' },
      { k: 'cam_f_cyber', css: 'hue-rotate(290deg) saturate(1.7)' },
      { k: 'cam_f_noir', css: 'grayscale(1) contrast(1.5) brightness(.9)' }
    ];
    var BITRATE = { '720p': 4, '1080p': 8, '4K': 20 };
    var idx = 0, mode = 'photo', res = '1080p', fps = 30, mic = true;
    var recording = false, paused = false, recSec = 0, recTimer = 0;
    if (!state.v13.items) state.v13.items = [];

    body.innerHTML =
      '<div class="cam">' +
        '<div class="cam__stage">' +
          '<div class="cam__grid"></div>' +
          '<div class="cam__hud" id="camHud">' + res + ' · ' + fps + ' fps</div>' +
          '<div class="cam__mode-tag" id="camModeTag"></div>' +
          '<div class="cam__rec" id="camRec"></div>' +
          '<div class="cam__flash" id="camFlash"></div>' +
        '</div>' +
        '<div class="cam__filters" id="camFilters"></div>' +
        '<div class="cam__modes">' +
          '<div class="cam__seg" id="camMode">' +
            '<button data-mode="photo"></button><button data-mode="video"></button><button data-mode="timelapse"></button>' +
          '</div>' +
          '<select class="cam__sel" id="camRes"><option value="720p">720p</option><option value="1080p" selected>1080p</option><option value="4K">4K</option></select>' +
          '<select class="cam__sel" id="camFps"><option value="30">30 fps</option><option value="60">60 fps</option></select>' +
          '<button class="cam__mic" id="camMic"></button>' +
        '</div>' +
        '<div class="cam__bar">' +
          '<button class="cam__shutter" id="camShutter" aria-label="shutter"></button>' +
          '<div class="cam__meta"><b id="camCount"></b><span id="camInfo"></span></div>' +
          '<button class="btn cam__pause" id="camPause" style="display:none;"></button>' +
          '<button class="btn" id="camRecord"></button>' +
        '</div>' +
        '<div class="cam__strip"><div class="cam__strip-h">' + _t('cam_strip') + '</div><div class="cam__thumbs" id="camThumbs"></div></div>' +
        '<p class="cam__hint">' + _t('cam_hint') + '</p>' +
      '</div>';

    var stage = body.querySelector('.cam__stage');
    var hud = body.querySelector('#camHud');
    var tag = body.querySelector('#camModeTag');
    var flash = body.querySelector('#camFlash');
    var recEl = body.querySelector('#camRec');
    var countEl = body.querySelector('#camCount');
    var infoEl = body.querySelector('#camInfo');
    var recBtn = body.querySelector('#camRecord');
    var pauseBtn = body.querySelector('#camPause');
    var shutter = body.querySelector('#camShutter');
    var thumbs = body.querySelector('#camThumbs');

    function sizeMB(sec) {
      var b = BITRATE[res] * (fps === 60 ? 1.5 : 1);
      if (mode === 'timelapse') b *= 0.6;
      return Math.max(0, (b * sec) / 8);
    }
    function mmss(s) {
      var m = Math.floor(s / 60), x = s % 60;
      return (m < 10 ? '0' : '') + m + ':' + (x < 10 ? '0' : '') + x;
    }
    function paintFilters() {
      Array.prototype.forEach.call(body.querySelectorAll('#camFilters .cam__chip'), function (c, i) {
        c.classList.toggle('on', i === idx);
      });
      stage.style.filter = FILTERS[idx].css;
    }
    function paintMeta() {
      countEl.textContent = _t('cam_photos', { n: state.v13.photos });
      var last = state.v13.items[0];
      infoEl.textContent = last ? _t('cam_size', { n: last.size.toFixed(1) }) : _t(FILTERS[idx].k);
    }
    function paintMode() {
      Array.prototype.forEach.call(body.querySelectorAll('#camMode button'), function (b) {
        b.classList.toggle('on', b.dataset.mode === mode);
        b.textContent = _t('cam_mode_' + b.dataset.mode);
      });
      tag.textContent = mode === 'timelapse' ? '×4 ' + _t('cam_mode_timelapse') : _t('cam_mode_' + mode);
      hud.textContent = res + ' · ' + fps + ' fps';
    }
    function paintMic() {
      var m = body.querySelector('#camMic');
      m.classList.toggle('off', !mic);
      m.textContent = mic ? '🎤' : '🔇';
      m.title = _t(mic ? 'cam_mic_on' : 'cam_mic_off');
    }
    function renderStrip() {
      if (!state.v13.items.length) {
        thumbs.innerHTML = '<span class="cam__empty">' + _t('cam_empty_strip') + '</span>';
        return;
      }
      thumbs.innerHTML = state.v13.items.map(function (it) {
        return '<div class="cam__thumb ' + it.t + '" title="' + it.label + '">' +
          '<i></i><span>' + it.label + '</span></div>';
      }).join('');
    }
    function pushItem(it) {
      state.v13.items.unshift(it);
      state.v13.items = state.v13.items.slice(0, 8);
      renderStrip();
      paintMeta();
    }
    function shoot() {
      if (recording) { toast(_t('cam_record')); return; }
      state.v13.photos++;
      flash.classList.remove('go');
      void flash.offsetWidth;
      flash.classList.add('go');
      v9Sfx('click');
      pushItem({ t: 'photo', label: _t(FILTERS[idx].k), size: 0.6 });
      toast(_t('cam_saved_photo', { n: state.v13.photos }));
      paintMeta();
    }
    function stopRec(auto) {
      if (recTimer) { clearInterval(recTimer); recTimer = 0; }
      var sec = recSec, size = sizeMB(sec);
      recording = false; paused = false; recSec = 0;
      recEl.classList.remove('on');
      recBtn.textContent = _t('cam_record');
      pauseBtn.style.display = 'none';
      shutter.disabled = false;
      v13ReleaseCapture();
      pushItem({ t: 'video', label: mmss(sec || 1) + ' · ' + FILTERS[idx].k, size: size });
      toast(_t('cam_saved_video', { n: mmss(sec || 1) }));
      if (auto) toast(_t('cam_autostop'));
      paintMeta();
    }
    function startRec() {
      recording = true; paused = false; recSec = 0;
      recEl.classList.add('on');
      recBtn.textContent = _t('cam_stop');
      pauseBtn.style.display = '';
      pauseBtn.textContent = _t('cam_pause');
      shutter.disabled = true;
      v13Capture(_t('app_camera'), function (e) {
        if (e.code === 'Space') { shoot(); return; }
        if (e.key === 'ArrowLeft') { idx = (idx + FILTERS.length - 1) % FILTERS.length; paintFilters(); paintMeta(); }
        if (e.key === 'ArrowRight') { idx = (idx + 1) % FILTERS.length; paintFilters(); paintMeta(); }
        if (e.key === 'p' || e.key === 'P') togglePause();
      }, function (e) {
        var r = stage.getBoundingClientRect();
        var x = Math.max(0, Math.round(e.clientX - r.left));
        var y = Math.max(0, Math.round(e.clientY - r.top));
        hud.textContent = x + ', ' + y + ' px · ' + (paused ? _t('cam_pause') : _t('cam_recording'));
      }, function () { if (recording) stopRec(false); });
      tick();
    }
    function tick() {
      if (recTimer) clearInterval(recTimer);
      recTimer = setInterval(function () {
        if (!recording) return;
        if (!paused) recSec++;
        hud.textContent = 'REC ' + mmss(recSec) + ' · ' + sizeMB(recSec).toFixed(1) + ' MB';
        if (recSec >= 30) stopRec(true);
      }, 1000);
    }
    function togglePause() {
      if (!recording) return;
      paused = !paused;
      pauseBtn.textContent = _t(paused ? 'cam_resume' : 'cam_pause');
      recEl.classList.toggle('paused', paused);
      v8Log('Camera recording ' + (paused ? 'paused' : 'resumed') + ' at ' + mmss(recSec));
    }

    body.querySelector('#camFilters').innerHTML = FILTERS.map(function (f, i) {
      return '<button class="cam__chip' + (i === 0 ? ' on' : '') + '" data-f="' + i + '">' + _t(f.k) + '</button>';
    }).join('');
    body.querySelector('#camFilters').addEventListener('click', function (e) {
      var c = e.target.closest('.cam__chip'); if (!c) return;
      idx = Number(c.dataset.f);
      paintFilters(); paintMeta();
    });
    body.querySelector('#camMode').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      mode = b.dataset.mode;
      paintMode();
    });
    body.querySelector('#camRes').addEventListener('change', function () { res = this.value; paintMode(); });
    body.querySelector('#camFps').addEventListener('change', function () { fps = Number(this.value); paintMode(); });
    body.querySelector('#camMic').addEventListener('click', function () {
      mic = !mic; paintMic(); toast(_t(mic ? 'cam_mic_on' : 'cam_mic_off'));
    });
    shutter.addEventListener('click', shoot);
    pauseBtn.addEventListener('click', togglePause);
    recBtn.addEventListener('click', function () {
      if (recording) { v13ReleaseCapture(); stopRec(false); }
      else startRec();
    });

    paintFilters(); paintMode(); paintMic(); renderStrip(); paintMeta();
  };

  /* ---- 邮件 ---- */
  function v13RenderMail(body) {
    body.innerHTML =
      '<div class="mail">' +
        '<div class="mail__side">' +
          '<div class="mail__title">' + _t('mail_inbox') + '</div>' +
          '<div class="mail__list" id="mailList"></div>' +
          '<button class="btn primary mail__new" id="mailNew">' + _t('mail_compose') + '</button>' +
        '</div>' +
        '<div class="mail__main" id="mailMain"></div>' +
      '</div>';
    var list = body.querySelector('#mailList');
    var main = body.querySelector('#mailMain');
    if (!state.v13.mails[0].time) {
      state.v13.mails.forEach(function (m) { m.time = v13NowHM(); });
    }
    function openMail(m) {
      main.innerHTML =
        '<div class="mail__head"><h3>' + _t('mail_subject_' + m.key) + '</h3>' +
        '<div class="mail__from">' + _t('mail_from_team') + ' · ' + _t('mail_today') + ' ' + m.time + '</div></div>' +
        '<p class="mail__text">' + _t('mail_body_' + m.key) + '</p>';
      Array.prototype.forEach.call(list.children, function (c) { c.classList.toggle('on', c.dataset.key === String(m.key)); });
    }
    function renderList() {
      list.innerHTML = state.v13.mails.map(function (m) {
        return '<button class="mail__item" data-key="' + m.key + '">' +
          '<b>' + _t('mail_subject_' + m.key) + '</b>' +
          '<span>' + _t('mail_from_team') + ' · ' + m.time + '</span></button>';
      }).join('');
    }
    list.addEventListener('click', function (e) {
      var it = e.target.closest('.mail__item'); if (!it) return;
      var m = state.v13.mails.filter(function (x) { return String(x.key) === it.dataset.key; })[0];
      if (m) openMail(m);
    });
    body.querySelector('#mailNew').addEventListener('click', function () {
      main.innerHTML =
        '<div class="mail__form">' +
          '<label>' + _t('mail_to') + '<input class="inp" id="mTo" value="user@outlook.com"></label>' +
          '<label>' + _t('mail_subject') + '<input class="inp" id="mSub" placeholder=""></label>' +
          '<label>' + _t('mail_body') + '<textarea class="inp" id="mBody" rows="5"></textarea></label>' +
          '<div class="mail__actions"><button class="btn primary" id="mSend">' + _t('mail_send') + '</button></div>' +
        '</div>';
      main.querySelector('#mSend').addEventListener('click', function () {
        var sub = main.querySelector('#mSub').value.trim() || '—';
        var txt = main.querySelector('#mBody').value.trim();
        toast(_t('mail_sent'));
        v8Log('Mail sent: ' + sub);
        main.innerHTML = '<div class="mail__sent"><b>' + _t('mail_sent') + '</b><span>' + sub + '</span></div>' +
          (txt ? '<p class="mail__text">' + txt.replace(/</g, '&lt;') + '</p>' : '');
      });
    });
    renderList();
    openMail(state.v13.mails[0]);
  }

  /* ---- 天气 ---- */
  function v13RenderWeather(body) {
    var days = [
      { d: 1, t: 19, k: 'weather_clear' }, { d: 2, t: 21, k: 'weather_cloud' },
      { d: 3, t: 17, k: 'weather_rain' }, { d: 4, t: 15, k: 'weather_cloud' },
      { d: 5, t: 12, k: 'weather_snow' }
    ];
    var temp = 18;
    body.innerHTML =
      '<div class="wx">' +
        '<div class="wx__now">' +
          '<div class="wx__city">' + _t('weather_city') + '</div>' +
          '<div class="wx__temp" id="wxTemp">' + temp + '°</div>' +
          '<div class="wx__desc" id="wxDesc">' + _t('weather_clear') + '</div>' +
          '<div class="wx__meta">' + _t('weather_humidity') + ' 46% · ' + _t('weather_wind') + ' 12 km/h</div>' +
          '<div class="wx__time" id="wxTime"></div>' +
          '<button class="link" id="wxRefresh">' + _t('weather_refresh') + '</button>' +
        '</div>' +
        '<div class="wx__forecast"><div class="wx__fhead">' + _t('weather_forecast') + '</div><div class="wx__days" id="wxDays"></div></div>' +
      '</div>';
    function paintTime() {
      var t = body.querySelector('#wxTime');
      if (t) t.textContent = _t('weather_updated', { t: v13NowHM() });
    }
    body.querySelector('#wxDays').innerHTML = days.map(function (x) {
      var date = new Date(Date.now() + x.d * 86400000);
      return '<div class="wx__day"><b>' + (date.getMonth() + 1) + '/' + date.getDate() + '</b>' +
        '<span>' + _t(x.k) + '</span><em>' + x.t + '°</em></div>';
    }).join('');
    body.querySelector('#wxRefresh').addEventListener('click', function () {
      temp = 16 + Math.floor(Math.random() * 8);
      body.querySelector('#wxTemp').textContent = temp + '°';
      paintTime();
      toast(_t('weather_refresh'));
      v8Log('Weather refreshed at ' + v13NowHM());
    });
    paintTime();
  }

  /* ============================================================
   * 启动
   * ============================================================ */
/* ============================================================
   v14.0 引擎：图标体系、Dock 放大、指针视差、波纹与动效偏好
   性能约定：
   - 指针事件一律 passive，并用 requestAnimationFrame 合并写入
   - 只在桌面可见时运行动效，页面隐藏时暂停极光动画
   - 所有写入集中在 transform，不触发布局
   ============================================================ */
var V14_ANIM_KEY = 'windows11_sim_anim';
var v14 = { still: false, ticking: false, dockTicking: false, lastX: 0, raf: 0 };

/* ---- 图标：以 <use> 引用内联精灵，统一尺寸与配色 ---- */
function v14Icon(name, tone, size) {
  var cls = 'i14' + (size ? ' i14--' + size : '') + (tone ? ' t-' + tone : '');
  return '<span class="' + cls + '"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#v14-' + name + '"/></svg></span>';
}
var V14_APP_ICONS = {
  explorer: ['explorer', 'amber'], edge: ['edge', 'blue'], recycle: ['recycle', 'teal'],
  settings: ['settings', 'slate'], setup: ['setup', 'blue'], calc: ['calc', 'green'],
  notepad: ['notepad', 'violet'], photos: ['photos', 'blue'], store: ['store', 'blue'],
  paint: ['paint', 'red'], clock: ['clock', 'blue'], player: ['player', 'red'],
  camera: ['camera', 'teal'], mail: ['mail', 'blue'], weather: ['weather', 'amber'],
  cmd: ['terminal', 'ink'], terminal: ['terminal', 'ink'], folder: ['folder', 'amber'],
  grid: ['start', 'slate']
};
/* 标题栏 / 任务视图 / 搜索结果使用单色图标，保证小尺寸清晰 */
function v14MonoIcon(type) {
  var m = V14_APP_ICONS[type] || V14_APP_ICONS.grid;
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#v14-' + m[0] + '"/></svg>';
}
if (typeof AppWindows === 'object' && AppWindows) {
  AppWindows._defaultIcon = function (type) { return v14MonoIcon(type); };
}

/* ---- 动效偏好 ---- */
function v14ReadStill() {
  try { return localStorage.getItem(V14_ANIM_KEY) === 'reduced'; } catch (e) { return false; }
}
function v14IsStill() { return v14.still; }
function v14SetStill(on) {
  v14.still = !!on;
  document.body.classList.toggle('v14-still', v14.still);
  var bar = document.getElementById('tbCenter');
  if (bar) bar.querySelectorAll('.tb-btn').forEach(function (b) { b.style.transform = ''; });
  try { localStorage.setItem(V14_ANIM_KEY, v14.still ? 'reduced' : 'full'); } catch (e) { /* 隐私模式 */ }
  document.querySelectorAll('[data-anim]').forEach(function (b) {
    b.classList.toggle('on', (b.dataset.anim === 'reduced') === v14.still);
  });
}

/* ---- 任务栏 Dock 放大 ---- */
function v14BindDock() {
  var bar = document.getElementById('tbCenter');
  if (!bar) return;
  var btns = Array.prototype.slice.call(bar.querySelectorAll('.tb-btn'));
  function paint() {
    v14.dockTicking = false;
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var r = b.getBoundingClientRect();
      var d = Math.abs(v14.lastX - (r.left + r.width / 2));
      var t = Math.max(0, 1 - d / 130);
      var k = t * t;
      b.style.transform = 'translate3d(0,' + (-7 * k).toFixed(2) + 'px,0) scale(' + (1 + 0.34 * k).toFixed(3) + ')';
    }
  }
  bar.addEventListener('pointermove', function (e) {
    if (v14.still) return;
    v14.lastX = e.clientX;
    if (!v14.dockTicking) { v14.dockTicking = true; requestAnimationFrame(paint); }
  }, { passive: true });
  bar.addEventListener('pointerleave', function () {
    btns.forEach(function (b) { b.style.transform = ''; });
  });
}

/* ---- 壁纸视差与跟随光斑 ---- */
function v14BindParallax() {
  var desk = document.getElementById('s-desktop');
  var aurora = document.querySelector('#wall .v14-aurora');
  var spot = document.getElementById('v14Spot');
  if (!desk || !aurora) return;
  var px = 0, py = 0;
  document.addEventListener('pointermove', function (e) {
    if (v14.still || !desk.classList.contains('active')) return;
    px = (e.clientX / window.innerWidth - 0.5) * 2;
    py = (e.clientY / window.innerHeight - 0.5) * 2;
    if (v14.ticking) return;
    v14.ticking = true;
    requestAnimationFrame(function () {
      v14.ticking = false;
      aurora.style.transform = 'translate3d(' + (px * -14).toFixed(1) + 'px,' + (py * -10).toFixed(1) + 'px,0)';
      if (spot) spot.style.transform = 'translate3d(' + e.clientX.toFixed(0) + 'px,' + e.clientY.toFixed(0) + 'px,0)';
    });
  }, { passive: true });
}

/* ---- 按钮波纹 ---- */
function v14BindRipple() {
  document.addEventListener('pointerdown', function (e) {
    if (v14.still) return;
    var el = e.target.closest('.btn');
    if (!el || el.disabled) return;
    var r = el.getBoundingClientRect();
    var ink = document.createElement('span');
    var size = Math.max(r.width, r.height) * 1.1;
    ink.className = 'v14-ripple';
    ink.style.width = ink.style.height = size + 'px';
    ink.style.left = (e.clientX - r.left - size / 2) + 'px';
    ink.style.top = (e.clientY - r.top - size / 2) + 'px';
    el.appendChild(ink);
    setTimeout(function () { if (ink.parentNode) ink.parentNode.removeChild(ink); }, 620);
  }, { passive: true });
}

/* ---- 桌面初始化 ---- */
function v14OnDesktop() {
  var aurora = document.querySelector('#wall .v14-aurora');
  if (aurora) {
    aurora.style.animation = 'none';
    // 重新触发极光浮动，让每次进入桌面都有新鲜的动效
    void aurora.offsetWidth;
    aurora.style.animation = '';
  }
  var icons = document.getElementById('deskIcons');
  if (icons) {
    icons.classList.remove('v14-in');
    void icons.offsetWidth;
    icons.classList.add('v14-in');
  }
}

/* ---- 生命周期与事件绑定 ---- */
function v14Boot() {
  if (v14ReadStill()) v14SetStill(true);
  v14BindDock();
  v14BindParallax();
  v14BindRipple();

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-anim]');
    if (b) v14SetStill(b.dataset.anim === 'reduced');
  });

  // 页面隐藏时暂停高开销动画，返回后恢复
  document.addEventListener('visibilitychange', function () {
    document.body.classList.toggle('v14-hidden', document.hidden);
  });

  var origDesktop = hooks.desktop;
  hooks.desktop = function () {
    if (typeof origDesktop === 'function') origDesktop.apply(this, arguments);
    v14OnDesktop();
  };

  window.__v14 = {
    setStill: v14SetStill,
    icon: v14Icon,
    mono: v14MonoIcon,
    get still() { return v14.still; }
  };
}
v14Boot();

/* ============================================================
   v20.0 引擎：任务管理器、剪贴板历史、存储感知、专注助手、
   设置搜索、快捷键指南、动态主题、安装报告与通知清理
   约定：所有浮层复用 v14 的玻璃与弹簧动效；定时器在窗口关闭后自停。
   ============================================================ */
var V15_ANIM = 'windows11_sim_anim';
var V15_PALETTE = { 1: '#0067c0', 2: '#c2410c', 3: '#5b5bd6', 4: '#0f7b3f', 5: '#c0266b', 6: '#00707f', 7: '#6d3fe0' };
var V15 = {
  clip: [],
  pins: [],
  startup: { winsec: true, onedrive: true, teams: false, steam: true },
  focusUntil: 0,
  focusTick: 0,
  procs: {},
  st: { scanned: false, sizes: [2.4, 1.1, 3.6, 0.8], total: 4.0, cleaned: false },
  cpuHist: [], memHist: [], diskHist: [], netHist: []
};
state.v15 = state.v15 || { focus: false, notifRead: false };

function v15Esc(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function v15GB(n) { return (Math.round(n * 10) / 10).toFixed(1) + ' GB'; }

/* ================= 剪贴板历史 ================= */
var V15_CLIP_MAX = 12;

function v15SelectionText() {
  var el = document.activeElement;
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.selectionStart != null && el.selectionEnd > el.selectionStart) {
    return el.value.slice(el.selectionStart, el.selectionEnd);
  }
  return String(window.getSelection ? window.getSelection().toString() : '');
}
function v15PushClip(text) {
  text = String(text || '').trim();
  if (!text) return;
  V15.clip = V15.clip.filter(function (x) { return x !== text; });
  V15.clip.unshift(text);
  if (V15.clip.length > V15_CLIP_MAX) V15.clip.length = V15_CLIP_MAX;
  try { sessionStorage.setItem('win11_v15_clip', JSON.stringify(V15.clip)); } catch (e) { /* ignore */ }
  v15RenderClip();
}
function v15RenderClip() {
  var box = document.getElementById('v15ClipList');
  if (!box) return;
  if (!V15.clip.length) {
    box.innerHTML = '<div class="v15-clip-empty">' + _t('clip_empty') + '</div>';
    return;
  }
  /* 固定项排在最前，其余保持最近使用顺序 */
  var order = V15.clip.slice().sort(function (a, b) {
    return (V15.pins.indexOf(b) >= 0 ? 1 : 0) - (V15.pins.indexOf(a) >= 0 ? 1 : 0);
  });
  box.innerHTML = order.map(function (t) {
    var i = V15.clip.indexOf(t);
    var pinned = V15.pins.indexOf(t) >= 0;
    return '<div class="v15-clip-row' + (pinned ? ' pinned' : '') + '">' +
      '<button class="v15-clip-item" data-clip="' + i + '">' + v15Esc(t) + '</button>' +
      '<button class="v15-clip-pin" data-clip-pin="' + i + '" title="' + (pinned ? _t('clip_unpin') : _t('clip_pin')) + '">' + (pinned ? '★' : '☆') + '</button>' +
      '<button class="v15-clip-del" data-clip-del="' + i + '" title="' + _t('clip_delete') + '">×</button>' +
      '</div>';
  }).join('');
}
function v15SaveClip() {
  try {
    sessionStorage.setItem('win11_v15_clip', JSON.stringify(V15.clip));
    sessionStorage.setItem('win11_v15_pins', JSON.stringify(V15.pins));
  } catch (e) { /* ignore */ }
}
function v15TogglePin(i) {
  var t = V15.clip[i];
  if (t == null) return;
  var at = V15.pins.indexOf(t);
  if (at >= 0) V15.pins.splice(at, 1); else V15.pins.push(t);
  v15SaveClip();
  v15RenderClip();
}
function v15DeleteClip(i) {
  var t = V15.clip[i];
  if (t == null) return;
  V15.clip.splice(i, 1);
  var at = V15.pins.indexOf(t);
  if (at >= 0) V15.pins.splice(at, 1);
  v15SaveClip();
  v15RenderClip();
}
function v15OpenClip() {
  v15RenderClip();
  var lay = document.getElementById('v15Clip');
  if (lay) lay.hidden = false;
}
function v15CopyClip(i) {
  var text = V15.clip[i];
  if (!text) return;
  var done = function () { toast(_t('clip_copied')); v15CloseLayers(); };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, done);
  } else {
    var ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    document.body.removeChild(ta); done();
  }
}

/* ================= 存储感知 ================= */
function v15RenderStorage() {
  var box = document.getElementById('v15StCats');
  if (!box) return;
  var keys = ['st_temp', 'st_recycle', 'st_cache', 'st_downloads'];
  var max = 3.8;
  box.innerHTML = keys.map(function (k, i) {
    var s = V15.st.sizes[i];
    var w = V15.st.scanned ? Math.min(100, s / max * 100) : 0;
    return '<div class="v15-cat"><b>' + _t(k) + '</b><em>' + (V15.st.scanned ? v15GB(s) : '—') + '</em>' +
      '<span class="v15-track"><i style="width:' + w.toFixed(1) + '%"></i></span></div>';
  }).join('');
  var sum = document.getElementById('v15StSum');
  if (sum) sum.textContent = V15.st.scanned ? _t('st_free') + ' ' + v15GB(V15.st.total) : '—';
  var clean = document.getElementById('v15StClean');
  if (clean) clean.disabled = !V15.st.scanned || V15.st.total <= 0.05;
}
function v15ScanStorage() {
  var btn = document.getElementById('v15StScan');
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.textContent = _t('st_scanning');
  V15.st.scanned = false;
  V15.st.sizes = [2.4, 1.1, 3.6, 0.8];
  v15RenderStorage();
  var step = 0;
  var t = setInterval(function () {
    step++;
    var reveal = Math.min(4, step);
    var partial = V15.st.sizes.map(function (s, i) { return i < reveal ? s : 0; });
    var box = document.getElementById('v15StCats');
    if (!box) { clearInterval(t); return; }
    V15.st.scanned = reveal >= 4;
    if (!V15.st.scanned) {
      box.querySelectorAll('.v15-cat').forEach(function (row, i) {
        var v = row.querySelector('em');
        var bar = row.querySelector('.v15-track i');
        if (partial[i] > 0) {
          v.textContent = v15GB(partial[i]);
          bar.style.width = Math.min(100, partial[i] / 3.8 * 100).toFixed(1) + '%';
        }
      });
    } else {
      V15.st.total = V15.st.sizes.reduce(function (a, b) { return a + b; }, 0);
      v15RenderStorage();
      btn.disabled = false;
      btn.textContent = _t('st_scan');
      clearInterval(t);
    }
  }, 260);
}
function v15CleanStorage() {
  if (!V15.st.scanned || V15.st.cleaned) return;
  var freed = V15.st.total;
  V15.st.cleaned = true;
  V15.st.sizes = [0.02, 0, 0.01, 0];
  V15.st.total = 0.03;
  v15RenderStorage();
  document.querySelectorAll('#v15StCats .v15-track i').forEach(function (b) { b.style.width = '2%'; });
  toast(_t('st_done', { n: v15GB(freed) }));
  var btn = document.getElementById('v15StClean');
  if (btn) btn.disabled = true;
}

/* ================= 专注助手 ================= */
var v15Toast0 = toast;
toast = function (msg) {
  if (state.v15 && state.v15.focusUntil > Date.now()) return;
  return v15Toast0(msg);
};
function v15FocusLeft() {
  var ms = Math.max(0, state.v15.focusUntil - Date.now());
  var s = Math.ceil(ms / 1000);
  var m = Math.floor(s / 60);
  return m + ':' + String(s % 60).padStart(2, '0');
}
function v15SyncFocus() {
  var chip = document.getElementById('v15Focus');
  var txt = document.getElementById('v15FocusTxt');
  var on = state.v15.focusUntil > Date.now();
  state.v15.focus = on;
  if (chip) chip.hidden = !on;
  if (on && txt) txt.textContent = _t('focus_chip', { t: v15FocusLeft() });
  var tile = document.querySelector('#quickPanel [data-qc="focus"]');
  if (tile) tile.classList.toggle('on', on);
  if (!on && V15.focusTick) { clearInterval(V15.focusTick); V15.focusTick = 0; }
}
function v15StartFocus() {
  state.v15.focusUntil = Date.now() + 25 * 60 * 1000;
  v15SyncFocus();
  v15Toast0(_t('focus_on', { t: v15FocusLeft() }));
  if (V15.focusTick) clearInterval(V15.focusTick);
  V15.focusTick = setInterval(function () {
    if (state.v15.focusUntil <= Date.now()) {
      state.v15.focusUntil = 0;
      v15SyncFocus();
      v15Toast0(_t('focus_off'));
      return;
    }
    v15SyncFocus();
  }, 1000);
}
function v15StopFocus() {
  state.v15.focusUntil = 0;
  v15SyncFocus();
  v15Toast0(_t('focus_off'));
}

/* ================= 动态主题 ================= */
function v15DynamicTheme() {
  var wall = Number(state.theme && state.theme.wall) || 1;
  var h = new Date().getHours();
  if (state.theme) {
    state.theme.accent = V15_PALETTE[wall] || '#0067c0';
    state.theme.mode = (h >= 19 || h < 7) ? 'dark' : 'light';
  }
  if (typeof applyTheme === 'function') applyTheme();
  if (typeof savePrefs === 'function') savePrefs();
  toast(_t('theme_dyn_on'));
}

/* ================= 任务管理器 ================= */
function v15SysProcs() {
  return [
    { id: 'sys_idle', name: 'System Idle Process', cpu: 91, mem: 8, sys: true },
    { id: 'sys_svchost', name: 'svchost.exe', cpu: 2.1, mem: 96, sys: true },
    { id: 'sys_dwm', name: 'dwm.exe', cpu: 1.4, mem: 148, sys: true },
    { id: 'sys_defender', name: 'MsMpEng.exe', cpu: 0.8, mem: 212, sys: true },
    { id: 'sys_runtime', name: 'RuntimeBroker.exe', cpu: 0.2, mem: 42, sys: true }
  ];
}
function v15ProcRows() {
  var rows = [];
  Object.keys(state.openWindows).forEach(function (id) {
    var win = state.openWindows[id];
    if (!win) return;
    var type = win.dataset.type || 'app';
    if (type === 'taskmgr') return;
    var title = (win.querySelector('.win-title') || {}).textContent || type;
    var p = V15.procs[id] || (V15.procs[id] = { cpu: 0.4 + Math.random() * 4, mem: 70 + Math.random() * 300 });
    rows.push({ id: id, name: title, cpu: p.cpu, mem: p.mem, app: true });
  });
  return rows;
}
function v15RenderTaskMgr(win) {
  var body = win.querySelector('.win-body');
  if (!body) return;
  body.innerHTML =
    '<div class="tm">' +
      '<div class="tm-tabs">' +
        '<button data-tm="proc" class="on">' + _t('tm_tab_proc') + '</button>' +
        '<button data-tm="perf">' + _t('tm_tab_perf') + '</button>' +
        '<button data-tm="start">' + _t('tm_tab_start') + '</button>' +
      '</div>' +
      '<div class="tm-body" id="v15TmBody"></div>' +
    '</div>';
  var tab = 'proc';
  var host = body.querySelector('#v15TmBody');

  function drawProc() {
    var rows = v15ProcRows();
    var html = '<div class="tm-sect">' + _t('tm_apps') + '</div>' +
      '<div class="tm-row head"><span class="n">' + _t('tm_name') + '</span><span class="s">' + _t('tm_status') + '</span><span class="v">' + _t('tm_cpu') + '</span><span class="v">' + _t('tm_mem') + '</span><span></span></div>';
    if (!rows.length) html += '<div class="tm-none">' + _t('tm_none') + '</div>';
    html += rows.map(function (r) {
      return '<div class="tm-row"><span class="n"><svg viewBox="0 0 24 24"><use href="#v14-taskview"/></svg><b>' + v15Esc(r.name) + '</b></span>' +
        '<span class="s">' + _t('tm_running') + '</span>' +
        '<span class="v">' + r.cpu.toFixed(1) + '%</span>' +
        '<span class="v">' + Math.round(r.mem) + ' MB</span>' +
        '<button class="tm-end" data-end="' + v15Esc(r.id) + '">' + _t('tm_end') + '</button></div>';
    }).join('');
    html += '<div class="tm-sect">' + _t('tm_sys') + '</div>' +
      v15SysProcs().map(function (r) {
        return '<div class="tm-row"><span class="n"><svg viewBox="0 0 24 24"><use href="#v14-settings"/></svg><b>' + v15Esc(r.name) + '</b></span>' +
          '<span class="s">' + _t('tm_running') + '</span>' +
          '<span class="v">' + r.cpu.toFixed(1) + '%</span>' +
          '<span class="v">' + r.mem + ' MB</span><span></span></div>';
      }).join('');
    host.innerHTML = html;
  }

  function sparkPath(vals, max) {
    var w = 160, h = 34;
    max = max || 100;
    if (vals.length < 2) return '';
    var pts = vals.map(function (v, i) {
      var ratio = Math.max(0, Math.min(1, v / max));
      return (i / (vals.length - 1) * w).toFixed(1) + ',' + (h - 2 - ratio * (h - 6)).toFixed(1);
    });
    return 'M' + pts.join('L');
  }
  function spark(vals, max) {
    var d = sparkPath(vals, max);
    if (!d) return '';
    return '<svg class="tm-spark" viewBox="0 0 160 34" preserveAspectRatio="none">' +
      '<path class="area" d="' + d + 'L160,34L0,34Z"/><path class="line" d="' + d + '"/></svg>';
  }
  function v15Walk(arr, base, min, max, amp) {
    var last = arr.length ? arr[arr.length - 1] : base;
    var v = Math.max(min, Math.min(max, last + (Math.random() - 0.5) * amp));
    arr.push(v);
    if (arr.length > 30) arr.shift();
    return v;
  }
  var perfBuilt = false;
  function drawPerf() {
    var cpu = v15Walk(V15.cpuHist, 35, 3, 96, 26);
    var mem = v15Walk(V15.memHist, 56, 28, 88, 12);
    var disk = v15Walk(V15.diskHist, 12, 2, 40, 16);
    var net = v15Walk(V15.netHist, 5, 0.2, 12, 4);
    if (!perfBuilt) {
      host.innerHTML =
        '<div class="tm-perf">' +
          '<div class="tm-card"><h4>' + _t('tm_cpu') + '</h4><div class="big"><span class="num"></span><em>%</em></div>' + spark(V15.cpuHist) + '</div>' +
          '<div class="tm-card"><h4>' + _t('tm_mem') + '</h4><div class="big"><span class="num"></span><em>%</em></div>' + spark(V15.memHist) + '</div>' +
          '<div class="tm-card"><h4>' + _t('tm_disk') + '</h4><div class="big"><span class="num"></span><em>%</em></div>' + spark(V15.diskHist, 40) + '</div>' +
          '<div class="tm-card"><h4>' + _t('tm_net') + '</h4><div class="big"><span class="num"></span><em>Mbps</em></div>' + spark(V15.netHist, 12) + '</div>' +
        '</div>';
      perfBuilt = true;
    }
    // v24.0：仅更新数值与 SVG path 的 d 属性，避免每 1.2 秒销毁重建整块 DOM
    var cards = host.querySelectorAll('.tm-card');
    var vals = [cpu.toFixed(0), mem.toFixed(0), disk.toFixed(0), net.toFixed(1)];
    var paths = [
      { v: V15.cpuHist, max: 100 }, { v: V15.memHist, max: 100 },
      { v: V15.diskHist, max: 40 }, { v: V15.netHist, max: 12 }
    ];
    for (var i = 0; i < cards.length; i++) {
      var num = cards[i].querySelector('.big .num');
      if (num) num.textContent = vals[i];
      var area = cards[i].querySelector('.tm-spark .area');
      var line = cards[i].querySelector('.tm-spark .line');
      var d = sparkPath(paths[i].v, paths[i].max);
      if (area) area.setAttribute('d', d + 'L160,34L0,34Z');
      if (line) line.setAttribute('d', d);
    }
  }
  function drawStart() {
    var items = [
      { k: 'winsec', n: 'Windows Security', imp: 'high' },
      { k: 'onedrive', n: 'OneDrive', imp: 'med' },
      { k: 'teams', n: 'Microsoft Teams', imp: 'med' },
      { k: 'steam', n: 'Steam', imp: 'low' }
    ];
    host.innerHTML = '<div class="tm-sect">' + _t('tm_startup') + '</div>' +
      '<div class="tm-row head"><span class="n">' + _t('tm_name') + '</span><span class="s">' + _t('tm_impact') + '</span><span></span><span></span><span></span></div>' +
      items.map(function (it) {
        var on = !!V15.startup[it.k];
        return '<div class="tm-row"><span class="n"><svg viewBox="0 0 24 24"><use href="#v14-power"/></svg><b>' + it.n + '</b></span>' +
          '<span class="s">' + _t('tm_impact_' + it.imp) + '</span><span></span>' +
          '<span class="s">' + (on ? _t('tm_enabled') : _t('tm_disabled')) + '</span>' +
          '<button class="tm-toggle' + (on ? ' on' : '') + '" data-start="' + it.k + '">' + _t('tm_tab_start') + '</button></div>';
      }).join('');
  }
  function draw() {
    if (tab === 'proc') drawProc();
    else if (tab === 'start') drawStart();
    else drawPerf();
  }
  draw();

  body.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tm]');
    if (t) {
      tab = t.dataset.tm;
      if (tab !== 'perf') perfBuilt = false;
      body.querySelectorAll('[data-tm]').forEach(function (b) { b.classList.toggle('on', b === t); });
      draw();
      return;
    }
    var end = e.target.closest('[data-end]');
    if (end) {
      var id = end.dataset.end;
      if (typeof AppWindows.close === 'function') AppWindows.close(id);
      drawProc();
      return;
    }
    var st = e.target.closest('[data-start]');
    if (st) {
      V15.startup[st.dataset.start] = !V15.startup[st.dataset.start];
      drawStart();
    }
  });

  var timer = setInterval(function () {
    if (!body.isConnected) { clearInterval(timer); return; }
    if (tab === 'proc') drawProc();
    else if (tab === 'perf') drawPerf();
  }, 1200);
}

/* ================= 设置搜索 ================= */
function v15InjectSettingsSearch(body) {
  if (!body) return;
  var nav = body.querySelector('.settings__nav');
  if (!nav || nav.querySelector('.v15-setsrch')) return;
  var wrap = document.createElement('div');
  wrap.className = 'v15-setsrch';
  wrap.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l4.5 4.5"/></svg>' +
    '<input type="text" placeholder="' + _t('set_search_ph') + '" aria-label="' + _t('set_search_ph') + '">';
  nav.insertBefore(wrap, nav.firstChild);
  var nores = document.createElement('div');
  nores.className = 'v15-nores';
  nores.textContent = _t('set_noresult');
  nores.hidden = true;
  nav.appendChild(nores);
  var input = wrap.querySelector('input');
  input.addEventListener('input', function () {
    var q = input.value.trim().toLowerCase();
    var shown = 0;
    nav.querySelectorAll('.s-item').forEach(function (it) {
      var hit = !q || it.textContent.toLowerCase().indexOf(q) >= 0;
      it.classList.toggle('v15-hide', !hit);
      if (hit) shown++;
    });
    nores.hidden = !q || shown > 0;
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      input.value = '';
      input.dispatchEvent(new Event('input'));
      input.blur();
    } else if (e.key === 'Enter') {
      var first = nav.querySelector('.s-item:not(.v15-hide)');
      if (first) first.click();
    }
  });
}
var v15RenderSettingsOld = AppWindows._renderSettings;
AppWindows._renderSettings = function (body, page) {
  var out = v15RenderSettingsOld.apply(this, arguments);
  try { v15InjectSettingsSearch(body); } catch (e) { /* ignore */ }
  return out;
};

/* ================= 窗口注册：任务管理器 ================= */
var v15RenderContentOld = AppWindows._renderContent;
AppWindows._renderContent = function (win, type, opts) {
  if (type === 'taskmgr') { v15RenderTaskMgr(win); return; }
  return v15RenderContentOld.apply(this, arguments);
};
var v15DefaultTitleOld = AppWindows._defaultTitle;
AppWindows._defaultTitle = function (type) {
  if (type === 'taskmgr') return _t('app_taskmgr');
  return v15DefaultTitleOld.call(this, type);
};
var v15DefaultIconOld = AppWindows._defaultIcon;
AppWindows._defaultIcon = function (type) {
  if (type === 'taskmgr') return '<svg viewBox="0 0 24 24"><use href="#v15-taskmgr"/></svg>';
  return v15DefaultIconOld.call(this, type);
};

/* ================= 安装报告 ================= */
function v15ExportReport() {
  var lines = ['# Windows 11 安装报告', '', '- 生成时间：' + new Date().toLocaleString()];
  var grid = document.querySelectorAll('#s-done .sum-grid > div');
  grid.forEach(function (d) {
    var t = d.innerText.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    if (t.length >= 2) lines.push('- ' + t[0] + '：' + t.slice(1).join(' '));
  });
  var dur = document.getElementById('sumDuration');
  if (dur && dur.textContent.trim()) lines.push('- 总耗时：' + dur.textContent.trim());
  lines.push('', '---', '由 Windows 11 安装模拟器 20.0 生成。');
  var txt = lines.join('\n');
  var blob = new Blob([txt], { type: 'text/markdown;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'install-report.md';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  if (typeof fsSave === 'function') { try { fsSave('install-report.md', txt); } catch (e) { /* ignore */ } }
  if (!(state.v15 && state.v15.focusUntil > Date.now())) v15Toast0(_t('report_done'));
}

/* ================= 通知清理 ================= */
function v15SyncNotifDot() {
  var dot = document.getElementById('notifDot');
  if (!dot) return;
  var cleared = false;
  try { cleared = sessionStorage.getItem('win11_v15_notif') === '1'; } catch (e) { /* ignore */ }
  dot.classList.toggle('on', !cleared && !state.v15.notifRead);
}
function v15SyncNcEmpty() {
  var body = document.querySelector('#notifCenter .nc-body');
  if (!body) return;
  var empty = body.querySelector('.nn-empty');
  if (!empty) return;
  var any = Array.prototype.some.call(body.querySelectorAll('.nc-notif'), function (n) { return !n.hidden; });
  empty.style.display = any ? 'none' : '';
  var clear = body.querySelector('.nc-clear');
  if (clear) clear.hidden = !any;
}
function v15ClearNotifs() {
  document.querySelectorAll('#notifCenter .nc-notif').forEach(function (n) { n.hidden = true; });
  try { sessionStorage.setItem('win11_v15_notif', '1'); } catch (e) { /* ignore */ }
  state.v15.notifRead = true;
  v15SyncNotifDot();
  v15SyncNcEmpty();
}

/* ================= 浮层与快捷键 ================= */
function v15CloseLayers() {
  ['v15Clip', 'v15Storage', 'v15Keys'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.hidden = true;
  });
}
function v15OpenLayer(id) {
  var el = document.getElementById(id);
  if (!el) return;
  el.hidden = false;
}
function v15Boot() {
  try {
    var saved = sessionStorage.getItem('win11_v15_clip');
    if (saved) V15.clip = JSON.parse(saved) || [];
    var savedPins = sessionStorage.getItem('win11_v15_pins');
    if (savedPins) V15.pins = JSON.parse(savedPins) || [];
  } catch (e) { /* ignore */ }

  /* 复制内容记录 */
  ['copy', 'cut'].forEach(function (evt) {
    document.addEventListener(evt, function () {
      setTimeout(function () { v15PushClip(v15SelectionText()); }, 0);
    }, true);
  });

  /* 浮层点击：关闭 / 复制 */
  document.addEventListener('click', function (e) {
    var x = e.target.closest('[data-v15-close]');
    if (x) { v15CloseLayers(); return; }
    var pin = e.target.closest('[data-clip-pin]');
    if (pin) { v15TogglePin(Number(pin.dataset.clipPin)); return; }
    var del = e.target.closest('[data-clip-del]');
    if (del) { v15DeleteClip(Number(del.dataset.clipDel)); return; }
    var item = e.target.closest('[data-clip]');
    if (item) { v15CopyClip(Number(item.dataset.clip)); return; }
    if (e.target.id === 'v15Clip' || e.target.id === 'v15Storage' || e.target.id === 'v15Keys') { v15CloseLayers(); }
  });

  document.getElementById('v15ClipClear').addEventListener('click', function () {
    V15.clip = [];
    V15.pins = [];
    v15SaveClip();
    v15RenderClip();
  });

  /* 存储感知 */
  document.getElementById('v15StScan').addEventListener('click', v15ScanStorage);
  document.getElementById('v15StClean').addEventListener('click', v15CleanStorage);
  v15RenderStorage();

  /* 专注胶囊 */
  document.getElementById('v15Focus').addEventListener('click', v15StopFocus);

  /* 快捷设置磁贴 */
  document.querySelectorAll('[data-v15]').forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.dataset.v15;
      if (k === 'storage') { v15OpenLayer('v15Storage'); }
      else if (k === 'theme') { v15DynamicTheme(); }
    });
  });
  var focusTile = document.querySelector('#quickPanel [data-qc="focus"]');
  if (focusTile) {
    focusTile.addEventListener('click', function () {
      if (state.v15.focusUntil > Date.now()) v15StopFocus(); else v15StartFocus();
    });
  }

  /* 通知 */
  var clearBtn = document.getElementById('ncClear');
  if (clearBtn) clearBtn.addEventListener('click', v15ClearNotifs);
  v15SyncNotifDot();
  v15SyncNcEmpty();

  /* 剪贴板 / 任务管理器 / 关闭浮层 */
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey && e.shiftKey && (e.key === 'V' || e.key === 'v')) {
      e.preventDefault(); v15OpenClip(); return;
    }
    if (e.ctrlKey && e.shiftKey && e.key === 'Escape') {
      e.preventDefault(); AppWindows.open('taskmgr'); return;
    }
    if (e.key === 'Escape') {
      var open = ['v15Clip', 'v15Storage', 'v15Keys'].some(function (id) {
        var el = document.getElementById(id); return el && !el.hidden;
      });
      if (open) v15CloseLayers();
    }
  }, true);

  /* 长按 Win：快捷键指南 */
  var winTimer = 0;
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Meta' || e.key === 'OS') && !winTimer) {
      winTimer = setTimeout(function () { winTimer = -1; v15OpenLayer('v15Keys'); }, 900);
    }
  }, true);
  document.addEventListener('keyup', function (e) {
    if (e.key === 'Meta' || e.key === 'OS') {
      if (winTimer > 0) clearTimeout(winTimer);
      winTimer = 0;
    }
  }, true);
  var badge = document.getElementById('versionBadge');
  if (badge) badge.addEventListener('click', function () { v15OpenLayer('v15Keys'); });

  /* 安装报告按钮 */
  document.addEventListener('click', function (e) {
    if (e.target.closest('#v15Report')) v15ExportReport();
  });

  /* 打开通知中心即视为已读 */
  var notifBtn = document.getElementById('notifBtn');
  if (notifBtn) notifBtn.addEventListener('click', function () {
    state.v15.notifRead = true;
    setTimeout(v15SyncNotifDot, 0);
  });

  window.__v15 = {
    taskmgr: function () { return AppWindows.open('taskmgr'); },
    clip: v15OpenClip,
    storage: function () { v15OpenLayer('v15Storage'); },
    keys: function () { v15OpenLayer('v15Keys'); },
    focus: v15StartFocus,
    theme: v15DynamicTheme,
    report: v15ExportReport,
    state: V15
  };
}
v15Boot();

/* ============================================================
   v16.0 引擎：邮件重写、日历、待办、个性化中心
   ============================================================ */
var V16_PRESETS = {
  p1: { wall: 2, accent: '#c2410c', mode: 'light' },
  p2: { wall: 3, accent: '#0067c0', mode: 'light' },
  p3: { wall: 4, accent: '#0f7b3f', mode: 'light' },
  p4: { wall: 6, accent: '#6d3fe0', mode: 'dark' }
};
var V16_ACCENTS = ['#0067c0', '#0f7b3f', '#c2410c', '#c0266b', '#6d3fe0', '#00707f', '#8a5a00', '#44546a'];
var V16_DEFAULT = { preset: '', accent: '#0067c0', wall: 1, mode: 'light', align: 'center', icon: 44, labels: true, transparent: true, compact: false };
var V16 = { prefs: null, mail: null, cal: null, todo: null };

function v16Esc(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function v16Pad(n) { return (n < 10 ? '0' : '') + n; }
function v16YMD(d) { return d.getFullYear() + '-' + v16Pad(d.getMonth() + 1) + '-' + v16Pad(d.getDate()); }
function v16NowHM() { var d = new Date(); return v16Pad(d.getHours()) + ':' + v16Pad(d.getMinutes()); }
function v16Locale() { return (window.__i18n && window.__i18n.current) || 'zh-CN'; }

/* ================= 个性化 ================= */
function v16ApplyPrefs(p, silent) {
  V16.prefs = p;
  if (state.theme) {
    state.theme.wall = p.wall;
    state.theme.accent = p.accent;
    state.theme.mode = p.mode;
  }
  if (typeof applyTheme === 'function') applyTheme();
  document.body.dataset.v16Align = p.align;
  document.body.classList.toggle('v16-compact', !!p.compact);
  document.body.classList.toggle('v16-opaque', !p.transparent);
  document.body.classList.toggle('v16-nolabel', !p.labels);
  document.documentElement.style.setProperty('--v16-icon', p.icon + 'px');
  try { localStorage.setItem('win11_v16_prefs', JSON.stringify(p)); } catch (e) { /* ignore */ }
  if (!silent) toast(_t('ps_applied'));
}
function v16LoadPrefs() {
  var p = Object.assign({}, V16_DEFAULT);
  try {
    var raw = localStorage.getItem('win11_v16_prefs');
    if (raw) p = Object.assign(p, JSON.parse(raw) || {});
  } catch (e) { /* ignore */ }
  V16.prefs = p;
  v16ApplyPrefs(p, true);
}
function v16RenderPersonalize(body) {
  var p = V16.prefs || Object.assign({}, V16_DEFAULT);
  var walls = [1, 2, 3, 4, 5, 6, 7];
  body.innerHTML =
    '<div class="p16">' +
      '<div class="p16-left"><div class="p16-prev" id="p16Prev"></div><div class="p16-prevcap" data-i18n="ps_preview">' + _t('ps_preview') + '</div></div>' +
      '<div class="p16-right" id="p16Ctrl"></div>' +
    '</div>';
  var ctrl = body.querySelector('#p16Ctrl');
  ctrl.innerHTML =
    '<div class="p16-sec"><b>' + _t('ps_preset') + '</b><div class="p16-presets" id="p16Presets">' +
      ['p1', 'p2', 'p3', 'p4'].map(function (k) {
        return '<button class="p16-preset" data-preset="' + k + '"><i class="p16-pv p16-pv--' + k + '"></i><span>' + _t('ps_' + k) + '</span></button>';
      }).join('') + '</div></div>' +
    '<div class="p16-sec"><b>' + _t('ps_accent') + '</b><div class="p16-row" id="p16Accents">' +
      V16_ACCENTS.map(function (c) {
        return '<button class="p16-dot" data-accent="' + c + '" style="background:' + c + '"></button>';
      }).join('') +
      '<label class="p16-custom"><input type="color" id="p16Color" value="' + p.accent + '"><span>' + _t('ps_custom') + '</span></label>' +
    '</div></div>' +
    '<div class="p16-sec"><b>' + _t('ps_wall') + '</b><div class="p16-walls" id="p16Walls">' +
      walls.map(function (w) {
        return '<button class="p16-wall" data-wall="' + w + '" data-w="' + w + '"></button>';
      }).join('') + '</div></div>' +
    '<div class="p16-sec"><b>' + _t('ps_align') + '</b><div class="p16-seg" id="p16Align">' +
      '<button data-align="center">' + _t('ps_center') + '</button><button data-align="left">' + _t('ps_left') + '</button></div></div>' +
    '<div class="p16-sec"><b>' + _t('ps_iconsize') + '</b><div class="p16-seg" id="p16Icon">' +
      '<button data-icon="34">' + _t('ps_small') + '</button><button data-icon="44">' + _t('ps_medium') + '</button><button data-icon="56">' + _t('ps_large') + '</button></div></div>' +
    '<div class="p16-sec"><b>' + _t('ps_labels') + '</b><div class="p16-seg" id="p16Labels">' +
      '<button data-labels="1">' + _t('ps_show') + '</button><button data-labels="0">' + _t('ps_hide') + '</button></div></div>' +
    '<div class="p16-sec"><b>' + _t('ps_transparency') + '</b><div class="p16-seg" id="p16Trans">' +
      '<button data-trans="1">' + _t('ps_on') + '</button><button data-trans="0">' + _t('ps_off') + '</button></div></div>' +
    '<div class="p16-sec"><b>' + _t('ps_density') + '</b><div class="p16-seg" id="p16Density">' +
      '<button data-compact="0">' + _t('ps_comfort') + '</button><button data-compact="1">' + _t('ps_compact') + '</button></div></div>' +
    '<div class="p16-foot"><button class="p16-reset" id="p16Reset">' + _t('ps_reset') + '</button></div>';

  function paintPreview() {
    var box = body.querySelector('#p16Prev');
    if (!box) return;
    box.setAttribute('data-w', p.wall);
    box.innerHTML =
      '<div class="p16-pv-icons"><span><i style="background:' + p.accent + '"></i>' + (p.labels ? '<em>PC</em>' : '') + '</span>' +
      '<span><i style="background:#c2410c"></i>' + (p.labels ? '<em>Files</em>' : '') + '</span>' +
      '<span><i style="background:#0f7b3f"></i>' + (p.labels ? '<em>Store</em>' : '') + '</span></div>' +
      '<div class="p16-pv-bar' + (p.align === 'left' ? ' left' : '') + '"><span></span><span></span><span></span><span></span></div>';
  }
  function sync() {
    ctrl.querySelectorAll('[data-preset]').forEach(function (b) { b.classList.toggle('on', b.dataset.preset === p.preset); });
    ctrl.querySelectorAll('[data-accent]').forEach(function (b) { b.classList.toggle('on', b.dataset.accent.toLowerCase() === p.accent.toLowerCase()); });
    ctrl.querySelectorAll('[data-wall]').forEach(function (b) { b.classList.toggle('on', Number(b.dataset.wall) === p.wall); });
    ctrl.querySelectorAll('[data-align]').forEach(function (b) { b.classList.toggle('on', b.dataset.align === p.align); });
    ctrl.querySelectorAll('[data-icon]').forEach(function (b) { b.classList.toggle('on', Number(b.dataset.icon) === p.icon); });
    ctrl.querySelectorAll('[data-labels]').forEach(function (b) { b.classList.toggle('on', String(p.labels ? 1 : 0) === b.dataset.labels); });
    ctrl.querySelectorAll('[data-trans]').forEach(function (b) { b.classList.toggle('on', String(p.transparent ? 1 : 0) === b.dataset.trans); });
    ctrl.querySelectorAll('[data-compact]').forEach(function (b) { b.classList.toggle('on', String(p.compact ? 1 : 0) === b.dataset.compact); });
    paintPreview();
  }
  function commit(patch, silent) {
    Object.assign(p, patch);
    v16ApplyPrefs(p, silent);
    sync();
  }

  ctrl.addEventListener('click', function (e) {
    var pr = e.target.closest('[data-preset]');
    if (pr) { var d = V16_PRESETS[pr.dataset.preset]; commit({ preset: pr.dataset.preset, wall: d.wall, accent: d.accent, mode: d.mode }); return; }
    var ac = e.target.closest('[data-accent]');
    if (ac) { commit({ preset: '', accent: ac.dataset.accent }); return; }
    var wl = e.target.closest('[data-wall]');
    if (wl) { commit({ preset: '', wall: Number(wl.dataset.wall) }); return; }
    var al = e.target.closest('[data-align]');
    if (al) { commit({ preset: '', align: al.dataset.align }); return; }
    var ic = e.target.closest('[data-icon]');
    if (ic) { commit({ preset: '', icon: Number(ic.dataset.icon) }); return; }
    var lb = e.target.closest('[data-labels]');
    if (lb) { commit({ preset: '', labels: lb.dataset.labels === '1' }); return; }
    var tr = e.target.closest('[data-trans]');
    if (tr) { commit({ preset: '', transparent: tr.dataset.trans === '1' }); return; }
    var cp = e.target.closest('[data-compact]');
    if (cp) { commit({ preset: '', compact: cp.dataset.compact === '1' }); return; }
    if (e.target.closest('#p16Reset')) { commit(Object.assign({}, V16_DEFAULT), true); toast(_t('ps_applied')); }
  });
  var color = ctrl.querySelector('#p16Color');
  if (color) color.addEventListener('input', function () { commit({ preset: '', accent: color.value }, true); });
  sync();
}

/* ================= 邮件 ================= */
function v16SeedMail() {
  var base = (state.v13 && state.v13.mails) || [];
  if (!base.length) return [];
  return base.map(function (m, i) {
    return {
      id: 'seed' + i, from: _t('mail_from_team'), to: _t('mail_you'),
      subject: _t('mail_subject_' + m.key), body: _t('mail_body_' + m.key),
      time: m.time || v13NowHM(), unread: i === 0, starred: false, folder: 'inbox'
    };
  });
}
function v16MailState() {
  if (!V16.mail) {
    V16.mail = { folder: 'inbox', items: v16SeedMail(), sel: null, q: '', seq: 1 };
  }
  return V16.mail;
}
function v16RenderMail(body) {
  var M = v16MailState();
  body.innerHTML =
    '<div class="m16">' +
      '<div class="m16-side">' +
        '<button class="m16-new" id="m16New"><svg viewBox="0 0 24 24"><use href="#v16-pen"/></svg><span>' + _t('mail_compose') + '</span></button>' +
        '<div id="m16Folds"></div>' +
        '<div class="m16-unread" id="m16Unread"></div>' +
      '</div>' +
      '<div class="m16-mid">' +
        '<div class="m16-search"><svg viewBox="0 0 24 24"><use href="#v16-search"/></svg><input id="m16Q" placeholder="' + _t('mail_search') + '"></div>' +
        '<div class="m16-list" id="m16List"></div>' +
      '</div>' +
      '<div class="m16-main" id="m16Main"></div>' +
    '</div>';
  var folds = body.querySelector('#m16Folds');
  var list = body.querySelector('#m16List');
  var main = body.querySelector('#m16Main');
  var qEl = body.querySelector('#m16Q');

  function unreadCount() {
    return M.items.filter(function (m) { return m.folder === 'inbox' && m.unread; }).length;
  }
  function folderItems(f) {
    var q = M.q.trim().toLowerCase();
    return M.items.filter(function (m) {
      if (f === 'starred' ? !m.starred : m.folder !== f) return false;
      if (!q) return true;
      return (m.subject + ' ' + m.from + ' ' + m.to + ' ' + m.body).toLowerCase().indexOf(q) >= 0;
    });
  }
  function renderFolds() {
    var defs = [
      { k: 'inbox', t: _t('mail_inbox'), ic: 'v16-inbox' },
      { k: 'sent', t: _t('mail_sent'), ic: 'v16-send' },
      { k: 'drafts', t: _t('mail_drafts'), ic: 'v16-draft' },
      { k: 'starred', t: _t('mail_starred'), ic: 'v16-star' }
    ];
    folds.innerHTML = defs.map(function (d) {
      var n = d.k === 'starred' ? M.items.filter(function (m) { return m.starred; }).length : M.items.filter(function (m) { return m.folder === d.k; }).length;
      return '<button class="m16-fold' + (M.folder === d.k ? ' on' : '') + '" data-fold="' + d.k + '">' +
        '<svg viewBox="0 0 24 24"><use href="#' + d.ic + '"/></svg><span>' + d.t + '</span>' +
        '<em>' + (d.k === 'inbox' && unreadCount() ? unreadCount() : n) + '</em></button>';
    }).join('');
    var u = unreadCount();
    body.querySelector('#m16Unread').textContent = u ? _t('mail_unread', { n: u }) : '';
  }
  function renderList() {
    var items = folderItems(M.folder);
    if (!items.length) { list.innerHTML = '<div class="m16-empty">' + _t('mail_empty') + '</div>'; return; }
    list.innerHTML = items.map(function (m) {
      return '<button class="m16-item' + (m.unread ? ' unread' : '') + (M.sel === m.id ? ' on' : '') + '" data-id="' + m.id + '">' +
        '<span class="m16-from">' + v16Esc(m.from) + '<i>' + v16Esc(m.time) + '</i></span>' +
        '<span class="m16-subj">' + v16Esc(m.subject) + '</span>' +
        '<span class="m16-prev">' + v16Esc(m.body).slice(0, 60) + '</span></button>';
    }).join('');
  }
  function openReader(m) {
    M.sel = m.id;
    if (m.unread) { m.unread = false; renderFolds(); }
    list.querySelectorAll('.m16-item').forEach(function (b) { b.classList.toggle('on', b.dataset.id === m.id); });
    main.innerHTML =
      '<div class="m16-read"><div class="m16-rhd">' +
        '<h3>' + v16Esc(m.subject) + '</h3>' +
        '<div class="m16-meta">' + v16Esc(m.from) + ' · ' + v16Esc(m.time) + (m.to ? ' · → ' + v16Esc(m.to) : '') + '</div>' +
      '</div><div class="m16-body">' + v16Esc(m.body) + '</div>' +
      '<div class="m16-acts">' +
        '<button data-act="star">' + _t(m.starred ? 'mail_unstar' : 'mail_star') + '</button>' +
        '<button data-act="reply">' + _t('mail_compose') + '</button>' +
        '<button data-act="del">' + _t('mail_delete') + '</button>' +
      '</div></div>';
    main.querySelector('[data-act="star"]').addEventListener('click', function () {
      m.starred = !m.starred; renderFolds(); renderList(); openReader(m);
    });
    main.querySelector('[data-act="del"]').addEventListener('click', function () {
      M.items = M.items.filter(function (x) { return x.id !== m.id; });
      M.sel = null; renderFolds(); renderList();
      main.innerHTML = '<div class="m16-empty">' + _t('mail_empty') + '</div>';
    });
    main.querySelector('[data-act="reply"]').addEventListener('click', function () {
      compose({ to: m.from, subject: _t('mail_reply_subject', { s: m.subject }) });
    });
  }
  function compose(pre) {
    pre = pre || {};
    var contacts = ['team@contoso.com', 'friend@outlook.com', 'support@windows.com'];
    main.innerHTML =
      '<div class="m16-form">' +
        '<div class="m16-fh"><b>' + _t('mail_compose') + '</b><button class="m16-x" id="m16Cancel">×</button></div>' +
        '<label>' + _t('mail_to') + '<input class="inp" id="m16To" value="' + v16Esc(pre.to || '') + '"></label>' +
        '<div class="m16-chips">' + _t('mail_contacts') + ':' + contacts.map(function (c) {
          return '<button type="button" data-contact="' + c + '">' + c.split('@')[0] + '</button>';
        }).join('') + '</div>' +
        '<label>' + _t('mail_subject') + '<input class="inp" id="m16Sub" value="' + v16Esc(pre.subject || '') + '"></label>' +
        '<label class="grow">' + _t('mail_body') + '<textarea class="inp" id="m16Body" rows="7">' + v16Esc(pre.body || '') + '</textarea></label>' +
        '<div class="m16-err" id="m16Err"></div>' +
        '<div class="m16-fa">' +
          '<button class="btn" id="m16Draft">' + _t('mail_draft') + '</button>' +
          '<button class="btn primary" id="m16Send">' + _t('mail_send') + '</button>' +
        '</div>' +
      '</div>';
    var to = main.querySelector('#m16To');
    var sub = main.querySelector('#m16Sub');
    var txt = main.querySelector('#m16Body');
    var err = main.querySelector('#m16Err');
    main.querySelectorAll('[data-contact]').forEach(function (b) {
      b.addEventListener('click', function () { to.value = b.dataset.contact; to.focus(); });
    });
    main.querySelector('#m16Cancel').addEventListener('click', function () {
      main.innerHTML = '<div class="m16-empty">' + _t('mail_empty') + '</div>';
    });
    main.querySelector('#m16Draft').addEventListener('click', function () {
      M.items.push({
        id: 'd' + (M.seq++), from: _t('mail_you'), to: to.value.trim(),
        subject: sub.value.trim() || '—', body: txt.value, time: v16NowHM(),
        unread: false, starred: false, folder: 'drafts'
      });
      M.folder = 'drafts';
      toast(_t('mail_draft_saved'));
      renderFolds(); renderList();
      main.innerHTML = '<div class="m16-empty">' + _t('mail_draft_saved') + '</div>';
    });
    main.querySelector('#m16Send').addEventListener('click', function () {
      var addr = to.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
        err.textContent = _t('mail_err_to');
        to.focus();
        return;
      }
      err.textContent = '';
      var btn = main.querySelector('#m16Send');
      btn.disabled = true;
      btn.textContent = _t('mail_sending');
      var subject = sub.value.trim() || '—';
      var payload = {
        id: 's' + (M.seq++), from: _t('mail_you'), to: addr, subject: subject,
        body: txt.value, time: v16NowHM(), unread: false, starred: false, folder: 'sent'
      };
      toast(_t('mail_sent_to', { to: addr }));
      v8Log('Mail sent: ' + subject);
      setTimeout(function () {
        M.items.push(payload);
        renderFolds();
        if (list.isConnected) { M.folder = 'sent'; renderFolds(); renderList(); }
        if (!main.isConnected) return;
        main.innerHTML = '<div class="m16-done"><b>' + _t('mail_sent_ok') + '</b><span>' + v16Esc(subject) + '</span><em>' + v16Esc(addr) + '</em></div>';
        /* 模拟对方自动回复 */
        setTimeout(function () {
          if (!list.isConnected) return;
          M.items.unshift({
            id: 'r' + (M.seq++), from: 'Contoso Support', to: _t('mail_you'),
            subject: _t('mail_reply_subject', { s: subject }), body: _t('mail_reply_body'),
            time: v16NowHM(), unread: true, starred: false, folder: 'inbox'
          });
          renderFolds(); renderList();
          if (M.folder === 'inbox') toast(_t('mail_unread', { n: 1 }));
        }, 2600);
      }, 900);
    });
  }

  folds.addEventListener('click', function (e) {
    var f = e.target.closest('[data-fold]');
    if (!f) return;
    M.folder = f.dataset.fold;
    M.sel = null;
    renderFolds(); renderList();
    main.innerHTML = '<div class="m16-empty">' + _t('mail_empty') + '</div>';
  });
  list.addEventListener('click', function (e) {
    var it = e.target.closest('[data-id]');
    if (!it) return;
    var m = M.items.filter(function (x) { return x.id === it.dataset.id; })[0];
    if (m) openReader(m);
  });
  qEl.addEventListener('input', function () { M.q = qEl.value; renderList(); });
  body.querySelector('#m16New').addEventListener('click', function () { compose({}); });

  renderFolds(); renderList();
  var first = M.items.filter(function (m) { return m.folder === 'inbox'; })[0];
  if (first) openReader(first);
  else main.innerHTML = '<div class="m16-empty">' + _t('mail_empty') + '</div>';
}

/* ================= 日历 ================= */
function v16CalState() {
  if (!V16.cal) {
    var t = new Date();
    V16.cal = { ym: new Date(t.getFullYear(), t.getMonth(), 1), sel: v16YMD(t), events: {}, seq: 1 };
  }
  return V16.cal;
}
function v16RenderCalendar(body) {
  var C = v16CalState();
  var loc = v16Locale();
  body.innerHTML = '<div class="c16"><div class="c16-left">' +
    '<div class="c16-hd"><b id="c16Title"></b><div class="c16-nav">' +
      '<button id="c16Prev">‹</button><button id="c16Today" class="mid">' + _t('cal_today') + '</button><button id="c16Next">›</button>' +
    '</div></div>' +
    '<div class="c16-week" id="c16Week"></div><div class="c16-grid" id="c16Grid"></div></div>' +
    '<div class="c16-side" id="c16Side"></div></div>';
  var title = body.querySelector('#c16Title');
  var week = body.querySelector('#c16Week');
  var grid = body.querySelector('#c16Grid');
  var side = body.querySelector('#c16Side');
  week.innerHTML = _t('cal_week').split(',').map(function (w) { return '<span>' + w + '</span>'; }).join('');

  function renderGrid() {
    title.textContent = C.ym.toLocaleDateString(loc, { year: 'numeric', month: 'long' });
    var y = C.ym.getFullYear(), m = C.ym.getMonth();
    var first = new Date(y, m, 1);
    var start = (first.getDay() + 6) % 7;
    var daysIn = new Date(y, m + 1, 0).getDate();
    var prevDays = new Date(y, m, 0).getDate();
    var today = v16YMD(new Date());
    var html = '';
    for (var i = 0; i < 42; i++) {
      var dayNum, cellDate, other = false;
      if (i < start) { dayNum = prevDays - start + i + 1; cellDate = v16YMD(new Date(y, m - 1, dayNum)); other = true; }
      else if (i >= start + daysIn) { dayNum = i - start - daysIn + 1; cellDate = v16YMD(new Date(y, m + 1, dayNum)); other = true; }
      else { dayNum = i - start + 1; cellDate = v16YMD(new Date(y, m, dayNum)); }
      var evs = C.events[cellDate] || [];
      var cls = 'c16-day' + (other ? ' other' : '') + (cellDate === today ? ' today' : '') + (cellDate === C.sel ? ' sel' : '');
      html += '<button class="' + cls + '" data-date="' + cellDate + '"><b>' + dayNum + '</b><span class="c16-dots">' +
        evs.slice(0, 3).map(function () { return '<i></i>'; }).join('') + '</span></button>';
    }
    grid.innerHTML = html;
  }
  function renderSide() {
    var d = new Date(C.sel + 'T00:00:00');
    var evs = C.events[C.sel] || [];
    side.innerHTML = '<div class="c16-shd"><b>' + d.toLocaleDateString(loc, { month: 'long', day: 'numeric', weekday: 'long' }) + '</b><span>' + _t('cal_events') + '</span></div>' +
      '<div class="c16-evs">' + (evs.length ? evs.map(function (e, i) {
        return '<div class="c16-ev"><i></i><span>' + v16Esc(e) + '</span><button data-del="' + i + '">×</button></div>';
      }).join('') : '<div class="c16-none">' + _t('cal_no_events') + '</div>') + '</div>' +
      '<div class="c16-add"><input id="c16Inp" placeholder="' + _t('cal_event_ph') + '"><button id="c16Add">' + _t('cal_add') + '</button></div>';
    var inp = side.querySelector('#c16Inp');
    function add() {
      var v = inp.value.trim();
      if (!v) return;
      (C.events[C.sel] = C.events[C.sel] || []).push(v);
      renderGrid(); renderSide();
    }
    side.querySelector('#c16Add').addEventListener('click', add);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    side.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        C.events[C.sel].splice(Number(b.dataset.del), 1);
        renderGrid(); renderSide();
      });
    });
  }
  grid.addEventListener('click', function (e) {
    var b = e.target.closest('[data-date]');
    if (!b) return;
    C.sel = b.dataset.date;
    var d = new Date(C.sel + 'T00:00:00');
    C.ym = new Date(d.getFullYear(), d.getMonth(), 1);
    renderGrid(); renderSide();
  });
  body.querySelector('#c16Prev').addEventListener('click', function () {
    C.ym = new Date(C.ym.getFullYear(), C.ym.getMonth() - 1, 1); renderGrid();
  });
  body.querySelector('#c16Next').addEventListener('click', function () {
    C.ym = new Date(C.ym.getFullYear(), C.ym.getMonth() + 1, 1); renderGrid();
  });
  body.querySelector('#c16Today').addEventListener('click', function () {
    var t = new Date();
    C.ym = new Date(t.getFullYear(), t.getMonth(), 1);
    C.sel = v16YMD(t);
    renderGrid(); renderSide();
  });
  renderGrid(); renderSide();
}

/* ================= 待办 ================= */
function v16TodoState() {
  if (!V16.todo) {
    V16.todo = { items: [], filter: 'all', seq: 1 };
  }
  return V16.todo;
}
function v16RenderTodo(body) {
  var T = v16TodoState();
  body.innerHTML = '<div class="t16">' +
    '<div class="t16-hd"><h3>' + _t('app_todo') + '</h3><span id="t16Left"></span></div>' +
    '<div class="t16-add"><input id="t16Inp" placeholder="' + _t('todo_ph') + '"><button id="t16Add">' + _t('todo_add') + '</button></div>' +
    '<div class="t16-tabs" id="t16Tabs">' +
      '<button data-f="all">' + _t('todo_all') + '</button><button data-f="active">' + _t('todo_active') + '</button><button data-f="done">' + _t('todo_done') + '</button>' +
    '</div>' +
    '<div class="t16-list" id="t16List"></div>' +
    '<div class="t16-ft"><button id="t16Clear">' + _t('todo_clear') + '</button></div></div>';
  var list = body.querySelector('#t16List');
  var inp = body.querySelector('#t16Inp');
  function render() {
    body.querySelectorAll('[data-f]').forEach(function (b) { b.classList.toggle('on', b.dataset.f === T.filter); });
    var items = T.items.filter(function (x) {
      return T.filter === 'all' || (T.filter === 'active' ? !x.done : x.done);
    });
    list.innerHTML = items.length ? items.map(function (x) {
      return '<div class="t16-row' + (x.done ? ' done' : '') + '">' +
        '<button class="t16-check" data-tgl="' + x.id + '">' + (x.done ? '✓' : '') + '</button>' +
        '<span>' + v16Esc(x.text) + '</span>' +
        '<button class="t16-del" data-tdel="' + x.id + '">×</button></div>';
    }).join('') : '<div class="t16-empty">' + _t('todo_empty') + '</div>';
    var left = T.items.filter(function (x) { return !x.done; }).length;
    body.querySelector('#t16Left').textContent = _t('todo_left', { n: left });
  }
  function add() {
    var v = inp.value.trim();
    if (!v) return;
    T.items.unshift({ id: T.seq++, text: v, done: false });
    inp.value = '';
    render();
  }
  body.querySelector('#t16Add').addEventListener('click', add);
  inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
  body.querySelector('#t16Tabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-f]'); if (!b) return;
    T.filter = b.dataset.f; render();
  });
  list.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tgl]');
    if (t) {
      var it = T.items.filter(function (x) { return x.id === Number(t.dataset.tgl); })[0];
      if (it) { it.done = !it.done; render(); }
      return;
    }
    var d = e.target.closest('[data-tdel]');
    if (d) { T.items = T.items.filter(function (x) { return x.id !== Number(d.dataset.tdel); }); render(); }
  });
  body.querySelector('#t16Clear').addEventListener('click', function () {
    T.items = T.items.filter(function (x) { return !x.done; }); render();
  });
  render();
}

/* ================= 注册 ================= */
var v16RenderContentOld = AppWindows._renderContent;
AppWindows._renderContent = function (win, type, opts) {
  var body = win.querySelector('.win-body');
  if (type === 'calendar') { v16RenderCalendar(body); return; }
  if (type === 'todo') { v16RenderTodo(body); return; }
  if (type === 'personalize') { v16RenderPersonalize(body); return; }
  return v16RenderContentOld.apply(this, arguments);
};
var v16DefaultTitleOld = AppWindows._defaultTitle;
AppWindows._defaultTitle = function (type) {
  if (type === 'calendar') return _t('app_calendar');
  if (type === 'todo') return _t('app_todo');
  if (type === 'personalize') return _t('app_personalize');
  return v16DefaultTitleOld.call(this, type);
};
var v16DefaultIconOld = AppWindows._defaultIcon;
AppWindows._defaultIcon = function (type) {
  if (type === 'calendar') return '<svg viewBox="0 0 24 24"><use href="#v16-calendar"/></svg>';
  if (type === 'todo') return '<svg viewBox="0 0 24 24"><use href="#v16-todo"/></svg>';
  if (type === 'personalize') return '<svg viewBox="0 0 24 24"><use href="#v16-palette"/></svg>';
  return v16DefaultIconOld.call(this, type);
};
v13RenderMail = function (body) { v16RenderMail(body); };

v16LoadPrefs();

window.__v16 = {
  state: V16,
  prefs: function () { return V16.prefs; },
  apply: function (patch) { v16ApplyPrefs(Object.assign({}, V16.prefs, patch), true); },
  open: function (type) { return AppWindows.open(type); },
  mail: function () { return v16MailState(); },
  calendar: function () { return v16CalState(); },
  todo: function () { return v16TodoState(); }
};

/* ============================================================
   v17.0 引擎：Copilot / 开始推荐 / 右键菜单 2.0 / 贴靠智能填充
              任务视图 2.0 / 托盘隐藏图标 / OEM 启动画面
   运行于主 IIFE 内（插入在 v16.js 之后、boot 之前）。
   ============================================================ */
var V17 = { menusBuilt: false, cpGreeted: false, ctxTarget: null };
state.v17 = state.v17 || { recentApps: [], recentFiles: [] };

function v17T(k, ctx) { return _t(k, ctx); }
function v17Esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function v17TimeAgo(ts) {
  var s = Math.floor((Date.now() - (ts || Date.now())) / 1000);
  if (s < 0) s = 0;
  if (s < 60) return v17T('rec_just_now');
  var m = Math.floor(s / 60);
  if (m < 60) return v17T('rec_min_ago', { n: m });
  return v17T('rec_hrs_ago', { n: Math.floor(m / 60) });
}

/* ---------- 最近文件/应用追踪 ---------- */
function v17SeedRecent() {
  var list = state.v17.recentFiles;
  if (!list.length) {
    list.push({ name: '欢迎使用 Windows 11.txt', time: Date.now() - 60000 });
    list.push({ name: '安装报告.md', time: Date.now() - 120000 });
  }
  Object.keys(state.tempFiles || {}).forEach(function (n) {
    if (n === 'settings.json') return;
    if (!list.some(function (x) { return x.name === n; })) list.push({ name: n, time: Date.now() - 180000 });
  });
}
function v17TrackFile(name) {
  if (!name || name === 'settings.json') return;
  var list = state.v17.recentFiles;
  list = list.filter(function (x) { return x.name !== name; });
  list.unshift({ name: name, time: Date.now() });
  state.v17.recentFiles = list.slice(0, 8);
}
function v17TrackApp(type) {
  if (!type || type === 'setup' || type === 'copilot') return;
  var list = state.v17.recentApps.filter(function (x) { return x !== type; });
  list.unshift(type);
  state.v17.recentApps = list.slice(0, 6);
}
var _v17fsSave = fsSave;
fsSave = function (name, content, cb) { v17TrackFile(name); return _v17fsSave.apply(this, arguments); };
var _v17AppOpen = AppWindows.open;
AppWindows.open = function (type, opts) {
  var r = _v17AppOpen.apply(this, arguments);
  if (type) v17TrackApp(type);
  return r;
};
var _v17OpenAppType = openAppType;
openAppType = function (type) {
  if (type === 'copilot') { v17OpenCopilot(); return null; }
  return _v17OpenAppType.apply(this, arguments);
};

/* ============================================================
   1. Copilot
   ============================================================ */
function v17ScrollChat() { var c = $('#cpChat'); if (c) c.scrollTop = c.scrollHeight; }
function v17Bubble(who, text) {
  var d = document.createElement('div');
  d.className = 'cp-msg ' + who;
  if (who === 'ai') {
    d.innerHTML = '<div class="who"><svg viewBox="0 0 32 32"><use href="#v17-copilot"/></svg>Copilot</div><div class="txt"></div>';
    d.querySelector('.txt').textContent = text;
  } else {
    d.textContent = text;
  }
  return d;
}
// v24.0：打字机滚动合并到 rAF，避免每 16ms 读 scrollHeight 触发强制同步布局
function v17Typewrite(el, full, done) {
  var i = 0, scrollQueued = false;
  el.textContent = '';
  var timer = setInterval(function () {
    if (!document.body.contains(el)) { clearInterval(timer); if (done) done(); return; }
    i += 2;
    el.textContent = full.slice(0, i);
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(function () { scrollQueued = false; v17ScrollChat(); });
    }
    if (i >= full.length) { clearInterval(timer); if (done) done(); }
  }, 16);
}
function v17PushUser(text) {
  var c = $('#cpChat'); if (!c) return;
  c.appendChild(v17Bubble('user', text));
  v17ScrollChat();
}
function v17PushAi(text) {
  var c = $('#cpChat'); if (!c) return;
  var bubble = v17Bubble('ai', '');
  c.appendChild(bubble);
  v17ScrollChat();
  v17Typewrite(bubble.querySelector('.txt'), text);
}
function v17AppCatalog() {
  return $$('#startMenu .sm-app').map(function (a) {
    var labelEl = a.querySelector('[data-i18n]');
    var label = (labelEl ? labelEl.textContent : a.textContent).trim();
    return { type: a.dataset.open, label: label };
  }).filter(function (x) { return x.type && x.label; });
}
function v17CopilotReply(raw) {
  var t = (raw || '').toLowerCase();
  if (/你好|您好|hello|hi|嗨/.test(t) && !/天气|邮件|打开/.test(t)) return v17T('cp_hello');
  if (/帮助|help|能做什么|可以.*什么|会什么/.test(t)) return v17T('cp_help');
  if (/深色|dark|夜间|暗黑/.test(t)) {
    state.theme.mode = 'dark'; applyTheme(); savePrefs(); return v17T('cp_dark_on');
  }
  if (/浅色|light|白天|明亮/.test(t)) {
    state.theme.mode = 'light'; applyTheme(); savePrefs(); return v17T('cp_light_on');
  }
  if (/天气|weather|气温|多少度/.test(t)) return v17T('cp_weather_reply');
  if (/通知|notif|清除|clear|清理/.test(t)) {
    $$('#notifCenter .nc-notif').forEach(function (n) { n.remove(); });
    if (typeof v15SyncNcEmpty === 'function') v15SyncNcEmpty();
    return v17T('cp_notif_cleared');
  }
  if (/截图|screenshot|截屏/.test(t)) {
    var flash = document.createElement('div');
    flash.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;z-index:2500;pointer-events:none;transition:opacity .15s';
    document.body.appendChild(flash);
    requestAnimationFrame(function () { flash.style.opacity = '.9'; setTimeout(function () { flash.style.opacity = '0'; setTimeout(function () { flash.remove(); }, 200); }, 90); });
    v17TrackFile('截图_' + new Date().getTime() + '.png');
    return v17T('cp_screenshot');
  }
  if (/邮件|mail|写信|邮/.test(t)) {
    AppWindows.open('mail');
    return v17T('cp_mail_done');
  }
  var cat = v17AppCatalog();
  var found = null;
  cat.forEach(function (a) { if (!found && raw.indexOf(a.label) >= 0) found = a; });
  if (found && (/打开|开启|启动|open|launch|帮我|我要|去|运行/.test(raw) || raw.trim() === found.label)) {
    openAppType(found.type);
    return v17T('cp_opened', { name: found.label });
  }
  return v17T('cp_help');
}
var v17CpBusy = false;
function v17Send(text) {
  text = (text || '').trim();
  if (!text || v17CpBusy) return;
  var input = $('#cpInput'); if (input) input.value = '';
  v17PushUser(text);
  v17CpBusy = true;
  var sendBtn = $('#cpSend'); if (sendBtn) sendBtn.disabled = true;
  var c = $('#cpChat');
  var think = document.createElement('div'); think.className = 'cp-msg ai';
  think.innerHTML = '<div class="who"><svg viewBox="0 0 32 32"><use href="#v17-copilot"/></svg>Copilot</div><div class="cp-thinking"><i></i><i></i><i></i></div>';
  if (c) c.appendChild(think);
  v17ScrollChat();
  setTimeout(function () {
    if (think.parentNode) think.remove();
    var reply = v17CopilotReply(text);
    v17PushAi(reply);
    v17CpBusy = false;
    if (sendBtn) sendBtn.disabled = false;
    var inp = $('#cpInput'); if (inp) { try { inp.focus(); } catch (e) {} }
  }, 650);
}
function v17OpenCopilot() {
  var p = $('#copilotPanel'); if (!p) return;
  p.hidden = false;
  later(function () { p.classList.add('open'); }, 10);
  if (!V17.cpGreeted) { V17.cpGreeted = true; v17PushAi(v17T('cp_hello')); }
  later(function () { var i = $('#cpInput'); if (i) { try { i.focus(); } catch (e) {} } }, 280);
}
function v17CloseCopilot() {
  var p = $('#copilotPanel'); if (!p) return;
  p.classList.remove('open');
  setTimeout(function () { if (!p.classList.contains('open')) p.hidden = true; }, 320);
}
function v17ToggleCopilot() {
  var p = $('#copilotPanel');
  if (p && p.classList.contains('open')) v17CloseCopilot(); else v17OpenCopilot();
}

/* ============================================================
   2. 开始菜单推荐（动态）
   ============================================================ */
function v17FileIcon(name) {
  var ext = (name.split('.').pop() || '').toLowerCase();
  if (/png|jpg|jpeg|gif|bmp|webp/.test(ext)) return '<svg viewBox="0 0 24 24"><use href="#v14-photos"/></svg>';
  if (/md|txt|log|json/.test(ext)) return '<svg viewBox="0 0 24 24"><use href="#v14-notepad"/></svg>';
  return '<svg viewBox="0 0 24 24"><use href="#v17-doc"/></svg>';
}
function v17RenderStartRecent() {
  v17SeedRecent();
  var added = $('#smRecentAdded');
  if (added) {
    added.innerHTML = '<div class="sm-rec-item" data-open="copilot"><span class="ic"><svg viewBox="0 0 32 32"><use href="#v17-copilot"/></svg></span>' +
      '<div class="meta"><b>Copilot</b><span>' + v17Esc(v17T('rec_added')) + '</span></div></div>';
  }
  var host = $('#smRecent'); if (!host) return;
  var files = state.v17.recentFiles.slice(0, 4);
  if (!files.length) { host.innerHTML = ''; return; }
  host.innerHTML = files.map(function (f) {
    return '<div class="sm-rec-item" data-file="' + v17Esc(f.name) + '"><span class="ic">' + v17FileIcon(f.name) + '</span>' +
      '<div class="meta"><b>' + v17Esc(f.name) + '</b><span>' + v17Esc(v17TimeAgo(f.time)) + '</span></div></div>';
  }).join('');
}

/* ============================================================
   3. 右键菜单 2.0（含子菜单）+ 图标右键菜单
   ============================================================ */
function v17CtxSub(labelKey, items) {
  var sub = items.map(function (it) {
    if (it[0] === '__sep__') return '<div class="ctx-sep"></div>';
    return '<button data-ctx="' + it[1] + '">' + v17T(it[0]) + '</button>';
  }).join('');
  return '<div class="ctx-item"><button type="button"><span>' + v17T(labelKey) + '</span>' +
    '<span class="arr"><svg viewBox="0 0 24 24"><use href="#v17-chevron-right"/></svg></span></button>' +
    '<div class="ctx-sub">' + sub + '</div></div>';
}
function v17BuildMenus() {
  var cm = $('#ctxMenu');
  if (cm) {
    cm.innerHTML =
      v17CtxSub('ctx_view', [['ctx_view_large', 'view-lg'], ['ctx_view_medium', 'view-md'], ['ctx_view_small', 'view-sm'], ['__sep__'], ['ctx_view_auto', 'view-auto'], ['ctx_view_align', 'view-align']]) +
      v17CtxSub('ctx_sort', [['ctx_sort_name', 'sort-name'], ['ctx_sort_size', 'sort-size'], ['ctx_sort_type', 'sort-type'], ['ctx_sort_date', 'sort-date']]) +
      v17CtxSub('ctx_new', [['ctx_new_folder', 'new-folder'], ['ctx_new_doc', 'new-doc'], ['ctx_new_shortcut', 'new-shortcut']]) +
      '<div class="ctx-sep"></div>' +
      '<button data-ctx="refresh">' + v17T('ctx_refresh') + '</button>' +
      '<div class="ctx-sep"></div>' +
      '<button data-ctx="personalize">' + v17T('ctx_personalize') + '</button>' +
      '<button data-ctx="display">' + v17T('ctx_display') + '</button>' +
      '<button data-ctx="terminal">' + v17T('ctx_terminal') + '</button>';
  }
  var im = $('#ctxIconMenu');
  if (im) {
    im.innerHTML =
      '<button data-ictx="open">' + v17T('ctx_open') + '</button>' +
      '<button data-ictx="pin">' + v17T('ctx_pin_start') + '</button>' +
      '<div class="ctx-sep"></div>' +
      '<button data-ictx="rename">' + v17T('ctx_rename') + '</button>' +
      '<button data-ictx="delete">' + v17T('ctx_delete') + '</button>' +
      '<div class="ctx-sep"></div>' +
      '<button data-ictx="props">' + v17T('ctx_props') + '</button>';
  }
  V17.menusBuilt = true;
}
function v17SortDesktopIcons(by) {
  var host = $('#deskIcons'); if (!host) return;
  var icons = Array.prototype.slice.call(host.querySelectorAll('.dicon'));
  icons.sort(function (a, b) {
    var na = (a.querySelector('span:last-child') || {}).textContent || '';
    var nb = (b.querySelector('span:last-child') || {}).textContent || '';
    if (by === 'size' || by === 'type' || by === 'date') return na.localeCompare(nb);
    return na.localeCompare(nb);
  });
  icons.forEach(function (ic) { host.appendChild(ic); });
}
function v17CreateDesktopDoc() {
  state.folderSeq = (state.folderSeq || 0) + 1;
  var name = v17T('ctx_new_doc') + (state.folderSeq > 1 ? ' (' + state.folderSeq + ')' : '') + '.txt';
  var el = document.createElement('div');
  el.className = 'dicon';
  el.innerHTML = '<span class="i14 i14--xl t-violet"><svg viewBox="0 0 24 24"><use href="#v14-notepad"/></svg></span><span></span>';
  el.querySelector('span:last-child').textContent = name;
  el.addEventListener('dblclick', function () {
    AppWindows.open('notepad', { multi: true, file: name, content: '' });
  });
  var icons = $('#deskIcons'); if (icons) icons.appendChild(el);
  v17TrackFile(name);
  toast(v17T('toast_folder_created', { name: name }));
}

/* ============================================================
   4. 贴靠智能填充
   ============================================================ */
var V17_SNAP_COMPLEMENT = { left: 'right', right: 'left', tl: 'right', bl: 'right', tr: 'left', br: 'left' };
var _v17Snap = AppWindows.snap;
AppWindows.snap = function (id, mode) {
  var r = _v17Snap.apply(this, arguments);
  v17MaybeShowSnapFill(id, mode);
  return r;
};
function v17MaybeShowSnapFill(id, mode) {
  var picker = $('#snapFill'), list = $('#snapFillList'), empty = $('#snapFillEmpty');
  if (!picker) return;
  var complement = V17_SNAP_COMPLEMENT[mode];
  var others = [];
  Object.keys(state.openWindows).forEach(function (wid) {
    if (wid === String(id)) return;
    var w = state.openWindows[wid];
    if (String(w.dataset.desk || 1) !== String(state.currentDesk)) return;
    others.push({ id: wid, win: w });
  });
  if (!complement || !others.length) {
    picker.classList.remove('open'); picker.hidden = true; return;
  }
  list.innerHTML = others.map(function (o) {
    var w = o.win;
    var title = (w.querySelector('.win-title') || {}).textContent || AppWindows._defaultTitle(w.dataset.type);
    return '<div class="sf-card" data-sfid="' + o.id + '"><span class="sf-ic">' + AppWindows._defaultIcon(w.dataset.type) + '</span><span class="sf-nm">' + v17Esc(title) + '</span></div>';
  }).join('');
  if (empty) empty.hidden = true;
  picker.hidden = false;
  picker.classList.add('open');
  V17._snapComplement = complement;
}
function v17CloseSnapFill() {
  var p = $('#snapFill'); if (p) { p.classList.remove('open'); setTimeout(function () { if (!p.classList.contains('open')) p.hidden = true; }, 200); }
}

/* ============================================================
   5. 任务视图 2.0（桌面壁纸缩略图 + 重命名 + 每桌面壁纸）
   ============================================================ */
function v17RenderTaskView() {
  var tvDesks = $('#tvDesks'), tvWins = $('#tvWins');
  if (!tvDesks || !tvWins) return;
  state.desktops.forEach(function (d) { if (d.wall == null) d.wall = state.theme.wall || 1; });
  tvDesks.innerHTML = state.desktops.map(function (d, i) {
    var nm = d.name || v17T('tv_desk', { n: i + 1 });
    return '<div class="tv-desk' + (d.id === state.currentDesk ? ' active' : '') + '" data-desk="' + d.id + '">' +
      '<div class="tv-thumb" data-wall="' + d.wall + '">' +
      '<button class="tv-wall-btn" data-wallbtn="' + d.id + '" title="' + v17T('tv_wall') + '"><svg viewBox="0 0 24 24"><use href="#v17-palette"/></svg></button>' +
      '</div>' +
      '<div class="tv-desk-name"><span data-deskname="' + d.id + '" title="' + v17T('tv_rename') + '">' + v17Esc(nm) + '</span>' +
      (state.desktops.length > 1 ? '<button class="tv-desk-close" data-closedesk="' + d.id + '" title="' + v17T('tv_close_desk') + '">×</button>' : '') +
      '</div></div>';
  }).join('');
  var html = '';
  Object.keys(state.openWindows).forEach(function (id) {
    var w = state.openWindows[id];
    if (String(w.dataset.desk || 1) !== String(state.currentDesk)) return;
    var title = (w.querySelector('.win-title') || {}).textContent || AppWindows._defaultTitle(w.dataset.type);
    html += '<div class="tv-win" data-win="' + id + '">' +
      '<button class="tw-close" data-winclose="' + id + '" title="' + v17T('win_close') + '">×</button>' +
      '<div class="tw-hd">' + AppWindows._defaultIcon(w.dataset.type) + '<span>' + v17Esc(title) + '</span></div>' +
      '<div class="tw-prev"></div></div>';
  });
  tvWins.innerHTML = html || '<div class="tv-empty">' + v17T('tv_empty') + '</div>';
}
renderTaskView = v17RenderTaskView;
var _v17SwitchDesk = switchDesktop;
switchDesktop = function (id) {
  _v17SwitchDesk(id);
  var match = state.desktops.filter(function (d) { return d.id === id; })[0];
  if (match && match.wall) { state.theme.wall = match.wall; applyTheme(); savePrefs(); }
};
var _v17CreateDesk = createDesktop;
createDesktop = function () {
  _v17CreateDesk();
  var last = state.desktops[state.desktops.length - 1];
  if (last) last.wall = state.theme.wall || 1;
  renderTaskView();
};
function v17CycleDeskWall(id) {
  var d = state.desktops.filter(function (x) { return x.id === id; })[0];
  if (!d) return;
  d.wall = ((d.wall || 1) % 7) + 1;
  if (id === state.currentDesk) { state.theme.wall = d.wall; applyTheme(); savePrefs(); }
  renderTaskView();
}
function v17RenameDesk(id, el) {
  if (!el) return;
  var input = document.createElement('input');
  input.value = el.textContent;
  input.className = '';
  el.replaceWith(input);
  try { input.focus(); input.select(); } catch (e) {}
  function commit() {
    var val = (input.value || '').trim();
    var d = state.desktops.filter(function (x) { return x.id === id; })[0];
    if (d) d.name = val;
    renderTaskView();
  }
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
    else if (e.key === 'Escape') { renderTaskView(); }
  });
  input.addEventListener('blur', commit);
}

/* ============================================================
   6. 托盘隐藏图标
   ============================================================ */
function v17OpenTrayFlyout() {
  var f = $('#trayFlyout'), ch = $('#trayChevron');
  if (!f || !ch) return;
  f.hidden = false;
  later(function () { f.classList.add('open'); }, 10);
  var r = ch.getBoundingClientRect();
  f.style.right = Math.max(8, window.innerWidth - r.right - 4) + 'px';
}
function v17CloseTrayFlyout() {
  var f = $('#trayFlyout'); if (!f) return;
  f.classList.remove('open');
  setTimeout(function () { if (!f.classList.contains('open')) f.hidden = true; }, 200);
}

/* ============================================================
   7. OEM 启动画面
   ============================================================ */
var _v17RunPower = runPower;
runPower = function (kind) {
  if (kind === 'lock' || kind === 'sleep') { _v17RunPower(kind); return; }
  var bs = $('#bootScreen'), bt = $('#bootText');
  if (!bs) { _v17RunPower(kind); return; }
  bs.hidden = false; bs.classList.add('open');
  if (bt) bt.textContent = v17T(kind === 'off' ? 'boot_shutting' : 'boot_restarting');
  setTimeout(function () {
    bs.classList.remove('open');
    setTimeout(function () { if (!bs.classList.contains('open')) bs.hidden = true; }, 420);
    if (kind === 'restart') { AppWindows.closeAll(); openLockScreen(); }
    else { _v17RunPower(kind); }
  }, kind === 'off' ? 2000 : 2200);
};

/* ============================================================
   事件接线（在 v17.js 执行时绑定；DOM 已就绪）
   ============================================================ */
function v17Init() {
  v17SeedRecent();

  /* Copilot */
  var cpBtn = $('#copilotBtn');
  if (cpBtn) cpBtn.addEventListener('click', function (e) { e.stopPropagation(); v17ToggleCopilot(); });
  var cpClose = $('#cpClose');
  if (cpClose) cpClose.addEventListener('click', function (e) { e.stopPropagation(); v17CloseCopilot(); });
  var cpSend = $('#cpSend');
  if (cpSend) cpSend.addEventListener('click', function () { v17Send($('#cpInput').value); });
  var cpInput = $('#cpInput');
  if (cpInput) cpInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); v17Send(this.value); }
  });
  var cpSug = $('#cpSug');
  if (cpSug) cpSug.addEventListener('click', function (e) {
    var chip = e.target.closest('.cp-chip'); if (!chip) return;
    v17Send(chip.textContent);
  });

  /* 开始菜单推荐：打开时渲染 + 点击文件/应用 */
  var sb = $('#startBtn');
  if (sb) sb.addEventListener('click', function () { setTimeout(v17RenderStartRecent, 50); });
  var sm = $('#startMenu');
  if (sm) sm.addEventListener('click', function (e) {
    var f = e.target.closest('[data-file]');
    if (f) {
      e.stopPropagation();
      var name = f.dataset.file;
      AppWindows.open('notepad', { multi: true, file: name, content: (state.tempFiles && state.tempFiles[name]) || '' });
      closeStart();
    }
  });

  /* 右键菜单：首次右键时构建 + 语言切换重建 */
  document.addEventListener('contextmenu', function () { if (!V17.menusBuilt) v17BuildMenus(); }, true);
  document.addEventListener('langchange', function () { V17.menusBuilt = false; v17BuildMenus(); });

  /* 桌面空白右键菜单动作委托 */
  var cm = $('#ctxMenu');
  if (cm) cm.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ctx]'); if (!b) return;
    var act = b.dataset.ctx;
    if (act === 'view-lg') { document.body.classList.add('v17-dicon-lg'); document.body.classList.remove('v17-dicon-sm'); }
    else if (act === 'view-md') { document.body.classList.remove('v17-dicon-lg', 'v17-dicon-sm'); }
    else if (act === 'view-sm') { document.body.classList.add('v17-dicon-sm'); document.body.classList.remove('v17-dicon-lg'); }
    else if (act === 'view-auto' || act === 'view-align') { toast(v17T('toast_refreshed')); }
    else if (act === 'sort-name' || act === 'sort-size' || act === 'sort-type' || act === 'sort-date') { v17SortDesktopIcons(act.split('-')[1]); toast('✓'); }
    else if (act === 'new-folder') { createDesktopFolder(); }
    else if (act === 'new-doc') { v17CreateDesktopDoc(); }
    else if (act === 'new-shortcut') { toast(v17T('toast_folder_created', { name: 'Shortcut' })); }
    else if (act === 'refresh') {
      var wall = $('#wall'); if (wall) { wall.style.filter = 'brightness(1.15)'; setTimeout(function () { wall.style.filter = ''; }, 160); }
      toast(v17T('toast_refreshed'));
    }
    else if (act === 'personalize') { openSettingsPage('personal'); }
    else if (act === 'display') { openSettingsPage('system'); }
    else if (act === 'terminal') { AppWindows.open('cmd'); }
  });

  /* 桌面图标右键菜单 */
  var deskIcons = $('#deskIcons');
  if (deskIcons) deskIcons.addEventListener('contextmenu', function (e) {
    var ic = e.target.closest('.dicon'); if (!ic) return;
    e.preventDefault(); e.stopPropagation();
    if (!V17.menusBuilt) v17BuildMenus();
    V17.ctxTarget = ic;
    var m = $('#ctxIconMenu'); if (!m) return;
    m.hidden = false; m.classList.add('open');
    var w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(4, Math.min(e.clientX, window.innerWidth - w - 8)) + 'px';
    m.style.top = Math.max(4, Math.min(e.clientY, window.innerHeight - h - 58)) + 'px';
  });
  var im = $('#ctxIconMenu');
  if (im) im.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ictx]'); if (!b) return;
    var act = b.dataset.ictx, tgt = V17.ctxTarget;
    im.classList.remove('open'); im.hidden = true;
    if (!tgt) return;
    if (act === 'open') { tgt.dispatchEvent(new MouseEvent('dblclick')); }
    else if (act === 'pin') { toast(v17T('ctx_pin_start')); }
    else if (act === 'delete') { tgt.remove(); toast(v17T('ctx_delete')); }
    else if (act === 'props') {
      var nm = (tgt.querySelector('span:last-child') || {}).textContent || '';
      openModal({ title: v17T('ctx_props'), body: '<div style="font-size:12.5px;line-height:1.8"><b>' + v17Esc(nm) + '</b><br>' + v17T('ctx_props') + '<br><span style="color:#888">位置：桌面</span></div>', cancel: null, ok: v17T('modal_default_ok') });
    }
    else if (act === 'rename') {
      var span = tgt.querySelector('span:last-child');
      if (!span) return;
      var input = document.createElement('input');
      input.className = 'rename-input';
      input.value = span.textContent;
      span.replaceWith(input);
      try { input.focus(); input.select(); } catch (er) {}
      function commit() { var v = (input.value || '').trim(); if (v) { var s = document.createElement('span'); s.textContent = v; input.replaceWith(s); } else { renderTaskView(); } }
      input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); commit(); } else if (ev.key === 'Escape') { renderTaskView(); } });
      input.addEventListener('blur', commit);
    }
  });

  /* 贴靠填充面板 */
  var sfList = $('#snapFillList');
  if (sfList) sfList.addEventListener('click', function (e) {
    var card = e.target.closest('[data-sfid]'); if (!card) return;
    var id = card.dataset.sfid;
    if (V17._snapComplement && state.openWindows[id]) AppWindows.snap(id, V17._snapComplement);
    v17CloseSnapFill();
  });

  /* 任务视图：换壁纸 + 重命名（不触发桌面切换） */
  var tv = $('#taskView');
  if (tv) {
    tv.addEventListener('click', function (e) {
      var wb = e.target.closest('[data-wallbtn]');
      if (wb) { e.stopPropagation(); v17CycleDeskWall(Number(wb.dataset.wallbtn)); }
    });
    tv.addEventListener('dblclick', function (e) {
      var dn = e.target.closest('[data-deskname]');
      if (dn) { e.stopPropagation(); v17RenameDesk(Number(dn.dataset.deskname), dn); }
    });
  }

  /* 托盘隐藏图标 */
  var chev = $('#trayChevron');
  if (chev) chev.addEventListener('click', function (e) {
    e.stopPropagation();
    var f = $('#trayFlyout');
    if (f && f.classList.contains('open')) v17CloseTrayFlyout(); else v17OpenTrayFlyout();
  });
  var fly = $('#trayFlyout');
  if (fly) fly.addEventListener('click', function (e) { e.stopPropagation(); var b = e.target.closest('[data-tray]'); if (b) toast(b.getAttribute('title') || b.dataset.tray); });
  document.addEventListener('click', function (e) {
    if (fly && fly.classList.contains('open') && !e.target.closest('#trayFlyout') && !e.target.closest('#trayChevron')) v17CloseTrayFlyout();
    if (im && im.classList.contains('open') && !e.target.closest('#ctxIconMenu') && !e.target.closest('.dicon')) { im.classList.remove('open'); im.hidden = true; }
    var cp = $('#copilotPanel');
    if (cp && cp.classList.contains('open') && !e.target.closest('#copilotPanel') && !e.target.closest('#copilotBtn') &&
        !e.target.closest('.app-window') && !e.target.closest('.start-menu')) {
      // 仅点击桌面空白时关闭
      if (e.target.closest('#s-desktop') && !e.target.closest('.taskbar')) v17CloseCopilot();
    }
  });

  /* 贴靠填充：mousedown 关闭（先于 click，避免取消同一击的展示） */
  document.addEventListener('mousedown', function (e) {
    var sf = $('#snapFill');
    if (sf && sf.classList.contains('open') && !e.target.closest('#snapFill') && !e.target.closest('#snapPicker')) v17CloseSnapFill();
  });

  /* 键盘：Ctrl+C（非编辑态）唤出 Copilot；Esc 关闭浮层 */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'c' && e.ctrlKey && !e.shiftKey && !e.altKey) {
      var ae = document.activeElement, tag = (ae && ae.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (ae && ae.isContentEditable)) return;
      e.preventDefault(); v17ToggleCopilot(); return;
    }
    if (e.key === 'Escape') {
      var cp2 = $('#copilotPanel'); if (cp2 && cp2.classList.contains('open')) { v17CloseCopilot(); return; }
      v17CloseSnapFill(); v17CloseTrayFlyout();
      var im2 = $('#ctxIconMenu'); if (im2 && im2.classList.contains('open')) { im2.classList.remove('open'); im2.hidden = true; }
    }
  });

  /* 首屏渲染一次开始推荐（静默） */
  v17RenderStartRecent();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', v17Init);
} else {
  v17Init();
}

window.__v17 = {
  openCopilot: v17OpenCopilot,
  closeCopilot: v17CloseCopilot,
  renderRecent: v17RenderStartRecent,
  state: function () { return state.v17; }
};

/* ============================================================
   v18.0 引擎：Windows 更新 / 便笺 / 实时字幕 / 放大镜
              小组件可配置 / 专注会话 / 投影多屏幕
   运行于主 IIFE 内（插入在 v17.js 之后、boot 之前）。
   ============================================================ */
var V18 = { capTimer: 0, capIdx: 0, magRAF: 0, magMx: 0, magMy: 0, projOpen: false,
  _updBusy: false, _updStage: '', _updPct: 0, _updAvailable: false };
state.v18 = state.v18 || {};

function v18T(k, ctx) { return _t(k, ctx); }
function v18Esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function v18Save() { try { localStorage.setItem('win11_v18', JSON.stringify(state.v18)); } catch (e) {} }
function v18Load() {
  try {
    var r = localStorage.getItem('win11_v18');
    if (r) { var o = JSON.parse(r) || {}; Object.keys(o).forEach(function (k) { state.v18[k] = o[k]; }); }
  } catch (e) {}
  var s = state.v18;
  s.upd = s.upd || { pendingRestart: false, build: '26100.1800', lastCheck: 0, history: [] };
  s.sticky = s.sticky || { notes: [] };
  if (!s.sticky.notes) s.sticky.notes = [];
  s.widgets = (s.widgets && s.widgets.length) ? s.widgets : ['weather', 'calendar', 'news', 'system'];
  s.cap = s.cap || { on: false, pos: 'bottom', size: 'm' };
  s.mag = s.mag || { on: false, zoom: 1 };
  s.focus = s.focus || { doneToday: 0, lastDate: '' };
  // 跨日重置专注计数
  var today = new Date().toDateString();
  if (s.focus.lastDate !== today) { s.focus.lastDate = today; s.focus.doneToday = 0; v18Save(); }
}

/* ============================================================
   包裹：新增应用类型 update / sticky / focus
   ============================================================ */
var _v18RenderContent = AppWindows._renderContent;
AppWindows._renderContent = function (win, type) {
  if (type === 'update') { v18RenderUpdate(win.querySelector('.win-body')); return; }
  if (type === 'sticky') { v18RenderStickyApp(win.querySelector('.win-body')); return; }
  if (type === 'focus') { v18RenderFocus(win.querySelector('.win-body')); return; }
  return _v18RenderContent.apply(this, arguments);
};
var _v18DefTitle = AppWindows._defaultTitle;
AppWindows._defaultTitle = function (type) {
  if (type === 'update') return v18T('app_update');
  if (type === 'sticky') return v18T('app_sticky');
  if (type === 'focus') return v18T('app_focus');
  return _v18DefTitle.apply(this, arguments);
};
var _v18DefIcon = AppWindows._defaultIcon;
AppWindows._defaultIcon = function (type) {
  if (type === 'update') return '<svg viewBox="0 0 24 24"><use href="#v18-update"/></svg>';
  if (type === 'sticky') return '<svg viewBox="0 0 24 24"><use href="#v18-sticky"/></svg>';
  if (type === 'focus') return '<svg viewBox="0 0 24 24"><use href="#v18-focus"/></svg>';
  return _v18DefIcon.apply(this, arguments);
};

/* ============================================================
   屏幕切换同步：离开桌面时隐藏 v18 浮层
   ============================================================ */
var _v18Go = go;
go = function (id) { var r = _v18Go.apply(this, arguments); v18SyncDesk(); return r; };

function v18OnDesk() {
  var d = $('#s-desktop');
  return !!(d && d.classList.contains('active'));
}
function v18SyncDesk() {
  var on = v18OnDesk();
  var cap = $('#v18Captions');
  if (cap) cap.hidden = !(on && state.v18.cap.on);
  var bar = $('#v18MagBar');
  if (bar) bar.hidden = !(on && state.v18.mag.on);
  var proj = $('#v18Project');
  if (proj) proj.hidden = !(on && V18.projOpen);
  var mon = $('#v18Monitor');
  if (mon) mon.hidden = !(on && (state.v18.projMode === 'ext' || state.v18.projMode === 'sec'));
  var banner = $('#v18UpdateBanner');
  if (banner) banner.hidden = !(on && state.v18.upd.pendingRestart);
  if (!on) v18MagClearTransform();
  else if (state.v18.mag.on) v18MagApply();
}

/* ============================================================
   1. Windows 更新
   ============================================================ */
function v18UpdNow() {
  var d = new Date();
  return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
}
function v18RenderUpdate(body) {
  var u = state.v18.upd;
  var history = u.history.slice(0, 6);
  var histHTML = history.length ? history.map(function (h) {
    return '<div class="v18-upd-item"><span class="v18-ui-k">' + v18Esc(h.name) + '</span>' +
      '<span>' + v18Esc(h.kind) + '</span><span class="v18-ui-s ok">' + v18T('upd_installed') + ' · ' + v18Esc(h.date) + '</span></div>';
  }).join('') : '<div class="v18-upd-build" style="margin-top:0">' + v18T('upd_history_empty') + '</div>';

  var heroExtra = '';
  if (V18._updBusy) {
    heroExtra = '<div class="v18-upd-status" id="v18UpdStatus">' + v18T(V18._updStage) + '</div>' +
      '<div class="v18-prog"><i id="v18UpdProg" style="width:' + (V18._updPct || 0) + '%"></i></div>';
  } else if (u.pendingRestart) {
    heroExtra = '<div class="v18-upd-status">' + v18T('upd_pending') + '</div>' +
      '<button class="v18-btn" id="v18UpdRestart">' + v18T('upd_restart') + '</button>';
  } else if (V18._updAvailable) {
    heroExtra = '<div class="v18-upd-status">' + v18T('upd_available') + '</div>' +
      '<button class="v18-btn" id="v18UpdDownload">' + v18T('upd_download') + '</button>';
  } else {
    heroExtra = '<div class="v18-upd-status">' + v18T('upd_up_to_date') + '</div>';
  }

  body.innerHTML = '<div class="v18-upd">' +
    '<div class="v18-upd-hero">' +
      '<span class="v18-uh-ic"><svg viewBox="0 0 24 24"><use href="#v18-update"/></svg></span>' +
      '<div><b>' + v18T('upd_title') + '</b>' +
        '<span>' + (u.lastCheck ? v18T('upd_last_check', { t: u.lastCheck }) : v18T('upd_hint')) + '</span></div>' +
      '<div class="v18-uh-btn"><button class="v18-btn" id="v18UpdCheck">' + v18T('upd_check') + '</button></div>' +
    '</div>' +
    '<div id="v18UpdProgress">' + heroExtra + '</div>' +
    '<div class="v18-upd-list-title">' + v18T('upd_history') + '</div>' +
    '<div id="v18UpdHistory">' + histHTML + '</div>' +
    '<div class="v18-upd-build">' + v18T('upd_build', { b: u.build }) + '</div>' +
  '</div>';

  var checkBtn = $('#v18UpdCheck'); if (checkBtn) checkBtn.addEventListener('click', v18CheckUpdate);
  var dl = $('#v18UpdDownload'); if (dl) dl.addEventListener('click', v18DownloadInstall);
  var rs = $('#v18UpdRestart'); if (rs) rs.addEventListener('click', v18ApplyAndRestart);
}
function v18CheckUpdate() {
  if (V18._updBusy) return;
  V18._updBusy = true; V18._updStage = 'upd_checking'; V18._updPct = 0;
  v18RefreshUpdateBody();
  setTimeout(function () {
    V18._updBusy = false; V18._updAvailable = true;
    state.v18.upd.lastCheck = v18UpdNow(); v18Save();
    v18RefreshUpdateBody();
  }, 1400);
}
function v18DownloadInstall() {
  if (V18._updBusy) return;
  V18._updBusy = true; V18._updAvailable = false; V18._updStage = 'upd_downloading'; V18._updPct = 0;
  v18RefreshUpdateBody();
  var timer = setInterval(function () {
    V18._updPct += Math.random() * 14 + 6;
    if (V18._updPct >= 100) {
      V18._updPct = 100; V18._updStage = 'upd_installing'; V18._updPct = 0;
      v18RefreshUpdateBody();
      clearInterval(timer);
      var t2 = setInterval(function () {
        V18._updPct += Math.random() * 16 + 7;
        if (V18._updPct >= 100) {
          V18._updPct = 100; clearInterval(t2);
          V18._updBusy = false;
          state.v18.upd.pendingRestart = true; v18Save();
          v18PushNotif('upd_notif_title', 'upd_notif_body');
          v18SyncDesk();
          v18RefreshUpdateBody();
        } else v18RefreshUpdateBody();
      }, 420);
    } else v18RefreshUpdateBody();
  }, 320);
}
function v18RefreshUpdateBody() {
  var host = $('#v18UpdProgress');
  if (!host) return;
  if (V18._updBusy) {
    host.innerHTML = '<div class="v18-upd-status" id="v18UpdStatus">' +
      v18T(V18._updStage, { p: Math.floor(V18._updPct) }) + '</div>' +
      '<div class="v18-prog"><i style="width:' + Math.floor(V18._updPct) + '%"></i></div>';
  } else if (state.v18.upd.pendingRestart) {
    host.innerHTML = '<div class="v18-upd-status">' + v18T('upd_pending') + '</div>' +
      '<button class="v18-btn" id="v18UpdRestart">' + v18T('upd_restart') + '</button>';
    var rs = $('#v18UpdRestart'); if (rs) rs.addEventListener('click', v18ApplyAndRestart);
  } else if (V18._updAvailable) {
    host.innerHTML = '<div class="v18-upd-status">' + v18T('upd_available') + '</div>' +
      '<button class="v18-btn" id="v18UpdDownload">' + v18T('upd_download') + '</button>';
    var dl = $('#v18UpdDownload'); if (dl) dl.addEventListener('click', v18DownloadInstall);
  } else {
    host.innerHTML = '<div class="v18-upd-status">' + v18T('upd_up_to_date') + '</div>';
  }
}
function v18ApplyAndRestart() {
  var u = state.v18.upd;
  u.pendingRestart = false;
  u.history.unshift({ name: 'Windows 11 18.0 功能更新', kind: v18T('upd_feature'), date: new Date().toLocaleDateString() });
  u.history.unshift({ name: '2026-11 累积更新', kind: v18T('upd_quality'), date: new Date().toLocaleDateString() });
  var parts = u.build.split('.');
  parts[parts.length - 1] = String(parseInt(parts[parts.length - 1] || '0', 10) + 1);
  u.build = parts.join('.');
  v18Save();
  v18SyncDesk();
  toast(v18T('upd_installed'));
  if (typeof runPower === 'function') runPower('restart');
}

/* 桌面横幅按钮 */
function v18BindBanner() {
  var r = $('#v18UbRestart'); if (r) r.addEventListener('click', v18ApplyAndRestart);
  var s = $('#v18UbSnooze'); if (s) s.addEventListener('click', function () {
    var banner = $('#v18UpdateBanner'); if (banner) banner.hidden = true;
    toast(v18T('upd_snooze'));
  });
}

/* ============================================================
   2. 便笺
   ============================================================ */
var V18_STICKY_COLORS = ['yellow', 'green', 'blue', 'pink', 'purple'];
function v18StickyLayer() {
  var desk = $('#s-desktop'); if (!desk) return null;
  var layer = $('#v18StickyLayer');
  if (!layer) { layer = document.createElement('div'); layer.id = 'v18StickyLayer'; desk.appendChild(layer); }
  return layer;
}
function v18NewNote() {
  var notes = state.v18.sticky.notes;
  var id = 'n' + Date.now() + Math.floor(Math.random() * 1000);
  var note = { id: id, text: '', color: V18_STICKY_COLORS[notes.length % V18_STICKY_COLORS.length],
    x: 60 + (notes.length % 5) * 36, y: 60 + Math.floor(notes.length / 5) * 36 };
  notes.unshift(note); v18Save();
  v18RenderNotes(); v18RefreshStickyApp();
  return note;
}
function v18DeleteNote(id) {
  state.v18.sticky.notes = state.v18.sticky.notes.filter(function (n) { return n.id !== id; });
  v18Save(); v18RenderNotes(); v18RefreshStickyApp();
}
function v18UpdateNote(id, patch) {
  var n = state.v18.sticky.notes.find(function (x) { return x.id === id; });
  if (!n) return;
  Object.keys(patch).forEach(function (k) { n[k] = patch[k]; });
  v18Save();
}
function v18RenderNotes() {
  var layer = v18StickyLayer(); if (!layer) return;
  var notes = state.v18.sticky.notes;
  // 保留焦点顺序：已渲染过的保持 DOM 顺序；全部重建简单
  layer.innerHTML = '';
  notes.forEach(function (n) {
    var el = document.createElement('div');
    el.className = 'v18-note v18-note-c-' + n.color;
    el.dataset.id = n.id;
    el.style.left = n.x + 'px'; el.style.top = n.y + 'px';
    var colorsHTML = V18_STICKY_COLORS.map(function (c) {
      return '<i data-color="' + c + '" style="background:' + v18ColorHex(c) + '" title="' + v18T('sticky_col_' + c) + '"></i>';
    }).join('');
    el.innerHTML =
      '<div class="v18-note-bar">' +
        '<button class="v18-nb-color" data-action="color" title="' + v18T('sticky_color') + '" aria-label="color"><svg viewBox="0 0 24 24" width="12" height="12"><use href="#v18-sticky"/></svg></button>' +
        '<span class="v18-nb-spacer"></span>' +
        '<button class="v18-nb-del" data-action="delete" title="' + v18T('sticky_delete') + '" aria-label="delete">✕</button>' +
      '</div>' +
      '<div class="v18-note-colors">' + colorsHTML + '</div>' +
      '<textarea placeholder="' + v18T('sticky_hint') + '">' + v18Esc(n.text) + '</textarea>';
    layer.appendChild(el);
    v18BindNote(el, n);
  });
}
function v18ColorHex(c) {
  return { yellow: '#fff4b8', green: '#c8f0c8', blue: '#b8dcff', pink: '#ffc8d8', purple: '#e0c8ff' }[c] || '#fff4b8';
}
function v18BindNote(el, n) {
  var ta = el.querySelector('textarea');
  ta.addEventListener('input', function () { v18UpdateNote(n.id, { text: ta.value }); v18RefreshStickyApp(); });
  el.querySelector('[data-action="delete"]').addEventListener('click', function (e) { e.stopPropagation(); v18DeleteNote(n.id); });
  var colorBtn = el.querySelector('[data-action="color"]');
  var palette = el.querySelector('.v18-note-colors');
  colorBtn.addEventListener('click', function (e) { e.stopPropagation(); palette.classList.toggle('open'); });
  palette.addEventListener('click', function (e) {
    var sw = e.target.closest('i[data-color]'); if (!sw) return;
    e.stopPropagation();
    var c = sw.dataset.color;
    v18UpdateNote(n.id, { color: c });
    el.className = 'v18-note v18-note-c-' + c;
    palette.classList.remove('open');
    v18RefreshStickyApp();
  });
  document.addEventListener('click', function () { palette.classList.remove('open'); });
  // 拖拽
  var bar = el.querySelector('.v18-note-bar');
  bar.addEventListener('mousedown', function (e) {
    if (e.target.closest('button')) return;
    e.preventDefault();
    var startX = e.clientX, startY = e.clientY, ox = n.x, oy = n.y, moved = false;
    var layer = v18StickyLayer(); if (layer) layer.appendChild(el); // 置顶
    function onMove(ev) {
      moved = true;
      var nx = ox + (ev.clientX - startX), ny = oy + (ev.clientY - startY);
      nx = Math.max(0, Math.min(window.innerWidth - 120, nx));
      ny = Math.max(0, Math.min(window.innerHeight - 120, ny));
      el.style.left = nx + 'px'; el.style.top = ny + 'px';
    }
    function onUp() {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      if (moved) { v18UpdateNote(n.id, { x: parseInt(el.style.left, 10), y: parseInt(el.style.top, 10) }); }
    }
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });
}
function v18RenderStickyApp(body) {
  var notes = state.v18.sticky.notes;
  var cards = notes.length ? notes.map(function (n) {
    var prev = (n.text || '').slice(0, 60).replace(/\n/g, ' ');
    return '<div class="v18-sa-card v18-note-c-' + n.color + '" data-focus="' + n.id + '">' +
      (prev ? v18Esc(prev) : '<span class="v18-sa-empty">' + v18T('sticky_new') + '…</span>') + '</div>';
  }).join('') : '<div class="v18-sa-empty-state">' + v18T('sticky_empty') + '</div>';
  body.innerHTML = '<div class="v18-sticky-app">' +
    '<div class="v18-sa-head"><b>' + v18T('sticky_title') + '</b>' +
      '<button class="v18-btn" id="v18SaNew">' + v18T('sticky_new') + '</button></div>' +
    '<div class="v18-sa-grid" id="v18SaGrid">' + cards + '</div></div>';
  $('#v18SaNew').addEventListener('click', v18NewNote);
  var grid = $('#v18SaGrid');
  if (grid) grid.addEventListener('click', function (e) {
    var card = e.target.closest('[data-focus]'); if (!card) return;
    var layer = v18StickyLayer(); if (!layer) return;
    var el = layer.querySelector('.v18-note[data-id="' + card.dataset.focus + '"]');
    if (el) { layer.appendChild(el); el.querySelector('textarea').focus(); }
  });
}
function v18RefreshStickyApp() {
  var body = document.querySelector('.v18-sticky-app');
  if (!body) return;
  var win = body.closest('.win');
  var wb = win ? win.querySelector('.win-body') : null;
  if (wb) v18RenderStickyApp(wb);
}

/* ============================================================
   3. 实时字幕
   ============================================================ */
var V18_CAP_LINES = ['cap_line1', 'cap_line2', 'cap_line3', 'cap_line4', 'cap_line5', 'cap_line6'];
function v18CapApply() {
  var cap = $('#v18Captions'); if (!cap) return;
  cap.classList.toggle('v18-cap-top', state.v18.cap.pos === 'top');
  cap.classList.toggle('v18-cap-bottom', state.v18.cap.pos !== 'top');
  cap.setAttribute('data-size', state.v18.cap.size);
  $$('#v18CapMenu [data-cap-pos]').forEach(function (b) { b.classList.toggle('on', b.dataset.capPos === state.v18.cap.pos); });
  $$('#v18CapMenu [data-cap-size]').forEach(function (b) { b.classList.toggle('on', b.dataset.capSize === state.v18.cap.size); });
  var tile = document.querySelector('.qp-tile[data-v18="captions"]');
  if (tile) tile.classList.toggle('on', !!state.v18.cap.on);
}
function v18CapTick() {
  var text = $('#v18CapText'); if (!text) return;
  var key = V18_CAP_LINES[V18.capIdx % V18_CAP_LINES.length];
  V18.capIdx++;
  var full = v18T(key), i = 0;
  text.textContent = '';
  var t = setInterval(function () {
    if (!document.body.contains(text)) { clearInterval(t); return; }
    i += 2; text.textContent = full.slice(0, i);
    if (i >= full.length) clearInterval(t);
  }, 18);
}
function v18CapToggle(force) {
  var on = force === undefined ? !state.v18.cap.on : !!force;
  state.v18.cap.on = on; v18Save();
  if (on) {
    // v24.0：开启前先清旧句柄，避免重复调用覆盖 ID 导致定时器永久泄漏
    if (V18.capTimer) { clearInterval(V18.capTimer); V18.capTimer = 0; }
    V18.capIdx = 0; v18CapTick(); V18.capTimer = setInterval(v18CapTick, 3600);
  }
  else { if (V18.capTimer) { clearInterval(V18.capTimer); V18.capTimer = 0; } var t = $('#v18CapText'); if (t) t.textContent = ''; }
  v18CapApply(); v18SyncDesk();
}
function v18BindCaptions() {
  var set = $('#v18CapSet'); if (set) set.addEventListener('click', function () { var m = $('#v18CapMenu'); if (m) m.hidden = !m.hidden; });
  var menu = $('#v18CapMenu');
  if (menu) menu.addEventListener('click', function (e) {
    var bp = e.target.closest('[data-cap-pos]'), bs = e.target.closest('[data-cap-size]');
    if (bp) { state.v18.cap.pos = bp.dataset.capPos; v18Save(); v18CapApply(); }
    if (bs) { state.v18.cap.size = bs.dataset.capSize; v18Save(); v18CapApply(); }
  });
}

/* ============================================================
   4. 放大镜
   ============================================================ */
function v18MagApply() {
  var desk = $('#s-desktop'); if (!desk) return;
  var z = state.v18.mag.zoom;
  if (z <= 1) { desk.style.transform = ''; return; }
  var mx = V18.magMx, my = V18.magMy;
  if (!mx && !my) { mx = window.innerWidth / 2; my = window.innerHeight / 2; }
  desk.style.transformOrigin = '0 0';
  desk.style.transform = 'translate(' + (mx * (1 - z)) + 'px,' + (my * (1 - z)) + 'px) scale(' + z + ')';
  var v = $('#v18MagVal'); if (v) v.textContent = Math.round(z * 100) + '%';
}
function v18MagClearTransform() { var desk = $('#s-desktop'); if (desk) desk.style.transform = ''; }
function v18MagToggle(force) {
  var on = force === undefined ? !state.v18.mag.on : !!force;
  state.v18.mag.on = on; v18Save();
  if (on) { v18MagApply(); v18MagStartMove(); }
  else { v18MagClearTransform(); v18MagStopMove(); }
  var tile = document.querySelector('.qp-tile[data-v18="magnifier"]');
  if (tile) tile.classList.toggle('on', !!on);
  v18SyncDesk();
}
function v18MagStartMove() {
  v18MagStopMove();
  document.addEventListener('mousemove', v18MagOnMove, true);
}
function v18MagStopMove() { document.removeEventListener('mousemove', v18MagOnMove, true); }
function v18MagOnMove(e) {
  V18.magMx = e.clientX; V18.magMy = e.clientY;
  if (!V18.magRAF) V18.magRAF = requestAnimationFrame(function () { V18.magRAF = 0; v18MagApply(); });
}
function v18MagZoom(delta) {
  var z = Math.max(1, Math.min(4, +(state.v18.mag.zoom + delta).toFixed(2)));
  state.v18.mag.zoom = z; v18Save(); v18MagApply();
}
function v18BindMag() {
  var i = $('#v18MagIn'); if (i) i.addEventListener('click', function () { v18MagZoom(0.25); });
  var o = $('#v18MagOut'); if (o) o.addEventListener('click', function () { v18MagZoom(-0.25); });
  var c = $('#v18MagClose'); if (c) c.addEventListener('click', function () { v18MagToggle(false); });
}

/* ============================================================
   5. 小组件可配置
   ============================================================ */
var V18_WG_TYPES = ['weather', 'calendar', 'news', 'system', 'photos', 'mail', 'todo', 'clock'];
function v18WgCard(type) {
  if (type === 'weather') return '<div class="wg-card wg-weather" data-wg="weather">' +
    '<div class="wg-top"><span class="wg-label" data-i18n="wg_weather">天气</span><span class="wg-loc">北京</span></div>' +
    '<div class="wg-weather-main"><div class="wg-temp">22°</div><div class="wg-cond">晴</div></div>' +
    '<div class="wg-forecast"><div><b>今天</b><span>22°</span></div><div><b>周二</b><span>20°</span></div><div><b>周三</b><span>24°</span></div><div><b>周四</b><span>19°</span></div></div></div>';
  if (type === 'calendar') return '<div class="wg-card wg-cal" data-wg="calendar">' +
    '<div class="wg-top"><span class="wg-label" data-i18n="wg_calendar">日历</span></div>' +
    '<div class="wg-cal-big" id="wgCalBig">15</div><div class="wg-cal-date" id="wgCalDate">星期日</div>' +
    '<div class="wg-cal-grid" id="wgCalGrid"></div></div>';
  if (type === 'news') return '<div class="wg-card wg-news" data-wg="news">' +
    '<div class="wg-top"><span class="wg-label" data-i18n="wg_news">资讯</span></div>' +
    '<div class="wg-news-item"><b>科技巨头发布新一代 AI 芯片</b><span>2 小时前</span></div>' +
    '<div class="wg-news-item"><b>全球气候峰会达成新协议</b><span>4 小时前</span></div>' +
    '<div class="wg-news-item"><b>新款操作系统开始推送</b><span>今天</span></div></div>';
  if (type === 'system') return '<div class="wg-card wg-sys" data-wg="system">' +
    '<div class="wg-top"><span class="wg-label" data-i18n="wg_system">系统</span></div>' +
    '<div class="wg-meter"><span>存储</span><div class="wg-meter-bar"><i style="width:58%"></i></div><b>58%</b></div>' +
    '<div class="wg-meter"><span>内存</span><div class="wg-meter-bar"><i style="width:42%"></i></div><b>42%</b></div>' +
    '<div class="wg-meter"><span>电池</span><div class="wg-meter-bar"><i style="width:76%"></i></div><b>76%</b></div></div>';
  if (type === 'photos') return '<div class="wg-card wg-photos" data-wg="photos">' +
    '<div class="wg-top"><span class="wg-label" data-i18n="wg_photos_cap">收藏</span></div>' +
    '<div class="wg-ph-grid"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>';
  if (type === 'mail') return '<div class="wg-card wg-mail" data-wg="mail">' +
    '<div class="wg-top"><span class="wg-label">' + v18T('wg_mail_cap', { n: 3 }) + '</span></div>' +
    '<div class="wg-mail-list">' +
      '<div class="wg-mail-row"><i></i><div><b>张小明</b><span>项目进度同步…</span></div></div>' +
      '<div class="wg-mail-row"><i></i><div><b>李华</b><span>会议邀请</span></div></div>' +
      '<div class="wg-mail-row"><i></i><div><b>王芳</b><span>周报已提交</span></div></div>' +
    '</div></div>';
  if (type === 'todo') return '<div class="wg-card wg-todo" data-wg="todo">' +
    '<div class="wg-top"><span class="wg-label">' + v18T('wg_todo_cap', { n: 3 }) + '</span></div>' +
    '<div class="wg-todo-list">' +
      '<div class="wg-todo-row done"><i></i><span>完成设计稿</span></div>' +
      '<div class="wg-todo-row done"><i></i><span>回复邮件</span></div>' +
      '<div class="wg-todo-row"><i></i><span>准备演示</span></div>' +
    '</div></div>';
  if (type === 'clock') return '<div class="wg-card wg-clock" data-wg="clock">' +
    '<div class="wg-top"><span class="wg-label" data-i18n="wg_clock_cap">世界时钟</span></div>' +
    '<div class="wg-clock-face"></div><div class="wg-clock-tz">伦敦 · 伦敦时间</div></div>';
  return '';
}
function v18WgExistingSel(type) {
  return { weather: '.wg-weather', calendar: '.wg-cal', news: '.wg-news', system: '.wg-sys' }[type];
}
function v18SyncWidgets() {
  var grid = $('#widgetsPanel .wg-grid'); if (!grid) return;
  var enabled = state.v18.widgets;
  // 清除旧卡片（v18 统一重建，避免遗留静态卡重复或失控）
  Array.prototype.slice.call(grid.querySelectorAll('.wg-card')).forEach(function (c) { c.remove(); });
  // 按顺序重建已启用的卡片
  enabled.forEach(function (t) {
    var wrap = document.createElement('div');
    wrap.innerHTML = v18WgCard(t);
    var card = wrap.firstChild;
    grid.appendChild(card);
    v18WgInjectCtl(card, t);
  });
  // 添加行（去重）
  var addRow = grid.querySelector('.wg-add-row');
  if (!addRow) {
    addRow = document.createElement('div'); addRow.className = 'wg-add-row';
    addRow.innerHTML = '<button class="wg-add-btn" id="v18WgAdd"><svg viewBox="0 0 24 24" width="14" height="14"><use href="#v18-add"/></svg><span data-i18n="wg_add">添加小组件</span></button>';
    grid.appendChild(addRow);
    addRow.querySelector('button').addEventListener('click', v18OpenWgPicker);
  }
  if (typeof _apply === 'function') _apply();
  if (typeof renderWidgetsCalendar === 'function') renderWidgetsCalendar();
}
function v18WgInjectCtl(card, type) {
  var old = card.querySelector('.wg-ctl'); if (old) old.remove();
  var ctl = document.createElement('div'); ctl.className = 'wg-ctl';
  ctl.innerHTML =
    '<button data-wg-act="up" title="' + v18T('wg_up') + '"><svg viewBox="0 0 24 24"><use href="#v18-chevron-up"/></svg></button>' +
    '<button data-wg-act="down" title="' + v18T('wg_down') + '"><svg viewBox="0 0 24 24"><use href="#v18-chevron-down"/></svg></button>' +
    '<button class="wg-rm" data-wg-act="rm" title="' + v18T('wg_remove') + '"><svg viewBox="0 0 24 24"><use href="#v18-close"/></svg></button>';
  card.appendChild(ctl);
  ctl.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-wg-act]'); if (!b) return;
    e.stopPropagation();
    var list = state.v18.widgets, idx = list.indexOf(type);
    if (idx < 0) return;
    if (b.dataset.wgAct === 'up' && idx > 0) { var t = list[idx]; list[idx] = list[idx - 1]; list[idx - 1] = t; }
    if (b.dataset.wgAct === 'down' && idx < list.length - 1) { var t2 = list[idx]; list[idx] = list[idx + 1]; list[idx + 1] = t2; }
    if (b.dataset.wgAct === 'rm') { list.splice(idx, 1); }
    v18Save(); v18SyncWidgets();
  });
}
function v18OpenWgPicker() {
  var picker = $('#v18WgPicker'); if (!picker) return;
  var grid = $('#v18WgpGrid');
  grid.innerHTML = V18_WG_TYPES.map(function (t) {
    var on = state.v18.widgets.indexOf(t) >= 0;
    return '<div class="v18-wgp-item' + (on ? ' on' : '') + '" data-wg-t="' + t + '">' +
      '<svg viewBox="0 0 24 24"><use href="#v18-' + (t === 'photos' ? 'photos' : t === 'mail' ? 'mail' : t === 'todo' ? 'todo' : t === 'clock' ? 'clock2' : 'add') + '"/></svg>' +
      '<span data-i18n="wg_t_' + t + '">' + v18T('wg_t_' + t) + '</span>' +
      (on ? '<svg class="v18-wgp-check" viewBox="0 0 24 24"><use href="#v18-check"/></svg>' : '') +
      '</div>';
  }).join('');
  if (typeof _apply === 'function') _apply();
  picker.hidden = false;
}
function v18BindWgPicker() {
  var grid = $('#v18WgpGrid');
  if (grid) grid.addEventListener('click', function (e) {
    var item = e.target.closest('[data-wg-t]'); if (!item) return;
    var t = item.dataset.wgT, list = state.v18.widgets, idx = list.indexOf(t);
    if (idx >= 0) list.splice(idx, 1); else list.push(t);
    v18Save(); v18OpenWgPicker(); v18SyncWidgets();
  });
  var close = $('#v18WgpClose'); if (close) close.addEventListener('click', function () { $('#v18WgPicker').hidden = true; });
  var done = $('#v18WgpDone'); if (done) done.addEventListener('click', function () { $('#v18WgPicker').hidden = true; });
}

/* ============================================================
   6. 专注会话
   ============================================================ */
var V18Focus = { timer: 0, total: 1800, remain: 1800, running: false, preset: 30 };
function v18Fmt(sec) {
  var m = Math.floor(sec / 60), s = sec % 60;
  return ('0' + m).slice(-2) + ':' + ('0' + s).slice(-2);
}
function v18RenderFocus(body) {
  body.innerHTML = '<div class="v18-focus-app">' +
    '<div class="v18-focus-ring">' +
      '<svg viewBox="0 0 200 200"><circle class="v18-fr-bg" cx="100" cy="100" r="90"/>' +
      '<circle class="v18-fr-fg" id="v18Fg" cx="100" cy="100" r="90" stroke-dasharray="565.48" stroke-dashoffset="0"/></svg>' +
      '<div class="v18-focus-time"><b id="v18FTime">' + v18Fmt(V18Focus.remain) + '</b><span id="v18FState">' + (V18Focus.running ? v18T('focus_running') : '') + '</span></div>' +
    '</div>' +
    '<div class="v18-focus-presets" id="v18FPresets">' +
      [15, 30, 60].map(function (m) {
        return '<button data-preset="' + m + '" class="' + (V18Focus.preset === m ? 'on' : '') + '">' + v18T('focus_min', { m: m }) + '</button>';
      }).join('') + '</div>' +
    '<div class="v18-focus-actions">' +
      '<button class="v18-btn" id="v18FStart">' + v18T('focus_start') + '</button>' +
      '<button class="v18-btn sec" id="v18FReset">' + v18T('focus_reset') + '</button>' +
    '</div>' +
    '<div class="v18-focus-stats" id="v18FStats">' + v18T('focus_sessions', { n: state.v18.focus.doneToday }) + '</div>' +
  '</div>';
  $('#v18FPresets').addEventListener('click', function (e) {
    var b = e.target.closest('[data-preset]'); if (!b || V18Focus.running) return;
    V18Focus.preset = +b.dataset.preset; V18Focus.total = V18Focus.preset * 60; V18Focus.remain = V18Focus.total;
    v18RefreshFocus();
  });
  $('#v18FStart').addEventListener('click', v18FocusToggle);
  $('#v18FReset').addEventListener('click', v18FocusReset);
  v18RefreshFocus();
}
function v18RefreshFocus() {
  var app = document.querySelector('.v18-focus-app'); if (!app) return;
  var t = $('#v18FTime'), st = $('#v18FState'), fg = $('#v18Fg');
  if (t) t.textContent = v18Fmt(V18Focus.remain);
  if (st) st.textContent = V18Focus.running ? v18T('focus_running') : (V18Focus.remain === V18Focus.total ? '' : v18T('focus_pause'));
  if (fg) { var C = 565.48; fg.style.strokeDashoffset = C * (1 - V18Focus.remain / V18Focus.total); }
  var start = $('#v18FStart'); if (start) start.textContent = V18Focus.running ? v18T('focus_pause') : (V18Focus.remain < V18Focus.total ? v18T('focus_resume') : v18T('focus_start'));
  var stats = $('#v18FStats'); if (stats) stats.textContent = v18T('focus_sessions', { n: state.v18.focus.doneToday });
}
function v18FocusToggle() {
  if (V18Focus.running) { V18Focus.running = false; v18FocusClearDnd(); clearInterval(V18Focus.timer); v18RefreshFocus(); return; }
  V18Focus.running = true;
  v18FocusSetDnd();
  V18Focus.timer = setInterval(function () {
    V18Focus.remain--;
    if (V18Focus.remain <= 0) {
      V18Focus.remain = 0; clearInterval(V18Focus.timer); V18Focus.running = false;
      v18FocusClearDnd();
      state.v18.focus.doneToday = (state.v18.focus.doneToday || 0) + 1; v18Save();
      v18FocusCelebrate();
    }
    v18RefreshFocus();
  }, 1000);
  v18RefreshFocus();
}
function v18FocusReset() {
  V18Focus.running = false; clearInterval(V18Focus.timer); v18FocusClearDnd();
  V18Focus.total = V18Focus.preset * 60; V18Focus.remain = V18Focus.total;
  v18RefreshFocus();
}
function v18FocusSetDnd() {
  if (state.v15) { state.v15.focusUntil = Date.now() + V18Focus.total * 1000; if (typeof v15SyncFocus === 'function') v15SyncFocus(); }
}
function v18FocusClearDnd() {
  if (state.v15) { state.v15.focusUntil = 0; if (typeof v15SyncFocus === 'function') v15SyncFocus(); }
}
function v18FocusCelebrate() {
  var app = document.querySelector('.v18-focus-app');
  if (!app) { toast(v18T('focus_complete')); return; }
  var box = document.createElement('div'); box.className = 'v18-focus-celebrate';
  box.innerHTML = '<div class="v18-fc-emoji">🎉</div><div>' + v18T('focus_complete') + '</div>';
  app.appendChild(box);
  toast(v18T('focus_complete'));
  setTimeout(function () { if (box.parentNode) box.remove(); }, 2600);
}

/* ============================================================
   7. 投影（Win+P 风格）
   ============================================================ */
function v18ProjOpen() {
  V18.projOpen = true; v18SyncDesk(); v18ProjRender();
}
function v18ProjClose() {
  V18.projOpen = false; var p = $('#v18Project'); if (p) p.hidden = true;
}
function v18ProjRender() {
  $$('#v18Project [data-proj]').forEach(function (b) { b.classList.toggle('on', b.dataset.proj === state.v18.projMode); });
  var st = $('#v18ProjStatus'); if (st) {
    st.textContent = state.v18.projMode === 'pc' ? v18T('proj_none') :
      (state.v18.projMode === 'ext' ? v18T('proj_extended') : v18T('proj_preview'));
  }
  v18SyncDesk();
}
function v18ProjSet(mode) {
  state.v18.projMode = mode; v18Save();
  v18ProjRender();
  if (mode === 'ext' || mode === 'sec') v18RenderMonitor();
}
function v18RenderMonitor() {
  var screen = $('#v18MonScreen'); if (!screen) return;
  var now = new Date();
  var hh = ('0' + now.getHours()).slice(-2), mm = ('0' + now.getMinutes()).slice(-2);
  screen.innerHTML =
    '<div class="v18-mon-clock">' + hh + ':' + mm + '</div>' +
    '<div class="v18-mon-apps">' +
      '<span>' + v18T('app_update') + '</span>' +
      '<span>' + v18T('app_focus') + '</span>' +
      '<span>' + v18T('app_sticky') + '</span>' +
    '</div>' +
    '<div class="v18-mon-taskbar"><i></i><i></i><i></i></div>';
  if (typeof _apply === 'function') _apply();
}
function v18BindProject() {
  var list = $('#v18Project .v18-proj-list');
  if (list) list.addEventListener('click', function (e) {
    var b = e.target.closest('[data-proj]'); if (!b) return;
    v18ProjSet(b.dataset.proj);
  });
  var c = $('#v18ProjClose'); if (c) c.addEventListener('click', v18ProjClose);
  // 第二屏幕拖拽
  var drag = $('#v18MonDrag'), mon = $('#v18Monitor');
  if (drag && mon) {
    drag.addEventListener('mousedown', function (e) {
      if (e.target.closest('button')) return;
      e.preventDefault();
      var rect = mon.getBoundingClientRect();
      var sx = e.clientX, sy = e.clientY, ox = rect.left, oy = rect.top, moved = false;
      function mv(ev) { moved = true; mon.style.right = 'auto'; mon.style.left = (ox + ev.clientX - sx) + 'px'; mon.style.top = (oy + ev.clientY - sy) + 'px'; }
      function up() { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); }
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
    });
  }
  var mc = $('#v18MonClose'); if (mc) mc.addEventListener('click', function () {
    state.v18.projMode = 'pc'; v18Save(); v18ProjRender();
  });
  // 托盘投影图标 / 快捷设置 tile 由 v18BindQuickSettings 处理
}

/* ============================================================
   快捷设置 v18 磁贴分发 + 全局绑定
   ============================================================ */
function v18BindQuickSettings() {
  var grid = document.querySelector('.qp-grid');
  if (grid) {
    grid.addEventListener('click', function (e) {
      var tile = e.target.closest('[data-v18]'); if (!tile) return;
      var a = tile.dataset.v18;
      if (a === 'captions') v18CapToggle();
      else if (a === 'magnifier') v18MagToggle();
      else if (a === 'project') v18ProjOpen();
    });
  }
  // 托盘「投影到这台电脑」图标 → 打开投影面板
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tray="project"]'); if (!t) return;
    e.stopPropagation(); v18ProjOpen();
  }, true);
}

/* 通知中心：v18 新功能通知置顶 */
function v18PushNotif(titleKey, bodyKey) {
  var body = $('#notifCenter .nc-body'); if (!body) return;
  var n = document.createElement('div'); n.className = 'nc-notif';
  n.innerHTML = '<div class="nc-n-head"><b data-i18n="' + titleKey + '">' + v18T(titleKey) + '</b><button class="nc-n-close">✕</button></div>' +
    '<span data-i18n="' + bodyKey + '">' + v18T(bodyKey) + '</span>';
  body.insertBefore(n, body.firstChild);
  if (typeof v15SyncNcEmpty === 'function') v15SyncNcEmpty();
}
function v18SeedNotif() {
  var body = $('#notifCenter .nc-body'); if (!body) return;
  // 若已有 v18 通知则不重复
  if (body.querySelector('[data-i18n="notif_v18_title"]')) return;
  v18PushNotif('notif_v18_title', 'notif_v18_body');
}

/* ============================================================
   初始化
   ============================================================ */
function v18Init() {
  v18Load();
  v18BindBanner();
  v18BindCaptions();
  v18BindMag();
  v18BindProject();
  v18BindQuickSettings();
  v18BindWgPicker();
  v18RenderNotes();
  v18SyncWidgets();
  v18CapApply();
  v18ProjRender();
  v18SeedNotif();
  v18SyncDesk();
  // 语言切换时重建小组件/便签/投影
  document.addEventListener('click', function (e) {
    var lb = e.target.closest('.lang-btn'); if (!lb) return;
    setTimeout(function () { v18SyncWidgets(); v18RenderMonitor(); v18RefreshFocus(); v18RefreshStickyApp(); v18CapApply(); v18ProjRender(); }, 60);
  }, true);
}
v18Init();

window.__v18 = {
  update: v18ApplyAndRestart,
  captions: function (on) { v18CapToggle(on); },
  magnifier: function (on) { v18MagToggle(on); },
  project: v18ProjOpen,
  widgets: v18SyncWidgets,
  newNote: v18NewNote
};

/* ============================================================
   v19.0 引擎：语音输入 / 表情符号 / 颜色滤镜 / 电源和电池
              系统还原 / 游戏栏 / 手机连接
   运行于主 IIFE 内（插入在 v18.js 之后、boot 之前）。
   ============================================================ */
var V19 = {
  voiceOn: false, voiceTimer: 0, voiceIdx: 0,
  emojiOpen: false, emojiCat: 'recent',
  gbOpen: false, gbTimer: 0, gbRec: false, gbBars: [],
  lastEditable: null, fbarOpen: false
};
state.v19 = state.v19 || {};

function v19T(k, ctx) { return _t(k, ctx); }
function v19Esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function v19Save() { try { localStorage.setItem('win11_v19', JSON.stringify(state.v19)); } catch (e) {} }
function v19Load() {
  try {
    var r = localStorage.getItem('win11_v19');
    if (r) { var o = JSON.parse(r) || {}; Object.keys(o).forEach(function (k) { state.v19[k] = o[k]; }); }
  } catch (e) {}
  var s = state.v19;
  s.filter = s.filter || 'none';
  s.power = s.power || { level: 76, charging: false, mode: 'balanced', week: [42, 58, 36, 71, 54, 63, 48] };
  if (!s.power.week) s.power.week = [42, 58, 36, 71, 54, 63, 48];
  s.restore = s.restore || { points: [], lastRestored: 0 };
  if (!s.restore.points.length) {
    var now = Date.now();
    s.restore.points = [
      { id: 'rp' + now, ts: now - 86400000 * 3, kind: 'auto', label: '' },
      { id: 'rp' + (now - 1), ts: now - 86400000 * 1, kind: 'auto', label: '' }
    ];
  }
  s.phone = s.phone || { tab: 'msg', contact: 0, threads: { 0: [], 1: [] } };
  if (!s.phone.threads) s.phone.threads = { 0: [], 1: [] };
  s.emojiRecent = s.emojiRecent || [];
}

/* ============================================================
   包裹：新增应用类型 power / restore / phone
   ============================================================ */
var _v19RenderContent = AppWindows._renderContent;
AppWindows._renderContent = function (win, type) {
  if (type === 'power') { v19RenderPower(win.querySelector('.win-body')); return; }
  if (type === 'restore') { v19RenderRestore(win.querySelector('.win-body')); return; }
  if (type === 'phone') { v19RenderPhone(win.querySelector('.win-body')); return; }
  return _v19RenderContent.apply(this, arguments);
};
var _v19DefTitle = AppWindows._defaultTitle;
AppWindows._defaultTitle = function (type) {
  if (type === 'power') return v19T('app_power');
  if (type === 'restore') return v19T('app_restore');
  if (type === 'phone') return v19T('app_phone');
  return _v19DefTitle.apply(this, arguments);
};
var _v19DefIcon = AppWindows._defaultIcon;
AppWindows._defaultIcon = function (type) {
  if (type === 'power') return '<svg viewBox="0 0 24 24"><use href="#v19-battery"/></svg>';
  if (type === 'restore') return '<svg viewBox="0 0 24 24"><use href="#v19-restore"/></svg>';
  if (type === 'phone') return '<svg viewBox="0 0 24 24"><use href="#v19-phone"/></svg>';
  return _v19DefIcon.apply(this, arguments);
};

/* ============================================================
   屏幕切换同步
   ============================================================ */
var _v19Go = go;
go = function (id) { var r = _v19Go.apply(this, arguments); v19SyncDesk(); return r; };

function v19OnDesk() {
  var d = $('#s-desktop');
  return !!(d && d.classList.contains('active'));
}
function v19SyncDesk() {
  var on = v19OnDesk();
  var vo = $('#v19Voice'); if (vo) vo.hidden = !(on && V19.voiceOn);
  var em = $('#v19Emoji'); if (em) em.hidden = !(on && V19.emojiOpen);
  var fb = $('#v19FilterBar'); if (fb) fb.hidden = !(on && state.v19.filter !== 'none');
  var gb = $('#v19GameBar'); if (gb) gb.hidden = !(on && V19.gbOpen);
}

/* ============================================================
   通用：记录最近聚焦的可编辑元素 + 插入文本
   ============================================================ */
function v19TrackFocus() {
  document.addEventListener('focusin', function (e) {
    var el = e.target;
    if (!el || !el.tagName) return;
    var tag = el.tagName.toLowerCase();
    if (tag === 'textarea' || (tag === 'input' && /^(text|search|email|url|tel|)$/i.test(el.type || 'text')) || el.isContentEditable) {
      V19.lastEditable = el;
    }
  }, true);
}
function v19Target() {
  var el = V19.lastEditable;
  if (el && document.contains(el)) return el;
  var a = document.activeElement;
  if (a && a !== document.body && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT' || a.isContentEditable)) return a;
  return null;
}
function v19Insert(text) {
  var el = v19Target();
  if (!el) return false;
  if (el.isContentEditable) {
    el.focus();
    var sel = window.getSelection();
    if (sel && sel.rangeCount && el.contains(sel.anchorNode)) {
      var range = sel.getRangeAt(0);
      range.deleteContents();
      range.insertNode(document.createTextNode(text));
      range.collapse(false);
    } else {
      el.appendChild(document.createTextNode(text));
    }
  } else {
    el.focus();
    var s = el.selectionStart == null ? el.value.length : el.selectionStart;
    var e2 = el.selectionEnd == null ? el.value.length : el.selectionEnd;
    var v = el.value || '';
    el.value = v.slice(0, s) + text + v.slice(e2);
    var pos = s + text.length;
    try { el.setSelectionRange(pos, pos); } catch (err) {}
  }
  try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (err2) {}
  return true;
}

/* ============================================================
   1. 语音输入
   ============================================================ */
function v19VoiceToggle(force) {
  var on = force === undefined ? !V19.voiceOn : !!force;
  V19.voiceOn = on;
  var panel = $('#v19Voice');
  if (panel) panel.classList.toggle('on', on);
  var text = $('#v19VoiceText');
  if (!on) {
    if (V19.voiceTimer) { clearInterval(V19.voiceTimer); V19.voiceTimer = 0; }
    if (text) text.textContent = v19T('voice_idle');
    toast(v19T('toast_voice_off'));
  } else {
    // v24.0：开启前先清旧句柄，避免重复调用覆盖 ID 导致定时器永久泄漏
    if (V19.voiceTimer) { clearInterval(V19.voiceTimer); V19.voiceTimer = 0; }
    if (text) text.textContent = v19T('voice_listening');
    v19VoiceTick();
    V19.voiceTimer = setInterval(v19VoiceTick, 2800);
    toast(v19T('toast_voice_on'));
  }
  v19SyncDesk();
}
function v19VoiceTick() {
  var phrase = v19T('voice_p' + (V19.voiceIdx % 5 + 1));
  V19.voiceIdx++;
  var text = $('#v19VoiceText');
  if (text) text.textContent = phrase;
  v19Insert(phrase);
}
function v19BindVoice() {
  var mic = $('#v19VoiceMic');
  if (mic) mic.addEventListener('click', function () { v19VoiceToggle(); });
  var c = $('#v19VoiceClose');
  if (c) c.addEventListener('click', function () { v19VoiceToggle(false); });
  var t = $('#v19VoiceText');
  if (t) t.textContent = v19T('voice_idle');
}

/* ============================================================
   2. 表情符号面板
   ============================================================ */
var V19_EMOJI = {
  smileys: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😙', '😋', '😛', '😜', '🤪', '😝', '🤗', '🤭', '🤫', '🤔', '😐'],
  gestures: ['👍', '👎', '👌', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '✋', '🤚', '🖐️', '🖖', '👋', '🤝', '🙏', '💪', '👏', '🙌', '🤲'],
  objects: ['💻', '⌨️', '🖱️', '📱', '⌚', '🎧', '📷', '📸', '🎮', '🕹️', '💡', '🔋', '📁', '📂', '🗂️', '📝', '✏️', '📌', '📎', '🔒', '🔑', '🧰', '🖥️', '💾'],
  symbols: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '✅', '❌', '⚠️', '❗', '❓', '⭐', '🌟', '✨', '🔥', '💧', '⚡', '🎉', '🎯', '🔔', '💬', '📢']
};
var V19_EMOJI_CATS = [
  { id: 'recent', key: 'emoji_recent' },
  { id: 'smileys', key: 'emoji_smileys' },
  { id: 'gestures', key: 'emoji_gestures' },
  { id: 'objects', key: 'emoji_objects' },
  { id: 'symbols', key: 'emoji_symbols' }
];
function v19RenderEmoji() {
  var tabs = $('#v19EmojiTabs');
  if (tabs) {
    tabs.innerHTML = V19_EMOJI_CATS.map(function (c) {
      return '<button data-cat="' + c.id + '" class="' + (V19.emojiCat === c.id ? 'on' : '') + '">' + v19Esc(v19T(c.key)) + '</button>';
    }).join('');
  }
  var grid = $('#v19EmojiGrid');
  if (!grid) return;
  var list = V19.emojiCat === 'recent' ? state.v19.emojiRecent.slice(0, 48) : (V19_EMOJI[V19.emojiCat] || []);
  if (!list.length) {
    grid.innerHTML = '<div class="v19-emoji-empty">' + v19Esc(v19T('emoji_empty')) + '</div>';
    return;
  }
  grid.innerHTML = list.map(function (ch) {
    return '<button data-emoji="' + ch + '">' + ch + '</button>';
  }).join('');
}
function v19EmojiToggle(force) {
  var open = force === undefined ? !V19.emojiOpen : !!force;
  V19.emojiOpen = open;
  if (open) {
    var p = $('#v19Emoji');
    if (p) p.hidden = false;
    v19RenderEmoji();
  }
  v19SyncDesk();
}
function v19BindEmoji() {
  var tabs = $('#v19EmojiTabs');
  if (tabs) tabs.addEventListener('click', function (e) {
    var b = e.target.closest('[data-cat]'); if (!b) return;
    V19.emojiCat = b.dataset.cat;
    v19RenderEmoji();
  });
  var grid = $('#v19EmojiGrid');
  if (grid) grid.addEventListener('click', function (e) {
    var b = e.target.closest('[data-emoji]'); if (!b) return;
    var ch = b.dataset.emoji;
    v19Insert(ch);
    var rec = state.v19.emojiRecent.filter(function (x) { return x !== ch; });
    rec.unshift(ch);
    state.v19.emojiRecent = rec.slice(0, 48);
    v19Save();
    toast(v19T('toast_copied') + ' ' + ch);
  });
  var c = $('#v19EmojiClose');
  if (c) c.addEventListener('click', function () { v19EmojiToggle(false); });
}

/* ============================================================
   3. 颜色滤镜
   ============================================================ */
var V19_FILTERS = [
  { id: 'none', key: 'filter_none', css: '' },
  { id: 'grayscale', key: 'filter_grayscale', css: 'grayscale(1)' },
  { id: 'invert', key: 'filter_invert', css: 'invert(1)' },
  { id: 'deuter', key: 'filter_deuter', css: 'hue-rotate(-18deg) saturate(1.45)' },
  { id: 'protan', key: 'filter_protan', css: 'hue-rotate(18deg) saturate(1.45)' },
  { id: 'tritan', key: 'filter_tritan', css: 'hue-rotate(170deg) saturate(1.25)' }
];
function v19FilterCss(id) {
  var f = V19_FILTERS.filter(function (x) { return x.id === id; })[0];
  return f ? f.css : '';
}
function v19ApplyFilter() {
  var desk = $('#s-desktop');
  if (!desk) return;
  var css = v19FilterCss(state.v19.filter);
  desk.style.filter = css || '';
  v19RenderFilterChips();
  v19SyncDesk();
}
function v19RenderFilterChips() {
  var host = $('#v19FilterChips');
  if (!host) return;
  host.innerHTML = V19_FILTERS.map(function (f) {
    return '<button data-filter="' + f.id + '" class="' + (state.v19.filter === f.id ? 'on' : '') + '">' + v19Esc(v19T(f.key)) + '</button>';
  }).join('');
}
function v19SetFilter(id) {
  state.v19.filter = id;
  v19Save();
  v19ApplyFilter();
  if (id !== 'none') toast(v19T('toast_filter_on'));
}
function v19BindFilter() {
  var host = $('#v19FilterChips');
  if (host) host.addEventListener('click', function (e) {
    var b = e.target.closest('[data-filter]'); if (!b) return;
    v19SetFilter(b.dataset.filter);
  });
  v19RenderFilterChips();
}

/* ============================================================
   4. 电源和电池
   ============================================================ */
function v19PowerEst() {
  var p = state.v19.power;
  var base = p.mode === 'perf' ? 6 : (p.mode === 'saver' ? 18 : 12);
  var h = Math.floor(p.level / 100 * base);
  var m = Math.round((p.level / 100 * base - h) * 60);
  return { h: h, m: m };
}
function v19RenderPower(body) {
  var p = state.v19.power;
  var est = v19PowerEst();
  var modes = [
    { id: 'perf', key: 'power_perf', tip: 'power_tip_perf' },
    { id: 'balanced', key: 'power_balanced', tip: 'power_tip_bal' },
    { id: 'saver', key: 'power_saver', tip: 'power_tip_saver' }
  ];
  var week = p.week || [];
  var maxV = Math.max.apply(null, week.concat([1]));
  body.innerHTML =
    '<div class="v19-power">' +
      '<div class="v19-pw-top">' +
        '<div class="v19-pw-batt" id="v19PwBatt" title="' + v19Esc(v19T(p.charging ? 'power_charging' : 'power_discharging')) + '">' +
          '<span class="v19-pw-fill" id="v19PwFill" style="width:' + Math.max(4, p.level) + '%"></span>' +
        '</div>' +
        '<div>' +
          '<div class="v19-pw-num" id="v19PwNum">' + p.level + '%</div>' +
          '<div class="v19-pw-state" id="v19PwState">' + v19Esc(v19T(p.charging ? 'power_charging' : 'power_discharging')) + '</div>' +
        '</div>' +
        '<div style="margin-left:auto;text-align:right">' +
          '<div class="v19-pw-sec">' + v19Esc(v19T('power_est')) + '</div>' +
          '<div class="v19-pw-state">' + v19Esc(v19T('power_est_val', { h: est.h, m: est.m })) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="v19-pw-sec">' + v19Esc(v19T('power_mode')) + '</div>' +
      '<div class="v19-pw-modes" id="v19PwModes">' +
        modes.map(function (mo) {
          return '<button class="v19-pw-mode' + (p.mode === mo.id ? ' on' : '') + '" data-mode="' + mo.id + '">' +
            '<b>' + v19Esc(v19T(mo.key)) + '</b><span>' + v19Esc(v19T(mo.tip)) + '</span></button>';
        }).join('') +
      '</div>' +
      '<div class="v19-pw-sec">' + v19Esc(v19T('power_usage')) + ' · ' + v19Esc(v19T('power_last7')) + '</div>' +
      '<div class="v19-pw-chart">' +
        week.map(function (v, i) {
          var h = Math.max(6, Math.round(v / maxV * 96));
          var d = new Date(); d.setDate(d.getDate() - (week.length - 1 - i));
          return '<div class="v19-pw-col"><div class="v19-pw-bar" style="height:' + h + 'px"></div>' +
            '<span>' + (d.getMonth() + 1) + '/' + d.getDate() + '</span></div>';
        }).join('') +
      '</div>' +
    '</div>';

  var batt = $('#v19PwBatt');
  if (batt) batt.addEventListener('click', function () {
    state.v19.power.charging = !state.v19.power.charging;
    v19Save();
    v19RenderPower(body);
  });
  var ms = $('#v19PwModes');
  if (ms) ms.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mode]'); if (!b) return;
    state.v19.power.mode = b.dataset.mode;
    v19Save();
    v19RenderPower(body);
  });
}

/* ============================================================
   5. 系统还原
   ============================================================ */
function v19FmtDate(ts) {
  var d = new Date(ts);
  var z = function (n) { return ('0' + n).slice(-2); };
  return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes());
}
function v19RenderRestore(body) {
  var rs = state.v19.restore;
  var disk = Math.min(24, 3 + rs.points.length * 2);
  var points = rs.points.slice().sort(function (a, b) { return b.ts - a.ts; });
  body.innerHTML =
    '<div class="v19-rs">' +
      '<div class="v19-rs-sub">' + v19Esc(v19T('restore_sub')) + '</div>' +
      '<div class="v19-rs-bar">' +
        '<button class="v19-rs-btn" id="v19RsCreate">' + v19Esc(v19T('restore_create')) + '</button>' +
        '<button class="v19-rs-btn sec" id="v19RsGo" disabled>' + v19Esc(v19T('restore_restore')) + '</button>' +
        '<span class="v19-rs-disk">' + v19Esc(v19T('restore_disk', { p: disk })) + '</span>' +
      '</div>' +
      '<div class="v19-pw-sec">' + v19Esc(v19T('restore_list')) + ' · ' + points.length + '</div>' +
      '<div class="v19-rs-list" id="v19RsList">' +
        points.map(function (pt) {
          return '<button class="v19-rs-item" data-id="' + pt.id + '">' +
            '<span class="v19-rs-ic"><svg viewBox="0 0 24 24"><use href="#v19-restore"/></svg></span>' +
            '<span class="v19-rs-meta"><b>' + v19Esc(v19FmtDate(pt.ts)) + '</b>' +
            '<span>' + (pt.kind === 'manual' ? v19Esc(v19T('restore_type_manual')) : v19Esc(v19T('restore_type_auto'))) + '</span></span>' +
            '<span class="v19-rs-tag">' + (pt.kind === 'manual' ? v19Esc(v19T('restore_type_manual')) : v19Esc(v19T('restore_type_auto'))) + '</span>' +
          '</button>';
        }).join('') +
      '</div>' +
    '</div>';

  var sel = null;
  var list = $('#v19RsList');
  if (list) list.addEventListener('click', function (e) {
    var b = e.target.closest('[data-id]'); if (!b) return;
    Array.prototype.forEach.call(list.querySelectorAll('.v19-rs-item'), function (x) { x.classList.remove('on'); });
    b.classList.add('on');
    sel = b.dataset.id;
    var goBtn = $('#v19RsGo'); if (goBtn) goBtn.disabled = false;
  });

  var create = $('#v19RsCreate');
  if (create) create.addEventListener('click', function () {
    v19RsProgress(body.querySelector('.v19-rs'), v19T('restore_creating'), 2200, function () {
      state.v19.restore.points.push({ id: 'rp' + Date.now(), ts: Date.now(), kind: 'manual', label: '' });
      v19Save();
      v19RenderRestore(body);
    });
  });
  var goBtn2 = $('#v19RsGo');
  if (goBtn2) goBtn2.addEventListener('click', function () {
    if (!sel) return;
    v19RsProgress(body.querySelector('.v19-rs'), v19T('restore_running'), 2800, function () {
      state.v19.restore.lastRestored = Date.now();
      v19Save();
      toast(v19T('restore_done'));
      v19RenderRestore(body);
    });
  });
}
function v19RsProgress(host, label, dur, done) {
  if (!host) return;
  var ov = document.createElement('div');
  ov.className = 'v19-rs-overlay';
  ov.innerHTML = '<b>' + v19Esc(label) + '</b><div class="v19-rs-prog"><i id="v19RsProg"></i></div><span class="v19-rs-pct" id="v19RsPct">0%</span>';
  host.appendChild(ov);
  var t0 = Date.now();
  var timer = setInterval(function () {
    var p = Math.min(100, Math.round((Date.now() - t0) / dur * 100));
    var bar = ov.querySelector('#v19RsProg'); if (bar) bar.style.width = p + '%';
    var pt = ov.querySelector('#v19RsPct'); if (pt) pt.textContent = p + '%';
    if (p >= 100) {
      clearInterval(timer);
      setTimeout(function () { if (ov.parentNode) ov.remove(); done(); }, 320);
    }
  }, 90);
}

/* ============================================================
   6. 游戏栏
   ============================================================ */
function v19GbToggle(force) {
  var open = force === undefined ? !V19.gbOpen : !!force;
  V19.gbOpen = open;
  if (open) {
    var bars = $('#v19GbBars');
    if (bars && !bars.children.length) {
      var html = '';
      for (var i = 0; i < 18; i++) { html += '<i style="height:6px"></i>'; }
      bars.innerHTML = html;
    }
    // v24.0：开启前先清旧句柄，避免重复调用覆盖 ID 导致定时器永久泄漏
    if (V19.gbTimer) { clearInterval(V19.gbTimer); V19.gbTimer = 0; }
    v19GbTick();
    V19.gbTimer = setInterval(v19GbTick, 900);
  } else if (V19.gbTimer) {
    clearInterval(V19.gbTimer); V19.gbTimer = 0;
  }
  v19SyncDesk();
}
function v19GbTick() {
  var fps = 55 + Math.round(Math.random() * 20);
  var f = $('#v19GbFps'); if (f) f.textContent = fps;
  var bars = $('#v19GbBars');
  if (bars) {
    var arr = Array.prototype.slice.call(bars.children);
    var h = Math.max(6, Math.round((fps - 40) / 40 * 38));
    for (var i = 0; i < arr.length - 1; i++) arr[i].style.height = arr[i + 1].style.height || '6px';
    if (arr.length) arr[arr.length - 1].style.height = h + 'px';
  }
  var vals = [
    { el: '#v19GbCpu', txt: '#v19GbCpuV', v: 18 + Math.round(Math.random() * 26) },
    { el: '#v19GbGpu', txt: '#v19GbGpuV', v: 34 + Math.round(Math.random() * 34) },
    { el: '#v19GbMem', txt: '#v19GbMemV', v: 42 + Math.round(Math.random() * 22) }
  ];
  vals.forEach(function (x) {
    var b = $(x.el); if (b) b.style.width = x.v + '%';
    var t = $(x.txt); if (t) t.textContent = x.v + '%';
  });
}
function v19BindGameBar() {
  var c = $('#v19GbClose');
  if (c) c.addEventListener('click', function () { v19GbToggle(false); });
  var shot = $('#v19GbShot');
  if (shot) shot.addEventListener('click', function () { toast(v19T('gb_shot')); });
  var rec = $('#v19GbRec');
  if (rec) rec.addEventListener('click', function () {
    V19.gbRec = !V19.gbRec;
    rec.classList.toggle('rec', V19.gbRec);
    rec.textContent = v19T(V19.gbRec ? 'gb_stop' : 'gb_record');
    toast(v19T(V19.gbRec ? 'toast_record_start' : 'toast_record_stop'));
  });
}

/* ============================================================
   7. 手机连接
   ============================================================ */
function v19PhoneContact(i) { return v19T(i === 0 ? 'phone_n1' : 'phone_n2'); }
function v19RenderPhone(body) {
  var ph = state.v19.phone;
  if (!ph.threads[ph.contact]) ph.threads[ph.contact] = [];
  var thread = ph.threads[ph.contact];
  body.innerHTML =
    '<div class="v19-ph">' +
      '<div class="v19-ph-side">' +
        '<div class="v19-ph-me"><b>' + v19Esc(v19T('app_phone')) + '</b>' +
          '<span>' + v19Esc(v19T('phone_status', { p: 86 })) + '</span></div>' +
        '<button class="v19-ph-contact' + (ph.contact === 0 ? ' on' : '') + '" data-contact="0">' +
          '<span class="v19-ph-av">' + v19Esc(v19PhoneContact(0).slice(0, 1)) + '</span>' +
          '<span>' + v19Esc(v19PhoneContact(0)) + '</span></button>' +
        '<button class="v19-ph-contact' + (ph.contact === 1 ? ' on' : '') + '" data-contact="1">' +
          '<span class="v19-ph-av" style="background:#0f6cbd">' + v19Esc(v19PhoneContact(1).slice(0, 1)) + '</span>' +
          '<span>' + v19Esc(v19PhoneContact(1)) + '</span></button>' +
      '</div>' +
      '<div class="v19-ph-main">' +
        '<div class="v19-ph-tabs" id="v19PhTabs">' +
          '<button data-tab="msg" class="' + (ph.tab === 'msg' ? 'on' : '') + '">' + v19Esc(v19T('phone_tab_msg')) + '</button>' +
          '<button data-tab="photos" class="' + (ph.tab === 'photos' ? 'on' : '') + '">' + v19Esc(v19T('phone_tab_photos')) + '</button>' +
          '<button data-tab="notif" class="' + (ph.tab === 'notif' ? 'on' : '') + '">' + v19Esc(v19T('phone_tab_notif')) + '</button>' +
        '</div>' +
        '<div class="v19-ph-body" id="v19PhBody"></div>' +
        (ph.tab === 'msg' ?
          '<div class="v19-ph-input"><input id="v19PhInput" placeholder="' + v19Esc(v19T('phone_send_ph')) + '">' +
          '<button id="v19PhSend">' + v19Esc(v19T('phone_send')) + '</button></div>' : '') +
      '</div>' +
    '</div>';

  v19RenderPhoneBody(body);

  var tabs = $('#v19PhTabs');
  if (tabs) tabs.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab]'); if (!b) return;
    state.v19.phone.tab = b.dataset.tab;
    v19Save();
    v19RenderPhone(body);
  });
  var side = body.querySelector('.v19-ph-side');
  if (side) side.addEventListener('click', function (e) {
    var b = e.target.closest('[data-contact]'); if (!b) return;
    state.v19.phone.contact = +b.dataset.contact;
    v19Save();
    v19RenderPhone(body);
  });
  var send = $('#v19PhSend');
  var input = $('#v19PhInput');
  function doSend() {
    if (!input) return;
    var v = (input.value || '').trim();
    if (!v) return;
    var ph2 = state.v19.phone;
    if (!ph2.threads[ph2.contact]) ph2.threads[ph2.contact] = [];
    ph2.threads[ph2.contact].push({ me: true, text: v, ts: Date.now() });
    input.value = '';
    v19Save();
    v19RenderPhoneBody(body);
    var cidx = ph2.contact;
    setTimeout(function () {
      var ph3 = state.v19.phone;
      var reply = v19T('phone_reply' + ((ph3.threads[cidx].length % 3) + 1));
      ph3.threads[cidx].push({ me: false, text: reply, ts: Date.now() });
      v19Save();
      var w = body.closest('.app-window');
      if (w) v19RenderPhone(body);
    }, 1100);
  }
  if (send) send.addEventListener('click', doSend);
  if (input) input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); doSend(); }
  });
  if (input) setTimeout(function () { try { input.focus(); } catch (e) {} }, 40);
}
function v19RenderPhoneBody(body) {
  var host = body.querySelector('#v19PhBody'); if (!host) return;
  var ph = state.v19.phone;
  if (ph.tab === 'msg') {
    var thread = ph.threads[ph.contact] || [];
    if (!thread.length) {
      thread = [{ me: false, text: v19T('phone_notif1_d'), ts: Date.now() }];
      ph.threads[ph.contact] = thread;
      v19Save();
    }
    host.style.display = 'flex';
    host.innerHTML = thread.map(function (m) {
      return '<div class="v19-bubble ' + (m.me ? 'me' : 'them') + '">' + v19Esc(m.text) + '</div>';
    }).join('');
    host.scrollTop = host.scrollHeight;
  } else if (ph.tab === 'photos') {
    host.style.display = 'grid';
    host.className = 'v19-ph-body v19-ph-photos';
    var grads = ['#7c5cff,#b9a6ff', '#0f6cbd,#4fb3ff', '#d13438,#ff8a80', '#107c10,#6ee7a8', '#c19c00,#ffe066', '#8764b8,#e0c8ff'];
    host.innerHTML = grads.map(function (g) {
      return '<div class="v19-ph-photo" style="background:linear-gradient(135deg,' + g + ')"></div>';
    }).join('');
  } else {
    host.style.display = 'flex';
    host.className = 'v19-ph-body';
    host.innerHTML = '<div class="v19-ph-notif">' +
      '<div class="v19-ph-ni"><b>' + v19Esc(v19T('phone_notif1_t')) + '</b><span>' + v19Esc(v19T('phone_notif1_d')) + '</span></div>' +
      '<div class="v19-ph-ni"><b>' + v19Esc(v19T('phone_notif2_t')) + '</b><span>' + v19Esc(v19T('phone_notif2_d')) + '</span></div>' +
      '</div>';
  }
}

/* ============================================================
   快捷设置分发 + 快捷键
   ============================================================ */
function v19BindQuickSettings() {
  var grid = document.querySelector('.qp-grid');
  if (grid) grid.addEventListener('click', function (e) {
    var tile = e.target.closest('[data-v19]'); if (!tile) return;
    var a = tile.dataset.v19;
    if (a === 'voice') v19VoiceToggle();
    else if (a === 'emoji') v19EmojiToggle();
    else if (a === 'filter') v19SetFilter(state.v19.filter === 'none' ? 'grayscale' : 'none');
    else if (a === 'gamebar') v19GbToggle();
    if (a === 'filter') tile.classList.toggle('on', state.v19.filter !== 'none');
  });
}
function v19BindKeys() {
  document.addEventListener('keydown', function (e) {
    if (!v19OnDesk()) return;
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || (e.target && e.target.isContentEditable)) return;
    if (e.metaKey && !e.ctrlKey && !e.altKey) {
      var k = (e.key || '').toLowerCase();
      if (k === 'h') { e.preventDefault(); v19VoiceToggle(); }
      else if (k === 'g') { e.preventDefault(); v19GbToggle(); }
      else if (k === '.') { e.preventDefault(); v19EmojiToggle(); }
    }
  });
}

/* ============================================================
   语言切换后刷新仍可见的动态面板
   ============================================================ */
function v19OnLangChange() {
  V19.voiceIdx = 0;
  v19RenderEmoji();
  v19RenderFilterChips();
  var vt = $('#v19VoiceText');
  if (vt && !V19.voiceOn) vt.textContent = v19T('voice_idle');
  ['power', 'restore', 'phone'].forEach(function (type) {
    var w = document.querySelector('.app-window[data-type="' + type + '"]');
    if (w) {
      var b = w.querySelector('.win-body');
      if (type === 'power') v19RenderPower(b);
      if (type === 'restore') v19RenderRestore(b);
      if (type === 'phone') v19RenderPhone(b);
    }
  });
  var rec = $('#v19GbRec');
  if (rec && V19.gbRec) rec.textContent = v19T('gb_stop');
}

/* ============================================================
   初始化
   ============================================================ */
function v19Init() {
  v19Load();
  v19TrackFocus();
  v19BindVoice();
  v19BindEmoji();
  v19BindFilter();
  v19BindGameBar();
  v19BindQuickSettings();
  v19BindKeys();
  v19ApplyFilter();
  v19SyncDesk();
  document.addEventListener('langchange', function () { setTimeout(v19OnLangChange, 40); });
}
v19Init();

window.__v19 = {
  voice: function (on) { v19VoiceToggle(on); },
  emoji: function (on) { v19EmojiToggle(on); },
  filter: v19SetFilter,
  gamebar: function (on) { v19GbToggle(on); },
  open: function (type) { window.__installer.openApp(type); },
  insert: v19Insert
};

/* ============================================================
   v20.0 引擎：截图工具 / Windows 安全中心 / OneDrive / 地图
              附近共享 / 移动热点 / 录音机
   运行于主 IIFE 内（插入在 v19.js 之后、boot 之前）。
   ============================================================ */
var V20 = {
  nearbyOn: false, nearbyScan: 0, nearbySend: 0,
  hsOn: false, recTimer: 0, recStart: 0, recElapsed: 0, recPlaying: 0
};
state.v20 = state.v20 || {};

function v20T(k, ctx) { return _t(k, ctx); }
function v20Esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function v20Save() { try { localStorage.setItem('win11_v20', JSON.stringify(state.v20)); } catch (e) {} }
function v20Load() {
  try {
    var r = localStorage.getItem('win11_v20');
    if (r) { var o = JSON.parse(r) || {}; Object.keys(o).forEach(function (k) { state.v20[k] = o[k]; }); }
  } catch (e) {}
  var s = state.v20;
  s.snip = s.snip || { mode: 'rect', delay: 0, gallery: [] };
  if (!s.snip.gallery) s.snip.gallery = [];
  s.security = s.security || { lastScan: 0 };
  s.od = s.od || { paused: false, used: 63, total: 100 };
  s.maps = s.maps || { zoom: 1, traffic: false, pin: { x: 50, y: 50, label: 'maps_here' } };
  if (!s.maps.pin) s.maps.pin = { x: 50, y: 50, label: 'maps_here' };
  s.recorder = s.recorder || { recordings: [] };
  if (!s.recorder.recordings) s.recorder.recordings = [];
  s.nearby = s.nearby || { on: false, visibility: 'my', devices: [] };
  s.hs = s.hs || { on: false, band: '5g' };
}

/* ============================================================
   包裹：新增应用类型 snip / security / onedrive / maps / recorder
   ============================================================ */
var _v20RenderContent = AppWindows._renderContent;
AppWindows._renderContent = function (win, type) {
  var b = win.querySelector('.win-body');
  if (type === 'snip') { v20RenderSnip(b); return; }
  if (type === 'security') { v20RenderSecurity(b); return; }
  if (type === 'onedrive') { v20RenderOneDrive(b); return; }
  if (type === 'maps') { v20RenderMaps(b); return; }
  if (type === 'recorder') { v20RenderRecorder(b); return; }
  return _v20RenderContent.apply(this, arguments);
};
var _v20DefTitle = AppWindows._defaultTitle;
AppWindows._defaultTitle = function (type) {
  if (type === 'snip') return v20T('app_snip');
  if (type === 'security') return v20T('app_security');
  if (type === 'onedrive') return v20T('app_onedrive');
  if (type === 'maps') return v20T('app_maps');
  if (type === 'recorder') return v20T('app_recorder');
  return _v20DefTitle.apply(this, arguments);
};
var _v20DefIcon = AppWindows._defaultIcon;
AppWindows._defaultIcon = function (type) {
  if (type === 'snip') return '<svg viewBox="0 0 24 24"><use href="#v20-snip"/></svg>';
  if (type === 'security') return '<svg viewBox="0 0 24 24"><use href="#v20-shield"/></svg>';
  if (type === 'onedrive') return '<svg viewBox="0 0 24 24"><use href="#v20-cloud"/></svg>';
  if (type === 'maps') return '<svg viewBox="0 0 24 24"><use href="#v20-maps"/></svg>';
  if (type === 'recorder') return '<svg viewBox="0 0 24 24"><use href="#v20-recorder"/></svg>';
  return _v20DefIcon.apply(this, arguments);
};

/* ============================================================
   屏幕切换同步
   ============================================================ */
var _v20Go = go;
go = function (id) { var r = _v20Go.apply(this, arguments); v20SyncDesk(); return r; };

function v20OnDesk() {
  var d = $('#s-desktop');
  return !!(d && d.classList.contains('active'));
}
function v20SyncDesk() {
  var on = v20OnDesk();
  var nb = $('#v20Nearby'); if (nb) nb.hidden = !(on && V20.nearbyOn);
  var hs = $('#v20Hotspot'); if (hs) hs.hidden = !(on && V20.hsOn);
}
function v20TileState() {
  var tiles = document.querySelectorAll('.qp-grid [data-v20]');
  Array.prototype.forEach.call(tiles, function (t) {
    var a = t.dataset.v20;
    if (a === 'nearby') t.classList.toggle('on', !!state.v20.nearby.on);
    if (a === 'hotspot') t.classList.toggle('on', !!state.v20.hs.on);
  });
}

/* ============================================================
   1. 截图工具
   ============================================================ */
var V20_SNIP_GRADS = [
  'linear-gradient(135deg,#7c5cff,#b9a6ff)', 'linear-gradient(135deg,#0f6cbd,#4fb3ff)',
  'linear-gradient(135deg,#d13438,#ff8a80)', 'linear-gradient(135deg,#107c10,#6ee7a8)',
  'linear-gradient(135deg,#c19c00,#ffe066)', 'linear-gradient(135deg,#8764b8,#e0c8ff)',
  'linear-gradient(135deg,#008575,#5ce6c9)', 'linear-gradient(135deg,#5c2d91,#b49ae0)'
];
function v20FmtTime(ts) {
  var d = new Date(ts), z = function (n) { return ('0' + n).slice(-2); };
  return z(d.getHours()) + ':' + z(d.getMinutes());
}
function v20RenderSnip(body) {
  var st = state.v20.snip;
  var modes = [
    { id: 'rect', key: 'snip_mode_rect' },
    { id: 'window', key: 'snip_mode_window' },
    { id: 'full', key: 'snip_mode_full' }
  ];
  var gallery = st.gallery.slice().sort(function (a, b) { return b.ts - a.ts; });
  body.innerHTML =
    '<div class="v20-snip" style="position:relative">' +
      '<div class="v20-snip-flash" id="v20SnipFlash"></div>' +
      '<div class="v20-snip-bar">' +
        modes.map(function (m) {
          return '<button class="v20-chip' + (st.mode === m.id ? ' on' : '') + '" data-mode="' + m.id + '">' + v20Esc(v20T(m.key)) + '</button>';
        }).join('') +
        '<button class="v20-chip' + (st.delay === 3 ? ' on' : '') + '" data-delay="3">' + v20Esc(v20T('snip_delay')) + ': ' + (st.delay === 3 ? v20Esc(v20T('snip_delay3')) : v20Esc(v20T('snip_delay_off'))) + '</button>' +
        '<button class="v20-btn v20-snip-new" id="v20SnipNew">' + v20Esc(v20T('snip_new')) + '</button>' +
      '</div>' +
      '<div class="v20-sec">' + v20Esc(v20T('snip_gallery')) + ' · ' + gallery.length + '</div>' +
      '<div class="v20-gallery">' +
        (gallery.length ? gallery.map(function (g) {
          return '<div class="v20-snip-item" data-id="' + g.id + '">' +
            '<div class="v20-snip-thumb" style="background:' + g.grad + '"></div>' +
            '<div class="v20-snip-meta"><span>' + v20Esc(v20FmtTime(g.ts)) + '</span>' +
            '<button data-act="copy">' + v20Esc(v20T('snip_copy')) + '</button>' +
            '<button data-act="share">' + v20Esc(v20T('snip_share')) + '</button></div>' +
          '</div>';
        }).join('') : '<div class="v20-empty">' + v20Esc(v20T('snip_empty')) + '</div>') +
      '</div>' +
    '</div>';

  var bar = body.querySelector('.v20-snip-bar');
  if (bar) bar.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mode]'); if (b) { st.mode = b.dataset.mode; v20Save(); v20RenderSnip(body); return; }
    var d = e.target.closest('[data-delay]'); if (d) { st.delay = st.delay === 3 ? 0 : 3; v20Save(); v20RenderSnip(body); return; }
  });
  var nw = $('#v20SnipNew');
  if (nw) nw.addEventListener('click', function () { v20DoSnip(body); });
  var gal = body.querySelector('.v20-gallery');
  if (gal) gal.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'copy') toast(v20T('toast_snip_copied'));
    else toast(v20T('snip_saved'));
  });
}
function v20DoSnip(body) {
  var st = state.v20.snip;
  var flash = body.querySelector('#v20SnipFlash');
  function cap() {
    if (flash) { flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); }
    var grad = V20_SNIP_GRADS[Math.floor(Math.random() * V20_SNIP_GRADS.length)];
    st.gallery.push({ id: 'sn' + Date.now(), ts: Date.now(), grad: grad });
    if (st.gallery.length > 24) st.gallery = st.gallery.slice(-24);
    v20Save();
    v20RenderSnip(body);
    toast(v20T('snip_saved'));
  }
  if (st.delay === 3) setTimeout(cap, 3000); else cap();
}

/* ============================================================
   2. Windows 安全中心
   ============================================================ */
function v20RenderSecurity(body) {
  var cards = [
    { key: 'sec_card1', on: true },
    { key: 'sec_card2', on: true },
    { key: 'sec_card3', on: true },
    { key: 'sec_card4', on: true },
    { key: 'sec_card5', on: false }
  ];
  body.innerHTML =
    '<div class="v20-sec">' +
      '<div class="v20-sec-hero">' +
        '<div class="v20-shield-big"><svg viewBox="0 0 24 24"><use href="#v20-shield"/></svg></div>' +
        '<div><b>' + v20Esc(v20T('sec_hero_good')) + '</b>' +
        '<span>' + v20Esc(v20T('sec_defs')) + '</span></div>' +
        '<button class="v20-btn" id="v20SecScan">' + v20Esc(v20T('sec_scan')) + '</button>' +
      '</div>' +
      '<div class="v20-cards">' +
        cards.map(function (c) {
          return '<div class="v20-card"><div class="v20-card-ic"><svg viewBox="0 0 24 24"><use href="#v20-shield"/></svg></div>' +
            '<div><b>' + v20Esc(v20T(c.key)) + '</b>' +
            '<em class="' + (c.on ? 'ok' : 'warn') + '">' + v20Esc(v20T(c.on ? 'sec_on' : 'sec_off')) + '</em></div></div>';
        }).join('') +
      '</div>' +
      '<div class="v20-sec">' + v20Esc(v20T('sec_history')) + '</div>' +
      '<div class="v20-hist">' +
        '<div class="v20-hist-item"><b>' + v20Esc(v20T('sec_threat1_t')) + '</b><span>' + v20Esc(v20T('sec_threat1_d')) + '</span></div>' +
        '<div class="v20-hist-item"><b>' + v20Esc(v20T('sec_threat2_t')) + '</b><span>' + v20Esc(v20T('sec_threat2_d')) + '</span></div>' +
      '</div>' +
    '</div>';
  var sc = $('#v20SecScan');
  if (sc) sc.addEventListener('click', function () { v20DoScan(body); });
}
function v20DoScan(body) {
  var host = body.querySelector('.v20-sec'); if (!host) return;
  var ov = document.createElement('div');
  ov.className = 'v20-sec-overlay';
  ov.innerHTML = '<div class="v20-spinner"></div><b>' + v20Esc(v20T('sec_scanning')) + '</b>' +
    '<div class="v20-prog"><i id="v20SecProg"></i></div><span id="v20SecPct" style="font-size:12px;opacity:.6">0%</span>';
  host.appendChild(ov);
  var t0 = Date.now(), dur = 2400;
  var timer = setInterval(function () {
    var p = Math.min(100, Math.round((Date.now() - t0) / dur * 100));
    var bar = ov.querySelector('#v20SecProg'); if (bar) bar.style.width = p + '%';
    var pt = ov.querySelector('#v20SecPct'); if (pt) pt.textContent = p + '%';
    if (p >= 100) {
      clearInterval(timer);
      setTimeout(function () {
        if (ov.parentNode) ov.remove();
        state.v20.security.lastScan = Date.now();
        v20Save();
        toast(v20T('toast_scan_done'));
      }, 320);
    }
  }, 90);
}

/* ============================================================
   3. OneDrive
   ============================================================ */
function v20RenderOneDrive(body) {
  var od = state.v20.od;
  var pct = Math.round(od.used / od.total * 100);
  var free = Math.max(0, od.total - od.used);
  var files = [
    { k: 'od_file1', sz: '2.4 MB', t: od.lastSync || Date.now() - 60000 },
    { k: 'od_file2', sz: '840 KB', t: Date.now() - 3600000 },
    { k: 'od_file3', sz: '12.1 MB', t: Date.now() - 86400000 },
    { k: 'od_file4', sz: '4 KB', t: Date.now() - 172800000 }
  ];
  var breakdown = [
    { label: '文件', v: Math.round(od.used * 0.55), c: '#7c5cff' },
    { label: '图片', v: Math.round(od.used * 0.22), c: '#0f6cbd' },
    { label: '其他', v: Math.max(1, od.used - Math.round(od.used * 0.55) - Math.round(od.used * 0.22)), c: '#c19c00' }
  ];
  var statusKey = od.paused ? 'od_paused' : 'od_up_to_date';
  body.innerHTML =
    '<div class="v20-od">' +
      '<div class="v20-od-hero">' +
        '<div class="v20-od-ic"><svg viewBox="0 0 24 24"><use href="#v20-cloud"/></svg></div>' +
        '<div><b>' + v20Esc(v20T('od_status')) + '</b><span>' + v20Esc(v20T(statusKey)) + '</span></div>' +
        '<button class="v20-btn sec" id="v20OdPause">' + v20Esc(v20T(od.paused ? 'od_resume' : 'od_pause')) + '</button>' +
        '<button class="v20-btn" id="v20OdFree">' + v20Esc(v20T('od_free')) + '</button>' +
      '</div>' +
      '<div class="v20-od-storage">' +
        '<div class="v20-od-ring" id="v20OdRing" style="--pct:' + pct + '"><b>' + pct + '%</b></div>' +
        '<div class="v20-od-stats">' +
          '<div class="v20-big">' + v20Esc(v20T('od_used_val', { u: od.used, t: od.total })) + '</div>' +
          '<span>' + v20Esc(v20T('od_quota', { f: free })) + '</span>' +
          '<div class="v20-od-bars">' +
            breakdown.map(function (b) {
              var w = Math.round(b.v / od.total * 100);
              return '<div class="v20-od-bar"><span>' + v20Esc(b.label) + '</span><i><em style="width:' + w + '%;background:' + b.c + '"></em></i><em>' + b.v + ' GB</em></div>';
            }).join('') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="v20-sec">' + v20Esc(v20T('od_recent')) + '</div>' +
      '<div class="v20-od-files">' +
        files.map(function (f) {
          return '<div class="v20-od-file"><svg viewBox="0 0 24 24"><use href="#v14-folder"/></svg>' +
            '<span>' + v20Esc(v20T(f.k)) + '</span><em>' + f.sz + ' · ' + v20Esc(v20FmtTime(f.t)) + '</em></div>';
        }).join('') +
      '</div>' +
    '</div>';
  var ps = $('#v20OdPause');
  if (ps) ps.addEventListener('click', function () { od.paused = !od.paused; v20Save(); v20RenderOneDrive(body); });
  var fr = $('#v20OdFree');
  if (fr) fr.addEventListener('click', function () {
    od.used = Math.max(12, od.used - 15);
    v20Save();
    v20RenderOneDrive(body);
  });
}

/* ============================================================
   4. 地图
   ============================================================ */
var V20_MAP_LOCS = [
  { k: 'maps_loc1', x: 52, y: 38 }, { k: 'maps_loc2', x: 68, y: 55 },
  { k: 'maps_loc3', x: 44, y: 70 }, { k: 'maps_loc4', x: 58, y: 62 },
  { k: 'maps_loc5', x: 40, y: 48 }
];
function v20RenderMaps(body) {
  var m = state.v20.maps;
  body.innerHTML =
    '<div class="v20-maps">' +
      '<div class="v20-maps-top">' +
        '<input class="v20-maps-search" id="v20MapsSearch" placeholder="' + v20Esc(v20T('maps_search_ph')) + '">' +
        '<button class="v20-btn" id="v20MapsGo">' + v20Esc(v20T('maps_search')) + '</button>' +
      '</div>' +
      '<div class="v20-maps-area" id="v20MapsArea">' +
        '<svg id="v20MapsSvg" viewBox="0 0 800 520" preserveAspectRatio="xMidYMid slice" style="transform:scale(' + m.zoom + ');transform-origin:center">' +
          '<rect width="800" height="520" fill="#e8f0e4"/>' +
          '<path d="M0 360 Q200 320 400 360 T800 340" fill="#bcd9f0" opacity=".7"/>' +
          '<path d="M120 120 Q260 100 380 180" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"/>' +
          '<path d="M60 280 L740 300" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/>' +
          '<path d="M300 40 L340 500" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/>' +
          '<path d="M520 60 L560 480" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>' +
          '<path d="M0 200 L800 220" fill="none" stroke="#ffe6a8" stroke-width="6"/>' +
          '<circle cx="180" cy="140" r="42" fill="#c7e6b8" opacity=".7"/>' +
          '<circle cx="640" cy="400" r="55" fill="#c7e6b8" opacity=".7"/>' +
          '<rect x="420" y="120" width="90" height="70" rx="6" fill="#d8d8d8" opacity=".5"/>' +
        '</svg>' +
        '<div class="v20-maps-pin" id="v20MapsPin" style="left:' + m.pin.x + '%;top:' + m.pin.y + '%">' +
          '<svg viewBox="0 0 24 24" fill="var(--accent,#6b4de6)"><path d="M12 2C8 2 5 5 5 9c0 5 7 13 7 13s7-8 7-13c0-4-3-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>' +
        '</div>' +
        '<div class="v20-maps-zoom">' +
          '<button id="v20MapsIn" title="' + v20Esc(v20T('maps_zoom_in')) + '">+</button>' +
          '<button id="v20MapsOut" title="' + v20Esc(v20T('maps_zoom_out')) + '">−</button>' +
        '</div>' +
        '<div class="v20-maps-fav"><b>' + v20Esc(v20T('maps_fav')) + '</b>' +
          V20_MAP_LOCS.map(function (l, i) { return '<button data-i="' + i + '">' + v20Esc(v20T(l.k)) + '</button>'; }).join('') +
        '</div>' +
        '<button class="v20-chip v20-maps-traffic' + (m.traffic ? ' on' : '') + '" id="v20MapsTraffic">' + v20Esc(v20T('maps_traffic')) + '</button>' +
      '</div>' +
    '</div>';
  var go = $('#v20MapsGo'), inp = $('#v20MapsSearch');
  function doSearch() {
    var v = (inp && inp.value || '').trim();
    if (!v) return;
    var hit = V20_MAP_LOCS.filter(function (l) { return v20T(l.k).indexOf(v) >= 0; })[0];
    if (hit) v20PinTo(hit.k, hit.x, hit.y);
    else v20PinTo(null, 20 + Math.random() * 60, 20 + Math.random() * 60);
    if (inp) inp.value = '';
  }
  if (go) go.addEventListener('click', doSearch);
  if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } });
  var fav = body.querySelector('.v20-maps-fav');
  if (fav) fav.addEventListener('click', function (e) {
    var b = e.target.closest('[data-i]'); if (!b) return;
    var l = V20_MAP_LOCS[+b.dataset.i]; if (l) v20PinTo(l.k, l.x, l.y);
  });
  var zin = $('#v20MapsIn'), zout = $('#v20MapsOut');
  if (zin) zin.addEventListener('click', function () { m.zoom = Math.min(2, +(m.zoom + 0.2).toFixed(2)); v20Save(); v20ApplyMapsZoom(); });
  if (zout) zout.addEventListener('click', function () { m.zoom = Math.max(0.6, +(m.zoom - 0.2).toFixed(2)); v20Save(); v20ApplyMapsZoom(); });
  var tr = $('#v20MapsTraffic');
  if (tr) tr.addEventListener('click', function () { m.traffic = !m.traffic; v20Save(); tr.classList.toggle('on', m.traffic); toast(v20T('maps_traffic_on')); });
}
function v20ApplyMapsZoom() {
  var svg = $('#v20MapsSvg'); if (svg) svg.style.transform = 'scale(' + state.v20.maps.zoom + ')';
}
function v20PinTo(labelKey, x, y) {
  var m = state.v20.maps;
  m.pin = { x: x, y: y, label: labelKey || 'maps_here' };
  v20Save();
  var pin = $('#v20MapsPin');
  if (pin) { pin.style.left = x + '%'; pin.style.top = y + '%'; }
}

/* ============================================================
   5. 录音机
   ============================================================ */
function v20FmtDur(ms) {
  var s = Math.floor(ms / 1000), m = Math.floor(s / 60); s = s % 60;
  return m + ':' + ('0' + s).slice(-2);
}
function v20RenderRecorder(body) {
  var rec = state.v20.recorder;
  var list = rec.recordings.slice().sort(function (a, b) { return b.ts - a.ts; });
  body.innerHTML =
    '<div class="v20-rec' + (V20.recTimer ? ' rec' : '') + '">' +
      '<div class="v20-rec-top">' +
        '<button class="v20-rec-btn' + (V20.recTimer ? ' rec' : '') + '" id="v20RecBtn" aria-label="rec">' +
          '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="7"/></svg>' +
        '</button>' +
        '<div class="v20-rec-timer" id="v20RecTimer">' + v20Esc(v20FmtDur(V20.recTimer ? Date.now() - V20.recStart + V20.recElapsed : V20.recElapsed)) + '</div>' +
        '<div class="v20-rec-wave" id="v20RecWave"></div>' +
      '</div>' +
      '<div class="v20-sec">' + v20Esc(v20T('rec_list')) + ' · ' + list.length + '</div>' +
      '<div class="v20-rec-list">' +
        (list.length ? list.map(function (r) {
          return '<div class="v20-rec-item" data-id="' + r.id + '">' +
            '<button class="v20-rec-play" data-act="play"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></button>' +
            '<div style="flex:1"><b>' + v20Esc(r.name) + '</b><em>' + v20Esc(r.dur) + ' · ' + v20Esc(v20FmtTime(r.ts)) + '</em></div>' +
          '</div>';
        }).join('') : '<div class="v20-empty">' + v20Esc(v20T('rec_empty')) + '</div>') +
      '</div>' +
    '</div>';
  var wave = $('#v20RecWave');
  if (wave && !wave.children.length) {
    var h = ''; for (var i = 0; i < 18; i++) h += '<i></i>'; wave.innerHTML = h;
  }
  var btn = $('#v20RecBtn');
  if (btn) btn.addEventListener('click', v20RecToggle);
  var lst = body.querySelector('.v20-rec-list');
  if (lst) lst.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    toast(v20T('rec_play'));
  });
  if (V20.recTimer) v20RecTick();
}
function v20RecTick() {
  var t = $('#v20RecTimer');
  // v24.0：录音窗口关闭后自动停止计时器，避免永久空转
  if (!t) {
    if (V20.recTimer) { clearInterval(V20.recTimer); V20.recTimer = 0; }
    V20.recElapsed += Date.now() - V20.recStart;
    try { v20Save(); } catch (e) {}
    return;
  }
  t.textContent = v20FmtDur(Date.now() - V20.recStart + V20.recElapsed);
}
function v20RecToggle() {
  if (V20.recTimer) {
    clearInterval(V20.recTimer); V20.recTimer = 0;
    V20.recElapsed += Date.now() - V20.recStart;
    var dur = v20FmtDur(V20.recElapsed);
    var rec = state.v20.recorder;
    rec.recordings.push({ id: 'rc' + Date.now(), name: v20T('rec_name1') + ' ' + (rec.recordings.length + 1), dur: dur, ts: Date.now() });
    if (rec.recordings.length > 30) rec.recordings = rec.recordings.slice(-30);
    V20.recElapsed = 0;
    v20Save();
    v20RefreshRecorder();
  } else {
    V20.recStart = Date.now();
    V20.recTimer = setInterval(v20RecTick, 500);
    v20RefreshRecorder();
  }
}
function v20RefreshRecorder() {
  var w = document.querySelector('.app-window[data-type="recorder"]');
  if (w) v20RenderRecorder(w.querySelector('.win-body'));
}

/* ============================================================
   6. 附近共享
   ============================================================ */
var V20_NB_DEVICES = [
  { k: 'nb_dev1', sig: 3 }, { k: 'nb_dev2', sig: 4 }, { k: 'nb_dev3', sig: 2 }
];
function v20NearbyToggle(force) {
  var on = force === undefined ? !state.v20.nearby.on : !!force;
  state.v20.nearby.on = on;
  V20.nearbyOn = on;
  if (V20.nearbyScan) { clearTimeout(V20.nearbyScan); V20.nearbyScan = 0; }
  v20Save();
  v20TileState();
  if (on) { v20RenderNearby(); toast(v20T('toast_nearby_on')); }
  else toast(v20T('toast_nearby_off'));
  v20SyncDesk();
}
function v20RenderNearby() {
  var nb = state.v20.nearby;
  var vis = $('#v20NbVis'); if (vis) vis.textContent = v20T(nb.visibility === 'everyone' ? 'nb_everyone' : 'nb_my_devices');
  var scan = $('#v20NbScan'); if (scan) scan.hidden = false;
  var list = $('#v20NbList'); if (list) list.innerHTML = '';
  V20.nearbyScan = setTimeout(function () {
    var l = $('#v20NbList'); if (!l) return;
    var s2 = $('#v20NbScan'); if (s2) s2.hidden = true;
    l.innerHTML = V20_NB_DEVICES.map(function (d) {
      var sig = '';
      for (var i = 0; i < 4; i++) sig += '<i style="height:' + (3 + i * 3) + 'px;' + (i < d.sig ? '' : 'opacity:.2') + '"></i>';
      return '<button class="v20-nb-dev" data-dev="' + d.k + '">' +
        '<span class="v20-av"><svg viewBox="0 0 24 24"><use href="#v20-nearby"/></svg></span>' +
        '<span><b>' + v20Esc(v20T(d.k)) + '</b><span>' + v20Esc(v20T('nb_devices')) + '</span></span>' +
        '<span class="v20-sig">' + sig + '</span>' +
        '</button>';
    }).join('');
  }, 900);
}
function v20BindNearby() {
  var c = $('#v20NbClose');
  if (c) c.addEventListener('click', function () { v20NearbyToggle(false); });
  var list = $('#v20NbList');
  if (list) list.addEventListener('click', function (e) {
    var b = e.target.closest('[data-dev]'); if (!b) return;
    var key = b.dataset.dev;
    var prog = document.createElement('div');
    prog.className = 'v20-nb-prog'; prog.innerHTML = '<i></i>';
    b.appendChild(prog);
    var bar = prog.querySelector('i');
    var t0 = Date.now(), dur = 1500;
    var timer = setInterval(function () {
      var p = Math.min(100, Math.round((Date.now() - t0) / dur * 100));
      if (bar) bar.style.width = p + '%';
      if (p >= 100) {
        clearInterval(timer);
        setTimeout(function () {
          if (prog.parentNode) prog.remove();
          toast(v20T('nb_sent', { d: v20T(key) }));
        }, 260);
      }
    }, 80);
  });
}

/* ============================================================
   7. 移动热点
   ============================================================ */
function v20HotspotToggle(force) {
  var on = force === undefined ? !state.v20.hs.on : !!force;
  state.v20.hs.on = on;
  V20.hsOn = on;
  v20Save();
  v20TileState();
  v20RenderHotspot();
  toast(v20T(on ? 'toast_hotspot_on' : 'toast_hotspot_off'));
  v20SyncDesk();
}
function v20RenderHotspot() {
  var hs = state.v20.hs;
  var st = $('#v20HsState'); if (st) st.textContent = v20T(hs.on ? 'hs_on' : 'hs_off');
  var body = $('#v20HsBody'); if (!body) return;
  var devs = hs.on ? [
    { k: 'hs_dev1', mac: '18:5E:0F:..' }, { k: 'hs_dev2', mac: 'AC:BC:32:..' }
  ] : [];
  body.innerHTML =
    '<div class="v20-hs-row"><span class="lab">' + v20Esc(v20T('hs_share')) + '</span>' +
      '<span class="v20-toggle' + (hs.on ? ' on' : '') + '" id="v20HsToggle"></span></div>' +
    '<div class="v20-hs-row"><span class="lab">' + v20Esc(v20T('hs_ssid')) + '</span><span class="val">DESKTOP-PC</span></div>' +
    '<div class="v20-hs-row"><span class="lab">' + v20Esc(v20T('hs_pass')) + '</span><span class="val">w11sim2024</span></div>' +
    '<div class="v20-hs-row"><span class="lab">' + v20Esc(v20T('hs_band')) + '</span>' +
      '<div class="v20-hs-chips">' +
        '<button data-band="5g" class="' + (hs.band === '5g' ? 'on' : '') + '">' + v20Esc(v20T('hs_band5')) + '</button>' +
        '<button data-band="2g" class="' + (hs.band === '2g' ? 'on' : '') + '">' + v20Esc(v20T('hs_band2')) + '</button>' +
      '</div></div>' +
    (hs.on ? '<div class="v20-sec" style="margin-top:4px">' + v20Esc(v20T('hs_devices')) + ' · ' + devs.length + '</div>' +
      '<div class="v20-hs-devs">' + devs.map(function (d) {
        return '<div class="v20-hs-dev"><span class="dot"></span><span>' + v20Esc(v20T(d.k)) + '</span><em>' + d.mac + '</em></div>';
      }).join('') + '</div>' : '');
  var tg = $('#v20HsToggle');
  if (tg) tg.addEventListener('click', function () { v20HotspotToggle(); });
  var chips = body.querySelector('.v20-hs-chips');
  if (chips) chips.addEventListener('click', function (e) {
    var b = e.target.closest('[data-band]'); if (!b) return;
    hs.band = b.dataset.band; v20Save(); v20RenderHotspot();
  });
}
function v20BindHotspot() {
  var c = $('#v20HsClose');
  if (c) c.addEventListener('click', function () { v20HotspotToggle(false); });
}

/* ============================================================
   快捷设置分发 + 快捷键
   ============================================================ */
function v20BindQuickSettings() {
  var grid = document.querySelector('.qp-grid');
  if (grid) grid.addEventListener('click', function (e) {
    var tile = e.target.closest('[data-v20]'); if (!tile) return;
    var a = tile.dataset.v20;
    if (a === 'nearby') v20NearbyToggle();
    else if (a === 'hotspot') v20HotspotToggle();
  });
}
function v20BindKeys() {
  document.addEventListener('keydown', function (e) {
    if (!v20OnDesk()) return;
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || (e.target && e.target.isContentEditable)) return;
    if (e.metaKey && !e.ctrlKey && !e.altKey) {
      var k = (e.key || '').toLowerCase();
      if (k === 'n') { e.preventDefault(); v20NearbyToggle(); }
    }
  });
}

/* ============================================================
   语言切换后刷新仍可见的动态面板与应用
   ============================================================ */
function v20OnLangChange() {
  v20RenderNearby();
  v20RenderHotspot();
  v20TileState();
  ['snip', 'security', 'onedrive', 'maps', 'recorder'].forEach(function (type) {
    var w = document.querySelector('.app-window[data-type="' + type + '"]');
    if (!w) return;
    var b = w.querySelector('.win-body');
    if (type === 'snip') v20RenderSnip(b);
    if (type === 'security') v20RenderSecurity(b);
    if (type === 'onedrive') v20RenderOneDrive(b);
    if (type === 'maps') v20RenderMaps(b);
    if (type === 'recorder') v20RenderRecorder(b);
  });
}

/* ============================================================
   初始化
   ============================================================ */
function v20Init() {
  v20Load();
  V20.nearbyOn = !!state.v20.nearby.on;
  V20.hsOn = !!state.v20.hs.on;
  v20BindNearby();
  v20BindHotspot();
  v20BindQuickSettings();
  v20BindKeys();
  v20RenderHotspot();
  v20TileState();
  v20SyncDesk();
  document.addEventListener('langchange', function () { setTimeout(v20OnLangChange, 40); });
}
v20Init();

window.__v20 = {
  nearby: function (on) { v20NearbyToggle(on); },
  hotspot: function (on) { v20HotspotToggle(on); },
  open: function (type) { window.__installer.openApp(type); },
  state: function () { return state.v20; }
};

/* ============================================================
   v20.1 引擎：密码 / PIN 登录凭据生效
   - 保存 OOBE 中设置的本地账户密码与 Windows Hello PIN
   - 锁屏按当前模式校验，错误提示并可重试
   - 设置 > 账户 中管理登录选项
   运行于主 IIFE 内（插入在 v20.js 之后、boot 之前）。
   ============================================================ */
var V201 = { pass: '', pin: '', mode: 'pass' };
var V201_KEY = 'win11_v201_cred';

function v201T(k, ctx) { return _t(k, ctx); }
function v201SaveCred() {
  try { localStorage.setItem(V201_KEY, JSON.stringify({ pass: V201.pass, pin: V201.pin })); } catch (e) {}
}
function v201LoadCred() {
  try {
    var raw = localStorage.getItem(V201_KEY);
    if (raw) {
      var o = JSON.parse(raw) || {};
      V201.pass = typeof o.pass === 'string' ? o.pass : '';
      V201.pin = typeof o.pin === 'string' ? o.pin : '';
    }
  } catch (e) { /* 损坏的本地数据忽略 */ }
}
function v201SetPass(v) {
  V201.pass = String(v == null ? '' : v);
  v201SaveCred();
  v201SyncLockUi();
}
function v201SetPin(v) {
  V201.pin = String(v == null ? '' : v);
  v201SaveCred();
  v201SyncLockUi();
}

/* ---- 锁屏 UI ---- */
function v201SyncLockUi() {
  var inp = $('#lockPass');
  var isPin = V201.mode === 'pin';
  if (inp) {
    inp.setAttribute('data-i18n-ph', isPin ? 'lock_pin_ph' : 'lock_pass_ph');
    inp.placeholder = v201T(isPin ? 'lock_pin_ph' : 'lock_pass_ph');
    inp.setAttribute('inputmode', isPin ? 'numeric' : 'text');
    inp.maxLength = isPin ? 20 : 64;
  }
  $$('#lockOpts [data-lockmode]').forEach(function (b) {
    b.classList.toggle('on', b.dataset.lockmode === V201.mode);
  });
  var none = !V201.pass && !V201.pin;
  var noEl = $('#lockNoCred');
  if (noEl) {
    noEl.textContent = none ? v201T('lock_no_cred') : '';
    noEl.hidden = !none;
  }
}
function v201ClearErr() {
  var el = $('#lockErr');
  if (el) { el.classList.remove('show'); el.textContent = ''; }
  var inp = $('#lockPass');
  if (inp) inp.classList.remove('wrong');
}
function v201ShowErr(msg) {
  var el = $('#lockErr');
  if (el) { el.textContent = msg; el.classList.add('show'); }
  var inp = $('#lockPass');
  if (inp) {
    inp.classList.remove('wrong');
    void inp.offsetWidth; /* 重新触发动画 */
    inp.classList.add('wrong');
    try { inp.focus(); inp.select(); } catch (e) {}
  }
}
function v201PrepareLock() {
  V201.mode = V201.pin ? 'pin' : 'pass';
  var inp = $('#lockPass');
  if (inp) inp.value = '';
  var opts = $('#lockOpts');
  if (opts) opts.classList.remove('open');
  v201ClearErr();
  v201SyncLockUi();
  later(function () {
    var p = $('#lockPass');
    if (p) { try { p.focus(); } catch (e) {} }
  }, 120);
}
function v201Submit() {
  var lk = $('#lockScreen');
  if (!lk) return;
  var inp = $('#lockPass');
  var val = inp ? inp.value : '';
  var isPin = V201.mode === 'pin';
  var expect = isPin ? V201.pin : V201.pass;
  if (expect) {
    if (val !== expect) {
      v201ShowErr(v201T(isPin ? 'lock_err_pin' : 'lock_err_pass'));
      return;
    }
  } else if (V201.pass || V201.pin) {
    /* 当前方式未设置，但另一种已设置：提示切换 */
    v201ShowErr(v201T(isPin ? 'lock_err_nopin' : 'lock_err_nopass'));
    return;
  }
  /* 校验通过，或两种凭据都未设置 */
  v201ClearErr();
  if (inp) inp.value = '';
  lk.classList.remove('open', 'stage-signin');
  toast(_t('lock_signin'));
}

function v201BindLock() {
  var box = $('#lockSignin');
  if (box) {
    /* 捕获阶段先于原有处理器，避免任何输入直接解锁 */
    box.addEventListener('click', function (e) {
      if (e.target.closest('#lockGo')) {
        e.preventDefault(); e.stopPropagation();
        v201Submit();
        return;
      }
      if (e.target.closest('#lockOptBtn')) {
        e.preventDefault(); e.stopPropagation();
        var opts = $('#lockOpts');
        if (opts) opts.classList.toggle('open');
        return;
      }
      var md = e.target.closest('[data-lockmode]');
      if (md) {
        e.preventDefault(); e.stopPropagation();
        V201.mode = md.dataset.lockmode;
        var list = $('#lockOpts');
        if (list) list.classList.remove('open');
        var inp = $('#lockPass');
        if (inp) inp.value = '';
        v201ClearErr();
        v201SyncLockUi();
        if (inp) { try { inp.focus(); } catch (err) {} }
      }
    }, true);
    box.addEventListener('keydown', function (e) {
      if (e.target && e.target.id === 'lockPass' && e.key === 'Enter') {
        e.preventDefault(); e.stopPropagation();
        v201Submit();
      }
    }, true);
  }
  var lk = $('#lockScreen');
  if (lk) lk.addEventListener('click', function (e) {
    if (e.target.closest('#lockSignin')) return;
    if (lk.classList.contains('stage-signin')) return;
    later(v201PrepareLock, 0);
  }, true);
}

/* ---- OOBE 凭据采集（只追加监听，不改原有校验） ---- */
function v201BindOobe() {
  var localNext = $('#localNext');
  if (localNext) localNext.addEventListener('click', function () {
    var u = $('#localUser'), p1 = $('#localPass'), p2 = $('#localPass2');
    if (!u || !p1 || !p2) return;
    if (!u.value.trim() || p1.value !== p2.value) return;
    v201SetPass(p1.value);
  });
  var helloNext = $('#helloNext');
  if (helloNext) helloNext.addEventListener('click', function () {
    var p1 = $('#helloPin'), p2 = $('#helloPin2');
    if (!p1 || !p2) return;
    var v1 = p1.value.trim(), v2 = p2.value.trim();
    if (v1.length >= 4 && v1 === v2) v201SetPin(v1);
  });
  var skip = $('#helloSkip');
  if (skip) skip.addEventListener('click', function () {
    /* 选择跳过即表示本机不设置 PIN */
    V201.pin = '';
    v201SaveCred();
    v201SyncLockUi();
  });
}

/* ---- 设置 > 账户 > 登录选项 ---- */
function v201SettingsHtml() {
  var hasP = !!V201.pass, hasN = !!V201.pin;
  function stateTag(on) {
    return '<em class="' + (on ? 'on' : '') + '">' + v201T(on ? 'set_cred_set' : 'set_cred_unset') + '</em>';
  }
  return '<div class="v201-sec">' +
    '<div class="v201-hd">' + v201T('set_signin_title') + '</div>' +
    '<div class="v201-sub">' + v201T('set_signin_desc') + '</div>' +
    '<div class="v201-row"><b>' + v201T('set_signin_pass') + '</b>' + stateTag(hasP) + '</div>' +
    '<div class="v201-grid">' +
      '<input class="inp" id="v201Pass" type="password" autocomplete="new-password" placeholder="' + v201T('set_signin_pass') + '">' +
      '<input class="inp" id="v201Pass2" type="password" autocomplete="new-password" placeholder="' + v201T('set_signin_pass') + '">' +
      '<button class="btn primary" data-v201="savepass">' + v201T('set_cred_save_pass') + '</button>' +
    '</div>' +
    '<div class="v201-row"><b>' + v201T('set_signin_pin') + '</b>' + stateTag(hasN) + '</div>' +
    '<div class="v201-grid">' +
      '<input class="inp" id="v201Pin" type="text" inputmode="numeric" maxlength="20" autocomplete="off" placeholder="' + v201T('set_cred_pin_rule') + '">' +
      '<input class="inp" id="v201Pin2" type="text" inputmode="numeric" maxlength="20" autocomplete="off" placeholder="' + v201T('set_cred_pin_rule') + '">' +
      '<button class="btn primary" data-v201="savepin">' + v201T('set_cred_save_pin') + '</button>' +
    '</div>' +
    '<div class="v201-actions"><button class="btn" data-v201="clear">' + v201T('set_cred_clear') + '</button></div>' +
  '</div>';
}
function v201InjectSettings(body) {
  var main = body && body.querySelector('.settings__main');
  if (!main || main.querySelector('.v201-sec')) return;
  var host = document.createElement('div');
  host.className = 'v201-host';
  host.innerHTML = v201SettingsHtml();
  main.appendChild(host);
  host.addEventListener('click', function (e) {
    var b = e.target.closest('[data-v201]');
    if (!b) return;
    e.stopPropagation();
    var act = b.dataset.v201;
    if (act === 'clear') {
      V201.pass = '';
      V201.pin = '';
      v201SaveCred();
      v201SyncLockUi();
      toast(v201T('set_cred_cleared'));
      AppWindows._renderSettings(body, 'account');
      return;
    }
    if (act === 'savepass') {
      var p1 = $('#v201Pass'), p2 = $('#v201Pass2');
      var a = p1 ? p1.value : '', c = p2 ? p2.value : '';
      if (!a) { toast(v201T('set_cred_empty')); return; }
      if (a !== c) { toast(v201T('set_cred_mismatch')); return; }
      v201SetPass(a);
      toast(v201T('set_cred_pass_saved'));
      AppWindows._renderSettings(body, 'account');
      return;
    }
    if (act === 'savepin') {
      var n1 = $('#v201Pin'), n2 = $('#v201Pin2');
      var x = n1 ? n1.value.trim() : '', y = n2 ? n2.value.trim() : '';
      if (!/^\d{4,20}$/.test(x)) { toast(v201T('set_cred_pin_rule')); return; }
      if (x !== y) { toast(v201T('set_cred_mismatch')); return; }
      v201SetPin(x);
      toast(v201T('set_cred_pin_saved'));
      AppWindows._renderSettings(body, 'account');
    }
  });
}
var _v201RenderSettings = AppWindows._renderSettings;
AppWindows._renderSettings = function (body, page) {
  var r = _v201RenderSettings.apply(this, arguments);
  if ((page || (body && body.dataset.settingsPage)) === 'account') v201InjectSettings(body);
  return r;
};

function v201Init() {
  v201LoadCred();
  v201BindLock();
  v201BindOobe();
  v201SyncLockUi();
  document.addEventListener('langchange', function () { v201SyncLockUi(); });
}
v201Init();

window.__v201 = {
  get pass() { return V201.pass; },
  get pin() { return V201.pin; },
  setPass: v201SetPass,
  setPin: v201SetPin,
  openLock: function () { openLockScreen(); },
  state: V201
};

/* ============================================================
   v21.0 引擎：邮件真实化（SMTP 发送 / 账户配置 / IMAP 收件）
   依赖本地 serve.py 提供的 /api/mail/* 接口；运行于主 IIFE 内。
   ============================================================ */
var V21 = { cfg: null };
var V21_MAIL_KEY = 'win11_v21_mailcfg';
var V21_PROVIDERS = {
  qq: { smtp: 'smtp.qq.com', port: 465, security: 'ssl', imap: 'imap.qq.com', imapPort: 993 },
  '163': { smtp: 'smtp.163.com', port: 465, security: 'ssl', imap: 'imap.163.com', imapPort: 993 },
  yeah: { smtp: 'smtp.yeah.net', port: 465, security: 'ssl', imap: 'imap.yeah.net', imapPort: 993 },
  '126': { smtp: 'smtp.126.com', port: 465, security: 'ssl', imap: 'imap.126.com', imapPort: 993 },
  gmail: { smtp: 'smtp.gmail.com', port: 587, security: 'starttls', imap: 'imap.gmail.com', imapPort: 993 },
  outlook: { smtp: 'smtp.office365.com', port: 587, security: 'starttls', imap: 'outlook.office365.com', imapPort: 993 },
  custom: { smtp: '', port: 465, security: 'ssl', imap: '', imapPort: 993 }
};

function v21T(k, ctx) { return _t(k, ctx); }
function v21Esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function v21Cfg() {
  if (!V21.cfg) {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(V21_MAIL_KEY) || '{}') || {}; } catch (e) { saved = {}; }
    V21.cfg = Object.assign({
      provider: 'custom', host: '', port: 465, security: 'ssl',
      user: '', password: '', from: '', imapHost: '', imapPort: 993, imapSecurity: 'ssl'
    }, saved);
  }
  return V21.cfg;
}
function v21SaveCfg() {
  try { localStorage.setItem(V21_MAIL_KEY, JSON.stringify(v21Cfg())); } catch (e) {}
}
function v21Ready() {
  var c = v21Cfg();
  return !!(c.host && c.user && c.password);
}
function v21Api(path, payload) {
  return fetch(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    cache: 'no-store', body: JSON.stringify(payload)
  }).then(function (r) {
    return r.json().catch(function () { return { ok: false, error: 'HTTP ' + r.status }; });
  });
}

/* ---- 侧栏：账户状态 + 设置 / 同步入口 ---- */
function v21UpdateAcct(body) {
  var el = body.querySelector('#v21Macct');
  if (!el) return;
  var c = v21Cfg();
  el.textContent = v21Ready() ? v21T('mail_configured_as', { a: c.from || c.user }) : v21T('mail_not_configured');
  el.classList.toggle('on', v21Ready());
}
function v21EnhanceMail(body) {
  var side = body.querySelector('.m16-side');
  if (side && !side.querySelector('.v21-mside')) {
    var box = document.createElement('div');
    box.className = 'v21-mside';
    box.innerHTML =
      '<div class="v21-macct" id="v21Macct"></div>' +
      '<button type="button" class="v21-mbtn" data-v21="settings">' + v21T('mail_smtp_settings') + '</button>' +
      '<button type="button" class="v21-mbtn" data-v21="sync">' + v21T('mail_sync') + '</button>';
    side.appendChild(box);
  }
  v21UpdateAcct(body);
}
function v21ComposeHint(body) {
  var form = body.querySelector('.m16-form');
  if (!form || form.querySelector('.v21-from')) return;
  var hd = form.querySelector('.m16-fh');
  var div = document.createElement('div');
  div.className = 'v21-from';
  div.innerHTML = '<span>' + (v21Ready()
    ? v21Esc(v21T('mail_configured_as', { a: v21Cfg().from || v21Cfg().user }))
    : v21Esc(v21T('mail_not_configured'))) + '</span>' +
    '<button type="button" data-v21="settings">' + v21T('mail_smtp_settings') + '</button>';
  if (hd && hd.nextSibling) form.insertBefore(div, hd.nextSibling);
  else form.appendChild(div);
}

/* ---- SMTP / IMAP 配置面板 ---- */
function v21ReadCfgForm(main) {
  var c = v21Cfg();
  c.provider = main.querySelector('#v21Prov').value;
  c.host = main.querySelector('#v21Host').value.trim();
  c.port = Number(main.querySelector('#v21Port').value) || 465;
  c.security = main.querySelector('#v21Sec').value;
  c.user = main.querySelector('#v21User').value.trim();
  c.password = main.querySelector('#v21Pwd').value;
  c.from = main.querySelector('#v21From').value.trim();
  c.imapHost = main.querySelector('#v21Imap').value.trim();
  c.imapPort = Number(main.querySelector('#v21ImapPort').value) || 993;
  c.imapSecurity = main.querySelector('#v21ImapSec').value;
  return c;
}
function v21MailSettings(body, notice) {
  var main = body.querySelector('#m16Main');
  if (!main) return;
  var c = v21Cfg();
  var provOpts = Object.keys(V21_PROVIDERS).map(function (k) {
    var label = k === 'custom' ? v21T('mail_provider_custom') : (k === 'qq' ? 'QQ 邮箱' : (k === '163' ? '163 邮箱' : (k === 'yeah' ? 'Yeah.net 邮箱' : (k === '126' ? '126 邮箱' : (k === 'gmail' ? 'Gmail' : 'Outlook')))));
    return '<option value="' + k + '"' + (c.provider === k ? ' selected' : '') + '>' + label + '</option>';
  }).join('');
  var secOpts = [['ssl', 'mail_sec_ssl'], ['starttls', 'mail_sec_starttls'], ['none', 'mail_sec_none']].map(function (p) {
    return '<option value="' + p[0] + '"' + (c.security === p[0] ? ' selected' : '') + '>' + v21T(p[1]) + '</option>';
  }).join('');
  main.innerHTML =
    '<div class="v21-mcfg">' +
      '<div class="m16-fh"><b>' + v21T('mail_smtp_settings') + '</b><button class="m16-x" data-v21="closecfg">×</button></div>' +
      (notice ? '<div class="v21-notice">' + v21Esc(notice) + '</div>' : '') +
      '<label>' + v21T('mail_provider') + '<select class="inp" id="v21Prov">' + provOpts + '</select></label>' +
      '<div class="v21-grid2">' +
        '<label>' + v21T('mail_smtp_host') + '<input class="inp" id="v21Host" value="' + v21Esc(c.host) + '" placeholder="smtp.example.com"></label>' +
        '<label>' + v21T('mail_smtp_port') + '<input class="inp" id="v21Port" type="number" value="' + c.port + '"></label>' +
      '</div>' +
      '<label>' + v21T('mail_security') + '<select class="inp" id="v21Sec">' + secOpts + '</select></label>' +
      '<label>' + v21T('mail_username') + '<input class="inp" id="v21User" value="' + v21Esc(c.user) + '" placeholder="you@example.com" autocomplete="off"></label>' +
      '<label>' + v21T('mail_password') + '<input class="inp" id="v21Pwd" type="password" value="' + v21Esc(c.password) + '" autocomplete="new-password"></label>' +
      '<label>' + v21T('mail_from_addr') + '<input class="inp" id="v21From" value="' + v21Esc(c.from) + '" placeholder="' + v21Esc(c.user || 'you@example.com') + '"></label>' +
      '<div class="v21-grid2">' +
        '<label>' + v21T('mail_imap_host') + '<input class="inp" id="v21Imap" value="' + v21Esc(c.imapHost) + '" placeholder="imap.example.com"></label>' +
        '<label>' + v21T('mail_imap_port') + '<input class="inp" id="v21ImapPort" type="number" value="' + c.imapPort + '"></label>' +
      '</div>' +
      '<label>' + v21T('mail_security') + '（IMAP）<select class="inp" id="v21ImapSec">' +
        [['ssl', 'mail_sec_ssl'], ['none', 'mail_sec_none']].map(function (p) {
          return '<option value="' + p[0] + '"' + (c.imapSecurity === p[0] ? ' selected' : '') + '>' + v21T(p[1]) + '</option>';
        }).join('') + '</select></label>' +
      '<div class="v21-hint">' + v21T('mail_cfg_hint') + '</div>' +
      '<div class="v21-cfgres" id="v21CfgRes"></div>' +
      '<div class="m16-fa">' +
        '<button class="btn" data-v21="testcfg">' + v21T('mail_test') + '</button>' +
        '<button class="btn primary" data-v21="savecfg">' + v21T('mail_save_cfg') + '</button>' +
      '</div>' +
    '</div>';
  main.querySelector('#v21Prov').addEventListener('change', function () {
    var p = V21_PROVIDERS[this.value];
    if (!p || this.value === 'custom') return;
    main.querySelector('#v21Host').value = p.smtp;
    main.querySelector('#v21Port').value = p.port;
    main.querySelector('#v21Sec').value = p.security;
    main.querySelector('#v21Imap').value = p.imap;
    main.querySelector('#v21ImapPort').value = p.imapPort;
    main.querySelector('#v21ImapSec').value = 'ssl';
  });
}

/* ---- IMAP 收件箱同步 ---- */
function v21SyncInbox(body) {
  if (!v21Ready()) { v21MailSettings(body, v21T('mail_need_cfg')); return; }
  var c = v21Cfg();
  var acct = body.querySelector('#v21Macct');
  if (acct) acct.textContent = v21T('mail_syncing');
  v21Api('/api/mail/inbox', {
    imapHost: c.imapHost || c.host, imapPort: c.imapPort, imapSecurity: c.imapSecurity,
    user: c.user, password: c.password, count: 10
  }).then(function (j) {
    v21UpdateAcct(body);
    if (!j || !j.ok) {
      toast(v21T('mail_sync_fail') + '：' + ((j && j.error) || 'unknown'));
      return;
    }
    var M = v16MailState();
    var added = 0;
    (j.messages || []).forEach(function (m) {
      var id = 'imap-' + m.id;
      if (M.items.some(function (x) { return x.id === id; })) return;
      M.items.unshift({
        id: id, from: m.from || 'unknown', to: c.user,
        subject: m.subject || '—', body: m.body || '',
        time: m.date || v16NowHM(), unread: true, starred: false,
        folder: 'inbox', real: true
      });
      added++;
    });
    M.folder = 'inbox';
    toast(v21T('mail_sync_done', { n: added }));
    v16RenderMail(body);
  }).catch(function (e) {
    v21UpdateAcct(body);
    toast(v21T('mail_sync_fail') + '：' + (e && e.message ? e.message : 'network'));
  });
}

/* ---- 真实发送：拦截原模拟发送 ---- */
function v21RealSend(body) {
  var main = body.querySelector('#m16Main');
  if (!main) return;
  var to = main.querySelector('#m16To');
  var sub = main.querySelector('#m16Sub');
  var txt = main.querySelector('#m16Body');
  var err = main.querySelector('#m16Err');
  var btn = main.querySelector('#m16Send');
  if (!to || !sub || !txt || !btn) return;
  var addr = to.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
    if (err) err.textContent = _t('mail_err_to');
    to.focus();
    return;
  }
  if (!v21Ready()) { v21MailSettings(body, v21T('mail_need_cfg')); return; }
  var c = v21Cfg();
  var subject = sub.value.trim() || '—';
  var content = txt.value;
  if (err) err.textContent = '';
  btn.disabled = true;
  btn.textContent = _t('mail_sending');
  function fail(msg) {
    if (!main.isConnected) return;
    if (err) err.textContent = msg;
    btn.disabled = false;
    btn.textContent = _t('mail_send');
  }
  v21Api('/api/mail/send', {
    host: c.host, port: c.port, security: c.security,
    user: c.user, password: c.password, from: c.from || c.user,
    to: addr, subject: subject, body: content
  }).then(function (j) {
    if (!j || !j.ok) { fail(v21T('mail_send_fail') + '：' + ((j && j.error) || 'unknown')); return; }
    var M = v16MailState();
    M.items.push({
      id: 's' + (M.seq++), from: c.from || c.user, to: addr, subject: subject,
      body: content, time: v16NowHM(), unread: false, starred: false,
      folder: 'sent', real: true
    });
    M.folder = 'sent';
    toast(v21T('mail_sent_real', { to: addr }));
    v8Log('Mail sent via SMTP: ' + subject);
    v16RenderMail(body);
    var mn = body.querySelector('#m16Main');
    if (mn) {
      mn.innerHTML = '<div class="m16-done"><b>' + v21T('mail_sent_real_ok') +
        ' <em class="v21-real">' + v21T('mail_real_badge') + '</em></b><span>' +
        v21Esc(subject) + '</span><em>' + v21Esc(addr) + '</em></div>';
    }
  }).catch(function (e) {
    fail(v21T('mail_send_fail') + '：' + (e && e.message ? e.message : 'network'));
  });
}

/* ---- 包装 v16 邮件渲染 ---- */
var _v21RenderMail = v16RenderMail;
v16RenderMail = function (body) {
  _v21RenderMail(body);
  v21EnhanceMail(body);
  if (body.dataset.v21Bound) return;
  body.dataset.v21Bound = '1';
  /* 捕获阶段拦截“发送”，改为真实 SMTP 投递 */
  body.addEventListener('click', function (e) {
    if (e.target.closest('#m16Send')) {
      e.preventDefault();
      e.stopPropagation();
      v21RealSend(body);
    }
  }, true);
  body.addEventListener('click', function (e) {
    var b = e.target.closest('[data-v21]');
    if (b) {
      e.preventDefault();
      var act = b.dataset.v21;
      if (act === 'settings') v21MailSettings(body);
      else if (act === 'sync') v21SyncInbox(body);
      else if (act === 'closecfg') {
        var mn = body.querySelector('#m16Main');
        if (mn) mn.innerHTML = '<div class="m16-empty">' + _t('mail_empty') + '</div>';
      } else if (act === 'savecfg') {
        var cfgS = v21ReadCfgForm(body.querySelector('#m16Main'));
        if (!cfgS.user || cfgS.user.indexOf('@') < 0) {
          var rs = body.querySelector('#v21CfgRes');
          rs.textContent = '邮箱账号需填完整地址，例如 you@yeah.net';
          rs.className = 'v21-cfgres bad';
          return;
        }
        v21SaveCfg();
        v21UpdateAcct(body);
        toast(v21T('mail_cfg_saved'));
      } else if (act === 'testcfg') {
        var cfg = v21ReadCfgForm(body.querySelector('#m16Main'));
        var res = body.querySelector('#v21CfgRes');
        if (!res) return;
        if (!cfg.user || cfg.user.indexOf('@') < 0) {
          res.textContent = '邮箱账号需填完整地址，例如 you@yeah.net';
          res.className = 'v21-cfgres bad';
          return;
        }
        res.textContent = v21T('mail_testing');
        res.className = 'v21-cfgres';
        v21Api('/api/mail/test', {
          host: cfg.host, port: cfg.port, security: cfg.security,
          user: cfg.user, password: cfg.password
        }).then(function (j) {
          if (!res) return;
          res.textContent = j && j.ok ? v21T('mail_test_ok') : ((j && j.error) || 'unknown');
          res.className = 'v21-cfgres ' + (j && j.ok ? 'ok' : 'bad');
        }).catch(function (err2) {
          if (res) { res.textContent = String(err2 && err2.message || err2); res.className = 'v21-cfgres bad'; }
        });
      }
      return;
    }
    if (e.target.closest('#m16New') || e.target.closest('[data-act="reply"]')) {
      later(function () { v21ComposeHint(body); }, 0);
    }
  });
};

window.__v21 = {
  cfg: v21Cfg,
  saveCfg: v21SaveCfg,
  ready: v21Ready,
  api: v21Api,
  state: V21
};

/* ============================================================
     v22.0 引擎：系统管理套件
     （打印机和扫描仪 / 蓝牙和其他设备 / 任务计划程序 / 事件查看器 / Windows 沙盒）
     ============================================================ */
  var V22_PRN_KEY = 'win11_v22_printers';
  var V22_BT_KEY = 'win11_v22_bluetooth';
  var V22_SCH_KEY = 'win11_v22_tasks';

  function v22T(k, ctx) { return _t(k, ctx); }
  function v22Load(key, fb) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fb : v; } catch (e) { return fb; }
  }
  function v22Save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }

  var v22RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    var body = win.querySelector('.win-body');
    if (type === 'printers') { v22RenderPrinters(body); return; }
    if (type === 'bluetooth') { v22RenderBluetooth(body); return; }
    if (type === 'scheduler') { v22RenderScheduler(body); return; }
    if (type === 'eventviewer') { v22RenderEvents(body); return; }
    if (type === 'sandbox') { v22RenderSandbox(body); return; }
    if (type === 'v22queue') { v22RenderQueue(body); return; }
    v22RenderOld.call(this, win, type, opts);
  };

  /* ---------- 打印机和扫描仪 ---------- */
  function v22PrnDefaults() {
    return [
      { id: 'pdf', name: 'Microsoft Print to PDF', status: 'ready', def: true },
      { id: 'onenote', name: 'OneNote (Desktop)', status: 'ready', def: false },
      { id: 'hp', name: 'HP LaserJet Pro M404', status: 'offline', def: false }
    ];
  }
  function v22PrnStatus(s) {
    return s === 'ready' ? v22T('prn_status_ready') : s === 'printing' ? v22T('prn_status_printing') : v22T('prn_status_offline');
  }
  function v22RenderPrinters(body) {
    body.className = 'v22-wrap';
    var printers = v22Load(V22_PRN_KEY, null) || v22PrnDefaults();
    function persist() { v22Save(V22_PRN_KEY, printers); }

    function rowHtml(p) {
      var badge = p.def ? '<span class="v22-badge">' + v22T('prn_default') + '</span>'
        : '<span class="v22-badge ' + (p.status === 'offline' ? 'warn' : 'gray') + '">' + v22PrnStatus(p.status) + '</span>';
      return '<div class="v22-row" data-prn="' + p.id + '">' +
        '<span class="ico"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M7 4h10v4H7z" fill="#4a5a6b"/><rect x="4" y="8" width="16" height="8" rx="1.6" fill="#0067c0"/><rect x="7" y="13" width="10" height="7" fill="#fff" stroke="#8b98aa" stroke-width=".8"/></svg></span>' +
        '<span class="meta"><b>' + p.name + '</b><span>' + v22PrnStatus(p.status) + (p.def ? ' · ' + v22T('prn_default') : '') + '</span></span>' +
        badge +
        '<span class="v22-actions">' +
          (p.def ? '' : '<button class="v22-btn" data-act="def">' + v22T('prn_set_default') + '</button>') +
          '<button class="v22-btn" data-act="queue">' + v22T('prn_queue') + '</button>' +
          '<button class="v22-btn danger" data-act="del">' + v22T('prn_remove') + '</button>' +
        '</span></div>';
    }
    function render() {
      body.innerHTML =
        '<div class="v22-head"><h3>' + v22T('prn_desc') + '</h3>' +
          '<button class="v22-btn primary" id="v22PrnAdd">' + v22T('prn_add') + '</button></div>' +
        '<div class="v22-list" id="v22PrnList">' + printers.map(rowHtml).join('') + '</div>' +
        '<div class="v22-scan" id="v22PrnScan"></div>';

      body.querySelector('#v22PrnAdd').addEventListener('click', function () {
        var scan = body.querySelector('#v22PrnScan');
        scan.textContent = v22T('prn_scanning');
        setTimeout(function () {
          var n = printers.length + 1;
          printers.push({ id: 'p' + Date.now(), name: 'Canon PIXMA TR4500 (' + n + ')', status: 'ready', def: false });
          persist(); render();
          toast(v22T('prn_added'));
        }, 1600);
      });
      body.querySelector('#v22PrnList').addEventListener('click', function (e) {
        var btn = e.target.closest('[data-act]'); if (!btn) return;
        var row = e.target.closest('[data-prn]'); if (!row) return;
        var p = printers.filter(function (x) { return x.id === row.dataset.prn; })[0];
        if (!p) return;
        var act = btn.dataset.act;
        if (act === 'def') { printers.forEach(function (x) { x.def = x.id === p.id; }); persist(); render(); }
        else if (act === 'del') { printers = printers.filter(function (x) { return x.id !== p.id; }); persist(); render(); toast(v22T('prn_removed')); }
        else if (act === 'queue') { AppWindows.open('v22queue', { multi: true, title: v22T('prn_queue_title') + ' — ' + p.name, width: 560, height: 380 }); }
      });
    }
    render();
  }

  /* 打印队列窗口 */
  var v22RenderQueueOld = null;
  function v22RenderQueue(body) {
    body.className = 'v22-wrap';
    var jobs = [];
    var timer = null;
    function render() {
      body.innerHTML =
        '<div class="v22-head"><h3>' + v22T('prn_queue_title') + '</h3>' +
          '<button class="v22-btn primary" id="v22JobAdd">' + v22T('prn_new_job') + '</button></div>' +
        '<div class="v22-prn-queue" id="v22Jobs">' +
          (jobs.length ? jobs.map(function (j, i) {
            return '<div class="v22-job" data-job="' + i + '">' +
              '<span class="meta"><b>' + j.doc + '</b><span>' + v22T('prn_pages') + ': ' + j.pages + '</span></span>' +
              '<span class="bar"><i style="width:' + j.pct + '%"></i></span>' +
              '<span class="pct">' + j.pct + '%</span>' +
              '<button class="v22-btn danger" data-act="cancel">' + v22T('prn_cancel_job') + '</button></div>';
          }).join('') : '<div class="v22-empty">' + v22T('prn_empty_queue') + '</div>') +
        '</div>';
      body.querySelector('#v22JobAdd').addEventListener('click', function () {
        var docs = ['report.docx', 'photo-beach.jpg', 'invoice.pdf', 'slides.pptx', 'notes.txt'];
        jobs.push({ doc: docs[Math.floor(Math.random() * docs.length)], pages: 1 + Math.floor(Math.random() * 12), pct: 0 });
        render(); start();
      });
      body.querySelectorAll('[data-act="cancel"]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          var row = e.target.closest('[data-job]');
          jobs.splice(Number(row.dataset.job), 1); render();
        });
      });
    }
    function start() {
      if (timer) return;
      timer = setInterval(function () {
        var alive = false;
        jobs.forEach(function (j) {
          if (j.pct < 100) { alive = true; j.pct = Math.min(100, j.pct + 4 + Math.floor(Math.random() * 8)); }
        });
        jobs = jobs.filter(function (j) { return j.pct < 100; });
        if (body && body.isConnected) render();
        // v24.0：移除冗余的自调用（interval 本身已持续调度，此处调用被守卫立即挡回）
        if (!alive) { clearInterval(timer); timer = null; return; }
      }, 700);
    }
    render();
  }

  /* ---------- 蓝牙和其他设备 ---------- */
  function v22BtDefaults() {
    return [
      { id: 'b1', name: 'WH-1000X 耳机', type: 'audio', conn: true, batt: 78 },
      { id: 'b2', name: 'Precision Mouse', type: 'mouse', conn: true, batt: 55 },
      { id: 'b3', name: 'Designer Keyboard', type: 'keyboard', conn: false, batt: null }
    ];
  }
  function v22RenderBluetooth(body) {
    body.className = 'v22-wrap';
    var on = v22Load(V22_BT_KEY, null); on = on == null ? true : on.on;
    var devices = v22Load(V22_BT_KEY + '_dev', null) || v22BtDefaults();
    function persist() { v22Save(V22_BT_KEY, { on: on }); v22Save(V22_BT_KEY + '_dev', devices); }
    var typeIcon = {
      audio: '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 13a8 8 0 0 1 16 0" fill="none" stroke="#0067c0" stroke-width="1.6"/><rect x="3" y="13" width="4" height="6" rx="1.4" fill="#0067c0"/><rect x="17" y="13" width="4" height="6" rx="1.4" fill="#0067c0"/></svg>',
      mouse: '<svg viewBox="0 0 24 24" width="24" height="24"><rect x="7" y="3" width="10" height="18" rx="5" fill="none" stroke="#0067c0" stroke-width="1.6"/><path d="M12 3v6" stroke="#0067c0" stroke-width="1.6"/></svg>',
      keyboard: '<svg viewBox="0 0 24 24" width="24" height="24"><rect x="3" y="7" width="18" height="11" rx="1.8" fill="none" stroke="#0067c0" stroke-width="1.5"/><path d="M6.5 10.5h1M9.5 10.5h1M12.5 10.5h1M15.5 10.5h1M6.5 14.5h11" stroke="#0067c0" stroke-width="1.2" stroke-linecap="round"/></svg>',
      phone: '<svg viewBox="0 0 24 24" width="24" height="24"><rect x="7.5" y="3" width="9" height="18" rx="2" fill="none" stroke="#0067c0" stroke-width="1.6"/><circle cx="12" cy="17.6" r="1" fill="#0067c0"/></svg>'
    };
    function devRow(d) {
      return '<div class="v22-row v22-bt-dev' + (d.conn === 'connecting' ? ' connecting' : '') + '" data-dev="' + d.id + '">' +
        '<span class="ico">' + (typeIcon[d.type] || typeIcon.audio) + '</span>' +
        '<span class="meta"><b>' + d.name + '</b><span>' +
          (d.conn === true ? v22T('bt_paired_ok') : d.conn === 'connecting' ? v22T('bt_connecting') : v22T('bt_paired')) +
        '</span></span>' +
        (d.batt != null ? '<span class="batt">' + v22T('bt_battery') + ' ' + d.batt + '%</span>' : '') +
        '<span class="v22-actions">' +
          (d.conn === true ? '<button class="v22-btn" data-act="disc">' + v22T('bt_disconnect') + '</button>'
            : d.conn === 'connecting' ? '<span class="v22-pulse"></span>'
            : '<button class="v22-btn primary" data-act="conn">' + v22T('bt_connect') + '</button>') +
          '<button class="v22-btn danger" data-act="del">' + v22T('bt_remove') + '</button>' +
        '</span></div>';
    }
    function render() {
      body.innerHTML =
        '<div class="v22-head"><h3>' + v22T('bt_desc') + '</h3>' +
          '<button class="v22-switch' + (on ? ' on' : '') + '" id="v22BtSw" aria-label="bluetooth"></button></div>' +
        '<div class="v22-sec">' + v22T('bt_devices') + '</div>' +
        '<div class="v22-list" id="v22BtList">' +
          (on ? devices.map(devRow).join('') : '<div class="v22-empty">' + v22T('bt_off_hint') + '</div>') +
        '</div>' +
        (on ? '<button class="v22-btn" id="v22BtScan">' + v22T('bt_add_device') + '</button><div class="v22-scan" id="v22BtScanMsg"></div>' : '');

      body.querySelector('#v22BtSw').addEventListener('click', function () {
        on = !on; persist(); render();
      });
      if (!on) return;
      body.querySelector('#v22BtScan').addEventListener('click', function () {
        var msg = body.querySelector('#v22BtScanMsg');
        msg.textContent = v22T('bt_scanning');
        setTimeout(function () {
          var pool = [
            { name: 'Surface Headphones', type: 'audio' },
            { name: 'Arc Mouse', type: 'mouse' },
            { name: 'Ergo Keyboard', type: 'keyboard' },
            { name: 'Android Phone', type: 'phone' }
          ];
          var pick = pool[Math.floor(Math.random() * pool.length)];
          devices.push({ id: 'd' + Date.now(), name: pick.name, type: pick.type, conn: false, batt: null });
          persist(); render();
        }, 1500);
      });
      body.querySelector('#v22BtList').addEventListener('click', function (e) {
        var btn = e.target.closest('[data-act]'); if (!btn) return;
        var row = e.target.closest('[data-dev]'); if (!row) return;
        var d = devices.filter(function (x) { return x.id === row.dataset.dev; })[0];
        if (!d) return;
        var act = btn.dataset.act;
        if (act === 'disc') { d.conn = false; persist(); render(); }
        else if (act === 'del') { devices = devices.filter(function (x) { return x.id !== d.id; }); persist(); render(); }
        else if (act === 'conn') {
          d.conn = 'connecting'; persist(); render();
          setTimeout(function () {
            d.conn = true; d.batt = 40 + Math.floor(Math.random() * 60);
            persist();
            if (body && body.isConnected) render();
            toast(v22T('bt_paired_ok') + ' · ' + d.name);
          }, 1800);
        }
      });
    }
    render();
  }

  /* ---------- 任务计划程序 ---------- */
  function v22SchDefaults() {
    return [
      { id: 't1', name: 'Disk Cleanup', trigger: 'weekly', action: 'cleanmgr.exe', last: null, next: null, status: 'ready', hist: [] },
      { id: 't2', name: 'Check Updates', trigger: 'daily', action: 'usoclient.exe ScanInstallWait', last: null, next: null, status: 'ready', hist: [] },
      { id: 't3', name: 'Welcome Toast', trigger: 'logon', action: 'msg.exe * hello', last: null, next: null, status: 'ready', hist: [] }
    ];
  }
  function v22SchTrig(t) {
    return t === 'daily' ? v22T('sch_daily') : t === 'weekly' ? v22T('sch_weekly') : v22T('sch_logon');
  }
  function v22RenderScheduler(body) {
    body.className = 'v22-wrap';
    var tasks = v22Load(V22_SCH_KEY, null) || v22SchDefaults();
    function persist() { v22Save(V22_SCH_KEY, tasks); }
    function nowStr() {
      var d = new Date();
      function p(n) { return String(n).padStart(2, '0'); }
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    }
    function rowHtml(t) {
      return '<div class="v22-row" data-task="' + t.id + '">' +
        '<span class="ico"><svg viewBox="0 0 24 24" width="24" height="24"><rect x="3.5" y="4.5" width="17" height="16" rx="2" fill="none" stroke="#0f7b6c" stroke-width="1.4"/><path d="M7 9h10M7 13h10" stroke="#0f7b6c" stroke-width="1.3" stroke-linecap="round"/><circle cx="17.5" cy="17" r="3.4" fill="#0f7b6c"/><path d="M17.5 15.4v1.8l1.2.9" stroke="#fff" stroke-width="1" fill="none" stroke-linecap="round"/></svg></span>' +
        '<span class="meta"><b>' + t.name + '</b><span>' + v22SchTrig(t.trigger) + ' · ' + t.action + '</span></span>' +
        '<span class="v22-badge ' + (t.status === 'running' ? 'blue' : t.status === 'done' ? '' : 'gray') + '">' +
          (t.status === 'running' ? v22T('sch_running') : t.status === 'done' ? v22T('sch_done') : v22T('sch_ready')) + '</span>' +
        '<span class="v22-actions">' +
          '<button class="v22-btn primary" data-act="run">' + v22T('sch_run') + '</button>' +
          '<button class="v22-btn danger" data-act="del">' + v22T('sch_remove') + '</button>' +
        '</span></div>';
    }
    function render() {
      body.innerHTML =
        '<div class="v22-head"><h3>' + v22T('sch_desc') + '</h3>' +
          '<button class="v22-btn primary" id="v22SchNew">' + v22T('sch_create') + '</button></div>' +
        '<div class="v22-list" id="v22SchList">' + tasks.map(rowHtml).join('') + '</div>' +
        '<div id="v22SchForm"></div>';
      body.querySelector('#v22SchNew').addEventListener('click', function () {
        var host = body.querySelector('#v22SchForm');
        if (host.innerHTML) { host.innerHTML = ''; return; }
        host.innerHTML = '<div class="v22-sch-form">' +
          '<label>' + v22T('sch_name') + '<input class="inp" id="v22SchName" type="text" placeholder="My Task"></label>' +
          '<label>' + v22T('sch_action') + '<input class="inp" id="v22SchAct" type="text" placeholder="notepad.exe"></label>' +
          '<label>' + v22T('sch_trigger') +
            '<span class="v22-seg" id="v22SchSeg">' +
              '<button type="button" data-trg="daily" class="on">' + v22T('sch_daily') + '</button>' +
              '<button type="button" data-trg="weekly">' + v22T('sch_weekly') + '</button>' +
              '<button type="button" data-trg="logon">' + v22T('sch_logon') + '</button>' +
            '</span></label>' +
          '<button class="v22-btn primary" id="v22SchSave">' + v22T('mail_save_cfg') + '</button>' +
        '</div>';
        var trg = 'daily';
        host.querySelector('#v22SchSeg').addEventListener('click', function (e) {
          var b = e.target.closest('[data-trg]'); if (!b) return;
          trg = b.dataset.trg;
          host.querySelectorAll('#v22SchSeg button').forEach(function (x) { x.classList.toggle('on', x === b); });
        });
        host.querySelector('#v22SchSave').addEventListener('click', function () {
          var name = host.querySelector('#v22SchName').value.trim() || 'My Task';
          var action = host.querySelector('#v22SchAct').value.trim() || 'notepad.exe';
          tasks.push({ id: 't' + Date.now(), name: name, trigger: trg, action: action, last: null, next: nowStr(), status: 'ready', hist: [] });
          persist(); render();
        });
      });
      body.querySelector('#v22SchList').addEventListener('click', function (e) {
        var btn = e.target.closest('[data-act]'); if (!btn) return;
        var row = e.target.closest('[data-task]'); if (!row) return;
        var t = tasks.filter(function (x) { return x.id === row.dataset.task; })[0];
        if (!t) return;
        if (btn.dataset.act === 'del') { tasks = tasks.filter(function (x) { return x.id !== t.id; }); persist(); render(); return; }
        t.status = 'running'; t.last = nowStr(); t.hist.push(nowStr() + ' → ' + v22T('sch_running'));
        persist(); render();
        setTimeout(function () {
          t.status = 'done'; t.hist.push(nowStr() + ' → ' + v22T('sch_done'));
          persist();
          if (body && body.isConnected) render();
        }, 2000);
      });
    }
    render();
  }

  /* ---------- 事件查看器 ---------- */
  function v22EvSeed() {
    var src = [
      ['error', 'Application', 'app_crash_1', 'Explorer.exe stopped working. Faulting module: shell32.dll. Exception code 0xc0000005 at offset 0x1f2a4.'],
      ['warning', 'System', 'ev_disk_warn', 'Disk D: has less than 10% free space. Cleanup is recommended to keep performance stable.'],
      ['info', 'System', 'ev_boot_info', 'The system has started without problems. Boot time 18.4s, fast startup enabled.'],
      ['error', 'System', 'ev_net_err', 'Network adapter "Wi-Fi 6E" failed to start (status 0x80070002). Restarting the adapter may fix it.'],
      ['info', 'Application', 'ev_update_ok', 'Feature update 22.0 installed successfully. Restart required: no.'],
      ['warning', 'Application', 'ev_perm_warn', 'App "Photos" was denied access to location. Check privacy settings to allow.'],
      ['info', 'Security', 'ev_login_info', 'Successful local logon. Credential type: PIN. Device is trusted.'],
      ['error', 'Application', 'ev_svc_err', 'Service "Print Spooler" terminated unexpectedly. It has been restarted automatically.']
    ];
    var out = [], t = Date.now();
    for (var i = 0; i < 18; i++) {
      var s = src[i % src.length];
      out.push({ lv: s[0], src: s[1], key: s[2], detail: s[3], time: new Date(t - i * 3600e3 * (1 + (i % 5))) });
    }
    return out;
  }
  function v22RenderEvents(body) {
    body.className = 'v22-wrap';
    var logs = v22EvSeed();
    var filter = 'all';
    var sel = null;
    function lvLabel(lv) { return lv === 'error' ? v22T('ev_error') : lv === 'warning' ? v22T('ev_warning') : v22T('ev_info'); }
    function fmtTime(d) {
      function p(n) { return String(n).padStart(2, '0'); }
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
    }
    function render() {
      var list = logs.filter(function (l) { return filter === 'all' || l.lv === filter; });
      body.innerHTML =
        '<div class="v22-head"><h3>' + v22T('ev_desc') + '</h3>' +
          '<button class="v22-btn" id="v22EvRefresh">' + v22T('ev_refresh') + '</button></div>' +
        '<div class="v22-ev-filters">' +
          ['all', 'error', 'warning', 'info'].map(function (f) {
            return '<button data-f="' + f + '" class="' + (filter === f ? 'on' : '') + '">' +
              (f === 'all' ? v22T('ev_filter_all') : lvLabel(f)) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="v22-list" id="v22EvList">' +
          list.map(function (l, i) {
            return '<div class="v22-row v22-ev-item" data-ev="' + i + '">' +
              '<span class="lv ' + l.lv + '"></span>' +
              '<span class="meta"><b>' + v22T(l.key) + '</b><span>' + l.src + ' · ' + fmtTime(l.time) + '</span></span>' +
              '<span class="v22-badge ' + (l.lv === 'error' ? 'warn' : l.lv === 'warning' ? 'gray' : 'blue') + '">' + lvLabel(l.lv) + '</span>' +
            '</div>';
          }).join('') || '<div class="v22-empty">' + v22T('prn_empty_queue') + '</div>' +
        '</div>' +
        '<div id="v22EvDetail"></div>';

      body.querySelectorAll('.v22-ev-filters button').forEach(function (b) {
        b.addEventListener('click', function () { filter = b.dataset.f; render(); });
      });
      body.querySelector('#v22EvRefresh').addEventListener('click', function () {
        logs.unshift({ lv: 'info', src: 'System', key: 'ev_refresh_info', detail: v22T('ev_refresh_detail'), time: new Date() });
        render();
      });
      body.querySelector('#v22EvList').addEventListener('click', function (e) {
        var item = e.target.closest('[data-ev]'); if (!item) return;
        var l = list[Number(item.dataset.ev)];
        body.querySelector('#v22EvDetail').innerHTML =
          '<div class="v22-ev-detail"><b>' + v22T(l.key) + '</b>\n' + v22T('ev_source') + ': ' + l.src + '\n' + v22T('ev_time') + ': ' + fmtTime(l.time) + '\n\n' + l.detail + '</div>';
      });
    }
    render();
  }

  /* ---------- Windows 沙盒 ---------- */
  function v22RenderSandbox(body) {
    body.className = 'v22-wrap';
    var running = false, starting = false;
    function render() {
      body.innerHTML =
        '<div class="v22-head"><h3>' + v22T('sb_desc') + '</h3>' +
          (running || starting ? '<button class="v22-btn danger" id="v22SbClose">' + v22T('sb_close_all') + '</button>' : '<button class="v22-btn primary" id="v22SbGo">' + v22T('sb_launch') + '</button>') +
        '</div>' +
        '<div class="v22-sb-stage" id="v22SbStage">' +
          (starting ? '<div class="v22-sb-ring"></div><div class="v22-sb-msg" id="v22SbMsg">' + v22T('sb_starting') + '</div>'
            : running ?
              '<div class="v22-sb-desktop on">' +
                '<div class="v22-sb-dt-bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span>' +
                '<span style="margin-left:auto;font-size:10.5px;color:rgba(255,255,255,.85)">' + v22T('sb_running') + '</span></div>' +
              '</div>'
            : '<div class="v22-sb-msg">' + v22T('sb_idle') + '</div>') +
        '</div>' +
        '<div class="v22-sb-note">' + v22T('sb_discard_note') + '</div>';

      var go = body.querySelector('#v22SbGo');
      if (go) go.addEventListener('click', function () {
        starting = true; render();
        setTimeout(function () {
          var m = body.querySelector('#v22SbMsg');
          if (m) m.textContent = v22T('sb_phase2');
          setTimeout(function () {
            starting = false; running = true;
            if (body && body.isConnected) render();
            toast(v22T('sb_running'));
          }, 1600);
        }, 1600);
      });
      var close = body.querySelector('#v22SbClose');
      if (close) close.addEventListener('click', function () {
        starting = false; running = false; render();
        toast(v22T('sb_discarded'));
      });
    }
    render();
  }

  /* v22：窗口标题与图标 */
  var v22TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    var map = {
      printers: _t('app_printers'), bluetooth: _t('app_bluetooth'),
      scheduler: _t('app_scheduler'), eventviewer: _t('app_eventviewer'),
      sandbox: 'Windows Sandbox'
    };
    return map[type] || v22TitleOld.call(this, type);
  };
  var v22IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'printers')
      return '<svg viewBox="0 0 16 16"><path d="M4.5 2.5h7V5h-7z" fill="#4a5a6b"/><rect x="2.5" y="5" width="11" height="5.5" rx="1" fill="#0067c0"/><rect x="4.5" y="8.5" width="7" height="5" fill="#fff" stroke="#8b98aa" stroke-width=".6"/></svg>';
    if (type === 'bluetooth')
      return '<svg viewBox="0 0 16 16" fill="none"><path d="M7.5 1.5l4 3.4-4 3.4V1.5zM7.5 7.7l4 3.4-4 3.4V7.7z" stroke="#0067c0" stroke-width="1.2" stroke-linejoin="round"/><path d="M7.5 5.4L4 10.6" stroke="#0067c0" stroke-width="1.2" stroke-linecap="round"/></svg>';
    if (type === 'scheduler')
      return '<svg viewBox="0 0 16 16" fill="none"><rect x="2.5" y="3" width="11" height="10.5" rx="1.4" stroke="#0f7b6c" stroke-width="1.1"/><path d="M4.8 6h6.4M4.8 8.6h6.4" stroke="#0f7b6c" stroke-width="1" stroke-linecap="round"/><circle cx="11.6" cy="11.4" r="2.6" fill="#0f7b6c"/><path d="M11.6 10.3v1.2l.8.6" stroke="#fff" stroke-width=".8" fill="none" stroke-linecap="round"/></svg>';
    if (type === 'eventviewer')
      return '<svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="11" height="11" rx="1.4" fill="#f5c04a"/><path d="M4.8 5.6h6.4M4.8 8h6.4M4.8 10.4h4" stroke="#fff" stroke-width="1" stroke-linecap="round"/><circle cx="11.4" cy="10.8" r="2.2" fill="#c43d3d"/><path d="M11.4 9.8v1.2" stroke="#fff" stroke-width=".8" stroke-linecap="round"/><circle cx="11.4" cy="11.8" r=".4" fill="#fff"/></svg>';
    if (type === 'sandbox')
      return '<svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="11" height="11" rx="1.6" fill="none" stroke="#5c2d91" stroke-width="1.1" stroke-dasharray="2.4 1.6"/><rect x="5.8" y="5.8" width="4.4" height="4.4" rx=".8" fill="#5c2d91"/></svg>';
    return v22IconOld.call(this, type);
  };

/* ============================================================
     v23.0 引擎：高级系统工具
     （设备管理器 / 磁盘管理 / 注册表编辑器 / Windows 终端 / 服务）
     风格与 v22.0 保持一致：AppWindows 钩子 + localStorage 状态 + _t 文案
     ============================================================ */
  var V23_DEV_KEY = 'win11_v23_devices';
  var V23_DISK_KEY = 'win11_v23_disks';
  var V23_REG_KEY = 'win11_v23_registry';
  var V23_SVC_KEY = 'win11_v23_services';

  function v23T(k, ctx) { return _t(k, ctx); }
  function v23Load(key, fb) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fb : v; } catch (e) { return fb; }
  }
  function v23Save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function v23Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v23Pad(n) { return String(n).padStart(2, '0'); }
  function v23Now() {
    var d = new Date();
    return d.getFullYear() + '-' + v23Pad(d.getMonth() + 1) + '-' + v23Pad(d.getDate()) +
      ' ' + v23Pad(d.getHours()) + ':' + v23Pad(d.getMinutes()) + ':' + v23Pad(d.getSeconds());
  }

  var v23RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    var body = win.querySelector('.win-body');
    if (!body) return v23RenderOld.call(this, win, type, opts);
    if (type === 'devmgr') return v23RenderDev(body);
    if (type === 'diskmgmt') return v23RenderDisk(body);
    if (type === 'regedit') return v23RenderReg(body);
    if (type === 'wt') return v23RenderTerm(body);
    if (type === 'services') return v23RenderServices(body);
    return v23RenderOld.call(this, win, type, opts);
  };

  /* ---------- 设备管理器 ---------- */
  var V23_DEV_CATS = [
    ['cpu', '#0067c0'], ['display', '#5c2d91'], ['disk', '#0f7b6c'],
    ['net', '#2b88d8'], ['audio', '#c2410c'], ['usb', '#4a5a6b'], ['system', '#7a6a2b']
  ];
  function v23DevSeed() {
    return [
      { id: 'd1', cat: 'cpu', name: 'Intel(R) Core(TM) i7-12700H CPU @ 2.30GHz', status: 'ok', driver: 'Intel Chipset INF 10.1.2.80', date: '2025-09-12' },
      { id: 'd2', cat: 'display', name: 'Intel(R) Iris(R) Xe Graphics', status: 'ok', driver: 'Intel Graphics 31.0.101.5382', date: '2025-11-03' },
      { id: 'd3', cat: 'display', name: 'NVIDIA GeForce RTX 4060 Laptop GPU', status: 'ok', driver: 'NVIDIA 566.14', date: '2025-10-18' },
      { id: 'd4', cat: 'disk', name: 'SAMSUNG MZVLB1T0HALR', status: 'ok', driver: 'Standard NVM Express 10.0.0.12', date: '2024-12-01' },
      { id: 'd5', cat: 'net', name: 'Intel(R) Wi-Fi 6E AX211 160MHz', status: 'ok', driver: 'Intel PROSet/Wireless 23.80.0', date: '2025-08-22' },
      { id: 'd6', cat: 'net', name: 'Realtek PCIe GbE Family Controller', status: 'disabled', driver: 'Realtek 10.71.2024.1', date: '2024-11-05' },
      { id: 'd7', cat: 'audio', name: 'Realtek(R) Audio', status: 'ok', driver: 'Realtek HD Audio 6.0.9681.1', date: '2025-06-14' },
      { id: 'd8', cat: 'usb', name: 'USB Root Hub (USB 3.0)', status: 'ok', driver: 'Microsoft 10.0.26100.1', date: '2025-01-11' },
      { id: 'd9', cat: 'system', name: 'Intel(R) Management Engine Interface', status: 'error', driver: 'Intel MEI 2450.7.1.0', date: '2025-02-27' }
    ];
  }
  var v23DevPool = [
    { cat: 'usb', name: 'USB Serial Device (COM3)', driver: 'Microsoft 10.0.26100.1' },
    { cat: 'net', name: 'Bluetooth Device (Personal Area Network)', driver: 'Microsoft 10.0.26100.1' },
    { cat: 'system', name: 'ACPI Power Button', driver: 'Microsoft 10.0.26100.1' },
    { cat: 'audio', name: 'High Definition Audio Controller', driver: 'Microsoft 10.0.26100.1' }
  ];
  function v23DevStatus(s) {
    return s === 'ok' ? v23T('dev_ok') : s === 'disabled' ? v23T('dev_disabled') : v23T('dev_error');
  }
  function v23RenderDev(body) {
    body.className = 'v23-wrap';
    var devices = v23Load(V23_DEV_KEY, null) || v23DevSeed();
    var expanded = {};
    V23_DEV_CATS.forEach(function (c) { expanded[c[0]] = true; });
    var selected = devices[0] ? devices[0].id : null;
    function persist() { v23Save(V23_DEV_KEY, devices); }

    function catIcon(cat, color) {
      if (cat === 'cpu') return '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="6" y="6" width="12" height="12" rx="1.5" fill="none" stroke="' + color + '" stroke-width="1.5"/><rect x="9" y="9" width="6" height="6" fill="' + color + '"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" stroke="' + color + '" stroke-width="1.4"/></svg>';
      if (cat === 'display') return '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="4" width="18" height="13" rx="1.6" fill="none" stroke="' + color + '" stroke-width="1.5"/><path d="M9 20h6M12 17v3" stroke="' + color + '" stroke-width="1.5"/></svg>';
      if (cat === 'disk') return '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="6" width="18" height="12" rx="2" fill="none" stroke="' + color + '" stroke-width="1.5"/><circle cx="8" cy="12" r="2" fill="' + color + '"/><path d="M12 10h6M12 14h6" stroke="' + color + '" stroke-width="1.2"/></svg>';
      if (cat === 'net') return '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 9a12 12 0 0 1 16 0M7 12a8 8 0 0 1 10 0M10 15a4 4 0 0 1 4 0" fill="none" stroke="' + color + '" stroke-width="1.4" stroke-linecap="round"/><circle cx="12" cy="18.5" r="1.2" fill="' + color + '"/></svg>';
      if (cat === 'audio') return '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 10h4l5-4v12l-5-4H4z" fill="' + color + '"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="' + color + '" stroke-width="1.3" stroke-linecap="round"/></svg>';
      if (cat === 'usb') return '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M10 3v10M7 6l3-3 3 3M6 13h8v3a4 4 0 0 1-8 0z" fill="none" stroke="' + color + '" stroke-width="1.4" stroke-linejoin="round"/><circle cx="18" cy="6" r="2.5" fill="' + color + '"/></svg>';
      return '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="5" y="5" width="14" height="14" rx="2" fill="none" stroke="' + color + '" stroke-width="1.5"/><path d="M9 9h6M9 12h6M9 15h4" stroke="' + color + '" stroke-width="1.2" stroke-linecap="round"/></svg>';
    }
    function detailHtml() {
      var d = devices.filter(function (x) { return x.id === selected; })[0];
      if (!d) return '<div class="v23-empty">' + v23Esc(v23T('dev_empty')) + '</div>';
      return '<div class="v23-detail">' +
        '<div class="v23-detail-title">' + v23Esc(d.name) + '</div>' +
        '<div class="v23-detail-row"><span>' + v23Esc(v23T('svc_status')) + '</span><b>' + v23Esc(v23DevStatus(d.status)) + '</b></div>' +
        '<div class="v23-detail-row"><span>' + v23Esc(v23T('dev_driver')) + '</span><b>' + v23Esc(d.driver) + '</b></div>' +
        '<div class="v23-detail-row"><span>' + v23Esc(v23T('dev_props_title')) + '</span><b>' + v23Esc(d.date) + ' · ' + v23Esc(v23T('dev_driver_ok')) + '</b></div>' +
        '</div>';
    }
    function render() {
      var cats = V23_DEV_CATS.map(function (c) {
        var list = devices.filter(function (x) { return x.cat === c[0]; });
        if (!list.length) return '';
        var open = expanded[c[0]];
        return '<div class="v23-dev-cat">' +
          '<button class="v23-dev-cat-h" data-cat="' + c[0] + '">' +
            '<span class="' + (open ? 'open' : '') + '">▸</span>' + catIcon(c[0], c[1]) +
            '<b>' + v23Esc(v23T('dev_cat_' + c[0])) + '</b><span class="cnt">' + list.length + '</span></button>' +
          (open ? '<div class="v23-dev-items">' + list.map(function (d) {
            return '<div class="v23-dev-row' + (selected === d.id ? ' sel' : '') + '" data-id="' + v23Esc(d.id) + '">' +
              '<span class="v23-dev-dot ' + d.status + '"></span>' +
              '<span class="nm" data-pick="' + v23Esc(d.id) + '">' + v23Esc(d.name) + '</span>' +
              '<span class="v23-dev-acts">' +
                '<button class="v23-btn" data-act="toggle" data-id="' + v23Esc(d.id) + '">' +
                  v23Esc(v23T(d.status === 'disabled' ? 'dev_enable' : 'dev_disable')) + '</button>' +
                '<button class="v23-btn" data-act="driver" data-id="' + v23Esc(d.id) + '">' + v23Esc(v23T('dev_update')) + '</button>' +
                '<button class="v23-btn danger" data-act="del" data-id="' + v23Esc(d.id) + '">' + v23Esc(v23T('dev_uninstall')) + '</button>' +
              '</span></div>';
          }).join('') + '</div>' : '') +
          '</div>';
      }).join('');
      body.innerHTML =
        '<div class="v23-head"><h3>' + v23Esc(v23T('dev_desc')) + '</h3>' +
          '<button class="v23-btn primary" id="v23DevScan">' + v23Esc(v23T('dev_scan')) + '</button></div>' +
        '<div class="v23-dev-tree">' + (cats || '<div class="v23-empty">' + v23Esc(v23T('dev_empty')) + '</div>') + '</div>' +
        detailHtml();

      body.querySelector('#v23DevScan').addEventListener('click', function () {
        var pick = v23DevPool[Math.floor(Math.random() * v23DevPool.length)];
        devices.push({ id: 'd' + Date.now(), cat: pick.cat, name: pick.name, status: 'ok', driver: pick.driver, date: v23Now().slice(0, 10) });
        expanded[pick.cat] = true;
        persist(); render(); toast(v23T('dev_scanned'));
      });
      body.querySelectorAll('[data-cat]').forEach(function (b) {
        b.addEventListener('click', function () {
          var c = b.dataset.cat; expanded[c] = !expanded[c]; render();
        });
      });
      body.querySelectorAll('[data-pick]').forEach(function (b) {
        b.addEventListener('click', function () { selected = b.dataset.pick; render(); });
      });
      body.querySelectorAll('[data-act]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.dataset.id;
          var d = devices.filter(function (x) { return x.id === id; })[0];
          if (!d) return;
          if (b.dataset.act === 'toggle') {
            d.status = d.status === 'disabled' ? 'ok' : 'disabled';
            toast(v23T(d.status === 'disabled' ? 'dev_disabled_msg' : 'dev_enabled'));
          } else if (b.dataset.act === 'driver') {
            d.date = v23Now().slice(0, 10); toast(v23T('dev_updated'));
          } else if (b.dataset.act === 'del') {
            devices = devices.filter(function (x) { return x.id !== id; });
            selected = null; toast(v23T('dev_removed'));
          }
          persist(); render();
        });
      });
    }
    render();
  }

  /* ---------- 磁盘管理 ---------- */
  function v23DiskSeed() {
    return [
      { id: 'disk0', name: 'Disk 0', size: 512, style: 'GPT', status: 'online', parts: [
        { id: 'p1', kind: 'vol', letter: 'C:', label: 'System', size: 180, used: 96, fs: 'NTFS' },
        { id: 'p2', kind: 'vol', letter: 'D:', label: 'Data', size: 240, used: 58, fs: 'NTFS' },
        { id: 'p3', kind: 'free', size: 92 }
      ] },
      { id: 'disk1', name: 'Disk 1', size: 256, style: 'MBR', status: 'online', parts: [
        { id: 'p4', kind: 'vol', letter: 'E:', label: 'Backup', size: 128, used: 40, fs: 'NTFS' },
        { id: 'p5', kind: 'free', size: 128 }
      ] }
    ];
  }
  function v23DiskFind(disks, partId) {
    for (var i = 0; i < disks.length; i++) {
      for (var j = 0; j < disks[i].parts.length; j++) {
        if (disks[i].parts[j].id === partId) return { disk: disks[i], part: disks[i].parts[j] };
      }
    }
    return null;
  }
  function v23RenderDisk(body) {
    body.className = 'v23-wrap';
    var disks = v23Load(V23_DISK_KEY, null) || v23DiskSeed();
    var selected = null, wizard = null;
    function persist() { v23Save(V23_DISK_KEY, disks); }
    function segLabel(p) {
      if (p.kind === 'free') return v23T('disk_unallocated') + ' · ' + p.size + ' GB';
      return p.letter + ' · ' + p.size + ' GB';
    }
    function panelHtml() {
      if (!selected) return '<div class="v23-empty">' + v23Esc(v23T('disk_desc')) + '</div>';
      var found = v23DiskFind(disks, selected);
      if (!found) return '';
      var p = found.part;
      if (p.kind === 'free') {
        return '<div class="v23-disk-panel"><b>' + v23Esc(v23T('disk_unallocated')) + ' · ' + p.size + ' GB</b>' +
          '<button class="v23-btn primary" id="v23DkNew">' + v23Esc(v23T('disk_new')) + '</button></div>' +
          (wizard === 'new' ? '<div class="v23-form">' +
            '<label>' + v23Esc(v23T('disk_size')) + ' (GB)<input class="inp" id="v23DkSize" type="number" min="1" max="' + p.size + '" value="' + p.size + '"></label>' +
            '<label>' + v23Esc(v23T('disk_letter')) + '<select class="inp" id="v23DkLetter">' +
              'F:;G:;H:;I:;J:;K:'.split(';').map(function (x) { return '<option>' + x + '</option>'; }).join('') +
            '</select></label>' +
            '<div class="v23-form-acts"><button class="v23-btn primary" id="v23DkCreate">' + v23Esc(v23T('disk_create')) + '</button>' +
            '<button class="v23-btn" id="v23DkCancel">' + v23Esc(v23T('disk_cancel')) + '</button></div></div>' : '');
      }
      var usedPct = Math.round(p.used / p.size * 100);
      return '<div class="v23-disk-panel"><b>' + v23Esc(p.letter) + ' · ' + p.label + '</b>' +
        '<span class="v23-disk-info">' + v23Esc(v23T('disk_size')) + ': ' + p.size + ' GB · ' +
        v23Esc(v23T('disk_used')) + ': ' + p.used + ' GB (' + usedPct + '%) · ' +
        v23Esc(v23T('disk_free')) + ': ' + (p.size - p.used) + ' GB</span>' +
        '<span class="v23-badge">' + v23Esc(p.fs) + '</span></div>' +
        '<div class="v23-disk-actions">' +
          '<button class="v23-btn" data-act="format">' + v23Esc(v23T('disk_format')) + '</button>' +
          '<button class="v23-btn" data-act="shrink">' + v23Esc(v23T('disk_shrink')) + '</button>' +
          '<button class="v23-btn" data-act="letter">' + v23Esc(v23T('disk_letter')) + '</button>' +
        '</div>' +
        (wizard === 'format' ? '<div class="v23-form">' +
          '<label>' + v23Esc(v23T('reg_type')) + '<select class="inp" id="v23DkFs"><option>NTFS</option><option>FAT32</option><option>exFAT</option></select></label>' +
          '<div class="v23-form-acts"><button class="v23-btn primary" id="v23DkFormat">' + v23Esc(v23T('disk_format')) + '</button>' +
          '<button class="v23-btn" id="v23DkCancel">' + v23Esc(v23T('disk_cancel')) + '</button></div></div>' : '') +
        (wizard === 'shrink' ? '<div class="v23-form">' +
          '<label>' + v23Esc(v23T('disk_size')) + ' (GB)<input class="inp" id="v23DkShrink" type="number" min="1" max="' + Math.max(1, p.size - 1) + '" value="' + Math.min(20, Math.max(1, p.size - 1)) + '"></label>' +
          '<div class="v23-form-acts"><button class="v23-btn primary" id="v23DkShrinkGo">' + v23Esc(v23T('disk_shrink')) + '</button>' +
          '<button class="v23-btn" id="v23DkCancel">' + v23Esc(v23T('disk_cancel')) + '</button></div></div>' : '') +
        (wizard === 'letter' ? '<div class="v23-form">' +
          '<label>' + v23Esc(v23T('disk_letter')) + '<select class="inp" id="v23DkNewLetter">' +
            'C:;D:;E:;F:;G:;H:;I:;J:;K:'.split(';').map(function (x) {
              return '<option' + (x === p.letter ? ' selected' : '') + '>' + x + '</option>';
            }).join('') + '</select></label>' +
          '<div class="v23-form-acts"><button class="v23-btn primary" id="v23DkLetterGo">' + v23Esc(v23T('disk_save')) + '</button>' +
          '<button class="v23-btn" id="v23DkCancel">' + v23Esc(v23T('disk_cancel')) + '</button></div></div>' : '');
    }
    function render() {
      var lanes = disks.map(function (d) {
        return '<div class="v23-disk">' +
          '<div class="v23-disk-h"><b>' + v23Esc(d.name) + '</b>' +
            '<span class="v23-badge">' + d.size + ' GB · ' + v23Esc(d.style) + '</span>' +
            '<span class="v23-disk-online">' + v23Esc(v23T('disk_online')) + '</span></div>' +
          '<div class="v23-disk-bar">' + d.parts.map(function (p) {
            return '<button class="v23-disk-seg ' + (p.kind === 'free' ? 'free' : '') + (selected === p.id ? ' sel' : '') +
              '" style="flex:' + p.size + '" data-seg="' + v23Esc(p.id) + '">' +
              '<span>' + v23Esc(segLabel(p)) + '</span></button>';
          }).join('') + '</div></div>';
      }).join('');
      body.innerHTML =
        '<div class="v23-head"><h3>' + v23Esc(v23T('disk_desc')) + '</h3>' +
          '<span class="v23-sub">' + v23Esc(v23T('dev_props')) + ' · ' + v23Esc(v23T('disk_basic')) + '</span></div>' +
        lanes + panelHtml();

      body.querySelectorAll('[data-seg]').forEach(function (b) {
        b.addEventListener('click', function () { selected = b.dataset.seg; wizard = null; render(); });
      });
      var newBtn = body.querySelector('#v23DkNew');
      if (newBtn) newBtn.addEventListener('click', function () {
        if (wizard === 'new') { wizard = null; render(); return; }
        wizard = 'new'; render();
      });
      body.querySelectorAll('[data-act]').forEach(function (b) {
        b.addEventListener('click', function () { wizard = wizard === b.dataset.act ? null : b.dataset.act; render(); });
      });
      var cancel = body.querySelector('#v23DkCancel');
      if (cancel) cancel.addEventListener('click', function () { wizard = null; render(); });

      var create = body.querySelector('#v23DkCreate');
      if (create) create.addEventListener('click', function () {
        var f = v23DiskFind(disks, selected); if (!f) return;
        var n = Math.max(1, Math.min(f.part.size, Number(body.querySelector('#v23DkSize').value) || f.part.size));
        var letter = body.querySelector('#v23DkLetter').value;
        var idx = f.disk.parts.indexOf(f.part);
        f.disk.parts.splice(idx, 1,
          { id: 'p' + Date.now(), kind: 'vol', letter: letter, label: 'New Volume', size: n, used: 0, fs: 'NTFS' });
        if (f.part.size > n) f.disk.parts.splice(idx + 1, 0, { id: 'p' + Date.now() + 'f', kind: 'free', size: f.part.size - n });
        selected = null; wizard = null; persist(); render(); toast(v23T('disk_created'));
      });
      var fmt = body.querySelector('#v23DkFormat');
      if (fmt) fmt.addEventListener('click', function () {
        var f = v23DiskFind(disks, selected); if (!f) return;
        f.part.fs = body.querySelector('#v23DkFs').value; f.part.used = 0;
        wizard = null; persist(); render(); toast(v23T('disk_formatted'));
      });
      var shrink = body.querySelector('#v23DkShrinkGo');
      if (shrink) shrink.addEventListener('click', function () {
        var f = v23DiskFind(disks, selected); if (!f) return;
        var n = Math.max(1, Math.min(f.part.size - 1, Number(body.querySelector('#v23DkShrink').value) || 1));
        f.part.size -= n; f.part.used = Math.min(f.part.used, f.part.size);
        var idx = f.disk.parts.indexOf(f.part);
        var free = f.disk.parts.filter(function (x) { return x.kind === 'free'; })[0];
        if (free) free.size += n;
        else f.disk.parts.splice(idx + 1, 0, { id: 'p' + Date.now() + 'f', kind: 'free', size: n });
        wizard = null; persist(); render(); toast(v23T('disk_shrunk'));
      });
      var letterGo = body.querySelector('#v23DkLetterGo');
      if (letterGo) letterGo.addEventListener('click', function () {
        var f = v23DiskFind(disks, selected); if (!f) return;
        f.part.letter = body.querySelector('#v23DkNewLetter').value;
        wizard = null; persist(); render(); toast(v23T('disk_letter_changed'));
      });
    }
    render();
  }

  /* ---------- 注册表编辑器 ---------- */
  function v23RegSeed() {
    return {
      'HKEY_CLASSES_ROOT': {
        '.txt': { _v: [{ n: '(默认)', t: 'REG_SZ', d: 'txtfile' }] },
        'txtfile': { 'shell': { 'open': { _v: [{ n: '(默认)', t: 'REG_SZ', d: 'notepad.exe %1' }] } } }
      },
      'HKEY_CURRENT_USER': {
        'Control Panel': { 'Desktop': { _v: [{ n: 'Wallpaper', t: 'REG_SZ', d: 'C:\\Windows\\Web\\Wallpaper\\theme1.jpg' }] } },
        'Software': {
          'Microsoft': { 'Windows': { 'CurrentVersion': { _v: [
            { n: 'ProductName', t: 'REG_SZ', d: 'Windows 11 Pro' },
            { n: 'CurrentBuild', t: 'REG_SZ', d: '26100' }
          ] } } },
          'Windows11Sim': { _v: [
            { n: 'Version', t: 'REG_SZ', d: '23.0.0' },
            { n: 'FirstRun', t: 'REG_DWORD', d: '0x00000000' },
            { n: 'Theme', t: 'REG_SZ', d: 'Light' }
          ] }
        }
      },
      'HKEY_LOCAL_MACHINE': {
        'SOFTWARE': { 'Microsoft': { 'Windows NT': { 'CurrentVersion': { _v: [
          { n: 'ProductName', t: 'REG_SZ', d: 'Windows 11' },
          { n: 'CurrentVersion', t: 'REG_SZ', d: '10.0' }
        ] } } } },
        'SYSTEM': { 'CurrentControlSet': { 'Control': { _v: [{ n: 'CurrentUser', t: 'REG_SZ', d: 'SIMULATOR' }] } } }
      },
      'HKEY_USERS': { '.DEFAULT': { 'Software': { _v: [{ n: 'Simulated', t: 'REG_DWORD', d: '0x00000001' }] } } },
      'HKEY_CURRENT_CONFIG': { 'System': { 'Display': { _v: [{ n: 'Resolution', t: 'REG_SZ', d: '1920x1080' }] } } }
    };
  }
  function v23RegNodes(tree, prefix, depth, out) {
    Object.keys(tree).forEach(function (k) {
      if (k === '_v') return;
      var path = prefix ? prefix + '\\' + k : k;
      out.push({ name: k, path: path, depth: depth, values: tree[k]._v || [], count: Object.keys(tree[k]).filter(function (x) { return x !== '_v'; }).length });
      v23RegNodes(tree[k], path, depth + 1, out);
    });
  }
  function v23RegFind(tree, path) {
    var parts = String(path).split('\\');
    var node = tree;
    for (var i = 0; i < parts.length; i++) {
      if (!node || node[parts[i]] == null) return null;
      node = node[parts[i]];
    }
    return node;
  }
  function v23RenderReg(body) {
    body.className = 'v23-wrap';
    var tree = v23Load(V23_REG_KEY, null) || v23RegSeed();
    var nodes = [];
    v23RegNodes(tree, '', 0, nodes);
    var expanded = {};
    nodes.forEach(function (n) { if (n.depth < 2) expanded[n.path] = true; });
    var selected = 'HKEY_CURRENT_USER\\Software\\Windows11Sim';
    if (!v23RegFind(tree, selected)) selected = 'HKEY_CLASSES_ROOT';
    var search = '';
    var formOpen = false;
    var editing = null;
    function persist() { v23Save(V23_REG_KEY, tree); }
    function currentNode() { return v23RegFind(tree, selected); }
    function render() {
      var shown = search
        ? nodes.filter(function (n) { return n.path.toLowerCase().indexOf(search.toLowerCase()) >= 0; })
        : nodes.filter(function (n) {
            if (n.depth === 0) return true;
            var p = n.path.split('\\').slice(0, -1).join('\\');
            return expanded[p];
          });
      var treeHtml = shown.map(function (n) {
        var hasKids = nodes.some(function (x) { return x.path.indexOf(n.path + '\\') === 0; });
        return '<button class="v23-reg-node' + (selected === n.path ? ' sel' : '') +
          '" style="padding-left:' + (8 + n.depth * 14) + 'px" data-path="' + v23Esc(n.path) + '">' +
          '<span class="arw">' + (hasKids ? (expanded[n.path] ? '▾' : '▸') : '') + '</span>' +
          '<span class="ico">' + (n.depth === 0 ? '▣' : '▤') + '</span>' + v23Esc(n.name) + '</button>';
      }).join('');
      var node = currentNode();
      var values = node && node._v ? node._v : [];
      var valueHtml = values.length ? values.map(function (v, i) {
        return '<div class="v23-reg-vrow">' +
          '<span class="vn">' + v23Esc(v.n) + '</span>' +
          '<span class="vt">' + v23Esc(v.t) + '</span>' +
          '<span class="vd">' + v23Esc(v.d) + '</span>' +
          '<span class="v23-dev-acts">' +
            '<button class="v23-btn" data-edit="' + i + '">' + v23Esc(v23T('reg_edit')) + '</button>' +
            '<button class="v23-btn danger" data-del="' + i + '">' + v23Esc(v23T('reg_delete')) + '</button>' +
          '</span></div>';
      }).join('') : '<div class="v23-empty">' + v23Esc(v23T('reg_empty')) + '</div>';
      body.innerHTML =
        '<div class="v23-head"><h3>' + v23Esc(v23T('reg_desc')) + '</h3>' +
          '<button class="v23-btn primary" id="v23RegAdd">' + v23Esc(v23T('reg_add')) + '</button></div>' +
        '<div class="v23-reg-note">' + v23Esc(v23T('reg_warning')) + '</div>' +
        '<div class="v23-reg">' +
          '<div class="v23-reg-left">' +
            '<input class="inp v23-reg-search" id="v23RegSearch" placeholder="' + v23Esc(v23T('reg_search')) + '" value="' + v23Esc(search) + '">' +
            '<div class="v23-reg-tree">' + treeHtml + '</div>' +
          '</div>' +
          '<div class="v23-reg-right">' +
            '<div class="v23-reg-path">' + v23Esc(selected) + '</div>' +
            '<div class="v23-reg-vhead"><span>' + v23Esc(v23T('reg_name')) + '</span><span>' + v23Esc(v23T('reg_type')) + '</span><span>' + v23Esc(v23T('reg_data')) + '</span><span></span></div>' +
            '<div class="v23-reg-values">' + valueHtml + '</div>' +
            (formOpen ? '<div class="v23-form v23-reg-form">' +
              '<label>' + v23Esc(v23T('reg_name')) + '<input class="inp" id="v23RegName" type="text"></label>' +
              '<label>' + v23Esc(v23T('reg_type')) + '<select class="inp" id="v23RegType"><option value="REG_SZ">REG_SZ</option><option value="REG_DWORD">REG_DWORD</option></select></label>' +
              '<label>' + v23Esc(v23T('reg_data')) + '<input class="inp" id="v23RegData" type="text"></label>' +
              '<div class="v23-form-acts"><button class="v23-btn primary" id="v23RegSave">' + v23Esc(v23T('reg_save')) + '</button>' +
              '<button class="v23-btn" id="v23RegFormCancel">' + v23Esc(v23T('disk_cancel')) + '</button></div></div>' : '') +
            (editing !== null && values[editing] ? '<div class="v23-form v23-reg-form">' +
              '<label>' + v23Esc(values[editing].n) + ' · ' + v23Esc(v23T('reg_data')) +
                '<input class="inp" id="v23RegEditData" type="text" value="' + v23Esc(values[editing].d) + '"></label>' +
              '<div class="v23-form-acts"><button class="v23-btn primary" id="v23RegEditSave">' + v23Esc(v23T('reg_save')) + '</button>' +
              '<button class="v23-btn" id="v23RegEditCancel">' + v23Esc(v23T('disk_cancel')) + '</button></div></div>' : '') +
          '</div>' +
        '</div>';

      var si = body.querySelector('#v23RegSearch');
      si.addEventListener('input', function () {
        search = si.value;
        render();
        var again = body.querySelector('#v23RegSearch');
        if (again) { again.focus(); again.setSelectionRange(search.length, search.length); }
      });
      body.querySelectorAll('[data-path]').forEach(function (b) {
        b.addEventListener('click', function () {
          var p = b.dataset.path;
          if (expanded[p]) expanded[p] = false; else expanded[p] = true;
          selected = p; formOpen = false; editing = null; render();
        });
      });
      body.querySelector('#v23RegAdd').addEventListener('click', function () { formOpen = !formOpen; editing = null; render(); });
      var cancel = body.querySelector('#v23RegFormCancel');
      if (cancel) cancel.addEventListener('click', function () { formOpen = false; render(); });
      var editCancel = body.querySelector('#v23RegEditCancel');
      if (editCancel) editCancel.addEventListener('click', function () { editing = null; render(); });
      var editSave = body.querySelector('#v23RegEditSave');
      if (editSave) editSave.addEventListener('click', function () {
        var nd = currentNode(); if (!nd || !nd._v || !nd._v[editing]) return;
        nd._v[editing].d = body.querySelector('#v23RegEditData').value;
        editing = null; persist(); render(); toast(v23T('reg_updated'));
      });
      var save = body.querySelector('#v23RegSave');
      if (save) save.addEventListener('click', function () {
        var n = body.querySelector('#v23RegName').value.trim() || 'NewValue';
        var t = body.querySelector('#v23RegType').value;
        var d = body.querySelector('#v23RegData').value.trim() || (t === 'REG_DWORD' ? '0x00000000' : '');
        var nd = currentNode(); if (!nd) return;
        if (!nd._v) nd._v = [];
        nd._v.push({ n: n, t: t, d: d });
        formOpen = false; persist(); render(); toast(v23T('reg_added'));
      });
      body.querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          var nd = currentNode(); if (!nd || !nd._v) return;
          nd._v.splice(Number(b.dataset.del), 1);
          editing = null; persist(); render(); toast(v23T('reg_deleted'));
        });
      });
      body.querySelectorAll('[data-edit]').forEach(function (b) {
        b.addEventListener('click', function () {
          var nd = currentNode(); if (!nd || !nd._v) return;
          if (!nd._v[Number(b.dataset.edit)]) return;
          editing = Number(b.dataset.edit); formOpen = false; render();
        });
      });
    }
    render();
  }

  /* ---------- Windows 终端 ---------- */
  var v23TermTabs = null;
  var v23TermActive = 0;
  var v23TermHist = [];
  var v23TermHistIdx = 0;
  function v23TermInit() {
    v23TermTabs = [{
      id: 1, shell: 'ps', path: 'C:\\Users\\Simulator',
      lines: [{ t: v23T('term_welcome'), c: 'muted' }]
    }];
    v23TermActive = 0;
  }
  function v23TermPrompt(tab) { return tab.shell === 'ps' ? 'PS ' + tab.path + '>' : tab.path + '>'; }
  function v23TermNewTab(shell) {
    var t = { id: Date.now() + Math.floor(Math.random() * 99), shell: shell, path: 'C:\\Users\\Simulator', lines: [{ t: v23T('term_welcome'), c: 'muted' }] };
    v23TermTabs.push(t); v23TermActive = v23TermTabs.length - 1;
  }
  function v23TermRun(cmd) {
    var tab = v23TermTabs[v23TermActive]; if (!tab) return;
    var raw = String(cmd || '').trim();
    tab.lines.push({ t: v23TermPrompt(tab) + ' ' + raw, c: 'cmd' });
    if (!raw) return;
    var parts = raw.split(/\s+/), c = parts[0].toLowerCase(), arg = parts.slice(1).join(' ');
    if (c === 'help') tab.lines.push({ t: v23T('term_help'), c: 'out' });
    else if (c === 'dir' || c === 'ls') {
      ['    Directory: ' + tab.path, '', 'Mode          Length  Name', '----          ------  ----',
       'd-----               Desktop', 'd-----               Documents', 'd-----               Downloads',
       '-a----           1024  notes.txt', '-a----           4096  report.md'].forEach(function (x) { tab.lines.push({ t: x, c: 'out' }); });
    } else if (c === 'cd') {
      if (!arg) tab.lines.push({ t: tab.path, c: 'out' });
      else { tab.path = tab.path.replace(/[^\\]+$/, '') + arg.replace(/^.*[\\\/]/, ''); tab.lines.push({ t: '', c: 'out' }); }
    } else if (c === 'echo') tab.lines.push({ t: arg, c: 'out' });
    else if (c === 'clear' || c === 'cls') tab.lines = [];
    else if (c === 'date') tab.lines.push({ t: new Date().toLocaleDateString(), c: 'out' });
    else if (c === 'time') tab.lines.push({ t: new Date().toLocaleTimeString(), c: 'out' });
    else if (c === 'whoami') tab.lines.push({ t: 'windows11sim\\simulator', c: 'out' });
    else if (c === 'ver') tab.lines.push({ t: 'Microsoft Windows [Version 10.0.26100.2314] · 23.0.0', c: 'out' });
    else if (c === 'ipconfig') {
      ['Windows IP Configuration', '', 'Wireless LAN adapter Wi-Fi:', '   Connection-specific DNS  . . : sim.local',
       '   IPv4 Address. . . . . . . . . . : 192.168.1.42', '   Subnet Mask . . . . . . . . . . : 255.255.255.0',
       '   Default Gateway . . . . . . . . : 192.168.1.1'].forEach(function (x) { tab.lines.push({ t: x, c: 'out' }); });
    } else if (c === 'systeminfo') {
      ['Host Name:             WIN11-SIM', 'OS Name:                Microsoft Windows 11 Pro',
       'OS Version:            10.0.26100 N/A Build 26100', 'System Type:           x64-based PC',
       'Total Physical Memory: 16,384 MB', 'Simulator Release:     23.0'].forEach(function (x) { tab.lines.push({ t: x, c: 'out' }); });
    } else if (c === 'color') tab.lines.push({ t: arg || 'color', c: 'out' });
    else if (c === 'exit') {
      if (v23TermTabs.length > 1) { v23TermTabs.splice(v23TermActive, 1); v23TermActive = Math.max(0, v23TermActive - 1); }
      else tab.lines.push({ t: v23T('term_exit'), c: 'muted' });
    } else tab.lines.push({ t: v23T('term_unknown') + ': ' + c, c: 'err' });
  }
  function v23RenderTerm(body) {
    body.className = 'v23-wrap v23-term';
    if (!v23TermTabs) v23TermInit();
    function render() {
      var tab = v23TermTabs[v23TermActive];
      body.innerHTML =
        '<div class="v23-term-bar">' +
          '<div class="v23-term-tabs">' + v23TermTabs.map(function (t, i) {
            return '<div class="v23-term-tab' + (i === v23TermActive ? ' on' : '') + '" data-tab="' + i + '">' +
              '<span>' + v23Esc(t.shell === 'ps' ? v23T('term_ps') : v23T('term_cmd')) + '</span>' +
              '<button data-close="' + i + '" title="' + v23Esc(v23T('term_close')) + '">×</button></div>';
          }).join('') + '</div>' +
          '<button class="v23-btn" id="v23TermNew">+ ' + v23Esc(v23T('term_new')) + '</button>' +
          '<button class="v23-btn" id="v23TermCopy">' + v23Esc(v23T('term_copy')) + '</button>' +
        '</div>' +
        '<div class="v23-term-screen">' + (tab ? tab.lines.map(function (l) {
          return '<div class="v23-term-line ' + l.c + '">' + v23Esc(l.t) + '</div>';
        }).join('') : '') + '</div>' +
        '<div class="v23-term-input-row"><span>' + v23Esc(tab ? v23TermPrompt(tab) : '>') + '</span>' +
          '<input id="v23TermInput" autocomplete="off" spellcheck="false" placeholder="' + v23Esc(v23T('term_hint')) + '"></div>';
      var screen = body.querySelector('.v23-term-screen');
      if (screen) screen.scrollTop = screen.scrollHeight;

      body.querySelectorAll('[data-tab]').forEach(function (b) {
        b.addEventListener('click', function () { v23TermActive = Number(b.dataset.tab); render(); });
      });
      body.querySelectorAll('[data-close]').forEach(function (b) {
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          var i = Number(b.dataset.close);
          v23TermTabs.splice(i, 1);
          if (!v23TermTabs.length) v23TermNewTab('ps');
          v23TermActive = Math.min(v23TermActive, v23TermTabs.length - 1);
          render();
        });
      });
      body.querySelector('#v23TermNew').addEventListener('click', function () {
        v23TermNewTab(v23TermTabs.length % 2 ? 'cmd' : 'ps'); render();
      });
      body.querySelector('#v23TermCopy').addEventListener('click', function () {
        var text = tab ? tab.lines.map(function (l) { return l.t; }).join('\n') : '';
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text);
          else {
            var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta);
            ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
          }
          toast(v23T('term_copied'));
        } catch (e) {}
      });
      var input = body.querySelector('#v23TermInput');
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          var cmd = input.value;
          v23TermHist.push(cmd); v23TermHistIdx = v23TermHist.length;
          v23TermRun(cmd); render();
          var next = body.querySelector('#v23TermInput'); if (next) next.focus();
        } else if (e.key === 'ArrowUp') {
          if (v23TermHistIdx > 0) { v23TermHistIdx--; input.value = v23TermHist[v23TermHistIdx] || ''; }
          e.preventDefault();
        } else if (e.key === 'ArrowDown') {
          if (v23TermHistIdx < v23TermHist.length - 1) { v23TermHistIdx++; input.value = v23TermHist[v23TermHistIdx] || ''; }
          else { v23TermHistIdx = v23TermHist.length; input.value = ''; }
          e.preventDefault();
        }
      });
    }
    render();
  }

  /* ---------- 服务 ---------- */
  function v23SvcSeed() {
    return [
      { id: 's1', name: 'AudioSrv', display: 'Windows Audio', status: 'running', startup: 'auto', path: 'C:\\Windows\\System32\\svchost.exe -k LocalServiceNetworkRestricted', deps: 'RpcSs, AudioEndpointBuilder' },
      { id: 's2', name: 'BITS', display: 'Background Intelligent Transfer Service', status: 'running', startup: 'manual', path: 'C:\\Windows\\System32\\svchost.exe -k netsvcs', deps: 'RpcSs' },
      { id: 's3', name: 'Dhcp', display: 'DHCP Client', status: 'running', startup: 'auto', path: 'C:\\Windows\\System32\\svchost.exe -k LocalServiceNetworkRestricted', deps: 'Tdx' },
      { id: 's4', name: 'Dnscache', display: 'DNS Client', status: 'running', startup: 'auto', path: 'C:\\Windows\\System32\\svchost.exe -k NetworkService', deps: 'Tdx' },
      { id: 's5', name: 'EventLog', display: 'Windows Event Log', status: 'running', startup: 'auto', path: 'C:\\Windows\\System32\\svchost.exe -k LocalServiceNetworkRestricted', deps: 'RpcSs' },
      { id: 's6', name: 'Fax', display: 'Fax', status: 'stopped', startup: 'disabled', path: 'C:\\Windows\\System32\\fxssvc.exe', deps: 'RpcSs, Spooler' },
      { id: 's7', name: 'Spooler', display: 'Print Spooler', status: 'stopped', startup: 'manual', path: 'C:\\Windows\\System32\\spoolsv.exe', deps: 'RpcSs' },
      { id: 's8', name: 'Schedule', display: 'Task Scheduler', status: 'running', startup: 'auto', path: 'C:\\Windows\\System32\\svchost.exe -k netsvcs', deps: 'RpcSs' },
      { id: 's9', name: 'Themes', display: 'Themes', status: 'running', startup: 'auto', path: 'C:\\Windows\\System32\\svchost.exe -k netsvcs', deps: 'RpcSs' },
      { id: 's10', name: 'WinDefend', display: 'Windows Security Service', status: 'running', startup: 'auto', path: 'C:\\Windows\\System32\\MsMpEng.exe', deps: 'RpcSs' },
      { id: 's11', name: 'WSearch', display: 'Windows Search', status: 'paused', startup: 'auto', path: 'C:\\Windows\\System32\\SearchIndexer.exe', deps: 'RpcSs' },
      { id: 's12', name: 'W32Time', display: 'Windows Time', status: 'stopped', startup: 'manual', path: 'C:\\Windows\\System32\\svchost.exe -k LocalService', deps: 'RpcSs' }
    ];
  }
  function v23SvcStatus(s) {
    return s === 'running' ? v23T('svc_running') : s === 'paused' ? v23T('svc_paused') : v23T('svc_stopped');
  }
  function v23SvcStartup(s) {
    return s === 'auto' ? v23T('svc_auto') : s === 'manual' ? v23T('svc_manual') : v23T('svc_disabled');
  }
  function v23RenderServices(body) {
    body.className = 'v23-wrap';
    var services = v23Load(V23_SVC_KEY, null) || v23SvcSeed();
    var filter = 'all', selected = null;
    function persist() { v23Save(V23_SVC_KEY, services); }
    function detailHtml() {
      var s = services.filter(function (x) { return x.id === selected; })[0];
      if (!s) return '';
      return '<div class="v23-detail">' +
        '<div class="v23-detail-title">' + v23Esc(s.display) + ' <span class="v23-badge">' + v23Esc(s.name) + '</span></div>' +
        '<div class="v23-detail-row"><span>' + v23Esc(v23T('svc_status')) + '</span><b>' + v23Esc(v23SvcStatus(s.status)) + '</b></div>' +
        '<div class="v23-detail-row"><span>' + v23Esc(v23T('svc_startup')) + '</span><b>' + v23Esc(v23SvcStartup(s.startup)) + '</b></div>' +
        '<div class="v23-detail-row"><span>' + v23Esc(v23T('svc_path')) + '</span><b>' + v23Esc(s.path) + '</b></div>' +
        '<div class="v23-detail-row"><span>' + v23Esc(v23T('svc_depend')) + '</span><b>' + v23Esc(s.deps) + '</b></div>' +
        '</div>';
    }
    function render() {
      var list = services.filter(function (s) { return filter === 'all' || s.status === filter; });
      body.innerHTML =
        '<div class="v23-head"><h3>' + v23Esc(v23T('svc_desc')) + '</h3>' +
          '<div class="v23-ev-filters">' + ['all', 'running', 'stopped'].map(function (f) {
            return '<button data-f="' + f + '" class="' + (filter === f ? 'on' : '') + '">' +
              v23Esc(f === 'all' ? v23T('svc_filter_all') : f === 'running' ? v23T('svc_running') : v23T('svc_stopped')) + '</button>';
          }).join('') + '</div></div>' +
        '<div class="v23-list">' + (list.length ? list.map(function (s) {
          return '<div class="v23-row' + (selected === s.id ? ' sel' : '') + '" data-id="' + v23Esc(s.id) + '">' +
            '<span class="v23-dev-dot ' + (s.status === 'running' ? 'ok' : s.status === 'paused' ? 'error' : 'disabled') + '"></span>' +
            '<span class="meta"><b>' + v23Esc(s.display) + '</b><span>' + v23Esc(s.name) + ' · ' + v23Esc(v23SvcStatus(s.status)) + '</span></span>' +
            '<span class="v23-badge ' + (s.startup === 'auto' ? '' : 'gray') + '">' + v23Esc(v23SvcStartup(s.startup)) + '</span>' +
            '<span class="v23-actions">' +
              '<button class="v23-btn" data-act="toggle" data-id="' + v23Esc(s.id) + '">' +
                v23Esc(v23T(s.status === 'running' ? 'svc_stop' : 'svc_start')) + '</button>' +
              '<button class="v23-btn" data-act="restart" data-id="' + v23Esc(s.id) + '">' + v23Esc(v23T('svc_restart')) + '</button>' +
              '<button class="v23-btn" data-act="props" data-id="' + v23Esc(s.id) + '">' + v23Esc(v23T('svc_props')) + '</button>' +
            '</span></div>';
        }).join('') : '<div class="v23-empty">' + v23Esc(v23T('svc_empty')) + '</div>') + '</div>' +
        detailHtml();

      body.querySelectorAll('[data-f]').forEach(function (b) {
        b.addEventListener('click', function () { filter = b.dataset.f; render(); });
      });
      body.querySelectorAll('[data-row], .v23-row[data-id]').forEach(function (row) {
        row.addEventListener('click', function (e) {
          if (e.target.closest('[data-act]')) return;
          selected = row.dataset.id; render();
        });
      });
      body.querySelectorAll('[data-act]').forEach(function (b) {
        b.addEventListener('click', function () {
          var s = services.filter(function (x) { return x.id === b.dataset.id; })[0];
          if (!s) return;
          selected = s.id;
          if (b.dataset.act === 'toggle') {
            s.status = s.status === 'running' ? 'stopped' : 'running';
            toast(v23T(s.status === 'running' ? 'svc_started_msg' : 'svc_stopped_msg'));
          } else if (b.dataset.act === 'restart') {
            s.status = 'running'; toast(v23T('svc_restarted_msg'));
          }
          persist(); render();
        });
      });
    }
    render();
  }

  /* v23：窗口标题与图标 */
  var v23TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    var map = {
      devmgr: _t('app_devmgr'), diskmgmt: _t('app_diskmgmt'), regedit: _t('app_regedit'),
      wt: _t('app_wt'), services: _t('app_services')
    };
    return map[type] || v23TitleOld.call(this, type);
  };
  var v23IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'devmgr')
      return '<svg viewBox="0 0 16 16"><rect x="4.5" y="4.5" width="7" height="7" rx="1" fill="none" stroke="#0067c0" stroke-width="1.1"/><rect x="6.4" y="6.4" width="3.2" height="3.2" fill="#0067c0"/><path d="M6.4 2v2.4M9.6 2v2.4M6.4 9.6V12M9.6 9.6V12M2 6.4h2.4M2 9.6h2.4M9.6 6.4H12M9.6 9.6H12" stroke="#0067c0" stroke-width="1"/></svg>';
    if (type === 'diskmgmt')
      return '<svg viewBox="0 0 16 16"><rect x="2" y="3.5" width="12" height="9" rx="1.5" fill="none" stroke="#0f7b6c" stroke-width="1.1"/><path d="M5 3.5v9M9.5 3.5v9" stroke="#0f7b6c" stroke-width="1"/><path d="M2.8 12.2h2M6 12.2h3" stroke="#8b98aa" stroke-width="1"/></svg>';
    if (type === 'regedit')
      return '<svg viewBox="0 0 16 16"><rect x="2" y="2.5" width="5" height="3" rx=".7" fill="#5c2d91"/><rect x="9" y="2.5" width="5" height="3" rx=".7" fill="#5c2d91"/><rect x="5.5" y="10.5" width="5" height="3" rx=".7" fill="#5c2d91"/><path d="M4.5 5.5v2.5h7V5.5M7 8v2.5" fill="none" stroke="#5c2d91" stroke-width="1"/></svg>';
    if (type === 'wt')
      return '<svg viewBox="0 0 16 16"><rect x="1" y="1" width="14" height="14" rx="1.6" fill="#0c0c0c"/><path d="M3.5 5.2l3 2.6-3 2.6M7.6 10.6h4.2" fill="none" stroke="#4ec9b0" stroke-width="1.3" stroke-linecap="round"/></svg>';
    if (type === 'services')
      return '<svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="11" height="11" rx="1.4" fill="none" stroke="#2b88d8" stroke-width="1.1"/><path d="M5 5.5h6M5 8h6M5 10.5h4" stroke="#2b88d8" stroke-width="1" stroke-linecap="round"/></svg>';
    return v23IconOld.call(this, type);
  };

/* ============================================================
     v23.1 引擎：开始菜单重置
     （精简固定项 / 分类应用列表 / 搜索 / 固定管理 / 恢复默认）
     风格与 v22/v23 保持一致：共享作用域 + localStorage 状态 + _t 多语言
     ============================================================ */
  var V231_PIN_KEY = 'win11_v231_start_pins';
  var V231_DEFAULT_PINS = [
    'edge', 'explorer', 'settings', 'wt', 'taskmgr', 'photos',
    'calc', 'notepad', 'mail', 'store', 'security', 'personalize'
  ];
  var V231_CATS = {
    edge: 'tools', explorer: 'productivity', settings: 'settings', photos: 'creative',
    calc: 'productivity', notepad: 'productivity', paint: 'creative', clock: 'tools',
    store: 'tools', cmd: 'system', player: 'creative', camera: 'creative',
    mail: 'productivity', weather: 'tools', printers: 'settings', bluetooth: 'settings',
    scheduler: 'system', eventviewer: 'system', sandbox: 'system', devmgr: 'system',
    diskmgmt: 'system', regedit: 'system', wt: 'system', services: 'system',
    taskmgr: 'system', calendar: 'productivity', todo: 'productivity',
    personalize: 'settings', update: 'system', sticky: 'productivity',
    focus: 'productivity', power: 'system', restore: 'system', phone: 'tools',
    snip: 'productivity', security: 'system', onedrive: 'productivity',
    maps: 'creative', recorder: 'creative'
  };
  var V231_CAT_ORDER = ['all', 'system', 'productivity', 'creative', 'settings', 'tools'];
  var v231Cat = 'all';
  var v231Mode = 'pins';

  function v231T(k, ctx) { return _t(k, ctx); }
  function v231Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v231Pins() {
    try {
      var raw = JSON.parse(localStorage.getItem(V231_PIN_KEY));
      if (Array.isArray(raw)) {
        var valid = $$('#startMenu .sm-grid .sm-app').map(function (a) { return a.dataset.open; });
        return raw.filter(function (x) { return valid.indexOf(x) >= 0; });
      }
    } catch (e) {}
    return V231_DEFAULT_PINS.slice();
  }
  function v231SavePins(pins) {
    try { localStorage.setItem(V231_PIN_KEY, JSON.stringify(pins)); } catch (e) {}
  }
  function v231Apps() {
    return $$('#startMenu .sm-grid .sm-app').map(function (a) {
      var ico = a.querySelector('.i14');
      var label = a.querySelector('[data-i18n]');
      var type = a.dataset.open;
      return {
        type: type,
        name: label ? label.textContent.trim() : a.textContent.trim(),
        icon: ico ? ico.outerHTML.replace('<span class="i14', '<span class="i14 i14--sm') : '',
        cat: V231_CATS[type] || 'tools'
      };
    }).filter(function (x) { return x.type && x.name; });
  }
  function v231Sort(a, b) { return a.name.localeCompare(b.name); }

  function v231ApplyPins() {
    var pins = v231Pins();
    $$('#startMenu .sm-grid .sm-app').forEach(function (a) {
      a.hidden = pins.indexOf(a.dataset.open) < 0;
    });
    var cnt = $('#v231Count');
    if (cnt) cnt.textContent = v231T('v231_count', { n: pins.length });
  }
  function v231SyncBtn() {
    var btn = $('#allAppsBtn');
    if (!btn) return;
    var key = showAllApps ? 'start_back' : 'start_all_apps';
    btn.dataset.i18n = key;
    btn.textContent = _t(key);
  }
  function v231Row(a, pins) {
    var on = pins.indexOf(a.type) >= 0;
    return '<div class="v231-row" data-open="' + v231Esc(a.type) + '">' + a.icon +
      '<span class="v231-name">' + v231Esc(a.name) + '</span>' +
      '<button class="v231-pin' + (on ? ' on' : '') + '" type="button" data-type="' + v231Esc(a.type) +
      '" title="' + v231Esc(v231T(on ? 'v231_unpin' : 'v231_pin')) + '">' + (on ? '\u2605' : '\u2606') + '</button></div>';
  }
  function v231RenderAll() {
    var list = $('#allAppsList');
    if (!list) return;
    var apps = v231Apps().sort(v231Sort);
    var pins = v231Pins();
    if (v231Cat !== 'all') {
      apps = apps.filter(function (a) { return a.cat === v231Cat; });
    }
    var tabs = V231_CAT_ORDER.map(function (c) {
      return '<button class="v231-cat' + (c === v231Cat ? ' on' : '') + '" type="button" data-cat="' + c + '">' +
        v231Esc(v231T('v231_cat_' + c)) + '</button>';
    }).join('');
    list.innerHTML = '<div class="v231-cats">' + tabs + '</div>' +
      '<div class="v231-hint">' + v231Esc(v231T('v231_hint')) + '</div>' +
      (apps.length
        ? '<div class="v231-rows">' + apps.map(function (a) { return v231Row(a, pins); }).join('') + '</div>'
        : '<div class="v231-empty">' + v231Esc(v231T('v231_empty')) + '</div>');
  }
  function v231RenderSearch(q) {
    var list = $('#allAppsList');
    if (!list) return;
    var pins = v231Pins();
    var apps = v231Apps().filter(function (a) {
      return a.name.toLowerCase().indexOf(q) >= 0 || a.type.indexOf(q) >= 0;
    }).sort(v231Sort);
    list.innerHTML = '<div class="v231-hint">' + v231Esc(v231T('v231_search_results')) + '</div>' +
      (apps.length
        ? '<div class="v231-rows">' + apps.map(function (a) { return v231Row(a, pins); }).join('') + '</div>'
        : '<div class="v231-empty">' + v231Esc(v231T('v231_empty')) + '</div>');
  }
  function v231Refresh() {
    var reset = $('#v231Reset');
    if (reset) reset.textContent = v231T('v231_reset');
    if (v231Mode === 'all') v231RenderAll();
    else if (v231Mode === 'search') {
      var input = $('#startSearch');
      if (input) v231RenderSearch(input.value.trim().toLowerCase());
    }
    v231ApplyPins();
  }
  function v231TogglePin(type) {
    if (!type) return;
    var pins = v231Pins(), i = pins.indexOf(type);
    if (i >= 0) { pins.splice(i, 1); toast(v231T('v231_unpinned_msg')); }
    else { pins.push(type); toast(v231T('v231_pinned_msg')); }
    v231SavePins(pins);
    v231ApplyPins();
    if (v231Mode === 'all') v231RenderAll();
    else if (v231Mode === 'search') {
      var input = $('#startSearch');
      if (input) v231RenderSearch(input.value.trim().toLowerCase());
    }
  }

  /* 覆写开始菜单的搜索 / 所有应用 / 关闭行为（同一作用域内的函数声明） */
  function filterStartApps() {
    var input = $('#startSearch'), empty = $('#startNoResults');
    var list = $('#allAppsList'), grid = $('#startMenu .sm-grid');
    if (!input || !empty || !list || !grid) return;
    var q = input.value.trim().toLowerCase();
    if (q) {
      v231Mode = 'search';
      grid.style.display = 'none';
      list.hidden = false;
      v231RenderSearch(q);
      empty.hidden = true;
      return;
    }
    empty.hidden = true;
    if (showAllApps) {
      v231Mode = 'all';
      grid.style.display = 'none';
      list.hidden = false;
      v231RenderAll();
    } else {
      v231Mode = 'pins';
      list.hidden = true;
      grid.style.display = '';
      v231ApplyPins();
    }
  }
  function toggleAllApps(force) {
    showAllApps = typeof force === 'boolean' ? force : !showAllApps;
    var input = $('#startSearch');
    if (input) input.value = '';
    filterStartApps();
    v231SyncBtn();
  }
  function closeStart() {
    var sm = $('#startMenu');
    if (sm) sm.classList.remove('open');
    var input = $('#startSearch');
    if (input) input.value = '';
    showAllApps = false;
    v231Cat = 'all';
    v231Mode = 'pins';
    v231SyncBtn();
    filterStartApps();
  }

  /* 工具栏与事件绑定 */
  (function v231Init() {
    var sm = $('#startMenu');
    if (!sm) return;
    sm.classList.add('v231-ready');

    var row = sm.querySelector('.sm-row');
    if (row && !$('#v231Reset')) {
      var tools = document.createElement('div');
      tools.className = 'v231-tools';
      tools.innerHTML = '<span class="v231-count" id="v231Count"></span>' +
        '<button class="v231-reset" id="v231Reset" type="button">' + v231Esc(v231T('v231_reset')) + '</button>';
      var allBtn = $('#allAppsBtn');
      if (allBtn) tools.appendChild(allBtn);
      row.appendChild(tools);
    }

    var list = $('#allAppsList');
    if (list) {
      list.classList.add('v231-list');
      list.addEventListener('click', function (e) {
        var pin = e.target.closest('.v231-pin');
        if (pin) { e.stopPropagation(); v231TogglePin(pin.dataset.type); return; }
        var tab = e.target.closest('.v231-cat');
        if (tab) { v231Cat = tab.dataset.cat; v231RenderAll(); return; }
        var item = e.target.closest('.v231-row');
        if (item) { openAppType(item.dataset.open); closeStart(); }
      });
    }

    var reset = $('#v231Reset');
    if (reset) reset.addEventListener('click', function (e) {
      e.stopPropagation();
      v231SavePins(V231_DEFAULT_PINS.slice());
      v231Cat = 'all';
      v231ApplyPins();
      if (v231Mode === 'all') v231RenderAll();
      toast(v231T('v231_reset_done'));
    });

    var search = $('#startSearch');
    if (search) search.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var first = $('#allAppsList .v231-row');
      if (first) { e.preventDefault(); e.stopPropagation(); openAppType(first.dataset.open); closeStart(); }
    });

    document.addEventListener('langchange', function () { setTimeout(v231Refresh, 0); });
    if (window.__i18n && window.__i18n.ready) window.__i18n.ready.then(v231Refresh);
    filterStartApps();
  })();

/* ============================================================
     v25.0 引擎：20 DAYS ANNIVERSARY
     纪念绶带 / 桌面横幅 / 通知入口 / 里程碑回顾 / 轻量彩带
     不新增应用、不新增常驻定时器，沿用 24.0 的性能约束
     ============================================================ */
  var V25 = {
    seenKey: 'win11_v25_anniv_seen',
    colors: ['#ffd666', '#0067c0', '#d99a18', '#8bd4ff', '#ffffff']
  };

  function v25T(k, ctx) { return _t(k, ctx); }

  function v25Seen() {
    try { return sessionStorage.getItem(V25.seenKey) === '1'; } catch (e) { return false; }
  }
  function v25MarkSeen() {
    try { sessionStorage.setItem(V25.seenKey, '1'); } catch (e) {}
  }

  function v25BuildUI() {
    // 欢迎页纪念绶带
    var sub = $('.welcome__sub');
    if (sub && !$('#v25Ribbon')) {
      sub.insertAdjacentHTML('afterend',
        '<div class="v25-ribbon" id="v25Ribbon"><i></i>' +
        '<span data-i18n="v25_ribbon">20 DAYS ANNIVERSARY</span>' +
        '<em data-i18n="v25_ribbon_sub">2026.11.15 — 11.29</em></div>');
    }

    // 版本徽章纪念样式
    var badge = $('#versionBadge');
    if (badge) badge.classList.add('v25-anniv');

    // 桌面顶部横幅
    if (!$('#v25Banner')) {
      document.body.insertAdjacentHTML('beforeend',
        '<div class="v25-banner" id="v25Banner">' +
          '<span class="v25-badge" data-i18n="v25_badge">20</span>' +
          '<div class="v25-copy"><b data-i18n="v25_banner_title">20 DAYS ANNIVERSARY</b>' +
          '<span data-i18n="v25_banner_sub">20 天持续更新 · 25.0 纪念版</span></div>' +
          '<button type="button" id="v25BannerOpen" data-i18n="v25_banner_open">查看纪念</button>' +
          '<button type="button" class="v25-close" id="v25BannerClose" title="关闭">×</button>' +
        '</div>');
    }

    // 通知中心常驻入口（不属于 .nc-notif，清除全部后仍可打开）
    var ncBody = $('#notifCenter .nc-body');
    if (ncBody && !$('#v25NcOpen')) {
      var link = document.createElement('button');
      link.type = 'button';
      link.id = 'v25NcOpen';
      link.className = 'v25-nc-link';
      link.innerHTML = '<span class="v25-nc-ic">20</span>' +
        '<span class="v25-nc-txt"><b data-i18n="v25_notif_title">20 DAYS ANNIVERSARY</b>' +
        '<span data-i18n="v25_notif_body">回顾 20 天、25.0 与五种语言</span></span>' +
        '<span class="v25-nc-go">›</span>';
      ncBody.insertBefore(link, ncBody.firstChild.nextSibling || null);
    }

    // 里程碑回顾弹层
    if (!$('#v25Overlay')) {
      document.body.insertAdjacentHTML('beforeend',
        '<div class="v8-overlay v25-overlay" id="v25Overlay">' +
          '<div class="v25-card">' +
            '<div class="v25-confetti" id="v25Confetti" aria-hidden="true"></div>' +
            '<div class="v25-mark">20</div>' +
            '<h2 class="v25-title" data-i18n="v25_overlay_title">20 DAYS ANNIVERSARY</h2>' +
            '<p class="v25-sub" data-i18n="v25_overlay_sub">Windows 11 安装模拟器 · 25.0</p>' +
            '<div class="v25-stats">' +
              '<div class="v25-stat"><b data-i18n="v25_stat_days">20</b><span data-i18n="v25_stat_days_l">天持续更新</span></div>' +
              '<div class="v25-stat"><b data-i18n="v25_stat_ver">25.0</b><span data-i18n="v25_stat_ver_l">当前版本</span></div>' +
              '<div class="v25-stat"><b data-i18n="v25_stat_langs">5</b><span data-i18n="v25_stat_langs_l">支持语言</span></div>' +
            '</div>' +
            '<p class="v25-desc" data-i18n="v25_overlay_desc">从 20.0 到 25.0，从系统工具到性能与体验优化。感谢一路同行。</p>' +
            '<div class="v25-actions">' +
              '<button class="btn" type="button" id="v25OverlayMore" data-i18n="v25_overlay_more">查看新功能</button>' +
              '<button class="btn primary" type="button" id="v25OverlayClose" data-i18n="v25_overlay_close">完成</button>' +
            '</div>' +
          '</div>' +
        '</div>');
    }
  }

  function v25ClearConfetti() {
    var host = $('#v25Confetti');
    if (host) host.innerHTML = '';
  }
  function v25Confetti() {
    var host = $('#v25Confetti');
    if (!host) return;
    v25ClearConfetti();
    var still = (typeof v14IsStill === 'function' && v14IsStill()) ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (still) return;
    var pieces = [];
    for (var i = 0; i < 18; i++) {
      var x = Math.round((i % 6 - 2.5) * 34 + (i % 2 ? 12 : -8));
      var delay = (i * 0.11).toFixed(2);
      var rotate = 360 + (i % 5) * 180;
      pieces.push('<i style="left:' + (4 + (i * 11) % 92) + '%;' +
        'background:' + V25.colors[i % V25.colors.length] + ';' +
        'animation-delay:' + delay + 's;' +
        '--v25-x:' + x + 'px;--v25-r:' + rotate + 'deg;"></i>');
    }
    host.innerHTML = pieces.join('');
  }

  function v25OpenOverlay(first) {
    var el = $('#v25Overlay');
    if (!el) return;
    v25Confetti();
    el.classList.add('open');
    if (first) v25MarkSeen();
  }
  function v25CloseOverlay() {
    var el = $('#v25Overlay');
    if (el) el.classList.remove('open');
    v25ClearConfetti();
  }
  function v25HideBanner() {
    var b = $('#v25Banner');
    if (b) b.classList.remove('show');
  }
  function v25OnDesktop() {
    var b = $('#v25Banner');
    if (!b) return;
    b.classList.add('show');
    later(v25HideBanner, 9000);
    if (!v25Seen()) v25OpenOverlay(true);
  }

  /* 包裹 go：桌面进入时触发纪念内容，离开时收起横幅与弹层。
     函数声明已被提升，此处保存原引用后再赋值，避免递归。 */
  var v25BaseGo = go;
  go = function (id) {
    var desk = $('#s-desktop');
    var wasDesktop = !!(desk && desk.classList.contains('active'));
    v25BaseGo(id);
    var isDesktop = !!(desk && desk.classList.contains('active'));
    if (isDesktop && !wasDesktop) v25OnDesktop();
    else if (!isDesktop) { v25HideBanner(); v25CloseOverlay(); }
  };

  (function v25Init() {
    v25BuildUI();

    var bannerOpen = $('#v25BannerOpen');
    if (bannerOpen) bannerOpen.addEventListener('click', function () { v25OpenOverlay(false); });
    var bannerClose = $('#v25BannerClose');
    if (bannerClose) bannerClose.addEventListener('click', v25HideBanner);

    var ncOpen = $('#v25NcOpen');
    if (ncOpen) ncOpen.addEventListener('click', function (e) {
      e.stopPropagation();
      closeNotif();
      v25OpenOverlay(false);
    });

    var close = $('#v25OverlayClose');
    if (close) close.addEventListener('click', v25CloseOverlay);
    var more = $('#v25OverlayMore');
    if (more) more.addEventListener('click', function () {
      v25CloseOverlay();
      go('whatsnew');
    });
    var overlay = $('#v25Overlay');
    if (overlay) overlay.addEventListener('click', function (e) {
      if (e.target === overlay) v25CloseOverlay();
    });
    document.addEventListener('keydown', function (e) {
      var el = $('#v25Overlay');
      if (el && el.classList.contains('open') && e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation(); v25CloseOverlay();
      }
    }, true);

    document.addEventListener('langchange', function () { _apply(); });
    _apply();
  })();

/* ============================================================
     v27.0 引擎：SUPER FEATURE UPDATE
     命令面板 / 动态照明 / 节能模式 / 工作室效果 / 通行密钥
     全部为静态状态 + 本地偏好，不创建常驻定时器
     ============================================================ */
  var V27 = {
    key: 'win11_v27_state',
    types: ['palette', 'lighting', 'energy', 'studio', 'passkeys']
  };

  function v27Default() {
    return {
      lighting: {
        enabled: true, effect: 'breath', color: '#5aa1e8',
        brightness: 72, speed: 50,
        devices: { keyboard: true, mouse: true, headset: false, strip: true }
      },
      energy: { mode: 'balanced' },
      studio: { blur: true, eye: false, noise: true, framing: false },
      passkeys: {
        sync: true,
        items: [
          { id: 1, site: 'example.com', user: 'alex@example.com', date: '2026-11-29' },
          { id: 2, site: 'github.com', user: 'alex@github.com', date: '2026-11-28' },
          { id: 3, site: 'outlook.com', user: 'alex@outlook.com', date: '2026-11-26' }
        ]
      }
    };
  }

  function v27Load() {
    var s = v27Default();
    try {
      var raw = localStorage.getItem(V27.key);
      if (!raw) return s;
      var p = JSON.parse(raw);
      if (p.lighting) {
        Object.assign(s.lighting, p.lighting);
        s.lighting.devices = Object.assign(s.lighting.devices, p.lighting.devices || {});
      }
      if (p.energy) Object.assign(s.energy, p.energy);
      if (p.studio) Object.assign(s.studio, p.studio);
      if (p.passkeys) Object.assign(s.passkeys, p.passkeys);
    } catch (e) { /* 损坏的偏好直接忽略 */ }
    return s;
  }
  function v27Save() {
    try { localStorage.setItem(V27.key, JSON.stringify(V27.s)); } catch (e) {}
  }
  V27.s = v27Load();

  function v27Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v27Switch(on, attrs) {
    return '<button type="button" class="v27-switch' + (on ? ' on' : '') + '" ' + attrs + '><i></i></button>';
  }
  function v27ToggleRow(label, desc, attrs, on) {
    return '<div class="v27-row"><div class="v27-row-txt"><b>' + label + '</b><span>' + desc + '</span></div>' + v27Switch(on, attrs) + '</div>';
  }

  /* ---------- 命令面板 ---------- */
  function v27Commands() {
    return [
      { id: 'app:explorer', group: 'apps', label: _t('app_explorer'), mark: 'E' },
      { id: 'app:settings', group: 'apps', label: _t('app_settings'), mark: 'S' },
      { id: 'app:taskmgr', group: 'apps', label: _t('app_taskmgr'), mark: 'T' },
      { id: 'app:wt', group: 'apps', label: _t('app_wt'), mark: '>' },
      { id: 'app:photos', group: 'apps', label: _t('app_photos'), mark: 'P' },
      { id: 'app:lighting', group: 'apps', label: _t('app_lighting'), mark: 'L' },
      { id: 'app:energy', group: 'apps', label: _t('app_energy'), mark: 'B' },
      { id: 'app:studio', group: 'apps', label: _t('app_studio'), mark: 'V' },
      { id: 'app:passkeys', group: 'apps', label: _t('app_passkeys'), mark: 'K' },
      { id: 'act:desktop', group: 'actions', label: _t('v27_act_desktop'), mark: '⌂' },
      { id: 'act:dark', group: 'actions', label: _t('v27_act_dark'), mark: '◐' },
      { id: 'act:aero', group: 'actions', label: _t('v27_act_aero'), mark: '◇' },
      { id: 'act:whatsnew', group: 'actions', label: _t('v27_act_whatsnew'), mark: '★' }
    ];
  }
  function v27RunCommand(id) {
    if (id.indexOf('app:') === 0) { AppWindows.open(id.slice(4)); return; }
    if (id === 'act:desktop') { go('desktop'); return; }
    if (id === 'act:dark') {
      state.theme.mode = state.theme.mode === 'dark' ? 'light' : 'dark';
      applyTheme(); savePrefs(); toast(_t('set_saved'));
      return;
    }
    if (id === 'act:aero') {
      state.aeroGlass = !state.aeroGlass;
      applyTheme(); savePrefs(); toast(_t('set_saved'));
      return;
    }
    if (id === 'act:whatsnew') { go('whatsnew'); }
  }
  function v27RenderPalette(body, win) {
    body.className = 'v27-app v27-palette';
    body.innerHTML =
      '<div class="v27-palette-head">' +
        '<span class="v27-palette-mark">⌘</span>' +
        '<input id="v27PaletteSearch" type="search" autocomplete="off" placeholder="' + v27Esc(_t('v27_palette_ph')) + '">' +
        '<kbd>↵</kbd>' +
      '</div>' +
      '<div class="v27-palette-list" id="v27PaletteList"></div>' +
      '<div class="v27-palette-foot" data-i18n="v27_palette_hint">' + v27Esc(_t('v27_palette_hint')) + '</div>';

    var input = body.querySelector('#v27PaletteSearch');
    var list = body.querySelector('#v27PaletteList');
    function render() {
      var q = (input.value || '').trim().toLowerCase();
      var items = v27Commands().filter(function (it) {
        return !q || it.label.toLowerCase().indexOf(q) >= 0;
      });
      var html = '', last = '';
      items.forEach(function (it) {
        if (it.group !== last) {
          last = it.group;
          var key = it.group === 'apps' ? 'v27_palette_apps' : 'v27_palette_actions';
          html += '<div class="v27-palette-group" data-i18n="' + key + '">' + v27Esc(_t(key)) + '</div>';
        }
        html += '<button type="button" class="v27-palette-item" data-cmd="' + it.id + '">' +
          '<span class="v27-palette-ico">' + v27Esc(it.mark) + '</span>' +
          '<span>' + v27Esc(it.label) + '</span><kbd>↵</kbd></button>';
      });
      if (!items.length) {
        html = '<div class="v27-empty" data-i18n="v27_palette_empty">' + v27Esc(_t('v27_palette_empty')) + '</div>';
      }
      list.innerHTML = html;
    }
    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var first = list.querySelector('.v27-palette-item');
      if (first) { e.preventDefault(); v27RunCommand(first.dataset.cmd); if (win) AppWindows.close(win.dataset.id); }
    });
    body.onclick = function (e) {
      var item = e.target.closest('[data-cmd]');
      if (!item) return;
      v27RunCommand(item.dataset.cmd);
      if (win) AppWindows.close(win.dataset.id);
    };
    render();
    input.focus();
  }

  /* ---------- 动态照明 ---------- */
  function v27ApplyLighting(body) {
    var s = V27.s.lighting;
    var preview = body.querySelector('#v27LightPreview');
    if (preview) {
      preview.style.setProperty('--v27-color', s.color);
      preview.style.setProperty('--v27-speed', Math.max(2.5, 12 - Number(s.speed) / 10).toFixed(1) + 's');
      preview.style.opacity = s.enabled ? (0.35 + Number(s.brightness) / 155).toFixed(2) : '0.25';
      preview.className = 'v27-light-preview v27-fx-' + s.effect + (s.enabled ? '' : ' off');
    }
    var master = body.querySelector('[data-light-master]');
    if (master) master.classList.toggle('on', !!s.enabled);
    body.querySelectorAll('[data-light-fx]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.lightFx === s.effect);
    });
    body.querySelectorAll('[data-light-dev]').forEach(function (b) {
      b.classList.toggle('on', !!s.devices[b.dataset.lightDev]);
    });
    var bv = body.querySelector('#v27LightBrightVal');
    if (bv) bv.textContent = s.brightness + '%';
    var sv = body.querySelector('#v27LightSpeedVal');
    if (sv) sv.textContent = s.speed + '%';
    var cv = body.querySelector('#v27LightColorVal');
    if (cv) cv.textContent = String(s.color).toUpperCase();
  }
  function v27RenderLighting(body) {
    var s = V27.s.lighting;
    var effects = ['static', 'breath', 'rainbow', 'wave'];
    var devices = [
      ['keyboard', 'v27_dev_keyboard'], ['mouse', 'v27_dev_mouse'],
      ['headset', 'v27_dev_headset'], ['strip', 'v27_dev_strip']
    ];
    body.className = 'v27-app v27-lighting';
    body.innerHTML =
      '<div class="v27-head">' +
        '<div><h2 data-i18n="app_lighting">' + v27Esc(_t('app_lighting')) + '</h2>' +
        '<p data-i18n="v27_light_master_d">' + v27Esc(_t('v27_light_master_d')) + '</p></div>' +
        v27Switch(s.enabled, 'data-light-master aria-label="' + v27Esc(_t('v27_light_master')) + '"') +
      '</div>' +
      '<div class="v27-light-preview" id="v27LightPreview"><span data-i18n="v27_light_preview">' + v27Esc(_t('v27_light_preview')) + '</span></div>' +
      '<div class="v27-section"><b data-i18n="v27_light_effect">' + v27Esc(_t('v27_light_effect')) + '</b>' +
        '<div class="v27-fx-grid">' + effects.map(function (f) {
          return '<button type="button" class="v27-fx" data-light-fx="' + f + '">' +
            '<span class="v27-fx-dot v27-fx-' + f + '"></span>' +
            '<span data-i18n="v27_light_fx_' + f + '">' + v27Esc(_t('v27_light_fx_' + f)) + '</span></button>';
        }).join('') + '</div></div>' +
      '<div class="v27-section v27-sliders">' +
        '<label><span data-i18n="v27_light_brightness">' + v27Esc(_t('v27_light_brightness')) + '</span>' +
          '<input id="v27LightBrightness" type="range" min="10" max="100" value="' + s.brightness + '"><b id="v27LightBrightVal">' + s.brightness + '%</b></label>' +
        '<label><span data-i18n="v27_light_speed">' + v27Esc(_t('v27_light_speed')) + '</span>' +
          '<input id="v27LightSpeed" type="range" min="10" max="100" value="' + s.speed + '"><b id="v27LightSpeedVal">' + s.speed + '%</b></label>' +
        '<label><span data-i18n="v27_light_color">' + v27Esc(_t('v27_light_color')) + '</span>' +
          '<input id="v27LightColor" type="color" value="' + v27Esc(s.color) + '"><b id="v27LightColorVal">' + v27Esc(s.color) + '</b></label>' +
      '</div>' +
      '<div class="v27-section"><b data-i18n="v27_light_devices">' + v27Esc(_t('v27_light_devices')) + '</b>' +
        devices.map(function (d) {
          return v27ToggleRow(v27Esc(_t(d[1])), '', 'data-light-dev="' + d[0] + '"', !!s.devices[d[0]]);
        }).join('') +
      '</div>';
    v27ApplyLighting(body);
    body.onclick = function (e) {
      var m = e.target.closest('[data-light-master]');
      if (m) { s.enabled = !s.enabled; v27Save(); v27ApplyLighting(body); return; }
      var f = e.target.closest('[data-light-fx]');
      if (f) { s.effect = f.dataset.lightFx; v27Save(); v27ApplyLighting(body); return; }
      var d = e.target.closest('[data-light-dev]');
      if (d) { s.devices[d.dataset.lightDev] = !s.devices[d.dataset.lightDev]; v27Save(); v27ApplyLighting(body); }
    };
    body.oninput = function (e) {
      if (e.target.id === 'v27LightBrightness') { s.brightness = Number(e.target.value); v27Save(); v27ApplyLighting(body); }
      else if (e.target.id === 'v27LightSpeed') { s.speed = Number(e.target.value); v27Save(); v27ApplyLighting(body); }
      else if (e.target.id === 'v27LightColor') { s.color = e.target.value; v27Save(); v27ApplyLighting(body); }
    };
  }

  /* ---------- 节能模式 ---------- */
  function v27ApplyEnergy(body) {
    var s = V27.s.energy;
    body.querySelectorAll('[data-energy-mode]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.energyMode === s.mode);
    });
    var tip = body.querySelector('#v27EnergyTip');
    if (tip) tip.textContent = v27Esc(_t('v27_energy_tip_' + s.mode));
  }
  function v27RenderEnergy(body) {
    var s = V27.s.energy;
    var modes = [
      ['balanced', 'v27_energy_balanced'], ['saver', 'v27_energy_saver'], ['max', 'v27_energy_max']
    ];
    var usage = [['v27_energy_cpu', 42], ['v27_energy_display', 31], ['v27_energy_network', 18]];
    body.className = 'v27-app v27-energy';
    body.innerHTML =
      '<div class="v27-energy-hero">' +
        '<div class="v27-ring" style="--v27-p:78"><b>78<span>%</span></b><small data-i18n="v27_energy_level">' + v27Esc(_t('v27_energy_level')) + '</small></div>' +
        '<div class="v27-energy-meta"><b data-i18n="v27_energy_est">' + v27Esc(_t('v27_energy_est')) + '</b>' +
          '<strong>06:20</strong><span data-i18n="v27_energy_tip" id="v27EnergyTip">' + v27Esc(_t('v27_energy_tip_' + s.mode)) + '</span></div>' +
      '</div>' +
      '<div class="v27-section"><b data-i18n="v27_energy_mode">' + v27Esc(_t('v27_energy_mode')) + '</b>' +
        '<div class="v27-seg">' + modes.map(function (m) {
          return '<button type="button" data-energy-mode="' + m[0] + '" data-i18n="' + m[1] + '">' + v27Esc(_t(m[1])) + '</button>';
        }).join('') + '</div></div>' +
      '<div class="v27-section"><b data-i18n="v27_energy_usage">' + v27Esc(_t('v27_energy_usage')) + '</b>' +
        usage.map(function (u) {
          return '<div class="v27-bar-row"><span data-i18n="' + u[0] + '">' + v27Esc(_t(u[0])) + '</span>' +
            '<div class="v27-bar"><i style="width:' + u[1] + '%"></i></div><b>' + u[1] + '%</b></div>';
        }).join('') +
      '</div>';
    v27ApplyEnergy(body);
    body.onclick = function (e) {
      var b = e.target.closest('[data-energy-mode]');
      if (!b) return;
      s.mode = b.dataset.energyMode;
      v27Save(); v27ApplyEnergy(body);
    };
  }

  /* ---------- 工作室效果 ---------- */
  function v27ApplyStudio(body) {
    var s = V27.s.studio;
    var preview = body.querySelector('#v27StudioPreview');
    if (preview) {
      preview.className = 'v27-studio-preview' +
        (s.blur ? ' blur' : '') + (s.eye ? ' eye' : '') +
        (s.noise ? ' noise' : '') + (s.framing ? ' framing' : '');
    }
    body.querySelectorAll('[data-studio]').forEach(function (b) {
      b.classList.toggle('on', !!s[b.dataset.studio]);
    });
  }
  function v27RenderStudio(body) {
    var s = V27.s.studio;
    var rows = [
      ['blur', 'v27_studio_blur', 'v27_studio_blur_d'],
      ['eye', 'v27_studio_eye', 'v27_studio_eye_d'],
      ['noise', 'v27_studio_noise', 'v27_studio_noise_d'],
      ['framing', 'v27_studio_framing', 'v27_studio_framing_d']
    ];
    body.className = 'v27-app v27-studio';
    body.innerHTML =
      '<div class="v27-studio-preview" id="v27StudioPreview">' +
        '<div class="v27-studio-bg"></div>' +
        '<svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="62" r="30" fill="#f0c9a8"/>' +
        '<path d="M50 58c0-22 14-34 30-34s30 12 30 34c-10-8-20-12-30-12s-20 4-30 12Z" fill="#3b2a24"/>' +
        '<path d="M28 160c4-40 24-62 52-62s48 22 52 62" fill="#4a6fa5"/>' +
        '<circle cx="69" cy="62" r="3" fill="#3b2a24"/><circle cx="91" cy="62" r="3" fill="#3b2a24"/>' +
        '<path d="M72 78c5 4 11 4 16 0" stroke="#a45d55" stroke-width="2" fill="none" stroke-linecap="round"/></svg>' +
        '<span data-i18n="v27_studio_preview">' + v27Esc(_t('v27_studio_preview')) + '</span>' +
      '</div>' +
      '<div class="v27-section">' + rows.map(function (r) {
        return v27ToggleRow(v27Esc(_t(r[1])), v27Esc(_t(r[2])), 'data-studio="' + r[0] + '"', !!s[r[0]]);
      }).join('') + '</div>';
    v27ApplyStudio(body);
    body.onclick = function (e) {
      var b = e.target.closest('[data-studio]');
      if (!b) return;
      s[b.dataset.studio] = !s[b.dataset.studio];
      v27Save(); v27ApplyStudio(body);
    };
  }

  /* ---------- 通行密钥 ---------- */
  function v27RenderPasskeys(body) {
    var s = V27.s.passkeys;
    function rows() {
      if (!s.items.length) return '<div class="v27-empty" data-i18n="v27_pass_empty">' + v27Esc(_t('v27_pass_empty')) + '</div>';
      return s.items.map(function (it) {
        return '<div class="v27-pass-item"><span class="v27-pass-ico">K</span>' +
          '<div><b>' + v27Esc(it.site) + '</b><span>' + v27Esc(it.user) + ' · ' + v27Esc(it.date) + '</span></div>' +
          '<button type="button" class="v27-pass-del" data-pass-del="' + it.id + '" data-i18n-title="v27_pass_delete" title="' + v27Esc(_t('v27_pass_delete')) + '">×</button></div>';
      }).join('');
    }
    body.className = 'v27-app v27-passkeys';
    body.innerHTML =
      '<div class="v27-head"><div><h2 data-i18n="app_passkeys">' + v27Esc(_t('app_passkeys')) + '</h2>' +
        '<p data-i18n="v27_pass_sync_d">' + v27Esc(_t('v27_pass_sync_d')) + '</p></div>' +
        v27Switch(s.sync, 'data-pass-sync aria-label="' + v27Esc(_t('v27_pass_sync')) + '"') + '</div>' +
      '<div class="v27-section"><div class="v27-pass-bar"><b data-i18n="v27_pass_sync">' + v27Esc(_t('v27_pass_sync')) + '</b>' +
        '<button type="button" class="btn" id="v27PassAdd" data-i18n="v27_pass_add">' + v27Esc(_t('v27_pass_add')) + '</button></div>' +
        '<div class="v27-pass-list" id="v27PassList">' + rows() + '</div></div>';
    function syncUI() {
      var sw = body.querySelector('[data-pass-sync]');
      if (sw) sw.classList.toggle('on', !!s.sync);
      body.querySelector('#v27PassList').innerHTML = rows();
      _apply();
    }
    body.onclick = function (e) {
      if (e.target.closest('[data-pass-sync]')) { s.sync = !s.sync; v27Save(); syncUI(); return; }
      if (e.target.closest('#v27PassAdd')) {
        var n = s.items.length + 1;
        s.items.push({ id: Date.now(), site: 'passkey-' + n + '.example', user: _t('v27_pass_new', { n: n }), date: '2026-11-29' });
        v27Save(); syncUI(); return;
      }
      var del = e.target.closest('[data-pass-del]');
      if (del) {
        var id = Number(del.dataset.passDel);
        s.items = s.items.filter(function (it) { return it.id !== id; });
        v27Save(); syncUI();
      }
    };
    syncUI();
  }

  /* ---------- 接入 AppWindows ---------- */
  var v27RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    var body = win.querySelector('.win-body');
    if (type === 'palette') return v27RenderPalette(body, win);
    if (type === 'lighting') return v27RenderLighting(body);
    if (type === 'energy') return v27RenderEnergy(body);
    if (type === 'studio') return v27RenderStudio(body);
    if (type === 'passkeys') return v27RenderPasskeys(body);
    return v27RenderOld.call(this, win, type, opts);
  };

  var v27TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    var map = {
      palette: _t('app_palette'), lighting: _t('app_lighting'),
      energy: _t('app_energy'), studio: _t('app_studio'), passkeys: _t('app_passkeys')
    };
    return map[type] || v27TitleOld.call(this, type);
  };
  var v27IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    var ic = {
      palette: '<svg viewBox="0 0 16 16"><rect x="2" y="2" width="12" height="12" rx="3" fill="#5c2d91"/><path d="M5 6h6M5 9h4" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/></svg>',
      lighting: '<svg viewBox="0 0 16 16"><circle cx="8" cy="6" r="3.4" fill="#f5c04a"/><path d="M5 10h6M6 12.5h4" stroke="#8b98aa" stroke-width="1.2"/></svg>',
      energy: '<svg viewBox="0 0 16 16"><path d="M9 1.5L4 9h3l-1 5.5L12 7H9l1-5.5Z" fill="#0f7b3f"/></svg>',
      studio: '<svg viewBox="0 0 16 16"><rect x="1.5" y="3.5" width="13" height="9" rx="2" fill="#2b88d8"/><circle cx="8" cy="8" r="2.6" fill="#fff"/></svg>',
      passkeys: '<svg viewBox="0 0 16 16"><circle cx="5.5" cy="6.5" r="3" fill="none" stroke="#0067c0" stroke-width="1.5"/><path d="M7.8 8.8l5 5M11 11l1.5-1.5" stroke="#0067c0" stroke-width="1.5" stroke-linecap="round"/></svg>'
    };
    return ic[type] || v27IconOld.call(this, type);
  };

  /* 开始菜单分类（v23.1 的分类表在共享作用域内） */
  if (typeof V231_CATS !== 'undefined') {
    V231_CATS.palette = 'system';
    V231_CATS.lighting = 'settings';
    V231_CATS.energy = 'system';
    V231_CATS.studio = 'creative';
    V231_CATS.passkeys = 'settings';
  }

  /* ---------- 全局入口 ---------- */
  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey) || !e.shiftKey) return;
    if (String(e.key || '').toLowerCase() !== 'k') return;
    e.preventDefault(); e.stopPropagation();
    AppWindows.open('palette', { id: 'v27-palette', width: 620, height: 450 });
  }, true);

  (function v27HelpRow() {
    var list = $('#helpOverlay .help-list');
    if (!list || $('#v27HelpRow')) return;
    var row = document.createElement('div');
    row.className = 'help-row';
    row.id = 'v27HelpRow';
    row.innerHTML = '<kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>K</kbd><span data-i18n="help_palette">' + v27Esc(_t('help_palette')) + '</span>';
    list.appendChild(row);
  })();

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V27.types.indexOf(win.dataset.type) >= 0) {
        AppWindows._renderContent(win, win.dataset.type, {});
      }
    });
    _apply();
  });

/* ============================================================
     v28.0 引擎：SUPER FULL UPDATE
     真实文件查看 / 文件分析 / 文本工具 / 颜色工作室 / 服务器文件
     文件访问一律由用户显式选择，只读，不上传
     ============================================================ */
  var V28 = {
    key: 'win11_v28_state',
    types: ['realfiles', 'analyzer', 'texttools', 'colorstudio', 'serverfiles'],
    files: []
  };

  function v28Default() {
    return { text: '', color: '#0067c0' };
  }
  function v28Load() {
    var s = v28Default();
    try {
      var raw = localStorage.getItem(V28.key);
      if (!raw) return s;
      var p = JSON.parse(raw);
      if (typeof p.text === 'string') s.text = p.text.slice(0, 20000);
      if (typeof p.color === 'string' && /^#[0-9a-f]{6}$/i.test(p.color)) s.color = p.color;
    } catch (e) {}
    return s;
  }
  function v28Save() {
    try { localStorage.setItem(V28.key, JSON.stringify(V28.s)); } catch (e) {}
  }
  V28.s = v28Load();

  function v28Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v28Size(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
    return (n / 1073741824).toFixed(2) + ' GB';
  }
  function v28Ext(name) {
    var m = /\.([a-z0-9]{1,8})$/i.exec(String(name || ''));
    return m ? m[1].toLowerCase() : '(none)';
  }
  function v28Rgb(hex) {
    var h = String(hex || '#0067c0').replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function v28Hex(rgb) {
    return '#' + rgb.map(function (v) {
      return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    }).join('');
  }
  function v28Shade(hex, amt) {
    return v28Hex(v28Rgb(hex).map(function (v) { return v + amt; }));
  }
  function v28Copy(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(function () {});
        return;
      }
    } catch (e) {}
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }
  function v28B64(s) {
    try { return btoa(unescape(encodeURIComponent(s))); } catch (e) { return ''; }
  }
  function v28Unb64(s) {
    try { return decodeURIComponent(escape(atob(s))); } catch (e) { return ''; }
  }

  /* ---------- 真实文件查看 ---------- */
  function v28RenderFiles(body) {
    body.className = 'v28-app v28-files';
    body.innerHTML =
      '<div class="v28-head"><div><h2 data-i18n="app_realfiles">' + v28Esc(_t('app_realfiles')) + '</h2>' +
        '<p data-i18n="v28_files_note">' + v28Esc(_t('v28_files_note')) + '</p></div>' +
        '<div class="v28-head-actions">' +
          '<button type="button" class="btn" id="v28PickFolder" data-i18n="v28_pick_folder">' + v28Esc(_t('v28_pick_folder')) + '</button>' +
          '<button type="button" class="btn" id="v28PickFiles" data-i18n="v28_pick_files">' + v28Esc(_t('v28_pick_files')) + '</button>' +
        '</div></div>' +
      '<input type="file" id="v28FolderInput" class="v28-hidden" webkitdirectory directory multiple>' +
      '<input type="file" id="v28FileInput" class="v28-hidden" multiple>' +
      '<div class="v28-drop" id="v28Drop"><b data-i18n="v28_drop_title">' + v28Esc(_t('v28_drop_title')) + '</b>' +
        '<span data-i18n="v28_drop_sub">' + v28Esc(_t('v28_drop_sub')) + '</span></div>' +
      '<div class="v28-file-grid">' +
        '<div class="v28-file-list" id="v28FileList"></div>' +
        '<div class="v28-file-preview" id="v28FilePreview"><span data-i18n="v28_preview_hint">' + v28Esc(_t('v28_preview_hint')) + '</span></div>' +
      '</div>';

    var folderInput = body.querySelector('#v28FolderInput');
    var fileInput = body.querySelector('#v28FileInput');
    var list = body.querySelector('#v28FileList');
    var preview = body.querySelector('#v28FilePreview');
    var drop = body.querySelector('#v28Drop');

    function renderList() {
      if (!V28.files.length) {
        list.innerHTML = '<div class="v28-empty" data-i18n="v28_files_empty">' + v28Esc(_t('v28_files_empty')) + '</div>';
        return;
      }
      list.innerHTML = V28.files.slice(0, 500).map(function (f, i) {
        return '<button type="button" class="v28-file-item" data-file="' + i + '">' +
          '<span class="v28-file-ic">' + v28Esc(v28Ext(f.name).slice(0, 3).toUpperCase()) + '</span>' +
          '<span class="v28-file-meta"><b>' + v28Esc(f.name) + '</b><small>' + v28Size(f.size) + ' · ' +
          new Date(f.lastModified).toLocaleDateString() + '</small></span></button>';
      }).join('') + (V28.files.length > 500
        ? '<div class="v28-more" data-i18n="v28_files_more">' + v28Esc(_t('v28_files_more')) + '</div>' : '');
    }
    function showFile(i) {
      var f = V28.files[i];
      if (!f) return;
      list.querySelectorAll('.v28-file-item').forEach(function (b) {
        b.classList.toggle('on', Number(b.dataset.file) === i);
      });
      var head = '<div class="v28-preview-head"><b>' + v28Esc(f.name) + '</b><span>' + v28Size(f.size) + '</span></div>';
      var isImage = /^image\//.test(f.type) || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(f.name);
      var isText = /^text\//.test(f.type) || /\.(txt|md|json|js|css|html?|csv|log|xml|yml|yaml|ini|bat|py)$/i.test(f.name);
      if (isImage) {
        var fr = new FileReader();
        fr.onload = function () {
          if (body.isConnected) preview.innerHTML = head + '<img class="v28-preview-img" src="' + fr.result + '" alt="">';
        };
        fr.readAsDataURL(f);
        return;
      }
      if (isText) {
        var rt = new FileReader();
        rt.onload = function () {
          if (body.isConnected) preview.innerHTML = head + '<pre class="v28-preview-text">' + v28Esc(String(rt.result).slice(0, 200000)) + '</pre>';
        };
        rt.readAsText(f);
        return;
      }
      preview.innerHTML = head + '<div class="v28-preview-binary" data-i18n="v28_preview_binary">' + v28Esc(_t('v28_preview_binary')) + '</div>';
    }
    function accept(files) {
      V28.files = Array.prototype.slice.call(files || []).slice(0, 2000);
      renderList();
      if (V28.files.length) showFile(0);
    }
    body.querySelector('#v28PickFolder').onclick = function () { folderInput.click(); };
    body.querySelector('#v28PickFiles').onclick = function () { fileInput.click(); };
    folderInput.onchange = function () { accept(this.files); };
    fileInput.onchange = function () { accept(this.files); };
    ['dragenter', 'dragover'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); });
    });
    drop.addEventListener('drop', function (e) { accept(e.dataTransfer.files); });
    body.onclick = function (e) {
      var it = e.target.closest('[data-file]');
      if (it) showFile(Number(it.dataset.file));
    };
    renderList();
  }

  /* ---------- 文件分析 ---------- */
  function v28RenderAnalyzer(body) {
    body.className = 'v28-app v28-analyzer';
    if (!V28.files.length) {
      body.innerHTML = '<div class="v28-empty">' + v28Esc(_t('v28_analyze_empty')) +
        '<button type="button" class="btn" data-open-app="realfiles" data-i18n="v28_pick_folder">' + v28Esc(_t('v28_pick_folder')) + '</button></div>';
      body.onclick = function (e) {
        if (e.target.closest('[data-open-app]')) AppWindows.open('realfiles');
      };
      return;
    }
    var total = 0, byExt = {};
    V28.files.forEach(function (f) {
      total += f.size || 0;
      var ext = v28Ext(f.name);
      byExt[ext] = (byExt[ext] || 0) + (f.size || 0);
    });
    var exts = Object.keys(byExt).sort(function (a, b) { return byExt[b] - byExt[a]; }).slice(0, 8);
    var top = V28.files.slice().sort(function (a, b) { return (b.size || 0) - (a.size || 0); }).slice(0, 8);
    body.innerHTML =
      '<div class="v28-head"><div><h2 data-i18n="app_analyzer">' + v28Esc(_t('app_analyzer')) + '</h2>' +
        '<p data-i18n="v28_analyze_sub">' + v28Esc(_t('v28_analyze_sub')) + '</p></div>' +
        '<div class="v28-stat"><b>' + V28.files.length + '</b><span data-i18n="v28_analyze_files">' + v28Esc(_t('v28_analyze_files')) + '</span></div></div>' +
      '<div class="v28-summary"><div><b>' + v28Size(total) + '</b><span data-i18n="v28_analyze_total">' + v28Esc(_t('v28_analyze_total')) + '</span></div>' +
        '<div><b>' + exts.length + '</b><span data-i18n="v28_analyze_types">' + v28Esc(_t('v28_analyze_types')) + '</span></div></div>' +
      '<div class="v28-section"><b data-i18n="v28_analyze_bytype">' + v28Esc(_t('v28_analyze_bytype')) + '</b>' +
        exts.map(function (ext) {
          var pct = total ? Math.round(byExt[ext] / total * 100) : 0;
          return '<div class="v28-bar-row"><span>.' + v28Esc(ext) + '</span><div class="v28-bar"><i style="width:' + pct + '%"></i></div><b>' + pct + '%</b></div>';
        }).join('') + '</div>' +
      '<div class="v28-section"><b data-i18n="v28_analyze_largest">' + v28Esc(_t('v28_analyze_largest')) + '</b>' +
        top.map(function (f) {
          return '<div class="v28-rank"><span>' + v28Esc(f.name) + '</span><b>' + v28Size(f.size) + '</b></div>';
        }).join('') + '</div>';
  }

  /* ---------- 文本工具 ---------- */
  function v28RenderTextTools(body) {
    body.className = 'v28-app v28-texttools';
    body.innerHTML =
      '<div class="v28-head"><div><h2 data-i18n="app_texttools">' + v28Esc(_t('app_texttools')) + '</h2>' +
        '<p data-i18n="v28_text_sub">' + v28Esc(_t('v28_text_sub')) + '</p></div></div>' +
      '<textarea id="v28Text" spellcheck="false" placeholder="' + v28Esc(_t('v28_text_ph')) + '">' + v28Esc(V28.s.text) + '</textarea>' +
      '<div class="v28-text-stats" id="v28TextStats"></div>' +
      '<div class="v28-btn-row">' +
        '<button type="button" class="btn" data-text="upper">' + v28Esc(_t('v28_text_upper')) + '</button>' +
        '<button type="button" class="btn" data-text="lower">' + v28Esc(_t('v28_text_lower')) + '</button>' +
        '<button type="button" class="btn" data-text="title">' + v28Esc(_t('v28_text_title')) + '</button>' +
        '<button type="button" class="btn" data-text="reverse">' + v28Esc(_t('v28_text_reverse')) + '</button>' +
        '<button type="button" class="btn" data-text="b64">Base64</button>' +
        '<button type="button" class="btn" data-text="unb64">Base64 −</button>' +
        '<button type="button" class="btn primary" data-text="copy">' + v28Esc(_t('v28_text_copy')) + '</button>' +
        '<button type="button" class="btn" data-text="clear">' + v28Esc(_t('v28_text_clear')) + '</button>' +
      '</div>';
    var ta = body.querySelector('#v28Text');
    var stats = body.querySelector('#v28TextStats');
    function updateStats() {
      var v = ta.value;
      var words = v.trim() ? v.trim().split(/\s+/).length : 0;
      var lines = v ? v.split(/\r?\n/).length : 0;
      stats.innerHTML = '<span>' + v.length + ' ' + v28Esc(_t('v28_text_chars')) + '</span>' +
        '<span>' + words + ' ' + v28Esc(_t('v28_text_words')) + '</span>' +
        '<span>' + lines + ' ' + v28Esc(_t('v28_text_lines')) + '</span>';
    }
    ta.addEventListener('input', function () {
      V28.s.text = ta.value.slice(0, 20000); v28Save(); updateStats();
    });
    body.onclick = function (e) {
      var b = e.target.closest('[data-text]');
      if (!b) return;
      var act = b.dataset.text, v = ta.value;
      if (act === 'upper') ta.value = v.toUpperCase();
      else if (act === 'lower') ta.value = v.toLowerCase();
      else if (act === 'title') ta.value = v.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      else if (act === 'reverse') ta.value = v.split('').reverse().join('');
      else if (act === 'b64') ta.value = v28B64(v);
      else if (act === 'unb64') ta.value = v28Unb64(v);
      else if (act === 'copy') { v28Copy(ta.value); toast(_t('v28_text_copied')); return; }
      else if (act === 'clear') ta.value = '';
      V28.s.text = ta.value.slice(0, 20000); v28Save(); updateStats();
    };
    updateStats();
  }

  /* ---------- 颜色工作室 ---------- */
  function v28RenderColorStudio(body) {
    body.className = 'v28-app v28-colorstudio';
    body.innerHTML =
      '<div class="v28-head"><div><h2 data-i18n="app_colorstudio">' + v28Esc(_t('app_colorstudio')) + '</h2>' +
        '<p data-i18n="v28_color_sub">' + v28Esc(_t('v28_color_sub')) + '</p></div></div>' +
      '<div class="v28-color-main"><input type="color" id="v28Color" value="' + v28Esc(V28.s.color) + '">' +
        '<div><b id="v28ColorHex">' + v28Esc(V28.s.color.toUpperCase()) + '</b>' +
        '<span id="v28ColorRgb">RGB(' + v28Rgb(V28.s.color).join(', ') + ')</span>' +
        '<button type="button" class="btn" id="v28ColorCopy" data-i18n="v28_color_copy">' + v28Esc(_t('v28_color_copy')) + '</button></div></div>' +
      '<div class="v28-section"><b data-i18n="v28_color_palette">' + v28Esc(_t('v28_color_palette')) + '</b>' +
        '<div class="v28-palette" id="v28Palette"></div></div>';
    var input = body.querySelector('#v28Color');
    function apply() {
      var hex = V28.s.color;
      input.value = hex;
      body.querySelector('#v28ColorHex').textContent = hex.toUpperCase();
      body.querySelector('#v28ColorRgb').textContent = 'RGB(' + v28Rgb(hex).join(', ') + ')';
      var shades = [-72, -48, -24, 0, 24, 48, 72];
      body.querySelector('#v28Palette').innerHTML = shades.map(function (a) {
        var c = v28Shade(hex, a);
        return '<button type="button" class="v28-swatch" data-color="' + c + '" style="background:' + c + '" title="' + c + '"></button>';
      }).join('');
    }
    input.addEventListener('input', function () { V28.s.color = this.value; v28Save(); apply(); });
    body.onclick = function (e) {
      if (e.target.closest('#v28ColorCopy')) { v28Copy(V28.s.color.toUpperCase()); toast(_t('v28_text_copied')); return; }
      var sw = e.target.closest('[data-color]');
      if (sw) { V28.s.color = sw.dataset.color; v28Save(); apply(); v28Copy(V28.s.color.toUpperCase()); }
    };
    apply();
  }

  /* ---------- 服务器文件 ---------- */
  function v28RenderServerFiles(body) {
    body.className = 'v28-app v28-serverfiles';
    body.innerHTML =
      '<div class="v28-head"><div><h2 data-i18n="app_serverfiles">' + v28Esc(_t('app_serverfiles')) + '</h2>' +
        '<p data-i18n="v28_server_sub">' + v28Esc(_t('v28_server_sub')) + '</p></div>' +
        '<button type="button" class="btn" id="v28ServerRefresh" data-i18n="v28_server_refresh">' + v28Esc(_t('v28_server_refresh')) + '</button></div>' +
      '<div class="v28-server-info" id="v28ServerInfo"></div>' +
      '<div class="v28-file-grid"><div class="v28-file-list" id="v28ServerList"></div>' +
        '<div class="v28-file-preview" id="v28ServerPreview"><span data-i18n="v28_preview_hint">' + v28Esc(_t('v28_preview_hint')) + '</span></div></div>';
    var info = body.querySelector('#v28ServerInfo');
    var list = body.querySelector('#v28ServerList');
    var preview = body.querySelector('#v28ServerPreview');
    function loadList() {
      info.textContent = _t('v28_server_loading');
      fetch('api/list', { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) {
          if (!body.isConnected) return;
          info.textContent = j.dir || '';
          var files = j.files || [];
          list.innerHTML = files.length ? files.map(function (f, i) {
            return '<button type="button" class="v28-file-item" data-server="' + i + '">' +
              '<span class="v28-file-ic">' + v28Esc(v28Ext(f.name).slice(0, 3).toUpperCase()) + '</span>' +
              '<span class="v28-file-meta"><b>' + v28Esc(f.name) + '</b><small>' + v28Size(f.size) + '</small></span></button>';
          }).join('') : '<div class="v28-empty" data-i18n="v28_server_empty">' + v28Esc(_t('v28_server_empty')) + '</div>';
          list._files = files;
        })
        .catch(function () {
          if (!body.isConnected) return;
          info.textContent = _t('v28_server_error');
          list.innerHTML = '<div class="v28-empty">' + v28Esc(_t('v28_server_error')) + '</div>';
        });
    }
    body.querySelector('#v28ServerRefresh').onclick = loadList;
    body.onclick = function (e) {
      var b = e.target.closest('[data-server]');
      if (!b || !list._files) return;
      var f = list._files[Number(b.dataset.server)];
      if (!f) return;
      list.querySelectorAll('.v28-file-item').forEach(function (x) { x.classList.toggle('on', x === b); });
      preview.textContent = _t('v28_server_loading');
      fetch('api/load?name=' + encodeURIComponent(f.name), { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) {
          if (body.isConnected) preview.innerHTML = '<div class="v28-preview-head"><b>' + v28Esc(f.name) + '</b><span>' + v28Size(f.size) + '</span></div>' +
            '<pre class="v28-preview-text">' + v28Esc(String(j.content || '').slice(0, 200000)) + '</pre>';
        })
        .catch(function () { if (body.isConnected) preview.textContent = _t('v28_server_error'); });
    };
    loadList();
  }

  /* ---------- 接入 AppWindows ---------- */
  var v28RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    var body = win.querySelector('.win-body');
    if (type === 'realfiles') return v28RenderFiles(body);
    if (type === 'analyzer') return v28RenderAnalyzer(body);
    if (type === 'texttools') return v28RenderTextTools(body);
    if (type === 'colorstudio') return v28RenderColorStudio(body);
    if (type === 'serverfiles') return v28RenderServerFiles(body);
    return v28RenderOld.call(this, win, type, opts);
  };
  var v28TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    var map = {
      realfiles: _t('app_realfiles'), analyzer: _t('app_analyzer'),
      texttools: _t('app_texttools'), colorstudio: _t('app_colorstudio'),
      serverfiles: _t('app_serverfiles')
    };
    return map[type] || v28TitleOld.call(this, type);
  };
  var v28IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    var ic = {
      realfiles: '<svg viewBox="0 0 16 16"><path d="M2 4h5l1.5 2H14v6H2V4Z" fill="#f5c04a" stroke="#c99a2e" stroke-width="1"/></svg>',
      analyzer: '<svg viewBox="0 0 16 16"><rect x="2" y="2" width="12" height="12" rx="2" fill="#0f7b6c"/><path d="M5 10h1.5M8.5 7H10M5 5h2M8.5 12h4" stroke="#fff" stroke-width="1.3"/></svg>',
      texttools: '<svg viewBox="0 0 16 16"><rect x="2" y="2" width="12" height="12" rx="2" fill="#5c2d91"/><path d="M5 5h6M8 5v6" stroke="#fff" stroke-width="1.3"/></svg>',
      colorstudio: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#0067c0"/><circle cx="6" cy="6" r="2" fill="#fff"/></svg>',
      serverfiles: '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="4" rx="1" fill="#4a5a6b"/><rect x="2" y="9" width="12" height="4" rx="1" fill="#2b88d8"/></svg>'
    };
    return ic[type] || v28IconOld.call(this, type);
  };
  if (typeof V231_CATS !== 'undefined') {
    V231_CATS.realfiles = 'system';
    V231_CATS.analyzer = 'system';
    V231_CATS.texttools = 'productivity';
    V231_CATS.colorstudio = 'creative';
    V231_CATS.serverfiles = 'settings';
  }

  /* ---------- 扩展命令面板 ---------- */
  var v28CommandsOld = v27Commands;
  v27Commands = function () {
    return v28CommandsOld().concat([
      { id: 'app:realfiles', group: 'apps', label: _t('app_realfiles'), mark: 'F' },
      { id: 'app:analyzer', group: 'apps', label: _t('app_analyzer'), mark: 'A' },
      { id: 'app:texttools', group: 'apps', label: _t('app_texttools'), mark: 'T' },
      { id: 'app:colorstudio', group: 'apps', label: _t('app_colorstudio'), mark: 'C' },
      { id: 'app:serverfiles', group: 'apps', label: _t('app_serverfiles'), mark: 'S' },
      { id: 'act:realfiles', group: 'actions', label: _t('v28_act_real'), mark: '⌕' },
      { id: 'act:analyzer', group: 'actions', label: _t('v28_act_analyze'), mark: '▤' }
    ]);
  };
  var v28RunOld = v27RunCommand;
  v27RunCommand = function (id) {
    if (id === 'act:realfiles') { AppWindows.open('realfiles'); return; }
    if (id === 'act:analyzer') { AppWindows.open('analyzer'); return; }
    return v28RunOld(id);
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V28.types.indexOf(win.dataset.type) >= 0) {
        AppWindows._renderContent(win, win.dataset.type, {});
      }
    });
    _apply();
  });

/* ============================================================
     v29.0 — ULTRA UPDATE
     性能与稳定性 / 新应用与命令 / 主题预设 / 本地化与文件增强
     新应用定时器统一登记，窗口关闭即清理；页面隐藏时暂停动效与采样
     ============================================================ */
  var V29 = {
    key: 'win11_v29_state',
    types: ['sysmon', 'clipvault', 'focustimer', 'filesearch'],
    timers: {}
  };

  function v29Default() {
    return { clips: [], focusSecs: 25 * 60 };
  }
  function v29Load() {
    var s = v29Default();
    try {
      var raw = localStorage.getItem(V29.key);
      if (!raw) return s;
      var p = JSON.parse(raw);
      if (Array.isArray(p.clips)) s.clips = p.clips.slice(0, 100);
      if (typeof p.focusSecs === 'number') s.focusSecs = Math.max(60, Math.min(1800, p.focusSecs));
    } catch (e) {}
    return s;
  }
  function v29Save() {
    try { localStorage.setItem(V29.key, JSON.stringify(V29.s)); } catch (e) {}
  }
  V29.s = v29Load();

  function v29Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v29Clock(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }
  function v29Walk(arr, min, max) {
    var last = arr.length ? arr[arr.length - 1] : (min + max) / 2;
    var next = Math.max(min, Math.min(max, last + (Math.random() - .5) * (max - min) * .34));
    arr.push(next); if (arr.length > 40) arr.shift();
    return arr;
  }
  function v29Points(arr, w, h, max) {
    return arr.map(function (v, i) {
      var x = arr.length > 1 ? (i / (arr.length - 1)) * w : 0;
      var y = h - Math.max(0, Math.min(1, v / max)) * h;
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
  }
  function v29ClearTimer(id) {
    if (V29.timers[id]) { clearInterval(V29.timers[id]); delete V29.timers[id]; }
  }

  /* ---------- 系统监视器 ---------- */
  function v29RenderSysMon(body, win) {
    var id = win.dataset.id;
    v29ClearTimer(id);
    body.className = 'v29-app v29-sysmon';
    var hist = { cpu: [], mem: [], net: [] };
    ['cpu', 'mem', 'net'].forEach(function (k) { for (var i = 0; i < 24; i++) v29Walk(hist[k], 8, k === 'mem' ? 80 : 95); });
    body.innerHTML =
      '<div class="v29-head"><div><h2 data-i18n="app_sysmon">' + v29Esc(_t('app_sysmon')) + '</h2>' +
        '<p data-i18n="v29_sysmon_sub">' + v29Esc(_t('v29_sysmon_sub')) + '</p></div>' +
        '<span class="v29-live">LIVE</span></div>' +
      '<div class="v29-metrics">' +
        ['cpu', 'mem', 'net'].map(function (k) {
          return '<div class="v29-metric"><span data-i18n="v29_sysmon_' + k + '">' + v29Esc(_t('v29_sysmon_' + k)) + '</span>' +
            '<b id="v29Val' + k + '">--%</b></div>';
        }).join('') +
      '</div>' +
      '<div class="v29-chart"><svg viewBox="0 0 320 120" preserveAspectRatio="none">' +
        '<polyline id="v29CpuLine" fill="none" stroke="#0067c0" stroke-width="2"/>' +
        '<polyline id="v29MemLine" fill="none" stroke="#8b5cf6" stroke-width="2"/>' +
        '<polyline id="v29NetLine" fill="none" stroke="#0f7b3f" stroke-width="2"/>' +
      '</svg></div>' +
      '<div class="v29-legend"><span><i style="background:#0067c0"></i>' + v29Esc(_t('v29_sysmon_cpu')) + '</span>' +
        '<span><i style="background:#8b5cf6"></i>' + v29Esc(_t('v29_sysmon_mem')) + '</span>' +
        '<span><i style="background:#0f7b3f"></i>' + v29Esc(_t('v29_sysmon_net')) + '</span></div>';
    var lines = {
      cpu: body.querySelector('#v29CpuLine'), mem: body.querySelector('#v29MemLine'), net: body.querySelector('#v29NetLine')
    };
    function tick() {
      if (!body.isConnected) { v29ClearTimer(id); return; }
      if (document.hidden) return;
      ['cpu', 'mem', 'net'].forEach(function (k) {
        v29Walk(hist[k], 8, k === 'mem' ? 80 : 95);
        var val = Math.round(hist[k][hist[k].length - 1]);
        var b = body.querySelector('#v29Val' + k);
        if (b) b.textContent = val + '%';
        if (lines[k]) lines[k].setAttribute('points', v29Points(hist[k], 320, 120, k === 'mem' ? 80 : 100));
      });
    }
    tick();
    V29.timers[id] = setInterval(tick, 1200);
  }

  /* ---------- 剪贴板库 ---------- */
  function v29RenderClipVault(body) {
    body.className = 'v29-app v29-clipvault';
    body.innerHTML =
      '<div class="v29-head"><div><h2 data-i18n="app_clipvault">' + v29Esc(_t('app_clipvault')) + '</h2>' +
        '<p data-i18n="v29_clip_sub">' + v29Esc(_t('v29_clip_sub')) + '</p></div></div>' +
      '<div class="v29-clip-new"><textarea id="v29ClipInput" rows="3" placeholder="' + v29Esc(_t('v29_clip_ph')) + '"></textarea>' +
        '<button type="button" class="btn primary" id="v29ClipAdd" data-i18n="v29_clip_add">' + v29Esc(_t('v29_clip_add')) + '</button></div>' +
      '<div class="v29-clip-list" id="v29ClipList"></div>';
    var input = body.querySelector('#v29ClipInput');
    var list = body.querySelector('#v29ClipList');
    function render() {
      if (!V29.s.clips.length) {
        list.innerHTML = '<div class="v28-empty" data-i18n="v29_clip_empty">' + v29Esc(_t('v29_clip_empty')) + '</div>';
        return;
      }
      list.innerHTML = V29.s.clips.map(function (c, i) {
        return '<div class="v29-clip-item"><pre>' + v29Esc(c.slice(0, 300)) + '</pre>' +
          '<div><button type="button" class="btn" data-clip-copy="' + i + '" data-i18n="v29_clip_copy">' + v29Esc(_t('v29_clip_copy')) + '</button>' +
          '<button type="button" class="btn" data-clip-del="' + i + '" data-i18n="v29_clip_del">' + v29Esc(_t('v29_clip_del')) + '</button></div></div>';
      }).join('');
    }
    body.querySelector('#v29ClipAdd').onclick = function () {
      var v = input.value.trim();
      if (!v) return;
      V29.s.clips.unshift(v.slice(0, 4000));
      V29.s.clips = V29.s.clips.slice(0, 100);
      input.value = ''; v29Save(); render();
    };
    body.onclick = function (e) {
      var c = e.target.closest('[data-clip-copy]');
      if (c) {
        var text = V29.s.clips[Number(c.dataset.clipCopy)];
        if (typeof v28Copy === 'function') v28Copy(text);
        toast(_t('v29_clip_copied')); return;
      }
      var d = e.target.closest('[data-clip-del]');
      if (d) { V29.s.clips.splice(Number(d.dataset.clipDel), 1); v29Save(); render(); }
    };
    render();
  }

  /* ---------- 专注计时器 ---------- */
  function v29RenderFocusTimer(body, win) {
    var id = win.dataset.id;
    v29ClearTimer(id);
    var total = V29.s.focusSecs;
    body.className = 'v29-app v29-focustimer';
    body.innerHTML =
      '<div class="v29-head"><div><h2 data-i18n="app_focustimer">' + v29Esc(_t('app_focustimer')) + '</h2>' +
        '<p data-i18n="v29_focus_sub">' + v29Esc(_t('v29_focus_sub')) + '</p></div></div>' +
      '<div class="v29-timer" id="v29TimerText">' + v29Clock(total) + '</div>' +
      '<div class="v29-focus-btns">' +
        '<button type="button" class="btn primary" id="v29FocusToggle" data-i18n="v29_focus_start">' + v29Esc(_t('v29_focus_start')) + '</button>' +
        '<button type="button" class="btn" id="v29FocusReset" data-i18n="v29_focus_reset">' + v29Esc(_t('v29_focus_reset')) + '</button>' +
        '<button type="button" class="btn" data-focus-set="1500">25</button>' +
        '<button type="button" class="btn" data-focus-set="300">05</button>' +
        '<button type="button" class="btn" data-focus-set="60">01</button>' +
      '</div>';
    var text = body.querySelector('#v29TimerText');
    var toggle = body.querySelector('#v29FocusToggle');
    var left = total, running = false;
    function paint() { text.textContent = v29Clock(left); }
    function stop() { running = false; v29ClearTimer(id); toggle.textContent = _t('v29_focus_start'); }
    toggle.onclick = function () {
      if (running) { stop(); return; }
      running = true; toggle.textContent = _t('v29_focus_pause');
      V29.timers[id] = setInterval(function () {
        if (!body.isConnected) { stop(); return; }
        if (document.hidden) return;
        left--; if (left <= 0) { left = total; stop(); toast(_t('v29_focus_done')); }
        V29.s.focusSecs = total; v29Save(); paint();
      }, 1000);
    };
    body.querySelector('#v29FocusReset').onclick = function () { stop(); left = total; paint(); };
    body.onclick = function (e) {
      var b = e.target.closest('[data-focus-set]');
      if (!b) return;
      stop(); total = Number(b.dataset.focusSet); left = total; paint();
      V29.s.focusSecs = total; v29Save();
    };
    paint();
  }

  /* ---------- 文件搜索 ---------- */
  function v29RenderFileSearch(body) {
    body.className = 'v29-app v29-filesearch';
    body.innerHTML =
      '<div class="v29-head"><div><h2 data-i18n="app_filesearch">' + v29Esc(_t('app_filesearch')) + '</h2>' +
        '<p data-i18n="v29_fs_sub">' + v29Esc(_t('v29_fs_sub')) + '</p></div></div>' +
      '<div class="v29-fs-bar"><input id="v29FsQuery" type="search" placeholder="' + v29Esc(_t('v29_fs_ph')) + '">' +
        '<select id="v29FsSort"><option value="name">' + v29Esc(_t('v29_fs_name')) + '</option>' +
        '<option value="size">' + v29Esc(_t('v29_fs_size')) + '</option>' +
        '<option value="date">' + v29Esc(_t('v29_fs_date')) + '</option></select>' +
        '<button type="button" class="btn" id="v29FsOpen" data-i18n="v29_fs_open">' + v29Esc(_t('v29_fs_open')) + '</button></div>' +
      '<div class="v29-fs-count" id="v29FsCount"></div>' +
      '<div class="v29-fs-list" id="v29FsList"></div>';
    var q = body.querySelector('#v29FsQuery');
    var sort = body.querySelector('#v29FsSort');
    var list = body.querySelector('#v29FsList');
    var count = body.querySelector('#v29FsCount');
    function render() {
      var needle = (q.value || '').trim().toLowerCase();
      var items = (typeof V28 !== 'undefined' && V28.files ? V28.files : []).filter(function (f) {
        return !needle || f.name.toLowerCase().indexOf(needle) >= 0 || v28Ext(f.name).indexOf(needle) >= 0;
      });
      if (sort.value === 'size') items = items.slice().sort(function (a, b) { return (b.size || 0) - (a.size || 0); });
      else if (sort.value === 'date') items = items.slice().sort(function (a, b) { return (b.lastModified || 0) - (a.lastModified || 0); });
      else items = items.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
      count.textContent = items.length + ' / ' + ((typeof V28 !== 'undefined' && V28.files) ? V28.files.length : 0);
      var frag = document.createDocumentFragment();
      if (!items.length) {
        var empty = document.createElement('div');
        empty.className = 'v28-empty'; empty.textContent = _t('v29_fs_empty');
        frag.appendChild(empty);
      } else {
        items.slice(0, 300).forEach(function (f) {
          var row = document.createElement('div'); row.className = 'v29-fs-item';
          var name = document.createElement('span'); name.textContent = f.name;
          var meta = document.createElement('small'); meta.textContent = v28Size(f.size) + ' · ' + new Date(f.lastModified).toLocaleDateString();
          var right = document.createElement('b'); right.textContent = '.' + v28Ext(f.name);
          row.appendChild(name); row.appendChild(meta); row.appendChild(right);
          frag.appendChild(row);
        });
      }
      list.textContent = ''; list.appendChild(frag);
    }
    q.addEventListener('input', render);
    sort.addEventListener('change', render);
    body.querySelector('#v29FsOpen').onclick = function () { AppWindows.open('realfiles'); };
    render();
  }

  /* ---------- 接入 AppWindows ---------- */
  var v29RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    var body = win.querySelector('.win-body');
    if (type === 'sysmon') return v29RenderSysMon(body, win);
    if (type === 'clipvault') return v29RenderClipVault(body);
    if (type === 'focustimer') return v29RenderFocusTimer(body, win);
    if (type === 'filesearch') return v29RenderFileSearch(body);
    return v29RenderOld.call(this, win, type, opts);
  };
  var v29TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    var map = {
      sysmon: _t('app_sysmon'), clipvault: _t('app_clipvault'),
      focustimer: _t('app_focustimer'), filesearch: _t('app_filesearch')
    };
    return map[type] || v29TitleOld.call(this, type);
  };
  var v29IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    var ic = {
      sysmon: '<svg viewBox="0 0 16 16"><path d="M2 12l3-4 3 2 3-6 3 3" fill="none" stroke="#0067c0" stroke-width="1.5"/></svg>',
      clipvault: '<svg viewBox="0 0 16 16"><rect x="3" y="2" width="10" height="12" rx="2" fill="#5c2d91"/><path d="M5 6h6M5 9h6" stroke="#fff" stroke-width="1.2"/></svg>',
      focustimer: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8.5" r="5.5" fill="none" stroke="#0f7b3f" stroke-width="1.4"/><path d="M8 5v3.5l2 1.2" stroke="#0f7b3f" stroke-width="1.3"/></svg>',
      filesearch: '<svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4" fill="none" stroke="#0067c0" stroke-width="1.4"/><path d="M10 10l4 4" stroke="#0067c0" stroke-width="1.4"/></svg>'
    };
    return ic[type] || v29IconOld.call(this, type);
  };
  if (typeof V231_CATS !== 'undefined') {
    V231_CATS.sysmon = 'system';
    V231_CATS.clipvault = 'productivity';
    V231_CATS.focustimer = 'productivity';
    V231_CATS.filesearch = 'system';
  }

  /* 定时器清理：关闭窗口时立即释放 */
  var v29DisposeOld = AppWindows._onDispose;
  AppWindows._onDispose = function (win, id) {
    v29ClearTimer(id);
    if (typeof v29DisposeOld === 'function') v29DisposeOld(win, id);
  };

  /* ---------- 命令面板扩展 ---------- */
  var v29CommandsOld = v27Commands;
  v27Commands = function () {
    return v29CommandsOld().concat([
      { id: 'app:sysmon', group: 'apps', label: _t('app_sysmon'), mark: 'M' },
      { id: 'app:clipvault', group: 'apps', label: _t('app_clipvault'), mark: 'V' },
      { id: 'app:focustimer', group: 'apps', label: _t('app_focustimer'), mark: '⏱' },
      { id: 'app:filesearch', group: 'apps', label: _t('app_filesearch'), mark: '?' },
      { id: 'act:pause', group: 'actions', label: _t('v29_act_pause'), mark: '❚❚' },
      { id: 'act:fluent', group: 'actions', label: _t('v29_act_fluent'), mark: '◈' }
    ]);
  };
  var v29RunOld = v27RunCommand;
  v27RunCommand = function (id) {
    if (id === 'act:pause') { document.body.classList.toggle('v29-paused'); toast(_t('v29_pause_done')); return; }
    if (id === 'act:fluent') {
      state.theme.accent = '#0067c0'; state.theme.wall = 1;
      state.uiDensity = 'comfortable'; state.aeroGlass = true; state.uiPreset = 'fluent';
      applyTheme(); savePrefs(); toast(_t('set_saved')); return;
    }
    return v29RunOld(id);
  };

  /* ---------- 性能：隐藏页面暂停动效 ---------- */
  document.addEventListener('visibilitychange', function () {
    document.body.classList.toggle('v29-hidden', !!document.hidden);
  });
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.body.classList.add('v29-paused');
  }

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V29.types.indexOf(win.dataset.type) >= 0) {
        AppWindows._renderContent(win, win.dataset.type, {});
      }
    });
    _apply();
  });

/* ============================================================
     v30.0 — Codename "A plan to become original Windows 11"
     原版全宽任务栏由 06_script + 26/30 CSS 控制；
     本引擎补齐四个标志性系统应用与命令面板入口。
     ============================================================ */
  var V30 = { types: ['xbox', 'gamebar', 'quickassist', 'wintools'] };

  function v30Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- Xbox ---------- */
  function v30RenderXbox(body) {
    var games = [
      ['Forza Horizon 5', '#107c10', 'F'], ['Microsoft Flight Simulator', '#0078d4', 'M'],
      ['Minecraft', '#0f7b3f', 'M'], ['Halo Infinite', '#c42b1c', 'H'],
      ['Sea of Thieves', '#5c2d91', 'S'], ['Forza Motorsport', '#8a5600', 'R']
    ];
    body.className = 'v29-app v30-xbox';
    body.innerHTML =
      '<div class="v29-head"><div><h2 data-i18n="app_xbox">' + v30Esc(_t('app_xbox')) + '</h2>' +
        '<p data-i18n="v30_xbox_sub">' + v30Esc(_t('v30_xbox_sub')) + '</p></div>' +
        '<button type="button" class="btn primary" id="v30XboxPlay" data-i18n="v30_xbox_play">' + v30Esc(_t('v30_xbox_play')) + '</button></div>' +
      '<div class="v30-home-card"><div><b data-i18n="v30_xbox_home">主页</b>' +
        '<span data-i18n="v30_xbox_home_d">继续你的游戏进度，或浏览库的下一部分。</span></div>' +
        '<span class="v30-xbox-badge">GAME PASS</span></div>' +
      '<div class="v30-section"><b data-i18n="v30_xbox_library">' + v30Esc(_t('v30_xbox_library')) + '</b>' +
        '<div class="v30-game-grid">' + games.map(function (g, i) {
          return '<div class="v30-game"><div class="v30-game-art" style="background:' + g[1] + '">' + g[2] + '</div>' +
            '<b>' + v30Esc(g[0]) + '</b>' +
            '<button type="button" class="btn" data-game="' + i + '" data-i18n="v30_xbox_open">' + v30Esc(_t('v30_xbox_open')) + '</button></div>';
        }).join('') + '</div></div>';
    body.innerHTML += '<div class="v30-xbox-player" id="v30XboxPlayer" hidden><div class="v30-player-art">▶</div>' +
      '<b data-i18n="v30_xbox_playing">' + v30Esc(_t('v30_xbox_playing')) + '</b>' +
      '<button type="button" class="btn" id="v30XboxStop" data-i18n="v30_xbox_stop">' + v30Esc(_t('v30_xbox_stop')) + '</button></div>';
    var player = body.querySelector('#v30XboxPlayer');
    function show(name) {
      player.hidden = false;
      player.querySelector('b').textContent = name + ' · ' + _t('v30_xbox_playing');
    }
    body.onclick = function (e) {
      var g = e.target.closest('[data-game]');
      if (g) {
        var nameEl = g.closest('.v30-game').querySelector('b');
        show(nameEl ? nameEl.textContent : _t('app_xbox'));
        return;
      }
      if (e.target.closest('#v30XboxPlay')) show('Forza Horizon 5');
      if (e.target.closest('#v30XboxStop')) player.hidden = true;
    };
  }

  /* ---------- 游戏栏 ---------- */
  function v30RenderGameBar(body) {
    body.className = 'v29-app v30-gamebar';
    body.innerHTML =
      '<div class="v29-head"><div><h2 data-i18n="app_gamebar">' + v30Esc(_t('app_gamebar')) + '</h2>' +
        '<p data-i18n="v30_gb_sub">' + v30Esc(_t('v30_gb_sub')) + '</p></div><span class="v29-live">LIVE</span></div>' +
      '<div class="v30-gb-stats">' +
        [['v30_gb_fps', '60 FPS'], ['v30_gb_cpu', '24%'], ['v30_gb_gpu', '41%'], ['v30_gb_ram', '8.2 GB']].map(function (s) {
          return '<div><span data-i18n="' + s[0] + '">' + v30Esc(_t(s[0])) + '</span><b>' + s[1] + '</b></div>';
        }).join('') +
      '</div>' +
      '<div class="v30-section"><b data-i18n="v30_gb_capture">' + v30Esc(_t('v30_gb_capture')) + '</b>' +
        '<div class="v30-gb-actions">' +
          '<button type="button" class="btn" data-gb="shot" data-i18n="v30_gb_shot">' + v30Esc(_t('v30_gb_shot')) + '</button>' +
          '<button type="button" class="btn" data-gb="record" data-i18n="v30_gb_record">' + v30Esc(_t('v30_gb_record')) + '</button>' +
          '<button type="button" class="btn" data-gb="mic" data-i18n="v30_gb_mic">' + v30Esc(_t('v30_gb_mic')) + '</button>' +
        '</div></div>' +
      '<div class="v30-gb-log" id="v30GbLog"></div>';
    body.onclick = function (e) {
      var b = e.target.closest('[data-gb]');
      if (!b) return;
      var key = { shot: 'v30_gb_shot_done', record: 'v30_gb_record_done', mic: 'v30_gb_mic_done' }[b.dataset.gb];
      var log = body.querySelector('#v30GbLog');
      var line = document.createElement('div');
      line.textContent = '• ' + _t(key);
      log.insertBefore(line, log.firstChild);
      while (log.children.length > 6) log.removeChild(log.lastChild);
    };
  }

  /* ---------- 快速助手 ---------- */
  function v30RenderQuickAssist(body) {
    body.className = 'v29-app v30-quickassist';
    body.innerHTML =
      '<div class="v29-head"><div><h2 data-i18n="app_quickassist">' + v30Esc(_t('app_quickassist')) + '</h2>' +
        '<p data-i18n="v30_qa_sub">' + v30Esc(_t('v30_qa_sub')) + '</p></div></div>' +
      '<div class="v30-qa-roles">' +
        '<button type="button" class="v30-qa-role on" data-qa-role="get">' + v30Esc(_t('v30_qa_get')) + '</button>' +
        '<button type="button" class="v30-qa-role" data-qa-role="give">' + v30Esc(_t('v30_qa_give')) + '</button>' +
      '</div>' +
      '<div class="v30-qa-panel" id="v30QaPanel"></div>';
    function render(role) {
      var panel = body.querySelector('#v30QaPanel');
      panel.innerHTML = role === 'get'
        ? '<b>' + v30Esc(_t('v30_qa_get')) + '</b><span>' + v30Esc(_t('v30_qa_get_d')) + '</span>' +
          '<div class="v30-code">482 916</div><button type="button" class="btn primary" data-qa-act="request">' + v30Esc(_t('v30_qa_request')) + '</button>'
        : '<b>' + v30Esc(_t('v30_qa_give')) + '</b><span>' + v30Esc(_t('v30_qa_give_d')) + '</span>' +
          '<input id="v30QaCode" inputmode="numeric" placeholder="' + v30Esc(_t('v30_qa_ph')) + '">' +
          '<button type="button" class="btn primary" data-qa-act="connect">' + v30Esc(_t('v30_qa_connect')) + '</button>';
      body.querySelectorAll('[data-qa-role]').forEach(function (b) { b.classList.toggle('on', b.dataset.qaRole === role); });
    }
    body.onclick = function (e) {
      var role = e.target.closest('[data-qa-role]');
      if (role) { render(role.dataset.qaRole); return; }
      var act = e.target.closest('[data-qa-act]');
      if (act) toast(_t(act.dataset.qaAct === 'connect' ? 'v30_qa_connecting' : 'v30_qa_requested'));
    };
    render('get');
  }

  /* ---------- Windows 工具 ---------- */
  function v30RenderWinTools(body) {
    var tools = [
      ['devmgr', 'app_devmgr'], ['diskmgmt', 'app_diskmgmt'],
      ['regedit', 'app_regedit'], ['services', 'app_services'],
      ['eventviewer', 'app_eventviewer'], ['taskmgr', 'app_taskmgr'],
      ['wt', 'app_wt'], ['restore', 'app_restore'],
      ['security', 'app_security'], ['cmd', 'app_terminal']
    ];
    body.className = 'v29-app v30-wintools';
    body.innerHTML =
      '<div class="v29-head"><div><h2 data-i18n="app_wintools">' + v30Esc(_t('app_wintools')) + '</h2>' +
        '<p data-i18n="v30_wt_sub">' + v30Esc(_t('v30_wt_sub')) + '</p></div></div>' +
      '<div class="v30-tools">' + tools.map(function (t) {
        return '<button type="button" class="v30-tool" data-tool="' + t[0] + '">' +
          '<span class="v30-tool-ic">' + v30Esc(t[0].slice(0, 2).toUpperCase()) + '</span>' +
          '<span data-i18n="' + t[1] + '">' + v30Esc(_t(t[1])) + '</span><b>›</b></button>';
      }).join('') + '</div>';
    body.onclick = function (e) {
      var b = e.target.closest('[data-tool]');
      if (b) AppWindows.open(b.dataset.tool);
    };
  }

  /* ---------- 接入 ---------- */
  var v30RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    var body = win.querySelector('.win-body');
    if (type === 'xbox') return v30RenderXbox(body);
    if (type === 'gamebar') return v30RenderGameBar(body);
    if (type === 'quickassist') return v30RenderQuickAssist(body);
    if (type === 'wintools') return v30RenderWinTools(body);
    return v30RenderOld.call(this, win, type, opts);
  };
  var v30TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    var map = {
      xbox: _t('app_xbox'), gamebar: _t('app_gamebar'),
      quickassist: _t('app_quickassist'), wintools: _t('app_wintools')
    };
    return map[type] || v30TitleOld.call(this, type);
  };
  var v30IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    var ic = {
      xbox: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#107c10"/><path d="M4 12c3-4 5-4 8 0" stroke="#fff" stroke-width="1.2" fill="none"/></svg>',
      gamebar: '<svg viewBox="0 0 16 16"><rect x="1.5" y="3" width="13" height="10" rx="2" fill="#5c2d91"/><path d="M4 8h2M5 7v2M10 7.5h2" stroke="#fff" stroke-width="1.2"/></svg>',
      quickassist: '<svg viewBox="0 0 16 16"><path d="M8 2v12M2 8h12" stroke="#0078d4" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="8" r="5.5" fill="none" stroke="#0078d4" stroke-width="1.2"/></svg>',
      wintools: '<svg viewBox="0 0 16 16"><rect x="2" y="2" width="5" height="5" fill="#0067c0"/><rect x="9" y="2" width="5" height="5" fill="#0067c0"/><rect x="2" y="9" width="5" height="5" fill="#0067c0"/><rect x="9" y="9" width="5" height="5" fill="#0067c0"/></svg>'
    };
    return ic[type] || v30IconOld.call(this, type);
  };
  if (typeof V231_CATS !== 'undefined') {
    V231_CATS.xbox = 'creative';
    V231_CATS.gamebar = 'creative';
    V231_CATS.quickassist = 'tools';
    V231_CATS.wintools = 'system';
  }

  /* 命令面板 */
  var v30CommandsOld = v27Commands;
  v27Commands = function () {
    return v30CommandsOld().concat([
      { id: 'app:xbox', group: 'apps', label: _t('app_xbox'), mark: 'X' },
      { id: 'app:gamebar', group: 'apps', label: _t('app_gamebar'), mark: 'G' },
      { id: 'app:quickassist', group: 'apps', label: _t('app_quickassist'), mark: '+' },
      { id: 'app:wintools', group: 'apps', label: _t('app_wintools'), mark: 'W' },
      { id: 'act:wintools', group: 'actions', label: _t('v30_act_tools'), mark: '▦' }
    ]);
  };
  var v30RunOld = v27RunCommand;
  v27RunCommand = function (id) {
    if (id === 'act:wintools') { AppWindows.open('wintools'); return; }
    return v30RunOld(id);
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V30.types.indexOf(win.dataset.type) >= 0) {
        AppWindows._renderContent(win, win.dataset.type, {});
      }
    });
    _apply();
  });

/* ============================================================
     v31.0 — Windows 11 Restoration Complete
     Bloom 壁纸已由 27_v31.css 接管；本引擎补齐运行对话框与 Win 键操作。
     ============================================================ */
  var V31 = { types: ['run'] };

  function v31Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var V31_COMMANDS = [
    ['notepad', 'app_notepad', 'notepad'], ['calc', 'app_calc', 'calc'],
    ['explorer', 'app_explorer', 'explorer'], ['settings', 'app_settings', 'settings'],
    ['cmd', 'app_terminal', 'cmd'], ['wt', 'app_wt', 'wt'],
    ['taskmgr', 'app_taskmgr', 'taskmgr'], ['control', 'app_wintools', 'wintools'],
    ['msconfig', 'app_wintools', 'wintools'], ['msinfo32', 'app_sysmon', 'sysmon'],
    ['dxdiag', 'app_devmgr', 'devmgr'], ['cleanmgr', 'app_diskmgmt', 'diskmgmt'],
    ['store', 'app_store', 'store'], ['photos', 'app_photos', 'photos'],
    ['weather', 'app_weather', 'weather'], ['xbox', 'app_xbox', 'xbox'],
    ['gamebar', 'app_gamebar', 'gamebar'], ['clipboard', 'app_clipvault', 'clipvault'],
    ['magnify', 'app_colorstudio', 'colorstudio'], ['services', 'app_services', 'services']
  ];

  function v31RunCommand(cmd, win) {
    var hit = null;
    V31_COMMANDS.forEach(function (c) { if (c[0] === cmd || _t(c[1]).toLowerCase() === cmd) hit = c; });
    if (!hit) { toast(_t('v31_run_not_found')); return; }
    AppWindows.open(hit[2]);
    if (win) AppWindows.close(win.dataset.id);
  }

  /* ---------- 运行对话框 ---------- */
  function v31RenderRun(body, win) {
    body.className = 'v31-run';
    body.innerHTML =
      '<h2 data-i18n="app_run">' + v31Esc(_t('app_run')) + '</h2>' +
      '<p data-i18n="v31_run_sub">' + v31Esc(_t('v31_run_sub')) + '</p>' +
      '<div class="v31-run-row"><input id="v31RunInput" autocomplete="off" spellcheck="false" placeholder="' + v31Esc(_t('v31_run_ph')) + '">' +
        '<button type="button" class="btn primary" id="v31RunGo" data-i18n="v31_run_go">' + v31Esc(_t('v31_run_go')) + '</button></div>' +
      '<div class="v31-run-list" id="v31RunList"></div>';
    var input = body.querySelector('#v31RunInput');
    var list = body.querySelector('#v31RunList');
    function render() {
      var q = (input.value || '').trim().toLowerCase();
      var items = V31_COMMANDS.filter(function (c) {
        return !q || c[0].indexOf(q) >= 0 || _t(c[1]).toLowerCase().indexOf(q) >= 0;
      }).slice(0, 10);
      list.innerHTML = items.length ? items.map(function (c, i) {
        return '<button type="button" class="v31-run-item' + (i === 0 ? ' on' : '') + '" data-run="' + c[0] + '">' +
          '<span>' + v31Esc(c[0]) + '</span><kbd>' + v31Esc(_t(c[1])) + '</kbd></button>';
      }).join('') : '<div class="v28-empty" data-i18n="v31_run_empty">' + v31Esc(_t('v31_run_empty')) + '</div>';
    }
    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      var first = list.querySelector('[data-run]');
      if (first) v31RunCommand(first.dataset.run, win);
      else if (input.value.trim()) v31RunCommand(input.value.trim(), win);
    });
    body.querySelector('#v31RunGo').onclick = function () {
      var first = list.querySelector('[data-run]');
      v31RunCommand(first ? first.dataset.run : (input.value || '').trim(), win);
    };
    body.onclick = function (e) {
      var b = e.target.closest('[data-run]');
      if (b) v31RunCommand(b.dataset.run, win);
    };
    render();
    input.focus();
  }

  /* ---------- 接入 ---------- */
  var v31RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'run') return v31RenderRun(win.querySelector('.win-body'), win);
    return v31RenderOld.call(this, win, type, opts);
  };
  var v31TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    return type === 'run' ? _t('app_run') : v31TitleOld.call(this, type);
  };
  var v31IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'run') return '<svg viewBox="0 0 16 16"><rect x="1.5" y="2.5" width="13" height="11" rx="2" fill="#f3f4f6" stroke="#0067c0"/><path d="M4 7l2 1-2 1M8 9.5h4" stroke="#0067c0" stroke-width="1.2" fill="none"/></svg>';
    return v31IconOld.call(this, type);
  };
  if (typeof V231_CATS !== 'undefined') V231_CATS.run = 'system';

  /* ---------- Win 键（或 Ctrl+Alt）快捷操作 ---------- */
  document.addEventListener('keydown', function (e) {
    var winKey = e.metaKey || (e.ctrlKey && e.altKey);
    if (!winKey || e.shiftKey) return;
    var k = String(e.key || '').toLowerCase();
    var map = {
      e: 'explorer', i: 'settings', r: 'run', v: 'clipvault',
      g: 'gamebar', x: 'wintools', s: 'search'
    };
    if (k === 'd') {
      e.preventDefault(); closeStart(); closeNotif(); closeQuick(); closeWidgets(); go('desktop'); return;
    }
    if (k === 'a') {
      e.preventDefault(); closeNotif(); var qs = $('#qsBtn'); if (qs) qs.click(); return;
    }
    if (k === 'n') {
      e.preventDefault(); closeQuick(); var nb = $('#notifBtn'); if (nb) nb.click(); return;
    }
    if (k === 'w') {
      e.preventDefault(); toggleWidgets(); return;
    }
    if (k === 's') {
      e.preventDefault(); if (typeof openStartSearch === 'function') openStartSearch(); return;
    }
    if (map[k]) {
      e.preventDefault(); AppWindows.open(map[k]);
    }
  }, true);

  (function v31HelpRow() {
    var list = $('#helpOverlay .help-list');
    if (!list || $('#v31HelpRow')) return;
    var row = document.createElement('div');
    row.className = 'help-row';
    row.id = 'v31HelpRow';
    row.innerHTML = '<kbd>Win</kbd><span data-i18n="v31_help_win">' + v31Esc(_t('v31_help_win')) + '</span>';
    list.appendChild(row);
    _apply();
  })();

  /* ---------- 命令面板 ---------- */
  var v31CommandsOld = v27Commands;
  v27Commands = function () {
    return v31CommandsOld().concat([
      { id: 'app:run', group: 'apps', label: _t('app_run'), mark: '⊞' },
      { id: 'act:run', group: 'actions', label: _t('v31_act_run'), mark: '▶' }
    ]);
  };
  var v31RunOld = v27RunCommand;
  v27RunCommand = function (id) {
    if (id === 'act:run') { AppWindows.open('run'); return; }
    return v31RunOld(id);
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V31.types.indexOf(win.dataset.type) >= 0) AppWindows._renderContent(win, win.dataset.type, {});
    });
    _apply();
  });

/* ============================================================
     v32.0 — Aero 2.0
     四种材质模式 / Aero Studio 实时预览 / 更多视觉元素
     ============================================================ */
  var V32 = { key: 'win11_v32_state', types: ['aerostudio'] };

  function v32Default() { return { tint: 18, glow: true }; }
  function v32Load() {
    var s = v32Default();
    try {
      var p = JSON.parse(localStorage.getItem(V32.key) || '{}');
      if (typeof p.tint === 'number') s.tint = Math.max(0, Math.min(60, p.tint));
      if (typeof p.glow === 'boolean') s.glow = p.glow;
    } catch (e) {}
    return s;
  }
  function v32Save() {
    try { localStorage.setItem(V32.key, JSON.stringify(V32.s)); } catch (e) {}
  }
  V32.s = v32Load();

  function v32Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v32Apply() {
    document.documentElement.style.setProperty('--aero-tint-alpha', String(V32.s.tint / 100));
    document.body.classList.toggle('v32-glow-on', !!V32.s.glow);
  }
  v32Apply();

  function v32RenderStudio(body) {
    var modes = ['glass', 'acrylic', 'mica', 'solid'];
    body.className = 'v29-app v32-studio';
    body.innerHTML =
      '<div class="v29-head"><div><h2 data-i18n="app_aerostudio">' + v32Esc(_t('app_aerostudio')) + '</h2>' +
        '<p data-i18n="v32_studio_sub">' + v32Esc(_t('v32_studio_sub')) + '</p></div></div>' +
      '<div class="v32-section"><b data-i18n="v32_materials">' + v32Esc(_t('v32_materials')) + '</b>' +
        '<div class="v32-materials">' + modes.map(function (m) {
          return '<button type="button" class="v32-material v32-' + m + '" data-aero-mode="' + m + '">' +
            '<span class="v32-material-card"></span><b data-i18n="v32_mode_' + m + '">' + v32Esc(_t('v32_mode_' + m)) + '</b>' +
            '<small data-i18n="v32_desc_' + m + '">' + v32Esc(_t('v32_desc_' + m)) + '</small></button>';
        }).join('') + '</div></div>' +
      '<div class="v32-section"><b data-i18n="v32_tune">' + v32Esc(_t('v32_tune')) + '</b>' +
        '<div class="v32-tune-row"><label>' + v32Esc(_t('v32_tint')) + '</label>' +
          '<input id="v32Tint" type="range" min="0" max="60" value="' + V32.s.tint + '">' +
          '<b id="v32TintVal">' + V32.s.tint + '%</b></div>' +
        '<label class="v32-switch"><input type="checkbox" id="v32Glow" ' + (V32.s.glow ? 'checked' : '') + '><span>' + v32Esc(_t('v32_glow')) + '</span></label></div>' +
      '<div class="v32-section"><b data-i18n="v32_samples">' + v32Esc(_t('v32_samples')) + '</b>' +
        '<div class="v32-samples"><div class="v32-sample-card v32-acrylic"><b>' + v32Esc(_t('v32_sample_window')) + '</b><span>' + v32Esc(_t('v32_sample_window_d')) + '</span></div>' +
          '<div class="v32-sample-pill">' + v32Esc(_t('v32_sample_pill')) + '</div>' +
          '<button type="button" class="btn primary">' + v32Esc(_t('v32_sample_button')) + '</button>' +
          '<span class="v32-sample-badge">AERO 2.0</span></div></div>';

    function paint() {
      document.querySelectorAll('.v32-material').forEach(function (b) {
        b.classList.toggle('on', state.aeroGlass && b.dataset.aeroMode === state.aeroMode);
      });
    }
    body.querySelector('#v32Tint').addEventListener('input', function () {
      V32.s.tint = Number(this.value);
      body.querySelector('#v32TintVal').textContent = V32.s.tint + '%';
      v32Apply(); v32Save();
    });
    body.querySelector('#v32Glow').addEventListener('change', function () {
      V32.s.glow = this.checked; v32Apply(); v32Save();
    });
    body.onclick = function (e) {
      var b = e.target.closest('[data-aero-mode]');
      if (!b) return;
      state.aeroMode = b.dataset.aeroMode;
      state.aeroGlass = state.aeroMode !== 'solid';
      state.uiPreset = 'custom';
      applyTheme(); savePrefs(); toast(_t('set_saved')); paint();
    };
    paint();
  }

  var v32RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'aerostudio') return v32RenderStudio(win.querySelector('.win-body'));
    return v32RenderOld.call(this, win, type, opts);
  };
  var v32TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    return type === 'aerostudio' ? _t('app_aerostudio') : v32TitleOld.call(this, type);
  };
  var v32IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'aerostudio') return '<svg viewBox="0 0 16 16"><defs><linearGradient id="v32g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#65b8ff"/><stop offset="1" stop-color="#b06bff"/></linearGradient></defs><rect x="1.5" y="1.5" width="13" height="13" rx="4" fill="url(#v32g)"/><path d="M4 10c2-3 6-3 8 0" stroke="#fff" stroke-width="1.2" fill="none"/></svg>';
    return v32IconOld.call(this, type);
  };
  if (typeof V231_CATS !== 'undefined') V231_CATS.aerostudio = 'creative';

  var v32CommandsOld = v27Commands;
  v27Commands = function () {
    return v32CommandsOld().concat([
      { id: 'app:aerostudio', group: 'apps', label: _t('app_aerostudio'), mark: '◈' },
      { id: 'act:aero_glass', group: 'actions', label: _t('v32_act_glass'), mark: '◇' },
      { id: 'act:aero_mica', group: 'actions', label: _t('v32_act_mica'), mark: '◉' }
    ]);
  };
  var v32RunOld = v27RunCommand;
  v27RunCommand = function (id) {
    if (id === 'act:aero_glass' || id === 'act:aero_mica') {
      state.aeroMode = id === 'act:aero_glass' ? 'glass' : 'mica';
      state.aeroGlass = true; state.uiPreset = 'custom';
      applyTheme(); savePrefs(); toast(_t('set_saved')); return;
    }
    return v32RunOld(id);
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (win.dataset.type === 'aerostudio') AppWindows._renderContent(win, 'aerostudio', {});
    });
    _apply();
  });

/* ============================================================
     v33.0 — More like original, act like real
     桌面/任务栏 Windows 11 右键菜单、最大化按钮悬停贴靠布局
     ============================================================ */
  var V33 = { menu: null, hideTimer: 0, snapTimer: 0, locked: false };

  function v33Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v33Menu() {
    if (V33.menu) return V33.menu;
    V33.menu = document.createElement('div');
    V33.menu.id = 'v33ContextMenu';
    V33.menu.className = 'v33-menu';
    V33.menu.innerHTML = '<div class="v33-menu-inner"></div>';
    document.body.appendChild(V33.menu);
    V33.menu.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cmd]');
      if (!b) return;
      v33Run(b.dataset.cmd);
      v33CloseMenu();
    });
    V33.menu.addEventListener('mouseenter', function () { clearTimeout(V33.hideTimer); });
    V33.menu.addEventListener('mouseleave', v33ScheduleHide);
    return V33.menu;
  }
  function v33Sub(label, items) {
    return '<div class="v33-sub-wrap"><button type="button" class="v33-item">' + v33Esc(label) + '<span>›</span></button>' +
      '<div class="v33-sub">' + items.map(function (it) {
        return '<button type="button" class="v33-item" data-cmd="' + it[0] + '">' + v33Esc(it[1]) + '</button>';
      }).join('') + '</div></div>';
  }
  function v33OpenMenu(x, y, html) {
    var m = v33Menu();
    clearTimeout(V33.hideTimer);
    m.querySelector('.v33-menu-inner').innerHTML = html;
    m.classList.add('open');
    var r = m.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(x, window.innerWidth - r.width - 8)) + 'px';
    m.style.top = Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) + 'px';
  }
  function v33CloseMenu() { if (V33.menu) V33.menu.classList.remove('open'); }
  function v33ScheduleHide() { clearTimeout(V33.hideTimer); V33.hideTimer = setTimeout(v33CloseMenu, 260); }

  function v33DesktopMenu() {
    return '<div class="v33-menu-title">' + v33Esc(_t('v33_desktop')) + '</div>' +
      v33Sub(_t('v33_view'), [['view-large', _t('v33_large')], ['view-medium', _t('v33_medium')], ['view-small', _t('v33_small')]]) +
      v33Sub(_t('v33_sort'), [['sort-name', _t('v33_name')], ['sort-type', _t('v33_type')], ['sort-size', _t('v33_size')]]) +
      v33Sub(_t('v33_new'), [['new-folder', _t('v33_folder')], ['new-text', _t('v33_text')]]) +
      '<div class="v33-sep"></div>' +
      '<button type="button" class="v33-item" data-cmd="refresh">' + v33Esc(_t('v33_refresh')) + '</button>' +
      '<button type="button" class="v33-item" data-cmd="settings">' + v33Esc(_t('v33_display_settings')) + '</button>' +
      '<button type="button" class="v33-item" data-cmd="settings">' + v33Esc(_t('set_personal')) + '</button>';
  }
  function v33TaskbarMenu() {
    return '<div class="v33-menu-title">' + v33Esc(_t('v33_taskbar')) + '</div>' +
      '<button type="button" class="v33-item" data-cmd="settings">' + v33Esc(_t('v33_taskbar_settings')) + '</button>' +
      '<button type="button" class="v33-item" data-cmd="taskmgr">' + v33Esc(_t('app_taskmgr')) + '</button>' +
      '<div class="v33-sep"></div>' +
      '<button type="button" class="v33-item" data-cmd="lock">' + v33Esc(V33.locked ? _t('v33_unlock') : _t('v33_lock')) + '</button>' +
      '<button type="button" class="v33-item" data-cmd="desktop">' + v33Esc(_t('v33_show_desktop')) + '</button>';
  }

  function v33Run(cmd) {
    if (cmd.indexOf('view-') === 0) {
      var icons = $('#deskIcons');
      if (icons) icons.dataset.size = cmd.slice(5);
      toast(_t('set_saved')); return;
    }
    if (cmd.indexOf('sort-') === 0) {
      var box = $('#deskIcons');
      if (box) {
        var items = Array.prototype.slice.call(box.querySelectorAll('.dicon'));
        items.sort(function (a, b) {
          var an = a.textContent.trim(), bn = b.textContent.trim();
          return cmd === 'sort-size' ? an.length - bn.length : an.localeCompare(bn);
        });
        items.forEach(function (it) { box.appendChild(it); });
      }
      toast(_t('set_saved')); return;
    }
    if (cmd === 'new-folder' || cmd === 'new-text') {
      var host = $('#deskIcons');
      if (!host) return;
      var d = document.createElement('div');
      d.className = 'dicon v33-new-item';
      d.innerHTML = '<span class="v33-new-ic">' + (cmd === 'new-folder' ? 'F' : 'T') + '</span>' +
        '<span>' + v33Esc(_t(cmd === 'new-folder' ? 'v33_folder' : 'v33_text')) + '</span>';
      host.appendChild(d);
      toast(_t('set_saved')); return;
    }
    if (cmd === 'refresh') {
      var desk = $('#deskIcons');
      if (desk) { desk.classList.remove('v33-refresh'); void desk.offsetWidth; desk.classList.add('v33-refresh'); }
      toast(_t('v33_refreshed')); return;
    }
    if (cmd === 'settings') {
      AppWindows.open('settings');
      if (typeof openSettingsPage === 'function') openSettingsPage('personal');
      return;
    }
    if (cmd === 'taskmgr') { AppWindows.open('taskmgr'); return; }
    if (cmd === 'desktop') { go('desktop'); return; }
    if (cmd === 'lock') { V33.locked = !V33.locked; document.body.classList.toggle('v33-locked', V33.locked); toast(_t('set_saved')); }
  }

  /* 桌面与任务栏右键 */
  document.addEventListener('contextmenu', function (e) {
    if (e.target.closest('.app-window, .start-menu, .quick-panel, .notif-center, .widgets-panel')) return;
    var tb = e.target.closest('.taskbar');
    if (tb) {
      e.preventDefault(); v33OpenMenu(e.clientX, e.clientY, v33TaskbarMenu()); return;
    }
    if (e.target.closest('#s-desktop')) {
      e.preventDefault(); v33OpenMenu(e.clientX, e.clientY, v33DesktopMenu());
    }
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('#v33ContextMenu')) v33CloseMenu();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') v33CloseMenu(); });

  /* 最大化按钮：悬停显示贴靠布局，点击真正最大化 */
  document.addEventListener('mouseover', function (e) {
    var b = e.target.closest('.win-btn.max');
    if (!b) return;
    clearTimeout(V33.snapTimer);
    V33.snapTimer = setTimeout(function () {
      var win = b.closest('.app-window');
      if (win && typeof AppWindows._showSnapPicker === 'function') AppWindows._showSnapPicker(win.dataset.id, b);
    }, 320);
  }, true);
  document.addEventListener('mouseout', function (e) {
    if (!e.target.closest('.win-btn.max')) return;
    clearTimeout(V33.snapTimer); v33ScheduleHide();
    var sp = $('#snapPicker'); if (sp) sp.addEventListener('mouseenter', function () { clearTimeout(V33.hideTimer); });
  }, true);
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.win-btn.max');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var win = b.closest('.app-window');
    clearTimeout(V33.snapTimer);
    var sp = $('#snapPicker'); if (sp) sp.classList.remove('open');
    if (win && typeof AppWindows.toggleMax === 'function') AppWindows.toggleMax(win.dataset.id);
  }, true);

  /* 命令面板 */
  var v33CommandsOld = v27Commands;
  v27Commands = function () {
    return v33CommandsOld().concat([
      { id: 'act:desktop_menu', group: 'actions', label: _t('act_desktop_menu'), mark: '▦' },
      { id: 'act:taskbar_menu', group: 'actions', label: _t('act_taskbar_menu'), mark: '▤' }
    ]);
  };
  var v33RunOld = v27RunCommand;
  v27RunCommand = function (id) {
    if (id === 'act:desktop_menu' || id === 'act:taskbar_menu') {
      v33OpenMenu(Math.min(360, window.innerWidth - 230), Math.min(240, window.innerHeight - 320),
        id === 'act:desktop_menu' ? v33DesktopMenu() : v33TaskbarMenu());
      return;
    }
    return v33RunOld(id);
  };

  document.addEventListener('langchange', function () { v33CloseMenu(); _apply(); });

/* ============================================================
     34.0 Beta 1 — A large update
     基于 33.0，不改动核心设置处理逻辑
     Aero 3.0 / Explorer 标签 / 命令历史 / 诊断中心
     ============================================================ */
  var V34B = {
    key: 'win11_v34b1_state',
    version: '34.0.0-beta.1+1',
    build: '1',
    types: ['aerocenter', 'diag'],
    materials: ['glass', 'acrylic', 'mica', 'aurora', 'solid']
  };

  function v34bDefault() {
    return { material: 'aurora', depth: 2, tint: 18, glow: true };
  }
  function v34bLoad() {
    var s = v34bDefault();
    try {
      var p = JSON.parse(localStorage.getItem(V34B.key) || '{}');
      if (V34B.materials.indexOf(p.material) >= 0) s.material = p.material;
      if (p.depth >= 1 && p.depth <= 3) s.depth = p.depth;
      if (typeof p.tint === 'number') s.tint = Math.max(0, Math.min(60, p.tint));
      if (typeof p.glow === 'boolean') s.glow = p.glow;
    } catch (e) {}
    return s;
  }
  V34B.s = v34bLoad();
  function v34bSave() { try { localStorage.setItem(V34B.key, JSON.stringify(V34B.s)); } catch (e) {} }
  function v34bEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v34bFeedback() {
    var p = $('.set-live-preview');
    if (p) { p.classList.remove('v34b-pulse'); void p.offsetWidth; p.classList.add('v34b-pulse'); }
  }
  function v34bApply() {
    document.body.dataset.aeroMode = state.aeroGlass ? V34B.s.material : 'solid';
    document.body.classList.remove('v34b-depth-1', 'v34b-depth-2', 'v34b-depth-3');
    document.body.classList.add('v34b-depth-' + V34B.s.depth);
    document.body.classList.toggle('v34b-glow', !!V34B.s.glow);
    document.documentElement.style.setProperty('--aero-tint-alpha', String(V34B.s.tint / 100));
  }
  var v34bThemeOld = applyTheme;
  applyTheme = function () { v34bThemeOld(); v34bApply(); };
  v34bApply();

  /* ---------- Aero Center ---------- */
  function v34bRenderAeroCenter(body) {
    body.className = 'v29-app v34b-center';
    body.innerHTML =
      '<div class="v29-head"><div><h2 data-i18n="app_aerocenter">' + v34bEsc(_t('app_aerocenter')) + '</h2>' +
        '<p data-i18n="v34b_sub">' + v34bEsc(_t('v34b_sub')) + '</p></div><span class="v34b-channel">BETA 1</span></div>' +
      '<div class="v34b-build"><span data-i18n="v34b_build">构建</span><b>' + v34bEsc(V34B.version) + '</b></div>' +
      '<div class="v34b-section"><b data-i18n="v34b_materials">' + v34bEsc(_t('v34b_materials')) + '</b>' +
        '<div class="v34b-materials">' + V34B.materials.map(function (m) {
          return '<button type="button" class="v34b-material v34b-' + m + '" data-material="' + m + '">' +
            '<span class="v34b-mat-card"></span><b data-i18n="v34b_' + m + '">' + v34bEsc(_t('v34b_' + m)) + '</b></button>';
        }).join('') + '</div></div>' +
      '<div class="v34b-section"><b data-i18n="v34b_depth_label">' + v34bEsc(_t('v34b_depth_label')) + '</b>' +
        '<div class="v34b-depth">' + [1, 2, 3].map(function (n) {
          return '<button type="button" data-depth="' + n + '" class="' + (V34B.s.depth === n ? 'on' : '') + '">' + _t('v34b_depth_' + n) + '</button>';
        }).join('') + '</div></div>' +
      '<div class="v34b-section"><b data-i18n="v34b_tune">' + v34bEsc(_t('v34b_tune')) + '</b>' +
        '<div class="v34b-tune"><label>' + v34bEsc(_t('v34b_tint')) + '</label>' +
          '<input id="v34bTint" type="range" min="0" max="60" value="' + V34B.s.tint + '"><b id="v34bTintVal">' + V34B.s.tint + '%</b></div>' +
        '<label class="v34b-switch"><input type="checkbox" id="v34bGlow" ' + (V34B.s.glow ? 'checked' : '') + '><span>' + v34bEsc(_t('v34b_glow')) + '</span></label></div>';

    function paint() {
      $$('.v34b-material', body).forEach(function (b) {
        b.classList.toggle('on', state.aeroGlass && b.dataset.material === V34B.s.material);
      });
      $$('[data-depth]', body).forEach(function (b) { b.classList.toggle('on', Number(b.dataset.depth) === V34B.s.depth); });
    }
    body.querySelector('#v34bTint').oninput = function () {
      V34B.s.tint = Number(this.value);
      body.querySelector('#v34bTintVal').textContent = V34B.s.tint + '%';
      v34bSave(); v34bApply(); v34bFeedback();
    };
    body.querySelector('#v34bGlow').onchange = function () {
      V34B.s.glow = this.checked; v34bSave(); v34bApply(); v34bFeedback();
    };
    body.onclick = function (e) {
      var m = e.target.closest('[data-material]');
      if (m) {
        V34B.s.material = m.dataset.material; state.aeroGlass = V34B.s.material !== 'solid';
        v34bSave(); applyTheme(); savePrefs(); paint(); v34bFeedback(); return;
      }
      var d = e.target.closest('[data-depth]');
      if (d) { V34B.s.depth = Number(d.dataset.depth); v34bSave(); v34bApply(); paint(); v34bFeedback(); }
    };
    paint();
  }

  /* ---------- Diagnostics ---------- */
  function v34bChecks() {
    var wall = $('#wall');
    var bg = wall ? String(getComputedStyle(wall).backgroundImage || '') : '';
    return [
      ['v34b_c_shell', !!document.querySelector('.taskbar')],
      ['v34b_c_start', !!$('#startMenu')],
      ['v34b_c_settings', typeof AppWindows._renderSettings === 'function' && (typeof V34B2 !== 'undefined' || !!$('.v34b2-settings, .s-item'))],
      ['v34b_c_context', typeof v33DesktopMenu === 'function'],
      ['v34b_c_snap', typeof AppWindows._showSnapPicker === 'function'],
      ['v34b_c_aero', !!document.body.dataset.aeroMode],
      ['v34b_c_wall', bg.indexOf('data:image/svg+xml') >= 0],
      ['v34b_c_tabs', typeof v34bInjectTabs === 'function'],
      ['v34b_c_cmd', typeof v27Commands === 'function'],
      ['v34b_c_locales', !!(window.__i18n && window.__i18n.supported && window.__i18n.supported.length === 11) || document.querySelectorAll('.set-lang, [data-setlang]').length === 11]
    ];
  }
  function v34bRenderDiag(body) {
    body.className = 'v29-app v34b-diag';
    var rows = v34bChecks();
    var ok = rows.filter(function (r) { return r[1]; }).length;
    body.innerHTML =
      '<div class="v29-head"><div><h2 data-i18n="app_diag">' + v34bEsc(_t('app_diag')) + '</h2>' +
        '<p data-i18n="v34b_diag_sub">' + v34bEsc(_t('v34b_diag_sub')) + '</p></div><span class="v34b-score">' + ok + ' / ' + rows.length + '</span></div>' +
      '<div class="v34b-list">' + rows.map(function (r) {
        return '<div class="v34b-row"><i class="' + (r[1] ? 'ok' : 'bad') + '"></i><span>' + v34bEsc(_t(r[0])) + '</span><b>' + (r[1] ? _t('v34b_ok') : _t('v34b_fail')) + '</b></div>';
      }).join('') + '</div>';
  }

  /* ---------- 渲染接入 ---------- */
  var v34bRenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'aerocenter') return v34bRenderAeroCenter(win.querySelector('.win-body'));
    if (type === 'diag') return v34bRenderDiag(win.querySelector('.win-body'));
    v34bRenderOld.call(this, win, type, opts);
    if (type === 'explorer') v34bInjectTabs(win, opts);
  };
  var v34bTitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'aerocenter') return _t('app_aerocenter');
    if (type === 'diag') return _t('app_diag');
    return v34bTitleOld.call(this, type);
  };
  var v34bIconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'aerocenter') return '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#8b5cf6"/><path d="M4 10c2-3 6-3 8 0" stroke="#fff" fill="none"/></svg>';
    if (type === 'diag') return '<svg viewBox="0 0 16 16"><path d="M8 2l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V4l5-2Z" fill="none" stroke="#0f7b3f" stroke-width="1.3"/></svg>';
    return v34bIconOld.call(this, type);
  };
  if (typeof V231_CATS !== 'undefined') { V231_CATS.aerocenter = 'personal'; V231_CATS.diag = 'system'; }

  /* ---------- Explorer 标签页 ---------- */
  function v34bInjectTabs(win, opts) {
    var body = win.querySelector('.win-body');
    if (!body) return;
    if (!win._v34bTabs) { win._v34bTabs = [{ opts: opts || {}, label: _t('exp_quick') }]; win._v34bTabIndex = 0; }
    if (body.querySelector('.v34b-tabs')) return;
    var kids = Array.prototype.slice.call(body.children);
    var tabs = document.createElement('div'); tabs.className = 'v34b-tabs';
    var wrap = document.createElement('div'); wrap.className = 'v34b-explorer-wrap';
    kids.forEach(function (k) { wrap.appendChild(k); });
    body.appendChild(tabs); body.appendChild(wrap);
    function activate(i) {
      if (i < 0 || i >= win._v34bTabs.length) return;
      win._v34bTabIndex = i;
      AppWindows._renderContent(win, 'explorer', win._v34bTabs[i].opts);
    }
    function paint() {
      tabs.innerHTML = win._v34bTabs.map(function (t, i) {
        return '<button type="button" class="v34b-tab' + (i === win._v34bTabIndex ? ' on' : '') + '" data-tab="' + i + '"><span>' + v34bEsc(t.label) + '</span>' +
          '<i data-close="' + i + '">×</i></button>';
      }).join('') + '<button type="button" class="v34b-new" data-new title="' + v34bEsc(_t('v34b_new_tab')) + '">+</button>';
    }
    tabs.onclick = function (e) {
      var c = e.target.closest('[data-close]');
      if (c) {
        e.stopPropagation();
        var i = Number(c.dataset.close);
        if (win._v34bTabs.length <= 1) return;
        win._v34bTabs.splice(i, 1);
        if (win._v34bTabIndex >= win._v34bTabs.length) win._v34bTabIndex = win._v34bTabs.length - 1;
        activate(win._v34bTabIndex); return;
      }
      if (e.target.closest('[data-new]')) {
        win._v34bTabs.push({ opts: { path: 'quick' }, label: _t('exp_quick') });
        win._v34bTabIndex = win._v34bTabs.length - 1;
        activate(win._v34bTabIndex); return;
      }
      var t = e.target.closest('[data-tab]'); if (t) activate(Number(t.dataset.tab));
    };
    paint();
  }
  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey && !e.shiftKey && !e.altKey)) return;
    if (String(e.key || '').toLowerCase() !== 't') return;
    var id = AppWindows._focusedId, win = id && state.openWindows[id];
    if (!win || win.dataset.type !== 'explorer') return;
    e.preventDefault();
    win._v34bTabs.push({ opts: { path: 'quick' }, label: _t('exp_quick') });
    win._v34bTabIndex = win._v34bTabs.length - 1;
    AppWindows._renderContent(win, 'explorer', win._v34bTabs[win._v34bTabIndex].opts);
  }, true);

  /* ---------- 命令面板历史 ---------- */
  var V34B_RECMD = [];
  var v34bCommandsOld = v27Commands;
  v27Commands = function () {
    var base = v34bCommandsOld(), byId = {};
    base.forEach(function (c) { byId[c.id] = c; });
    var recent = V34B_RECMD.map(function (id) { return byId[id]; }).filter(Boolean).map(function (c) {
      return { id: c.id, group: 'recent', label: _t('v34b_recent') + ' · ' + c.label, mark: c.mark };
    });
    return recent.concat(base);
  };
  var v34bRunOld = v27RunCommand;
  v27RunCommand = function (id) {
    if (id.indexOf('app:') === 0 || id.indexOf('act:') === 0) {
      V34B_RECMD = [id].concat(V34B_RECMD.filter(function (x) { return x !== id; })).slice(0, 5);
    }
    return v34bRunOld(id);
  };

  /* ---------- 命令面板入口 ---------- */
  var v34bCommands2Old = v27Commands;
  v27Commands = function () {
    return v34bCommands2Old().concat([
      { id: 'app:aerocenter', group: 'apps', label: _t('app_aerocenter'), mark: '◐' },
      { id: 'app:diag', group: 'apps', label: _t('app_diag'), mark: '✓' },
      { id: 'act:aurora', group: 'actions', label: _t('v34b_act_aurora'), mark: '✦' }
    ]);
  };
  var v34bRun2Old = v27RunCommand;
  v27RunCommand = function (id) {
    if (id === 'act:aurora') {
      V34B.s.material = 'aurora'; state.aeroGlass = true;
      v34bSave(); applyTheme(); savePrefs(); v34bFeedback(); return;
    }
    return v34bRun2Old(id);
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (win.dataset.type === 'aerocenter') AppWindows._renderContent(win, 'aerocenter', {});
      if (win.dataset.type === 'diag') AppWindows._renderContent(win, 'diag', {});
      if (win.dataset.type === 'explorer' && win._v34bTabs) AppWindows._renderContent(win, 'explorer', win._v34bTabs[win._v34bTabIndex].opts);
    });
    _apply();
  });

/* ============================================================
     34.0 Beta 2 — Fluent UI 3.0 Settings
     设置页整体替换，不复用旧导航、旧卡片、旧事件
     ============================================================ */
  var V34B2 = {
    version: '34.0.0-beta.2+2',
    key: 'win11_v34b2_settings',
    page: 'home',
    query: '',
    handlers: {},
    s: { snap: true, notify: true, anim: true, diag: true, bt: true, wifi: true, startApps: true, sync: false }
  };
  try {
    var _p = JSON.parse(localStorage.getItem(V34B2.key) || '{}');
    Object.keys(V34B2.s).forEach(function (k) { if (typeof _p[k] === 'boolean') V34B2.s[k] = _p[k]; });
  } catch (e) {}
  function v34b2Save() { try { localStorage.setItem(V34B2.key, JSON.stringify(V34B2.s)); } catch (e) {} }
  function v34b2Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v34b2T(k) { return v34b2Esc(_t(k)); }

  var V34B2_PAGES = [
    ['home', 'set_home', '<svg viewBox="0 0 16 16"><path d="M2.5 7.5 8 2.5l5.5 5v6H10v-3.5H6V13.5H2.5v-6Z" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>'],
    ['system', 'set_system', '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="8" r="2.4" fill="currentColor"/></svg>'],
    ['personal', 'set_personal', '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="currentColor" stroke-width="1.2"/></svg>'],
    ['multitask', 'set_multitask', '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="7" height="5" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="6.5" y="8" width="7" height="5" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>'],
    ['bt', 'set_bt', '<svg viewBox="0 0 16 16"><path d="M8 2v12M8 4l4 3-4 3M8 7l4 3-4 3" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>'],
    ['net', 'set_net', '<svg viewBox="0 0 16 16"><path d="M2 6.5C3.7 5 5.7 4.2 8 4.2s4.3.8 6 2.3M4 9c1.1-.9 2.5-1.4 4-1.4S10.9 8.1 12 9" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="11.7" r="1" fill="currentColor"/></svg>'],
    ['apps', 'set_apps', '<svg viewBox="0 0 16 16"><rect x="2.5" y="3" width="11" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5 7h6M5 10h4" stroke="currentColor" stroke-width="1.2"/></svg>'],
    ['account', 'set_account', '<svg viewBox="0 0 16 16"><circle cx="8" cy="6" r="3.2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3 14c.8-2.4 2.8-3.6 5-3.6s4.2 1.2 5 3.6" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>'],
    ['time', 'set_time', '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 4v4l3 2" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>'],
    ['privacy', 'set_privacy', '<svg viewBox="0 0 16 16"><path d="M8 2l5 2v4c0 3-2.5 5-5 6-2.5-1-5-3-5-6V4l5-2Z" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>'],
    ['update', 'set_update', '<svg viewBox="0 0 16 16"><path d="M13 8a5 5 0 1 1-1.5-3.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M13 2.5V5h-2.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>'],
    ['about', 'about_title', '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 7v4.5" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="4.8" r=".9" fill="currentColor"/></svg>']
  ];

  function v34b2Seg(id, label, desc, opts, cur) {
    return '<div class="v34b2-card v34b2-row" data-search="' + v34b2Esc(label + ' ' + desc) + '">' +
      '<div class="v34b2-row-text"><b>' + v34b2Esc(label) + '</b><span>' + v34b2Esc(desc) + '</span></div>' +
      '<div class="v34b2-seg">' + opts.map(function (o) {
        return '<button type="button" data-action="seg" data-id="' + id + '" data-value="' + o[0] + '" class="' + (cur === o[0] ? 'on' : '') + '">' + v34b2Esc(o[1]) + '</button>';
      }).join('') + '</div></div>';
  }
  function v34b2Switch(id, label, desc, on) {
    return '<div class="v34b2-card v34b2-row" data-search="' + v34b2Esc(label + ' ' + desc) + '">' +
      '<div class="v34b2-row-text"><b>' + v34b2Esc(label) + '</b><span>' + v34b2Esc(desc) + '</span></div>' +
      '<label class="v34b2-toggle"><input type="checkbox" data-action="switch" data-id="' + id + '" ' + (on ? 'checked' : '') + '><i></i></label></div>';
  }
  function v34b2Slider(id, label, desc, value) {
    return '<div class="v34b2-card v34b2-row" data-search="' + v34b2Esc(label + ' ' + desc) + '">' +
      '<div class="v34b2-row-text"><b>' + v34b2Esc(label) + '</b><span>' + v34b2Esc(desc) + '</span></div>' +
      '<div class="v34b2-slider"><input type="range" min="0" max="60" value="' + value + '" data-action="slider" data-id="' + id + '"><b>' + value + '%</b></div></div>';
  }
  function v34b2Link(id, label, desc) {
    return '<div class="v34b2-card v34b2-row" data-search="' + v34b2Esc(label + ' ' + desc) + '">' +
      '<div class="v34b2-row-text"><b>' + v34b2Esc(label) + '</b><span>' + v34b2Esc(desc) + '</span></div>' +
      '<button type="button" class="v34b2-btn" data-action="link" data-id="' + id + '">' + v34b2T('v34b2_open') + '</button></div>';
  }
  function v34b2Group(title, rows) {
    return '<section class="v34b2-group"><h3>' + v34b2Esc(title) + '</h3>' + rows.join('') + '</section>';
  }
  function v34b2Swatches(id, label, desc, values, current) {
    return '<div class="v34b2-card v34b2-row" data-search="' + v34b2Esc(label + ' ' + desc) + '">' +
      '<div class="v34b2-row-text"><b>' + v34b2Esc(label) + '</b><span>' + v34b2Esc(desc) + '</span></div>' +
      '<div class="v34b2-swatches">' + values.map(function (v) {
        return '<button type="button" data-action="swatch" data-id="' + id + '" data-value="' + v + '" class="' + (current === v ? 'on' : '') + '" style="background:' + v + '"></button>';
      }).join('') + '</div></div>';
  }

  function v34b2BuildPage(body, page) {
    var h = {};
    V34B2.handlers = h;
    var mats = ['glass', 'acrylic', 'mica', 'aurora', 'solid'].map(function (m) { return [m, _t('v34b_' + m)]; });
    var accentList = ['#0067c0', '#8b5cf6', '#e3008c', '#0f7b3f', '#c2410c'];
    var wallList = [1, 2, 3, 4, 5, 6, 7];

    if (page === 'system') {
      h.theme = function (v) { state.theme.mode = v; applyTheme(); savePrefs(); };
      h.shell = function (v) { state.shellStyle = v; applyTheme(); savePrefs(); };
      h.density = function (v) { state.uiDensity = v; applyTheme(); savePrefs(); };
      h.transparency = function (v) { state.aeroGlass = v; applyTheme(); savePrefs(); };
      h.effects = function (v) { document.body.classList.toggle('v14-still', !v); };
      h.material = function (v) { state.aeroGlass = v !== 'solid'; if (typeof V34B !== 'undefined') { V34B.s.material = v; v34bSave(); } applyTheme(); savePrefs(); };
      h.depth = function (v) { if (typeof V34B !== 'undefined') { V34B.s.depth = Number(v); v34bSave(); applyTheme(); } };
      h.tint = function (v) { if (typeof V34B !== 'undefined') { V34B.s.tint = Number(v); v34bSave(); applyTheme(); } };
      return [
        v34b2Group(_t('v34b2_general'), [
          v34b2Seg('theme', _t('v34b2_theme_mode'), _t('v34b2_theme_desc'), [['light', _t('set_theme_light')], ['dark', _t('set_theme_dark')]], state.theme.mode),
          v34b2Seg('shell', _t('v34b2_shell'), _t('v34b2_shell_desc'), [['win11', _t('set_shell_win11')], ['floating', _t('set_shell_floating')]], state.shellStyle),
          v34b2Seg('density', _t('v34b2_density'), _t('v34b2_density_desc'), [['comfortable', _t('set_density_comfortable')], ['compact', _t('set_density_compact')]], state.uiDensity)
        ]),
        v34b2Group(_t('v34b2_appearance'), [
          v34b2Seg('material', _t('v34b2_material'), _t('v34b2_material_d'), mats, state.aeroGlass && typeof V34B !== 'undefined' ? V34B.s.material : 'solid'),
          v34b2Seg('depth', _t('v34b2_depth'), _t('v34b2_depth_d'), [[1, _t('v34b_depth_1')], [2, _t('v34b_depth_2')], [3, _t('v34b_depth_3')]], typeof V34B !== 'undefined' ? String(V34B.s.depth) : '2'),
          v34b2Switch('transparency', _t('v34b2_transparency'), _t('v34b2_transparency_d'), !!state.aeroGlass),
          v34b2Switch('effects', _t('v34b2_effects_row'), _t('v34b2_effects_d'), !document.body.classList.contains('v14-still')),
          v34b2Slider('tint', _t('v34b2_tint'), _t('v34b2_tint_d'), typeof V34B !== 'undefined' ? V34B.s.tint : 18)
        ])
      ];
    }

    if (page === 'personal') {
      h.accent = function (v) { state.theme.accent = v; state.uiPreset = 'custom'; applyTheme(); savePrefs(); };
      h.wall = function (v) { state.theme.wall = Number(v); applyTheme(); savePrefs(); };
      h.aero = function () { AppWindows.open('aerocenter'); };
      return [v34b2Group(_t('v34b2_colors'), [
        v34b2Swatches('accent', _t('v34b2_accent'), _t('v34b2_accent_d'), accentList, state.theme.accent),
        v34b2Swatches('wall', _t('v34b2_wallpaper'), _t('v34b2_wallpaper_d'), wallList.map(String), String(state.theme.wall)),
        v34b2Link('aero', _t('v34b2_aero_link'), _t('v34b2_aero_link_d'))
      ])];
    }

    if (page === 'multitask') {
      h.snap = function (v) { V34B2.s.snap = v; v34b2Save(); };
      h.tabs = function () { AppWindows.open('explorer'); };
      h.history = function () { AppWindows.open('palette'); };
      return [v34b2Group(_t('v34b2_general'), [
        v34b2Switch('snap', _t('v34b2_snap'), _t('v34b2_snap_d'), V34B2.s.snap),
        v34b2Link('tabs', _t('v34b2_tabs_row'), _t('v34b2_tabs_d')),
        v34b2Link('history', _t('v34b2_history_row'), _t('v34b2_history_d'))
      ])];
    }

    if (page === 'privacy') {
      h.diag = function (v) { V34B2.s.diag = v; v34b2Save(); };
      h.diagopen = function () { AppWindows.open('diag'); };
      return [v34b2Group(_t('v34b2_privacy_group'), [
        v34b2Switch('diag', _t('v34b2_diag_row'), _t('v34b2_diag_d'), V34B2.s.diag),
        v34b2Link('diagopen', _t('app_diag'), _t('v34b_diag_sub'))
      ])];
    }

    if (page === 'time') {
      h.clock = function () {};
      return [v34b2Group(_t('v34b2_general'), [
        '<div class="v34b2-card v34b2-row" data-search="' + v34b2Esc(_t('v34b2_time') + ' ' + _t('v34b2_time_d')) + '"><div class="v34b2-row-text"><b>' + v34b2T('v34b2_time') + '</b><span>' + v34b2T('v34b2_time_d') + '</span></div><b class="v34b2-value">' + new Date().toLocaleTimeString() + '</b></div>'
      ])];
    }

    if (page === 'bt') {
      h.bt = function (v) { V34B2.s.bt = v; v34b2Save(); };
      return [v34b2Group(_t('set_bt'), [
        v34b2Switch('bt', _t('v34b2_bt'), _t('v34b2_bt_d'), V34B2.s.bt)
      ])];
    }

    if (page === 'net') {
      h.wifi = function (v) { V34B2.s.wifi = v; v34b2Save(); };
      return [v34b2Group(_t('set_net'), [
        v34b2Switch('wifi', _t('v34b2_wifi'), _t('v34b2_wifi_d'), V34B2.s.wifi)
      ])];
    }

    if (page === 'apps') {
      h.startApps = function (v) { V34B2.s.startApps = v; v34b2Save(); };
      return [v34b2Group(_t('set_apps'), [
        v34b2Switch('startApps', _t('v34b2_start_apps'), _t('v34b2_start_apps_d'), V34B2.s.startApps)
      ])];
    }

    if (page === 'account') {
      h.sync = function (v) { V34B2.s.sync = v; v34b2Save(); };
      return [v34b2Group(_t('set_account'), [
        v34b2Switch('sync', _t('v34b2_sync'), _t('v34b2_sync_d'), V34B2.s.sync)
      ])];
    }

    if (page === 'update') {
      h.check = function () {};
      return [v34b2Group(_t('v34b2_updates_group'), [
        v34b2Link('check', _t('v34b2_update_row'), _t('v34b2_update_d'))
      ])];
    }
    V34B2.handlers.check = function () {};

    if (page === 'about') {
      h.copy = function () {
        var text = V34B2.version;
        try { navigator.clipboard.writeText(text); } catch (e) {}
      };
      return [v34b2Group(_t('v34b2_about_group'), [
        '<div class="v34b2-card v34b2-row" data-search="build"><div class="v34b2-row-text"><b>' + v34b2T('v34b2_build') + '</b><span>' + v34b2Esc(V34B2.version) + '</span></div><button type="button" class="v34b2-btn" data-action="link" data-id="copy">' + v34b2T('v34b2_open') + '</button></div>',
        '<div class="v34b2-card v34b2-row" data-search="device"><div class="v34b2-row-text"><b>' + v34b2T('v34b2_device') + '</b><span>' + v34b2Esc(state.deviceName || 'PC') + '</span></div></div>'
      ])];
    }

    h.stub = function () {};
    var label = _t((V34B2_PAGES.filter(function (p) { return p[0] === page; })[0] || [])[1] || 'set_home');
    return [v34b2Group(label, [
      '<div class="v34b2-card v34b2-row" data-search="' + v34b2Esc(label) + '"><div class="v34b2-row-text"><b>' + v34b2Esc(label) + '</b><span>' + v34b2T('v34b2_general') + '</span></div><span class="v34b2-value">Fluent UI 3.0</span></div>'
    ])];
  }

  function v34b2Status(body, text) {
    var s = $('.v34b2-status', body);
    if (!s) return;
    s.textContent = text;
    s.classList.add('show');
    clearTimeout(V34B2.statusTimer);
    V34B2.statusTimer = setTimeout(function () { s.classList.remove('show'); }, 1400);
  }

  AppWindows._renderSettings = function (body, page) {
    V34B2.page = V34B2_PAGES.some(function (p) { return p[0] === page; }) ? page : 'home';
    body.className = 'v34b2-settings';
    body.dataset.settingsPage = V34B2.page;
    var info = V34B2_PAGES.filter(function (p) { return p[0] === V34B2.page; })[0];
    var groups = v34b2BuildPage(body, V34B2.page);
    var nav = V34B2_PAGES.map(function (p) {
      return '<button type="button" class="v34b2-nav-item' + (p[0] === V34B2.page ? ' on' : '') + '" data-page="' + p[0] + '">' + p[2] + '<span>' + v34b2T(p[1]) + '</span></button>';
    }).join('');
    body.innerHTML =
      '<div class="v34b2-app">' +
        '<header class="v34b2-bar"><div class="v34b2-crumb">' + v34b2T('set_home') + ' <i>›</i> ' + v34b2T(info[1]) + '</div>' +
          '<div class="v34b2-search"><svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M10.5 10.5 14 14" stroke="currentColor" stroke-width="1.3"/></svg>' +
          '<input id="v34b2Search" type="search" placeholder="' + v34b2T('v34b2_search_ph') + '" value="' + v34b2Esc(V34B2.query) + '"></div>' +
        '</header>' +
        '<div class="v34b2-layout"><nav class="v34b2-nav">' + nav + '</nav>' +
          '<main class="v34b2-main"><h1>' + v34b2T(info[1]) + '</h1><div class="v34b2-groups">' + groups.join('') + '</div>' +
            '<div class="v34b2-empty">' + v34b2T('v34b2_no_results') + '</div></main></div>' +
        '<div class="v34b2-status"></div>' +
      '</div>';
    v34b2Filter(body);

    body.onclick = function (e) {
      var n = e.target.closest('[data-page]');
      if (n) { V34B2.query = ''; V34B2.page = n.dataset.page; AppWindows._renderSettings(body, V34B2.page); return; }
      var b = e.target.closest('[data-action]');
      if (!b || b.dataset.action !== 'seg' && b.dataset.action !== 'swatch' && b.dataset.action !== 'link') return;
      var fn = V34B2.handlers[b.dataset.id];
      if (fn) fn(b.dataset.value);
      AppWindows._renderSettings(body, V34B2.page);
      v34b2Status(body, _t('v34b2_applied'));
    };
    body.onchange = function (e) {
      var t = e.target;
      if (t.dataset.action !== 'switch') return;
      var fn = V34B2.handlers[t.dataset.id];
      if (fn) fn(t.checked);
      AppWindows._renderSettings(body, V34B2.page);
      v34b2Status(body, _t('v34b2_applied'));
    };
    body.oninput = function (e) {
      if (e.target.id !== 'v34b2Search') return;
      V34B2.query = e.target.value.trim().toLowerCase();
      v34b2Filter(body);
    };
  };

  function v34b2Filter(body) {
    var empty = $('.v34b2-empty', body);
    var any = false;
    $$('.v34b2-row', body).forEach(function (row) {
      var hit = !V34B2.query || (row.dataset.search || '').toLowerCase().indexOf(V34B2.query) >= 0;
      row.style.display = hit ? '' : 'none';
      if (hit) any = true;
    });
    if (empty) empty.style.display = (V34B2.query && !any) ? '' : 'none';
    $$('.v34b2-group', body).forEach(function (g) {
      var visible = $$('.v34b2-row', g).some(function (r) { return r.style.display !== 'none'; });
      g.style.display = visible ? '' : 'none';
    });
  }

  var v34b2CommandsOld = v27Commands;
  v27Commands = function () {
    return v34b2CommandsOld().concat([
      { id: 'act:fluent', group: 'actions', label: _t('v34b2_open'), mark: '⚙' }
    ]);
  };
  var v34b2RunOld = v27RunCommand;
  v27RunCommand = function (id) {
    if (id === 'act:fluent') { AppWindows.open('settings'); return; }
    return v34b2RunOld(id);
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (win.dataset.type === 'settings') AppWindows._renderSettings(win.querySelector('.win-body'), V34B2.page);
    });
  });

/* ============================================================
     34.0 Beta 3 — Fluent 11 icons + Settings completion
     Fluent 风格矢量图标（不使用微软二进制素材）
     ============================================================ */
  var V34 = window.V34 || { types: [] };
  V34.version = '34.0.0-beta.3+5';
  V34.build = '5';

  var V34B3 = {
    icons: {
      settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="v34b3g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#7ab8ff"/><stop offset="1" stop-color="#0067c0"/></linearGradient></defs><path fill="url(#v34b3g)" d="M10.3 2h3.4l.5 2.2c.6.2 1.2.5 1.7.8l2.1-1 2.4 2.4-1 2.1c.3.5.6 1.1.8 1.7l2.2.5v3.4l-2.2.5c-.2.6-.5 1.2-.8 1.7l1 2.1-2.4 2.4-2.1-1c-.5.3-1.1.6-1.7.8l-.5 2.2h-3.4l-.5-2.2c-.6-.2-1.2-.5-1.7-.8l-2.1 1-2.4-2.4 1-2.1c-.3-.5-.6-1.1-.8-1.7L2 13.7v-3.4l2.2-.5c.2-.6.5-1.2.8-1.7l-1-2.1 2.4-2.4 2.1 1c.5-.3 1.1-.6 1.7-.8L10.3 2Z"/><circle cx="12" cy="12" r="3.2" fill="#fff"/></svg>',
      explorer: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="v34b3f" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffd76a"/><stop offset="1" stop-color="#f0a500"/></linearGradient></defs><path fill="#c98a16" d="M2 7a2 2 0 0 1 2-2h5l2 2.5h9a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7Z"/><path fill="url(#v34b3f)" d="M2 9h20l-2 10H4L2 9Z"/><path d="M2 9h20l-.5 2.5H2.5L2 9Z" fill="#fff" opacity=".28"/></svg>',
      edge: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="v34b3e" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0dd3ff"/><stop offset="1" stop-color="#0067c0"/></linearGradient></defs><circle cx="12" cy="12" r="10" fill="url(#v34b3e)"/><path d="M4.5 14.5C6 9.8 9.6 7 13.8 7c4.6 0 6.7 3 6.2 6.2-.3 2.3-2.5 4.3-5.2 4.3-3.3 0-5.4-2-7.6-1.8-.7.1-1.8.5-2.7 1Z" fill="#62e6ff" opacity=".92"/><path d="M8.7 17c2.4-1.6 4.6-2.2 6.8-1.5 1.1.4 1.8 1.1 2 2-3.1 1-6.4.9-8.8-.5Z" fill="#0a8fc4"/></svg>',
      store: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="v34b3s" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#49b7ff"/><stop offset="1" stop-color="#0067b8"/></linearGradient></defs><path fill="url(#v34b3s)" d="M6 8h12l-1.2 11.5a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 8Z"/><path d="M9 8V6.2a3 3 0 0 1 6 0V8" fill="none" stroke="#fff" stroke-width="1.8"/></svg>',
      mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="v34b3m" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#4fb3ff"/><stop offset="1" stop-color="#0f6cbd"/></linearGradient></defs><rect x="3" y="5" width="18" height="14" rx="2.5" fill="url(#v34b3m)"/><path d="M4 7l8 6 8-6" fill="none" stroke="#fff" stroke-width="1.7"/></svg>',
      photos: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="v34b3p" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#6fc8ff"/><stop offset="1" stop-color="#2b6ed8"/></linearGradient></defs><rect x="3" y="5" width="18" height="14" rx="2.5" fill="url(#v34b3p)"/><circle cx="8.5" cy="9.5" r="1.8" fill="#fff"/><path d="M4 17l4.7-4.7 3 3 3.8-4.2 4.5 4.4" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>',
      calc: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="v34b3c" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8fd36a"/><stop offset="1" stop-color="#2f7d32"/></linearGradient></defs><rect x="4" y="2.5" width="16" height="19" rx="2.5" fill="url(#v34b3c)"/><rect x="6.5" y="5" width="11" height="3.5" rx=".7" fill="#fff" opacity=".92"/><g fill="#fff"><circle cx="8" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="16" cy="12" r="1.3"/><circle cx="8" cy="16.5" r="1.3"/><circle cx="12" cy="16.5" r="1.3"/><circle cx="16" cy="16.5" r="1.3"/></g></svg>',
      notepad: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="v34b3n" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#a97bff"/><stop offset="1" stop-color="#5c2d91"/></linearGradient></defs><path fill="url(#v34b3n)" d="M5 2.5h9l5 5v14H5V2.5Z"/><path d="M14 2.5v5h5" fill="#43206b"/><g stroke="#fff" stroke-width="1.5" stroke-linecap="round"><path d="M8 12h8M8 15.5h8M8 19h5"/></g></svg>',
      cmd: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="3" width="20" height="18" rx="2.5" fill="#111827"/><path d="M6 9l3 3-3 3M11 16h6" fill="none" stroke="#4ec9b0" stroke-width="2" stroke-linecap="round"/></svg>',
      terminal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="3" width="20" height="18" rx="2.5" fill="#111827"/><path d="M6 9l3 3-3 3M11 16h6" fill="none" stroke="#4ec9b0" stroke-width="2" stroke-linecap="round"/></svg>',
      taskmgr: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2.5" fill="#1f6feb"/><path d="M6.5 8h11M6.5 12h11M6.5 16h7" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle cx="17" cy="16" r="2" fill="#7ee2b8"/></svg>',
      recycle: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="v34b3r" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#9fd8ff"/><stop offset="1" stop-color="#5b7f9e"/></linearGradient></defs><path d="M6 8h12l-1.2 11.5a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 8Z" fill="url(#v34b3r)"/><path d="M9 8V6.4a3 3 0 0 1 6 0V8" fill="none" stroke="#3f5b73" stroke-width="1.6"/><path d="M10 12v6M14 12v6" stroke="#fff" stroke-width="1.3" opacity=".8"/></svg>',
      aerocenter: '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="v34b3a" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#65b8ff"/><stop offset=".5" stop-color="#b06bff"/><stop offset="1" stop-color="#ff9ec4"/></linearGradient></defs><circle cx="12" cy="12" r="10" fill="url(#v34b3a)"/><path d="M5.5 15c4-5.5 9-5.5 13 0" fill="none" stroke="#fff" stroke-width="1.7"/></svg>',
      diag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l8 3v6.2c0 5-3.2 8.2-8 9.3-4.8-1.1-8-4.3-8-9.3V5.5l8-3Z" fill="#0f9d58"/><path d="M8.3 12l2.6 2.6 5-5.2" fill="none" stroke="#fff" stroke-width="1.9"/></svg>',
      setup: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="8.5" height="8.5" rx="1" fill="#0a84ff"/><rect x="13" y="2.5" width="8.5" height="8.5" rx="1" fill="#0a84ff"/><rect x="2.5" y="13" width="8.5" height="8.5" rx="1" fill="#0a84ff"/><rect x="13" y="13" width="8.5" height="8.5" rx="1" fill="#0a84ff"/></svg>'
    }
  };

  var v34b3IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    return V34B3.icons[type] || v34b3IconOld.call(this, type);
  };

  function v34b3PatchStatic() {
    $$('[data-open]').forEach(function (el) {
      var svg = el.querySelector('svg');
      var icon = V34B3.icons[el.dataset.open];
      if (svg && icon) svg.outerHTML = icon;
    });
    $$('[data-app]').forEach(function (el) {
      var svg = el.querySelector('svg');
      var icon = V34B3.icons[el.dataset.app];
      if (svg && icon) svg.outerHTML = icon;
    });
  }
  var v34b3GoOld = go;
  go = function (id) { v34b3GoOld(id); v34b3PatchStatic(); };
  document.addEventListener('DOMContentLoaded', v34b3PatchStatic);
  document.addEventListener('langchange', v34b3PatchStatic);

/* ============================================================
     34.0 Release — important apps + enhanced Disk Management
     ============================================================ */
  var V34 = window.V34 || { types: [] };
  V34.version = '34.0.0+1';
  V34.build = '1';

  var V34R = {
    key: 'win11_v34_release',
    types: ['controlcenter', 'performance', 'releasehub'],
    s: { storageSense: false }
  };
  try {
    var _r = JSON.parse(localStorage.getItem(V34R.key) || '{}');
    if (typeof _r.storageSense === 'boolean') V34R.s.storageSense = _r.storageSense;
  } catch (e) {}
  function v34rSave() { try { localStorage.setItem(V34R.key, JSON.stringify(V34R.s)); } catch (e) {} }
  function v34rEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- Disk Management ---------- */
  function v34rDiskTotals() {
    var total = 0, free = 0;
    (state.disk || []).forEach(function (p) { total += p.total || 0; free += p.free || 0; });
    return { total: total, free: free, used: Math.max(0, total - free) };
  }
  function v34rHealth(p) {
    if (p.unallocated) return ['', 'v34r-muted'];
    var used = p.total ? (p.total - p.free) / p.total : 0;
    if (used > .88) return [_t('v34r_health_full'), 'v34r-bad'];
    if (used > .65) return [_t('v34r_health_busy'), 'v34r-warn'];
    return [_t('v34r_health_ok'), 'v34r-ok'];
  }
  function v34rRenderDisk(body) {
    if (!body) return;
    var t = v34rDiskTotals();
    var files = Object.keys(state.tempFiles || {}).length;
    var parts = state.disk || [];
    body.className = 'v29-app v34r-disk';
    body.innerHTML =
      '<div class="v29-head"><div><h2>' + v34rEsc(_t('app_diskmgmt')) + '</h2><p>' + v34rEsc(_t('v34r_disk_sub')) + '</p></div>' +
        '<button type="button" class="v34r-btn" data-act="refresh">' + v34rEsc(_t('v34r_refresh')) + '</button></div>' +
      '<div class="v34r-stats">' +
        '<div><span>' + v34rEsc(_t('v34r_capacity')) + '</span><b>' + fmtSize(t.total) + '</b></div>' +
        '<div><span>' + v34rEsc(_t('v34r_used')) + '</span><b>' + fmtSize(t.used) + '</b></div>' +
        '<div><span>' + v34rEsc(_t('v34r_free')) + '</span><b>' + fmtSize(t.free) + '</b></div>' +
        '<div><span>' + v34rEsc(_t('v34r_files')) + '</span><b>' + files + '</b></div>' +
      '</div>' +
      '<div class="v34r-map">' + parts.map(function (p) {
        var w = t.total ? Math.max(1.5, (p.total / t.total) * 100) : 0;
        return '<span class="' + (p.unallocated ? 'unalloc' : '') + '" style="width:' + w + '%" title="' + v34rEsc(diskName(p)) + '"></span>';
      }).join('') + '</div>' +
      '<div class="v34r-legend">' + parts.map(function (p, i) {
        return '<span><i class="' + (p.unallocated ? 'unalloc' : '') + '"></i>' + v34rEsc(p.unallocated ? _t('disk_drive_unalloc') : _t('disk_drive_part', { n: i + 1 })) + '</span>';
      }).join('') + '</div>' +
      '<div class="v34r-table">' + parts.map(function (p, i) {
        var h = v34rHealth(p);
        return '<div class="v34r-disk-row" data-id="' + p.id + '">' +
          '<b>' + v34rEsc(p.unallocated ? _t('disk_drive_unalloc') : _t('disk_drive_part', { n: i + 1 })) + '</b>' +
          '<span>' + v34rEsc(p.unallocated ? '—' : diskName(p)) + '</span>' +
          '<span>' + fmtSize(p.total) + '</span>' +
          '<span>' + fmtSize(p.free) + '</span>' +
          '<span class="' + h[1] + '">' + v34rEsc(h[0] || (p.unallocated ? _t('disk_info_unalloc') : '')) + '</span>' +
          '<div class="v34r-ops">' +
            (p.unallocated
              ? '<button data-act="new">' + v34rEsc(_t('v34r_new_volume')) + '</button>'
              : '<button data-act="format">' + v34rEsc(_t('v34r_format')) + '</button>' +
                '<button data-act="shrink">' + v34rEsc(_t('v34r_shrink')) + '</button>' +
                '<button data-act="extend">' + v34rEsc(_t('v34r_extend')) + '</button>' +
                '<button data-act="delete" class="danger">' + v34rEsc(_t('v34r_delete')) + '</button>') +
          '</div></div>';
      }).join('') + '</div>';

    body.onclick = function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var row = btn.closest('[data-id]');
      var p = row && (state.disk || []).filter(function (x) { return x.id === row.dataset.id; })[0];
      var act = btn.dataset.act;
      if (act === 'refresh') { renderDisk(); }
      else if (p && act === 'format') { p.free = p.total; renderDisk(); }
      else if (p && act === 'shrink') {
        var take = Math.min(5, Math.max(0, p.free - .1));
        if (take > 0) { p.total -= take; p.free -= take; addUnallocated(take); }
        renderDisk();
      } else if (p && act === 'extend') {
        var un = (state.disk || []).filter(function (x) { return x.unallocated; })[0];
        if (un) {
          var add = Math.min(5, un.total);
          p.total += add; p.free += add; un.total -= add; un.free -= add;
          if (un.total <= .05) state.disk.splice(state.disk.indexOf(un), 1);
        }
        renderDisk();
      } else if (p && act === 'delete') { removePartition(p.id); }
      else if (p && act === 'new') { doNewPartition(Math.min(10 * 1024, Math.round((p.total || 0) * 1024))); }
      v34rRenderDisk(body);
    };
  }

  /* ---------- Control Center ---------- */
  function v34rRenderControl(body) {
    var q = state.quickTiles || {};
    body.className = 'v29-app v34r-control';
    body.innerHTML =
      '<div class="v29-head"><div><h2>' + v34rEsc(_t('app_controlcenter')) + '</h2><p>' + v34rEsc(_t('v34r_control_sub')) + '</p></div></div>' +
      '<div class="v34r-tiles">' +
        [['wifi', _t('v34b2_wifi')], ['bt', _t('v34b2_bt')], ['night', _t('v34r_night')]].map(function (x) {
          return '<label class="v34r-tile' + (q[x[0]] ? ' on' : '') + '"><input type="checkbox" data-q="' + x[0] + '" ' + (q[x[0]] ? 'checked' : '') + '><span>' + v34rEsc(x[1]) + '</span></label>';
        }).join('') +
        '<label class="v34r-tile' + (state.aeroGlass ? ' on' : '') + '"><input type="checkbox" data-q="aero" ' + (state.aeroGlass ? 'checked' : '') + '><span>' + v34rEsc(_t('v34b2_transparency')) + '</span></label>' +
      '</div>' +
      '<div class="v34r-sliders">' +
        '<label>' + v34rEsc(_t('v34r_brightness')) + '<input type="range" min="10" max="100" value="' + state.brightness + '" data-s="brightness"><b>' + state.brightness + '%</b></label>' +
        '<label>' + v34rEsc(_t('v34r_volume')) + '<input type="range" min="0" max="100" value="' + state.volume + '" data-s="volume"><b>' + state.volume + '%</b></label>' +
      '</div>';
    body.onchange = function (e) {
      var qk = e.target.dataset.q;
      if (!qk) return;
      if (qk === 'aero') state.aeroGlass = e.target.checked;
      else state.quickTiles[qk] = e.target.checked;
      applyTheme(); savePrefs(); syncQuickPanel();
      v34rRenderControl(body);
    };
    body.oninput = function (e) {
      var sk = e.target.dataset.s;
      if (!sk) return;
      state[sk] = Number(e.target.value);
      var b = e.target.parentElement.querySelector('b'); if (b) b.textContent = state[sk] + '%';
      syncQuickPanel(); savePrefs();
    };
  }

  /* ---------- Performance ---------- */
  function v34rRenderPerf(body) {
    var wins = Object.keys(state.openWindows || {}).length;
    var metrics = [
      [_t('v34r_cpu'), 38], [_t('v34r_memory'), 56], [_t('v34r_gpu'), 24], [_t('v34r_disk_usage'), wins * 6 + 12]
    ];
    body.className = 'v29-app v34r-perf';
    body.innerHTML =
      '<div class="v29-head"><div><h2>' + v34rEsc(_t('app_performance')) + '</h2><p>' + v34rEsc(_t('v34r_perf_sub')) + '</p></div></div>' +
      '<div class="v34r-metrics">' + metrics.map(function (m) {
        return '<div class="v34r-metric"><span>' + v34rEsc(m[0]) + '</span><div><i style="width:' + m[1] + '%"></i></div><b>' + m[1] + '%</b></div>';
      }).join('') + '</div>' +
      '<div class="v34r-proc"><b>' + v34rEsc(_t('v34r_processes')) + ' · ' + wins + '</b>' +
        '<div>' + (Object.keys(state.openWindows || {}).map(function (id) {
          var w = state.openWindows[id];
          return '<span>' + v34rEsc(w.querySelector('.win-title') ? w.querySelector('.win-title').textContent : w.dataset.type) + '</span>';
        }).join('') || '<span>' + v34rEsc(_t('v34r_none')) + '</span>') + '</div></div>';
  }

  /* ---------- Release Hub ---------- */
  function v34rRenderRelease(body) {
    var items = [
      ['v34r_rel_disk', 'v34r_rel_disk_d'], ['v34r_rel_apps', 'v34r_rel_apps_d'],
      ['v34r_rel_settings', 'v34r_rel_settings_d'], ['v34r_rel_icons', 'v34r_rel_icons_d']
    ];
    body.className = 'v29-app v34r-release';
    body.innerHTML =
      '<div class="v29-head"><div><h2>' + v34rEsc(_t('app_releasehub')) + '</h2><p>' + v34rEsc(_t('v34r_release_sub')) + '</p></div><span class="v34r-chip">34.0</span></div>' +
      '<div class="v34r-rel-list">' + items.map(function (x) {
        return '<div class="v34r-rel"><b>' + v34rEsc(_t(x[0])) + '</b><span>' + v34rEsc(_t(x[1])) + '</span></div>';
      }).join('') + '</div>';
  }

  /* ---------- 应用注册 ---------- */
  var v34rRenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'diskmgmt') return v34rRenderDisk(win.querySelector('.win-body'));
    if (type === 'controlcenter') return v34rRenderControl(win.querySelector('.win-body'));
    if (type === 'performance') return v34rRenderPerf(win.querySelector('.win-body'));
    if (type === 'releasehub') return v34rRenderRelease(win.querySelector('.win-body'));
    return v34rRenderOld.call(this, win, type, opts);
  };
  var v34rTitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    var map = { diskmgmt: 'app_diskmgmt', controlcenter: 'app_controlcenter', performance: 'app_performance', releasehub: 'app_releasehub' };
    return map[type] ? _t(map[type]) : v34rTitleOld.call(this, type);
  };
  var v34rIconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (V34B3.icons[type]) return V34B3.icons[type];
    return v34rIconOld.call(this, type);
  };
  if (typeof V34B3 !== 'undefined') {
    V34B3.icons.diskmgmt = '<svg viewBox="0 0 24 24"><rect x="2.5" y="4" width="19" height="16" rx="2.5" fill="#2f6fbf"/><path d="M3 9h18" stroke="#fff" stroke-width="1.4"/><circle cx="17.5" cy="16" r="1.6" fill="#7ee2b8"/></svg>';
    V34B3.icons.controlcenter = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4" fill="#0f6cbd"/><g stroke="#fff" stroke-width="1.5"><path d="M6.5 8h11M6.5 12h11M6.5 16h7"/></g></svg>';
    V34B3.icons.performance = '<svg viewBox="0 0 24 24"><path d="M3 18h18" stroke="#0f9d58" stroke-width="1.8"/><path d="M5 15l4-5 3 3 6-7" fill="none" stroke="#0f9d58" stroke-width="2"/></svg>';
    V34B3.icons.releasehub = '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2" fill="#8b5cf6"/><path d="M8 8h8M8 12h8M8 16h5" stroke="#fff" stroke-width="1.6"/></svg>';
  }
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(V34R.types);
  if (typeof V231_CATS !== 'undefined') {
    V231_CATS.controlcenter = 'system'; V231_CATS.performance = 'system'; V231_CATS.releasehub = 'system';
  }

  /* ---------- 设置：存储页 ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(2, 0, ['storage', 'set_storage', '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3.5 6h9M3.5 9h9" stroke="currentColor" stroke-width="1.2"/></svg>']);
  }
  var v34rBuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'storage' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      var t = v34rDiskTotals();
      h.disk = function () { AppWindows.open('diskmgmt'); };
      h.sense = function (v) { V34R.s.storageSense = v; v34rSave(); };
      return [v34b2Group(_t('set_storage'), [
        '<div class="v34b2-card v34b2-row" data-search="storage"><div class="v34b2-row-text"><b>' + v34rEsc(_t('v34r_capacity')) + '</b><span>' + fmtSize(t.free) + ' / ' + fmtSize(t.total) + '</span></div><b class="v34b2-value">' + Math.round((t.used / Math.max(1, t.total)) * 100) + '%</b></div>',
        v34b2Link('disk', _t('v34r_open_disk'), _t('v34r_open_disk_d')),
        v34b2Switch('sense', _t('v34r_storage_sense'), _t('v34r_storage_sense_d'), V34R.s.storageSense)
      ])];
    }
    return v34rBuildOld.call(this, body, page);
  };

  /* ---------- 诊断中心扩展 ---------- */
  var v34rChecksOld = v34bChecks;
  v34bChecks = function () {
    return v34rChecksOld().concat([
      ['v34r_c_disk', typeof v34rRenderDisk === 'function'],
      ['v34r_c_apps', V34R.types.every(function (t) { return (V27.types || []).indexOf(t) >= 0; })],
      ['v34r_c_storage', (V34B2_PAGES || []).some(function (p) { return p[0] === 'storage'; })]
    ]);
  };

  /* ---------- 命令面板 ---------- */
  var v34rCmdsOld = v27Commands;
  v27Commands = function () {
    return v34rCmdsOld().concat([
      { id: 'app:diskmgmt', group: 'apps', label: _t('app_diskmgmt'), mark: '▤' },
      { id: 'app:controlcenter', group: 'apps', label: _t('app_controlcenter'), mark: '☰' },
      { id: 'app:performance', group: 'apps', label: _t('app_performance'), mark: '⌁' },
      { id: 'app:releasehub', group: 'apps', label: _t('app_releasehub'), mark: '★' }
    ]);
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      var t = win.dataset.type;
      if (t === 'diskmgmt' || t === 'controlcenter' || t === 'performance' || t === 'releasehub') {
        AppWindows._renderContent(win, t, {});
      }
    });
  });

/* ============================================================
     35.0 — AI & Productivity
     本地智能、剪贴板历史、通知中心、专注时段、便签
     ============================================================ */
  var V35 = {
    version: '35.0.0',
    types: ['assistant', 'clipboard', 'notifications', 'focus', 'stickies'],
    key: 'win11_v35_state'
  };
  function v35Default() {
    return {
      assistantOn: true,
      notifyOn: true,
      focusMinutes: 25,
      focusEnd: 0,
      chat: [{ me: false, text: 'v35_hello' }],
      clip: [],
      notes: [{ text: 'v35_note_sample', color: 'yellow' }],
      notices: [
        { text: 'v35_notice_welcome', read: false },
        { text: 'v35_notice_release', read: false }
      ]
    };
  }
  V35.s = v35Default();
  try {
    var _v35 = JSON.parse(localStorage.getItem(V35.key) || '{}');
    Object.keys(V35.s).forEach(function (k) { if (typeof _v35[k] !== 'undefined') V35.s[k] = _v35[k]; });
  } catch (e) {}
  function v35Save() { try { localStorage.setItem(V35.key, JSON.stringify(V35.s)); } catch (e) {} }
  function v35Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v35Text(k) { return _t(k) || k; }
  function v35Head(title, sub, extra) {
    return '<div class="v29-head"><div><h2>' + v35Esc(title) + '</h2><p>' + v35Esc(sub) + '</p></div>' + (extra || '') + '</div>';
  }

  /* ---------- Local Assistant ---------- */
  function v35Respond(q) {
    var s = String(q || '').toLowerCase();
    if (/暗|dark|夜间/.test(s)) {
      state.theme.mode = 'dark'; applyTheme(); savePrefs();
      return ['v35_done_dark', null];
    }
    if (/亮|light|浅色/.test(s)) {
      state.theme.mode = 'light'; applyTheme(); savePrefs();
      return ['v35_done_light', null];
    }
    if (/蓝|blue/.test(s)) {
      state.theme.accent = '#0067c0'; applyTheme(); savePrefs();
      return ['v35_done_accent', null];
    }
    if (/紫|purple/.test(s)) {
      state.theme.accent = '#8b5cf6'; applyTheme(); savePrefs();
      return ['v35_done_accent', null];
    }
    if (/磁盘|disk/.test(s)) return ['v35_done_disk', 'diskmgmt'];
    if (/设置|settings/.test(s)) return ['v35_done_settings', 'settings'];
    if (/专注|focus/.test(s)) return ['v35_done_focus', 'focus'];
    if (/清理|clear/.test(s)) { V35.s.chat = []; v35Save(); return ['v35_done_clear', null]; }
    return ['v35_help', null];
  }
  function v35RenderAssistant(body) {
    body.className = 'v29-app v35-assistant';
    var chat = V35.s.chat.map(function (m) {
      return '<div class="v35-msg ' + (m.me ? 'me' : 'ai') + '">' + v35Esc(v35Text(m.text)) + '</div>';
    }).join('');
    body.innerHTML = v35Head(_t('app_assistant'), _t('v35_assistant_sub'), '<span class="v35-chip">LOCAL</span>') +
      '<div class="v35-chat">' + chat + '</div>' +
      '<div class="v35-ask"><input id="v35Ask" type="text" placeholder="' + v35Esc(_t('v35_ask_ph')) + '"><button type="button" id="v35Send">' + v35Esc(_t('v35_send')) + '</button></div>';
    function send() {
      var input = body.querySelector('#v35Ask');
      var q = input && input.value.trim();
      if (!q) return;
      V35.s.chat.push({ me: true, text: q });
      var r = v35Respond(q);
      V35.s.chat.push({ me: false, text: r[0] });
      v35Save(); v35RenderAssistant(body);
      if (r[1]) AppWindows.open(r[1]);
    }
    var sendBtn = body.querySelector('#v35Send');
    if (sendBtn) sendBtn.onclick = send;
    var ask = body.querySelector('#v35Ask');
    if (ask) ask.onkeydown = function (e) { if (e.key === 'Enter') send(); };
  }

  /* ---------- Clipboard History ---------- */
  function v35RenderClipboard(body) {
    body.className = 'v29-app v35-clipboard';
    body.innerHTML = v35Head(_t('app_clipboard'), _t('v35_clip_sub')) +
      '<div class="v35-add"><input id="v35ClipIn" type="text" placeholder="' + v35Esc(_t('v35_clip_ph')) + '"><button type="button" id="v35ClipAdd">' + v35Esc(_t('v35_add')) + '</button></div>' +
      '<div class="v35-list">' + (V35.s.clip.length ? V35.s.clip.map(function (c, i) {
        return '<div class="v35-item"><span>' + v35Esc(c.text) + '</span>' +
          '<button data-c="copy" data-i="' + i + '">' + v35Esc(_t('v35_copy')) + '</button>' +
          '<button data-c="del" data-i="' + i + '">' + v35Esc(_t('v35_delete')) + '</button></div>';
      }).join('') : '<div class="v35-empty">' + v35Esc(_t('v35_empty')) + '</div>') + '</div>';
    function add() {
      var input = body.querySelector('#v35ClipIn');
      var v = input && input.value.trim();
      if (!v) return;
      V35.s.clip.unshift({ text: v.slice(0, 200) });
      V35.s.clip = V35.s.clip.slice(0, 30);
      v35Save(); v35RenderClipboard(body);
    }
    var addBtn = body.querySelector('#v35ClipAdd'); if (addBtn) addBtn.onclick = add;
    var input = body.querySelector('#v35ClipIn');
    if (input) input.onkeydown = function (e) { if (e.key === 'Enter') add(); };
    body.onclick = function (e) {
      var b = e.target.closest('[data-c]'); if (!b) return;
      var i = Number(b.dataset.i);
      if (b.dataset.c === 'del') V35.s.clip.splice(i, 1);
      else {
        try { navigator.clipboard.writeText(V35.s.clip[i].text); } catch (err) {}
      }
      v35Save(); v35RenderClipboard(body);
    };
  }

  /* ---------- Notifications ---------- */
  function v35RenderNotifications(body) {
    body.className = 'v29-app v35-notifications';
    var unread = V35.s.notices.filter(function (n) { return !n.read; }).length;
    body.innerHTML = v35Head(_t('app_notifications'), _t('v35_notice_sub'), '<span class="v35-chip">' + unread + '</span>') +
      '<div class="v35-note-actions"><button type="button" id="v35NoticeAdd">' + v35Esc(_t('v35_add')) + '</button><button type="button" id="v35NoticeAll">' + v35Esc(_t('v35_read_all')) + '</button></div>' +
      '<div class="v35-list">' + V35.s.notices.map(function (n, i) {
        return '<div class="v35-item' + (n.read ? '' : ' unread') + '"><span>' + v35Esc(v35Text(n.text)) + '</span>' +
          '<button data-n="read" data-i="' + i + '">' + v35Esc(n.read ? _t('v35_read') : _t('v35_mark_read')) + '</button>' +
          '<button data-n="del" data-i="' + i + '">' + v35Esc(_t('v35_delete')) + '</button></div>';
      }).join('') + '</div>';
    var add = body.querySelector('#v35NoticeAdd');
    if (add) add.onclick = function () {
      V35.s.notices.unshift({ text: 'v35_notice_new', read: false });
      v35Save(); v35RenderNotifications(body);
    };
    var all = body.querySelector('#v35NoticeAll');
    if (all) all.onclick = function () {
      V35.s.notices.forEach(function (n) { n.read = true; });
      v35Save(); v35RenderNotifications(body);
    };
    body.onclick = function (e) {
      var b = e.target.closest('[data-n]'); if (!b) return;
      var i = Number(b.dataset.i);
      if (b.dataset.n === 'del') V35.s.notices.splice(i, 1);
      else V35.s.notices[i].read = true;
      v35Save(); v35RenderNotifications(body);
    };
  }

  /* ---------- Focus Sessions ---------- */
  function v35RenderFocus(body) {
    body.className = 'v29-app v35-focus';
    var left = 0;
    if (V35.s.focusEnd > Date.now()) left = Math.ceil((V35.s.focusEnd - Date.now()) / 60000);
    body.innerHTML = v35Head(_t('app_focus'), _t('v35_focus_sub')) +
      '<div class="v35-focus-time">' + (V35.s.focusEnd > Date.now() ? left + ' min' : '—') + '</div>' +
      '<div class="v35-focus-presets">' + [25, 45, 60].map(function (m) {
        return '<button data-m="' + m + '" class="' + (V35.s.focusMinutes === m ? 'on' : '') + '">' + m + ' min</button>';
      }).join('') + '</div>' +
      '<div class="v35-focus-actions"><button type="button" id="v35FocusStart">' + v35Esc(_t('v35_start')) + '</button>' +
        '<button type="button" id="v35FocusStop">' + v35Esc(_t('v35_stop')) + '</button></div>';
    $$('[data-m]', body).forEach(function (b) {
      b.onclick = function () { V35.s.focusMinutes = Number(b.dataset.m); v35Save(); v35RenderFocus(body); };
    });
    var start = body.querySelector('#v35FocusStart');
    if (start) start.onclick = function () {
      V35.s.focusEnd = Date.now() + V35.s.focusMinutes * 60000;
      v35Save(); v35RenderFocus(body);
    };
    var stop = body.querySelector('#v35FocusStop');
    if (stop) stop.onclick = function () { V35.s.focusEnd = 0; v35Save(); v35RenderFocus(body); };
  }

  /* ---------- Sticky Notes ---------- */
  function v35RenderStickies(body) {
    body.className = 'v29-app v35-stickies';
    body.innerHTML = v35Head(_t('app_stickies'), _t('v35_sticky_sub'), '<button type="button" class="v35-btn" id="v35NoteAdd">' + v35Esc(_t('v35_add')) + '</button>') +
      '<div class="v35-notes">' + V35.s.notes.map(function (n, i) {
        return '<div class="v35-note ' + n.color + '"><textarea data-note="' + i + '">' + v35Esc(v35Text(n.text)) + '</textarea>' +
          '<div class="v35-note-bar"><button data-n="color" data-i="' + i + '">' + v35Esc(_t('v35_color')) + '</button>' +
          '<button data-n="del" data-i="' + i + '">' + v35Esc(_t('v35_delete')) + '</button></div></div>';
      }).join('') + '</div>';
    var add = body.querySelector('#v35NoteAdd');
    if (add) add.onclick = function () {
      V35.s.notes.push({ text: 'v35_note_new', color: 'yellow' });
      v35Save(); v35RenderStickies(body);
    };
    $$('[data-note]', body).forEach(function (t) {
      t.onchange = function () { V35.s.notes[Number(t.dataset.note)].text = t.value; v35Save(); };
    });
    body.onclick = function (e) {
      var b = e.target.closest('[data-n]'); if (!b) return;
      var i = Number(b.dataset.i);
      if (b.dataset.n === 'del') V35.s.notes.splice(i, 1);
      else {
        var order = ['yellow', 'blue', 'pink', 'green'];
        var cur = order.indexOf(V35.s.notes[i].color);
        V35.s.notes[i].color = order[(cur + 1) % order.length];
      }
      v35Save(); v35RenderStickies(body);
    };
  }

  /* ---------- 应用注册 ---------- */
  var v35RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'assistant') return v35RenderAssistant(win.querySelector('.win-body'));
    if (type === 'clipboard') return v35RenderClipboard(win.querySelector('.win-body'));
    if (type === 'notifications') return v35RenderNotifications(win.querySelector('.win-body'));
    if (type === 'focus') return v35RenderFocus(win.querySelector('.win-body'));
    if (type === 'stickies') return v35RenderStickies(win.querySelector('.win-body'));
    return v35RenderOld.call(this, win, type, opts);
  };
  var v35TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    var map = { assistant: 'app_assistant', clipboard: 'app_clipboard', notifications: 'app_notifications', focus: 'app_focus', stickies: 'app_stickies' };
    return map[type] ? _t(map[type]) : v35TitleOld.call(this, type);
  };
  if (typeof V34B3 !== 'undefined') {
    V34B3.icons.assistant = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5" fill="#8b5cf6"/><path d="M8 14c2-4 6-4 8 0" stroke="#fff" fill="none" stroke-width="1.6"/><circle cx="9.5" cy="10" r="1" fill="#fff"/><circle cx="14.5" cy="10" r="1" fill="#fff"/></svg>';
    V34B3.icons.clipboard = '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2" fill="#0f6cbd"/><rect x="9" y="2.5" width="6" height="3" rx="1" fill="#7ab8ff"/><path d="M8 10h8M8 14h6" stroke="#fff" stroke-width="1.5"/></svg>';
    V34B3.icons.notifications = '<svg viewBox="0 0 24 24"><path d="M6 17h12l-1.5-2V10a4.5 4.5 0 0 0-9 0v5L6 17Z" fill="#0f9d58"/><circle cx="12" cy="19.5" r="1.6" fill="#0f9d58"/></svg>';
    V34B3.icons.focus = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#c2410c" stroke-width="2"/><path d="M12 7v5l3.5 2" stroke="#c2410c" stroke-width="2" fill="none"/></svg>';
    V34B3.icons.stickies = '<svg viewBox="0 0 24 24"><path d="M5 3h14v13l-5 5H5V3Z" fill="#f5c04a"/><path d="M19 16h-5v5" fill="#d99b23"/></svg>';
  }
  var v35IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (typeof V34B3 !== 'undefined' && V34B3.icons[type]) return V34B3.icons[type];
    return v35IconOld.call(this, type);
  };
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(V35.types);
  if (typeof V231_CATS !== 'undefined') {
    V231_CATS.assistant = 'productivity'; V231_CATS.clipboard = 'productivity';
    V231_CATS.notifications = 'system'; V231_CATS.focus = 'productivity'; V231_CATS.stickies = 'productivity';
  }

  /* ---------- 设置：智能与效率 ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(2, 0, ['smart', 'set_smart', '<svg viewBox="0 0 16 16"><path d="M4 12c1-3 7-3 8 0" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="5.5" cy="6" r="1" fill="currentColor"/><circle cx="10.5" cy="6" r="1" fill="currentColor"/></svg>']);
  }
  var v35BuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'smart' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.assistant = function (v) { V35.s.assistantOn = v; v35Save(); };
      h.notify = function (v) { V35.s.notifyOn = v; v35Save(); };
      h.openAssistant = function () { AppWindows.open('assistant'); };
      h.openClip = function () { AppWindows.open('clipboard'); };
      h.openFocus = function () { AppWindows.open('focus'); };
      return [v34b2Group(_t('set_smart'), [
        v34b2Switch('assistant', _t('v35_set_assistant'), _t('v35_set_assistant_d'), V35.s.assistantOn),
        v34b2Switch('notify', _t('v35_set_notify'), _t('v35_set_notify_d'), V35.s.notifyOn),
        v34b2Link('openAssistant', _t('app_assistant'), _t('v35_link_assistant_d')),
        v34b2Link('openClip', _t('app_clipboard'), _t('v35_link_clip_d')),
        v34b2Link('openFocus', _t('app_focus'), _t('v35_link_focus_d'))
      ])];
    }
    return v35BuildOld.call(this, body, page);
  };

  /* ---------- 诊断扩展 ---------- */
  var v35ChecksOld = v34bChecks;
  v34bChecks = function () {
    return v35ChecksOld().concat([
      ['v35_c_assistant', typeof v35RenderAssistant === 'function'],
      ['v35_c_clip', typeof v35RenderClipboard === 'function'],
      ['v35_c_notice', typeof v35RenderNotifications === 'function'],
      ['v35_c_focus', typeof v35RenderFocus === 'function'],
      ['v35_c_notes', typeof v35RenderStickies === 'function']
    ]);
  };

  /* ---------- 命令面板 ---------- */
  var v35CmdsOld = v27Commands;
  v27Commands = function () {
    return v35CmdsOld().concat(V35.types.map(function (t) {
      return { id: 'app:' + t, group: 'apps', label: _t('app_' + t), mark: '✦' };
    }));
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V35.types.indexOf(win.dataset.type) >= 0) AppWindows._renderContent(win, win.dataset.type, {});
    });
  });

/* ============================================================
     36.0 Alpha 1 — Multitasking Foundation
     工作区管理 / 贴靠实验室 / 窗口分组
     ============================================================ */
  var V36 = {
    version: '36.0.0-alpha.1+1',
    build: '1',
    types: ['workspaces', 'snaplab', 'windowgroups'],
    key: 'win11_v36_state'
  };
  function v36Default() {
    return {
      deskNames: {},
      groups: {},
      lastPreset: 'left'
    };
  }
  V36.s = v36Default();
  try {
    var _v36 = JSON.parse(localStorage.getItem(V36.key) || '{}');
    if (_v36 && typeof _v36 === 'object') {
      if (_v36.deskNames && typeof _v36.deskNames === 'object') V36.s.deskNames = _v36.deskNames;
      if (_v36.groups && typeof _v36.groups === 'object') V36.s.groups = _v36.groups;
      if (_v36.lastPreset) V36.s.lastPreset = _v36.lastPreset;
    }
  } catch (e) {}
  function v36Save() { try { localStorage.setItem(V36.key, JSON.stringify(V36.s)); } catch (e) {} }
  function v36Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v36Head(title, sub, extra) {
    return '<div class="v29-head"><div><h2>' + v36Esc(title) + '</h2><p>' + v36Esc(sub) + '</p></div>' + (extra || '') + '</div>';
  }
  function v36DeskName(d, i) { return V36.s.deskNames[d.id] || _t('v36_desk', { n: i + 1 }); }
  function v36WindowsOn(id) {
    return Object.keys(state.openWindows || {}).filter(function (wid) {
      return String(state.openWindows[wid].dataset.desk || 1) === String(id);
    });
  }
  function v36WindowTitle(w) {
    var t = w.querySelector('.win-title');
    return t ? t.textContent : (AppWindows._defaultTitle(w.dataset.type) || w.dataset.type);
  }

  /* ---------- Workspaces ---------- */
  function v36RenderWorkspaces(body) {
    body.className = 'v29-app v36-workspaces';
    var desks = state.desktops || [];
    body.innerHTML = v36Head(_t('app_workspaces'), _t('v36_work_sub'),
      '<button type="button" class="v36-btn" data-act="add">' + v36Esc(_t('v36_add_desk')) + '</button>') +
      '<div class="v36-desks">' + desks.map(function (d, i) {
        var n = v36WindowsOn(d.id).length;
        return '<div class="v36-desk' + (d.id === state.currentDesk ? ' on' : '') + '" data-desk="' + d.id + '">' +
          '<div class="v36-desk-top"><b>' + v36Esc(v36DeskName(d, i)) + '</b><span>' + n + ' ' + v36Esc(_t('v36_windows')) + '</span></div>' +
          '<div class="v36-desk-act"><button data-act="switch" data-id="' + d.id + '">' + v36Esc(_t('v36_switch')) + '</button>' +
          (desks.length > 1 ? '<button data-act="close" data-id="' + d.id + '">' + v36Esc(_t('v36_close')) + '</button>' : '') + '</div>' +
          '<input data-name="' + d.id + '" value="' + v36Esc(v36DeskName(d, i)) + '" placeholder="' + v36Esc(_t('v36_rename')) + '">' +
          '</div>';
      }).join('') + '</div>' +
      '<div class="v36-section"><b>' + v36Esc(_t('v36_move_windows')) + '</b>' +
        (v36WindowsOn(state.currentDesk).map(function (wid) {
          var w = state.openWindows[wid];
          return '<div class="v36-move"><span>' + v36Esc(v36WindowTitle(w)) + '</span><select data-move="' + wid + '">' +
            desks.map(function (d, i) { return '<option value="' + d.id + '" ' + (d.id === state.currentDesk ? 'selected' : '') + '>' + v36Esc(v36DeskName(d, i)) + '</option>'; }).join('') +
            '</select><button data-act="focus" data-id="' + wid + '">' + v36Esc(_t('v36_focus')) + '</button></div>';
        }).join('') || '<div class="v36-empty">' + v36Esc(_t('v36_no_windows')) + '</div>') + '</div>';

    body.onclick = function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var act = b.dataset.act;
      if (act === 'add') { createDesktop(); }
      else if (act === 'switch') { switchDesktop(Number(b.dataset.id)); }
      else if (act === 'close') { closeDesktop(Number(b.dataset.id)); }
      else if (act === 'focus') { AppWindows.focus(b.dataset.id); closeTaskView(); }
      else return;
      v36RenderWorkspaces(body);
    };
    body.onchange = function (e) {
      var t = e.target;
      if (t.dataset.name) { V36.s.deskNames[t.dataset.name] = t.value.trim(); v36Save(); return; }
      if (t.dataset.move) {
        var w = state.openWindows[t.dataset.move];
        if (w) { w.dataset.desk = t.value; AppWindows._onWindowChange(); }
        v36RenderWorkspaces(body);
      }
    };
  }

  /* ---------- Snap Lab ---------- */
  var V36_PRESETS = [
    ['left', 'v36_left'], ['right', 'v36_right'], ['tl', 'v36_tl'],
    ['tr', 'v36_tr'], ['bl', 'v36_bl'], ['br', 'v36_br']
  ];
  function v36RenderSnapLab(body) {
    body.className = 'v29-app v36-snaplab';
    body.innerHTML = v36Head(_t('app_snaplab'), _t('v36_snap_sub'), '<span class="v36-chip">' + v36Esc(V36.s.lastPreset) + '</span>') +
      '<div class="v36-presets">' + V36_PRESETS.map(function (p) {
        return '<button type="button" class="v36-preset ' + (V36.s.lastPreset === p[0] ? 'on' : '') + '" data-preset="' + p[0] + '">' +
          '<span class="v36-mini ' + p[0] + '"></span><b>' + v36Esc(_t(p[1])) + '</b></button>';
      }).join('') + '</div>' +
      '<div class="v36-snap-status">' + v36Esc(_t('v36_snap_hint')) + '</div>';
    body.onclick = function (e) {
      var b = e.target.closest('[data-preset]'); if (!b) return;
      var id = AppWindows._focusedId;
      if (!id || !state.openWindows[id]) {
        var ids = v36WindowsOn(state.currentDesk);
        id = ids[0];
      }
      if (!id) return;
      V36.s.lastPreset = b.dataset.preset;
      v36Save();
      AppWindows.snap(id, V36.s.lastPreset);
      v36RenderSnapLab(body);
    };
  }

  /* ---------- Window Groups ---------- */
  var V36_COLORS = [
    ['', 'v36_none'], ['blue', 'v36_blue'], ['green', 'v36_green'], ['purple', 'v36_purple'], ['orange', 'v36_orange']
  ];
  function v36ApplyGroups() {
    Object.keys(state.openWindows || {}).forEach(function (id) {
      var w = state.openWindows[id];
      var g = V36.s.groups[w.dataset.type] || '';
      V36_COLORS.forEach(function (c) { w.classList.remove('v36-group-' + c[0]); });
      if (g) w.classList.add('v36-group-' + g);
    });
  }
  v36ApplyGroups();
  function v36RenderGroups(body) {
    body.className = 'v29-app v36-groups';
    var ids = v36WindowsOn(state.currentDesk);
    body.innerHTML = v36Head(_t('app_windowgroups'), _t('v36_group_sub')) +
      '<div class="v36-rows">' + (ids.map(function (id) {
        var w = state.openWindows[id];
        var g = V36.s.groups[w.dataset.type] || '';
        return '<div class="v36-row"><span>' + v36Esc(v36WindowTitle(w)) + '</span><select data-group="' + w.dataset.type + '">' +
          V36_COLORS.map(function (c) { return '<option value="' + c[0] + '" ' + (g === c[0] ? 'selected' : '') + '>' + v36Esc(_t(c[1])) + '</option>'; }).join('') +
          '</select></div>';
      }).join('') || '<div class="v36-empty">' + v36Esc(_t('v36_no_windows')) + '</div>') + '</div>' +
      '<div class="v36-group-actions">' + ['blue', 'green', 'purple', 'orange'].map(function (g) {
        return '<button data-hide="' + g + '">' + v36Esc(_t('v36_hide')) + ' · ' + v36Esc(_t('v36_' + g)) + '</button>';
      }).join('') + '<button data-hide="all">' + v36Esc(_t('v36_show_all')) + '</button></div>';
    body.onchange = function (e) {
      var t = e.target;
      if (!t.dataset.group) return;
      V36.s.groups[t.dataset.group] = t.value;
      v36Save(); v36ApplyGroups();
    };
    body.onclick = function (e) {
      var b = e.target.closest('[data-hide]'); if (!b) return;
      var g = b.dataset.hide;
      Object.keys(state.openWindows).forEach(function (id) {
        var w = state.openWindows[id];
        var wg = V36.s.groups[w.dataset.type] || '';
        if (g === 'all' || wg === g) {
          if (g === 'all') AppWindows.focus(id);
          else AppWindows.minimize(id);
        }
      });
    };
  }

  /* ---------- 渲染与标题接入 ---------- */
  var v36RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    var body = win && win.querySelector('.win-body');
    if (type === 'workspaces') return v36RenderWorkspaces(body);
    if (type === 'snaplab') return v36RenderSnapLab(body);
    if (type === 'windowgroups') return v36RenderGroups(body);
    return v36RenderOld.call(this, win, type, opts);
  };
  var v36TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    var map = { workspaces: 'app_workspaces', snaplab: 'app_snaplab', windowgroups: 'app_windowgroups' };
    return map[type] ? _t(map[type]) : v36TitleOld.call(this, type);
  };
  var v36IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (typeof V34B3 !== 'undefined' && V34B3.icons[type]) return V34B3.icons[type];
    return v36IconOld.call(this, type);
  };
  if (typeof V34B3 !== 'undefined') {
    V34B3.icons.workspaces = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="8" height="6" rx="1.5" fill="#0067c0"/><rect x="13" y="4" width="8" height="6" rx="1.5" fill="#8b5cf6"/><rect x="3" y="13" width="8" height="6" rx="1.5" fill="#0f9d58"/><rect x="13" y="13" width="8" height="6" rx="1.5" fill="#f5c04a"/></svg>';
    V34B3.icons.snaplab = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="#0067c0" stroke-width="1.6"/><path d="M12 4v16M3 12h9" stroke="#0067c0" stroke-width="1.4"/></svg>';
    V34B3.icons.windowgroups = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="11" height="8" rx="1.5" fill="#0067c0"/><rect x="9" y="11" width="11" height="8" rx="1.5" fill="#8b5cf6"/></svg>';
  }
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(V36.types);
  if (typeof V231_CATS !== 'undefined') {
    V231_CATS.workspaces = 'system'; V231_CATS.snaplab = 'system'; V231_CATS.windowgroups = 'system';
  }

  /* ---------- 设置页 ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(3, 0, ['workspace', 'set_workspace', '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="5" height="4" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="9" y="3" width="5" height="4" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="2" y="9" width="5" height="4" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="9" y="9" width="5" height="4" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>']);
  }
  var v36BuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'workspace' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.work = function () { AppWindows.open('workspaces'); };
      h.snap = function () { AppWindows.open('snaplab'); };
      h.groups = function () { AppWindows.open('windowgroups'); };
      return [v34b2Group(_t('set_workspace'), [
        v34b2Link('work', _t('app_workspaces'), _t('v36_link_work_d')),
        v34b2Link('snap', _t('app_snaplab'), _t('v36_link_snap_d')),
        v34b2Link('groups', _t('app_windowgroups'), _t('v36_link_groups_d'))
      ])];
    }
    return v36BuildOld.call(this, body, page);
  };

  /* ---------- 诊断 ---------- */
  var v36ChecksOld = v34bChecks;
  v34bChecks = function () {
    return v36ChecksOld().concat([
      ['v36_c_work', typeof v36RenderWorkspaces === 'function'],
      ['v36_c_snap', typeof v36RenderSnapLab === 'function'],
      ['v36_c_groups', typeof v36RenderGroups === 'function']
    ]);
  };

  /* ---------- 命令面板 ---------- */
  var v36CmdsOld = v27Commands;
  v27Commands = function () {
    return v36CmdsOld().concat(V36.types.map(function (t) {
      return { id: 'app:' + t, group: 'apps', label: _t('app_' + t), mark: '▦' };
    }));
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V36.types.indexOf(win.dataset.type) >= 0) AppWindows._renderContent(win, win.dataset.type, {});
    });
  });

/* ============================================================
     36.0 Alpha 3 — mainline
     Notification Center 2.0 + Mail Hub 2.0
     ============================================================ */
  var V36A3 = {
    version: '36.0.0-alpha.3+1',
    build: '1',
    types: ['mailhub', 'notifyhub'],
    key: 'win11_v36a3_state'
  };
  function v36a3Default() {
    return {
      dnd: false,
      notifyApps: { mail: true, system: true, security: true },
      notices: [
        { id: 'n1', app: 'mail', title: 'v36a3_new_mail', text: 'v36a3_new_mail_d', time: Date.now() - 60000, read: false, snoozed: false },
        { id: 'n2', app: 'system', title: 'v36a3_ready', text: 'v36a3_ready_d', time: Date.now() - 300000, read: false, snoozed: false },
        { id: 'n3', app: 'security', title: 'v36a3_ok', text: 'v36a3_ok_d', time: Date.now() - 900000, read: true, snoozed: false }
      ],
      mail: {
        folder: 'inbox', filter: 'all', query: '', selected: 'm1',
        messages: [
          { id: 'm1', folder: 'inbox', from: 'Ada Lovelace', email: 'ada@example.com', to: 'me@winexplore.test', subject: '36.0 Alpha 3 发布说明', preview: '通知中心与邮件中心在主线版本中大幅增强。', body: '你好，\n\n36.0 Alpha 3 将 Winexplore 中验证过的通知与邮件体验带回了 main 主线。\n\n通知中心支持按应用分组、勿扰模式、稍后提醒与历史。邮件中心支持文件夹、搜索、星标、标签、草稿、附件、回复与快速回复。', time: Date.now() - 120000, read: false, starred: true, label: '重要', attachments: ['release-notes.txt'] },
          { id: 'm2', folder: 'inbox', from: 'Grace Hopper', email: 'grace@example.com', to: 'me@winexplore.test', subject: '关于 Alpha 2 的去向', preview: 'Alpha 2 被安排到独立项目 Winexplore。', body: 'README 已解释为何 main 中没有 Alpha 2：它作为独立重写项目发布到了 Winexplore。', time: Date.now() - 7200000, read: true, starred: false, label: '工作', attachments: [] },
          { id: 'm3', folder: 'inbox', from: 'Alan Turing', email: 'alan@example.com', to: 'me@winexplore.test', subject: '通知分组建议', preview: '建议增加按应用分组与勿扰模式。', body: '通知中心最好按应用分组，并提供勿扰模式与按应用开关。', time: Date.now() - 86400000, read: false, starred: false, label: '建议', attachments: [] }
        ],
        draft: { to: '', subject: '', body: '', attachments: [] }
      },
      signature: '— Winexplore Mail'
    };
  }
  V36A3.s = v36a3Default();
  try {
    var _v36a3 = JSON.parse(localStorage.getItem(V36A3.key) || '{}');
    if (_v36a3 && typeof _v36a3 === 'object') {
      ['dnd', 'notifyApps', 'notices', 'mail', 'signature'].forEach(function (k) {
        if (typeof _v36a3[k] !== 'undefined') V36A3.s[k] = _v36a3[k];
      });
    }
  } catch (e) {}
  function v36a3Save() { try { localStorage.setItem(V36A3.key, JSON.stringify(V36A3.s)); } catch (e) {} }
  function v36a3Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v36a3T(k, vars) {
    var v = _t(k);
    if (vars) Object.keys(vars).forEach(function (x) { v = v.replace(new RegExp('\\{' + x + '\\}', 'g'), vars[x]); });
    return v36a3Esc(v);
  }
  function v36a3Time(ts) {
    var d = new Date(ts), n = new Date();
    if (d.toDateString() === n.toDateString()) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  function v36a3Uid(p) { return p + Date.now() + Math.floor(Math.random() * 999); }
  function v36a3Notify(app, title, text) {
    if (V36A3.s.dnd || V36A3.s.notifyApps[app] === false) return;
    V36A3.s.notices.unshift({ id: v36a3Uid('n-'), app: app, title: title, text: text, time: Date.now(), read: false, snoozed: false });
    v36a3Save();
    $$('.app-window').forEach(function (win) {
      if (win.dataset.type === 'notifyhub') AppWindows._renderContent(win, 'notifyhub', {});
    });
  }
  function v36a3Unread() { return V36A3.s.notices.filter(function (n) { return !n.read && !n.snoozed; }).length; }

  /* ---------------- Mail Hub 2.0 ---------------- */
  var V36A3_FOLDERS = ['inbox', 'starred', 'drafts', 'sent', 'archive', 'trash'];
  function v36a3MailFiltered() {
    var m = V36A3.s.mail, q = m.query.toLowerCase();
    return m.messages.filter(function (x) {
      if (m.folder === 'starred') { if (!x.starred) return false; }
      else if (x.folder !== m.folder) return false;
      if (m.filter === 'unread' && x.read) return false;
      if (!q) return true;
      return [x.from, x.subject, x.preview, x.body].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }
  function v36a3RenderMail(body) {
    if (!body) return;
    var m = V36A3.s.mail;
    var list = v36a3MailFiltered();
    var selected = m.messages.filter(function (x) { return x.id === m.selected; })[0];
    body.className = 'v29-app v36a3-mail';
    body.innerHTML =
      '<div class="v36a3-mail-grid">' +
        '<aside class="v36a3-folders"><button class="v36a3-compose" data-a3="compose">＋ ' + v36a3T('v36a3_compose') + '</button>' +
          V36A3_FOLDERS.map(function (f) {
            var n = f === 'starred' ? m.messages.filter(function (x) { return x.starred; }).length : m.messages.filter(function (x) { return x.folder === f; }).length;
            return '<button class="v36a3-folder' + (m.folder === f ? ' on' : '') + '" data-folder="' + f + '"><span>' + v36a3T('v36a3_f_' + f) + '</span><i>' + n + '</i></button>';
          }).join('') +
        '</aside>' +
        '<section class="v36a3-list"><div class="v36a3-toolbar"><input id="v36a3Search" type="search" placeholder="' + v36a3T('v36a3_search') + '" value="' + v36a3Esc(m.query) + '">' +
          '<button data-filter="all" class="' + (m.filter === 'all' ? 'on' : '') + '">' + v36a3T('v36a3_all') + '</button>' +
          '<button data-filter="unread" class="' + (m.filter === 'unread' ? 'on' : '') + '">' + v36a3T('v36a3_unread') + '</button></div>' +
          '<div class="v36a3-items">' + (list.map(function (x) {
            return '<article class="v36a3-item' + (x.id === m.selected ? ' on' : '') + (x.read ? '' : ' unread') + '" data-id="' + x.id + '">' +
              '<div><b>' + v36a3Esc(x.from) + '</b><time>' + v36a3Time(x.time) + '</time></div>' +
              '<span>' + v36a3Esc(x.subject) + (x.starred ? ' ★' : '') + '</span><p>' + v36a3Esc(x.preview) + '</p>' +
              (x.label ? '<em>' + v36a3Esc(x.label) + '</em>' : '') + '</article>';
          }).join('') || '<div class="v36a3-empty">' + v36a3T('v36a3_no_mail') + '</div>') + '</div></section>' +
        '<article class="v36a3-read">' + (selected ? v36a3ReadHtml(selected) : '<div class="v36a3-empty">' + v36a3T('v36a3_no_mail') + '</div>') + '</article>' +
      '</div>' + (m.composing ? v36a3ComposeHtml() : '');

    var search = body.querySelector('#v36a3Search');
    if (search) search.oninput = function () {
      m.query = search.value; v36a3Save();
      var win = body.closest('.app-window');
      AppWindows._renderContent(win, 'mailhub', {});
      var next = win.querySelector('#v36a3Search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
    };
  }
  function v36a3ReadHtml(x) {
    return '<div class="v36a3-read-head"><div><h3>' + v36a3Esc(x.subject) + '</h3><p>' + v36a3Esc(x.from) + ' &lt;' + v36a3Esc(x.email) + '&gt;</p><small>' + v36a3Time(x.time) + '</small></div>' +
      '<div class="v36a3-read-ops">' +
        '<button data-act="star" data-id="' + x.id + '">' + (x.starred ? '★' : '☆') + '</button>' +
        '<button data-act="read" data-id="' + x.id + '">' + v36a3T(x.read ? 'v36a3_unread' : 'v36a3_read') + '</button>' +
        '<button data-act="reply" data-id="' + x.id + '">' + v36a3T('v36a3_reply') + '</button>' +
        '<button data-act="forward" data-id="' + x.id + '">' + v36a3T('v36a3_forward') + '</button>' +
        '<button data-act="delete" data-id="' + x.id + '">' + v36a3T('v36a3_delete') + '</button>' +
      '</div></div>' +
      '<div class="v36a3-body">' + v36a3Esc(x.body).replace(/\n/g, '<br>') + '</div>' +
      (x.attachments.length ? '<div class="v36a3-att"><b>' + v36a3T('v36a3_attach') + '</b>' + x.attachments.map(function (a) { return '<span>📎 ' + v36a3Esc(a) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="v36a3-quick"><input id="v36a3Quick" placeholder="' + v36a3T('v36a3_quick') + '"><button data-act="quick" data-id="' + x.id + '">' + v36a3T('v36a3_send') + '</button></div>' +
      '<div class="v36a3-sig">' + v36a3Esc(V36A3.s.signature) + '</div>';
  }
  function v36a3ComposeHtml() {
    var d = V36A3.s.mail.draft;
    return '<div class="v36a3-composer"><div class="v36a3-composer-head"><b>' + v36a3T('v36a3_compose') + '</b><button data-compose="close">×</button></div>' +
      '<label>' + v36a3T('v36a3_to') + '<input id="v36a3To" value="' + v36a3Esc(d.to) + '"></label>' +
      '<label>' + v36a3T('v36a3_subject') + '<input id="v36a3Subject" value="' + v36a3Esc(d.subject) + '"></label>' +
      '<textarea id="v36a3Body" placeholder="' + v36a3T('v36a3_body') + '">' + v36a3Esc(d.body) + '</textarea>' +
      (d.attachments.length ? '<div class="v36a3-catt">' + d.attachments.map(function (a, i) { return '<span>📎 ' + v36a3Esc(a) + '<button data-compose="delatt" data-i="' + i + '">×</button></span>'; }).join('') + '</div>' : '') +
      '<div class="v36a3-cfoot"><button data-compose="attach">＋ ' + v36a3T('v36a3_attach') + '</button><span></span>' +
      '<button data-compose="draft">' + v36a3T('v36a3_draft') + '</button><button data-compose="discard">' + v36a3T('v36a3_delete') + '</button>' +
      '<button class="primary" data-compose="send">' + v36a3T('v36a3_send') + '</button></div></div>';
  }
  function v36a3SyncDraft(body) {
    var d = V36A3.s.mail.draft;
    var to = body.querySelector('#v36a3To'), sub = body.querySelector('#v36a3Subject'), txt = body.querySelector('#v36a3Body');
    if (to) d.to = to.value;
    if (sub) d.subject = sub.value;
    if (txt) d.body = txt.value;
    v36a3Save();
  }
  function v36a3Send(body) {
    v36a3SyncDraft(body);
    var d = V36A3.s.mail.draft;
    if (!d.to.trim()) return;
    V36A3.s.mail.messages.unshift({
      id: v36a3Uid('m-'), folder: 'sent', from: 'me@winexplore.test', email: 'me@winexplore.test', to: d.to,
      subject: d.subject || '(no subject)', preview: d.body.slice(0, 60), body: d.body + '\n\n' + V36A3.s.signature,
      time: Date.now(), read: true, starred: false, label: '', attachments: d.attachments.slice()
    });
    V36A3.s.mail.draft = { to: '', subject: '', body: '', attachments: [] };
    V36A3.s.mail.composing = false; V36A3.s.mail.folder = 'sent';
    v36a3Save(); v36a3Notify('mail', 'v36a3_sent', 'v36a3_sent_d');
    AppWindows._renderContent(body.closest('.app-window'), 'mailhub', {});
  }

  /* ---------------- Notification Center 2.0 ---------------- */
  function v36a3RenderNotify(body, tab) {
    if (!body) return;
    tab = tab || v36a3RenderNotify.tab || 'all';
    v36a3RenderNotify.tab = tab;
    body.className = 'v29-app v36a3-notify';
    var unread = v36a3Unread();
    body.innerHTML =
      '<div class="v29-head"><div><h2>' + v36a3T('app_notifyhub') + '</h2><p>' + v36a3T('v36a3_nc_sub') + '</p></div><span class="v36a3-chip">' + unread + '</span></div>' +
      '<div class="v36a3-tabs">' +
        ['all', 'unread', 'settings'].map(function (x) { return '<button data-tab="' + x + '" class="' + (tab === x ? 'on' : '') + '">' + v36a3T('v36a3_nc_' + x) + '</button>'; }).join('') +
        '<button data-tab="test">' + v36a3T('v36a3_test') + '</button>' +
      '</div>' +
      '<div class="v36a3-nc-body">' + (tab === 'settings' ? v36a3NotifySettings() : v36a3NotifyList(tab)) + '</div>';
  }
  function v36a3NotifyList(tab) {
    var list = V36A3.s.notices.filter(function (n) {
      if (n.snoozed) return false;
      return tab === 'all' || !n.read;
    });
    if (!list.length) return '<div class="v36a3-empty">' + v36a3T('v36a3_no_notice') + '</div>';
    var groups = {};
    list.forEach(function (n) { (groups[n.app] = groups[n.app] || []).push(n); });
    return Object.keys(groups).map(function (a) {
      return '<div class="v36a3-group"><b>' + v36a3T('v36a3_app_' + a) + ' · ' + groups[a].length + '</b>' +
        groups[a].map(function (n) {
          return '<article class="v36a3-note' + (n.read ? '' : ' unread') + '"><div><b>' + v36a3T(n.title) + '</b><time>' + v36a3Time(n.time) + '</time></div>' +
            '<p>' + v36a3T(n.text) + '</p><div class="v36a3-note-ops">' +
            '<button data-note="read" data-id="' + n.id + '">' + v36a3T(n.read ? 'v36a3_read' : 'v36a3_mark_read') + '</button>' +
            '<button data-note="snooze" data-id="' + n.id + '">' + v36a3T('v36a3_snooze') + '</button>' +
            (a === 'mail' ? '<button data-note="view" data-id="' + n.id + '">' + v36a3T('v36a3_view') + '</button>' : '') +
            '<button data-note="delete" data-id="' + n.id + '">' + v36a3T('v36a3_delete') + '</button></div></article>';
        }).join('') + '</div>';
    }).join('');
  }
  function v36a3NotifySettings() {
    return '<label class="v36a3-set"><span><b>' + v36a3T('v36a3_dnd') + '</b></span><input type="checkbox" data-app="dnd" ' + (V36A3.s.dnd ? 'checked' : '') + '></label>' +
      ['mail', 'system', 'security'].map(function (a) {
        return '<label class="v36a3-set"><span><b>' + v36a3T('v36a3_app_' + a) + '</b></span><input type="checkbox" data-app="' + a + '" ' + (V36A3.s.notifyApps[a] ? 'checked' : '') + '></label>';
      }).join('') +
      '<label class="v36a3-set"><span><b>' + v36a3T('v36a3_sig') + '</b></span><input id="v36a3Sig" value="' + v36a3Esc(V36A3.s.signature) + '"></label>' +
      '<div class="v36a3-note-ops"><button data-note="markall">' + v36a3T('v36a3_mark_all') + '</button><button data-note="clear">' + v36a3T('v36a3_clear') + '</button></div>' +
      '<div class="v36a3-history">' + v36a3T('v36a3_history') + ': ' + V36A3.s.notices.length + '</div>';
  }

  /* ---------------- 注册 ---------------- */
  var v36a3RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'mailhub') return v36a3RenderMail(win.querySelector('.win-body'));
    if (type === 'notifyhub') return v36a3RenderNotify(win.querySelector('.win-body'), opts && opts.tab);
    return v36a3RenderOld.call(this, win, type, opts);
  };
  var v36a3TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'mailhub') return _t('app_mailhub');
    if (type === 'notifyhub') return _t('app_notifyhub');
    return v36a3TitleOld.call(this, type);
  };
  var v36a3IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (typeof V34B3 !== 'undefined' && V34B3.icons[type]) return V34B3.icons[type];
    return v36a3IconOld.call(this, type);
  };
  if (typeof V34B3 !== 'undefined') {
    V34B3.icons.mailhub = '<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="15" rx="2.5" fill="#0f6cbd"/><path d="M4 6.5l8 6 8-6" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M15 17h4" stroke="#7ee2b8" stroke-width="1.6"/></svg>';
    V34B3.icons.notifyhub = '<svg viewBox="0 0 24 24"><path d="M6 17h12l-1.5-2V10a4.5 4.5 0 0 0-9 0v5L6 17Z" fill="#0f9d58"/><circle cx="12" cy="19.5" r="1.6" fill="#0f9d58"/><path d="M9 7.5a3 3 0 0 1 6 0" fill="none" stroke="#fff" stroke-width="1.2"/></svg>';
  }
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(V36A3.types);
  if (typeof V231_CATS !== 'undefined') { V231_CATS.mailhub = 'productivity'; V231_CATS.notifyhub = 'system'; }

  /* ---------------- 设置页 ---------------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(3, 0, ['mailnotify', 'set_mailnotify', '<svg viewBox="0 0 16 16"><path d="M3 5h10v6H3z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M3 5l5 4 5-4" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>']);
  }
  var v36a3BuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'mailnotify' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.mail = function () { AppWindows.open('mailhub'); };
      h.notify = function () { AppWindows.open('notifyhub'); };
      h.signature = function () {};
      return [v34b2Group(_t('set_mailnotify'), [
        v34b2Link('mail', _t('app_mailhub'), _t('v36a3_link_mail_d')),
        v34b2Link('notify', _t('app_notifyhub'), _t('v36a3_link_notify_d')),
        '<div class="v34b2-card v34b2-row" data-search="signature"><div class="v34b2-row-text"><b>' + v36a3T('v36a3_sig') + '</b><span>' + v36a3Esc(V36A3.s.signature) + '</span></div></div>'
      ])];
    }
    return v36a3BuildOld.call(this, body, page);
  };

  /* ---------------- 诊断 ---------------- */
  var v36a3ChecksOld = v34bChecks;
  v34bChecks = function () {
    return v36a3ChecksOld().concat([
      ['v36a3_c_mail', typeof v36a3RenderMail === 'function'],
      ['v36a3_c_notify', typeof v36a3RenderNotify === 'function']
    ]);
  };

  /* ---------------- 命令面板 ---------------- */
  var v36a3CmdsOld = v27Commands;
  v27Commands = function () {
    return v36a3CmdsOld().concat([
      { id: 'app:mailhub', group: 'apps', label: _t('app_mailhub'), mark: '✉' },
      { id: 'app:notifyhub', group: 'apps', label: _t('app_notifyhub'), mark: '♢' }
    ]);
  };

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', function (e) {
    var win = e.target.closest('.app-window'); if (!win) return;
    if (win.dataset.type === 'mailhub') {
      var b = e.target.closest('[data-folder], [data-filter], [data-id], [data-a3], [data-compose], [data-act]');
      if (!b) return;
      var m = V36A3.s.mail;
      if (b.dataset.folder) { m.folder = b.dataset.folder; m.filter = 'all'; v36a3Save(); v36a3RenderMail(win.querySelector('.win-body')); return; }
      if (b.dataset.filter) { m.filter = b.dataset.filter; v36a3Save(); v36a3RenderMail(win.querySelector('.win-body')); return; }
      if (b.dataset.a3 === 'compose') { m.composing = true; v36a3Save(); v36a3RenderMail(win.querySelector('.win-body')); var to = win.querySelector('#v36a3To'); if (to) to.focus(); return; }
      if (b.dataset.compose) {
        var a = b.dataset.compose;
        if (a === 'close' || a === 'draft') { v36a3SyncDraft(win.querySelector('.win-body')); m.composing = false; v36a3Save(); v36a3RenderMail(win.querySelector('.win-body')); }
        else if (a === 'send') v36a3Send(win.querySelector('.win-body'));
        else if (a === 'discard') { m.draft = { to: '', subject: '', body: '', attachments: [] }; m.composing = false; v36a3Save(); v36a3RenderMail(win.querySelector('.win-body')); }
        else if (a === 'attach') { m.draft.attachments.push('attachment-' + m.draft.attachments.length + '.txt'); v36a3Save(); v36a3RenderMail(win.querySelector('.win-body')); }
        else if (a === 'delatt') { m.draft.attachments.splice(Number(b.dataset.i), 1); v36a3Save(); v36a3RenderMail(win.querySelector('.win-body')); }
        return;
      }
      var msg = m.messages.filter(function (x) { return x.id === b.dataset.id; })[0];
      if (!msg) return;
      var act = b.dataset.act;
      if (!act) { m.selected = msg.id; if (!msg.read) msg.read = true; v36a3Save(); v36a3RenderMail(win.querySelector('.win-body')); return; }
      if (act === 'star') msg.starred = !msg.starred;
      else if (act === 'read') msg.read = !msg.read;
      else if (act === 'delete') msg.folder = 'trash';
      else if (act === 'reply' || act === 'forward') {
        m.draft = { to: act === 'reply' ? msg.email : '', subject: (act === 'reply' ? 'Re: ' : 'Fwd: ') + msg.subject, body: '\n\n--- ' + msg.from + ' ---\n' + msg.body, attachments: [] };
        m.composing = true; v36a3Save(); v36a3RenderMail(win.querySelector('.win-body')); return;
      } else if (act === 'quick') {
        var q = win.querySelector('#v36a3Quick');
        if (q && q.value.trim()) {
          m.messages.unshift({ id: v36a3Uid('m-'), folder: 'sent', from: 'me@winexplore.test', email: 'me@winexplore.test', to: msg.email, subject: 'Re: ' + msg.subject, preview: q.value.slice(0, 60), body: q.value + '\n\n' + V36A3.s.signature, time: Date.now(), read: true, starred: false, label: '', attachments: [] });
          v36a3Save(); v36a3RenderMail(win.querySelector('.win-body'));
        }
        return;
      }
      v36a3Save(); v36a3RenderMail(win.querySelector('.win-body'));
    }

    if (win.dataset.type === 'notifyhub') {
      var n = e.target.closest('[data-tab], [data-note]');
      if (!n) return;
      if (n.dataset.tab) {
        if (n.dataset.tab === 'test') { v36a3Notify('system', 'v36a3_test', 'v36a3_test_d'); v36a3RenderNotify(win.querySelector('.win-body'), v36a3RenderNotify.tab || 'all'); }
        else v36a3RenderNotify(win.querySelector('.win-body'), n.dataset.tab);
        return;
      }
      var id = n.dataset.id;
      var item = V36A3.s.notices.filter(function (x) { return x.id === id; })[0];
      if (n.dataset.note === 'read' && item) item.read = true;
      else if (n.dataset.note === 'snooze' && item) item.snoozed = true;
      else if (n.dataset.note === 'delete') V36A3.s.notices = V36A3.s.notices.filter(function (x) { return x.id !== id; });
      else if (n.dataset.note === 'view') AppWindows.open('mailhub');
      else if (n.dataset.note === 'markall') V36A3.s.notices.forEach(function (x) { x.read = true; });
      else if (n.dataset.note === 'clear') V36A3.s.notices = [];
      else return;
      v36a3Save(); v36a3RenderNotify(win.querySelector('.win-body'), v36a3RenderNotify.tab || 'all');
    }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t.dataset || !t.dataset.app) return;
    if (t.dataset.app === 'dnd') V36A3.s.dnd = t.checked;
    else V36A3.s.notifyApps[t.dataset.app] = t.checked;
    v36a3Save();
  });
  document.addEventListener('change', function (e) {
    if (e.target.id !== 'v36a3Sig') return;
    V36A3.s.signature = e.target.value; v36a3Save();
  });
  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V36A3.types.indexOf(win.dataset.type) >= 0) AppWindows._renderContent(win, win.dataset.type, {});
    });
  });

/* ============================================================
     36.0 Alpha 4 — 16 DAYS ANNIVERSARY
     ============================================================ */
  var V36A4 = {
    version: '36.0.0-alpha.4+1',
    build: '1',
    types: ['anniversary'],
    key: 'win11_v36a4_state'
  };
  function v36a4Default() {
    return { anniversaryOn: true, confettiOn: true, visited: false, tab: 'overview' };
  }
  V36A4.s = v36a4Default();
  try {
    var _v36a4 = JSON.parse(localStorage.getItem(V36A4.key) || '{}');
    if (_v36a4 && typeof _v36a4 === 'object') {
      ['anniversaryOn', 'confettiOn', 'visited', 'tab'].forEach(function (k) {
        if (typeof _v36a4[k] !== 'undefined') V36A4.s[k] = _v36a4[k];
      });
    }
  } catch (e) {}
  function v36a4Save() { try { localStorage.setItem(V36A4.key, JSON.stringify(V36A4.s)); } catch (e) {} }
  function v36a4Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v36a4T(k, vars) {
    var v = _t(k);
    if (vars) Object.keys(vars).forEach(function (x) { v = v.replace(new RegExp('\\{' + x + '\\}', 'g'), vars[x]); });
    return v36a4Esc(v);
  }
  function v36a4ApplyTheme() {
    document.body.classList.toggle('v36a4-anniversary', !!V36A4.s.anniversaryOn);
  }
  v36a4ApplyTheme();

  var V36A4_MILESTONES = [
    ['v36a4_m1', 'v36a4_m1_d'], ['v36a4_m2', 'v36a4_m2_d'], ['v36a4_m3', 'v36a4_m3_d'],
    ['v36a4_m4', 'v36a4_m4_d'], ['v36a4_m5', 'v36a4_m5_d'], ['v36a4_m6', 'v36a4_m6_d']
  ];
  var V36A4_BADGES = [
    ['16', 'v36a4_b1'], ['36', 'v36a4_b2'], ['11', 'v36a4_b3'], ['∞', 'v36a4_b4']
  ];

  function v36a4Render(body) {
    if (!body) return;
    var tab = V36A4.s.tab || 'overview';
    body.className = 'v29-app v36a4-app';
    var head =
      '<div class="v36a4-hero"><div class="v36a4-hero-top"><span class="v36a4-kicker">' + v36a4T('v36a4_kicker') + '</span><span class="v36a4-chip">α4</span></div>' +
      '<h2>16 <span>' + v36a4T('v36a4_days') + '</span></h2><p>' + v36a4T('v36a4_hero_sub') + '</p>' +
      '<div class="v36a4-stats">' +
        '<div><b>16</b><span>' + v36a4T('v36a4_days') + '</span></div>' +
        '<div><b>36</b><span>' + v36a4T('v36a4_versions') + '</span></div>' +
        '<div><b>11</b><span>' + v36a4T('v36a4_langs') + '</span></div>' +
        '<div><b>∞</b><span>' + v36a4T('v36a4_ideas') + '</span></div>' +
      '</div></div>' +
      '<div class="v36a4-tabs">' + ['overview', 'timeline', 'badges', 'share'].map(function (x) {
        return '<button data-tab="' + x + '" class="' + (tab === x ? 'on' : '') + '">' + v36a4T('v36a4_tab_' + x) + '</button>';
      }).join('') + '</div>';

    var content = '';
    if (tab === 'overview') {
      content = '<div class="v36a4-cards">' +
        '<div class="v36a4-card"><b>' + v36a4T('v36a4_hl1') + '</b><p>' + v36a4T('v36a4_hl1_d') + '</p></div>' +
        '<div class="v36a4-card"><b>' + v36a4T('v36a4_hl2') + '</b><p>' + v36a4T('v36a4_hl2_d') + '</p></div>' +
        '<div class="v36a4-card"><b>' + v36a4T('v36a4_hl3') + '</b><p>' + v36a4T('v36a4_hl3_d') + '</p></div>' +
        '<div class="v36a4-card"><b>' + v36a4T('v36a4_hl4') + '</b><p>' + v36a4T('v36a4_hl4_d') + '</p></div>' +
        '</div>';
    } else if (tab === 'timeline') {
      content = '<div class="v36a4-timeline">' + V36A4_MILESTONES.map(function (m, i) {
        return '<div class="v36a4-mile"><span>' + ('0' + (i + 1)).slice(-2) + '</span><div><b>' + v36a4T(m[0]) + '</b><p>' + v36a4T(m[1]) + '</p></div></div>';
      }).join('') + '</div>';
    } else if (tab === 'badges') {
      content = '<div class="v36a4-badges">' + V36A4_BADGES.map(function (b) {
        return '<div class="v36a4-badge"><span>' + b[0] + '</span><b>' + v36a4T(b[1]) + '</b></div>';
      }).join('') + '</div>';
    } else {
      content = '<div class="v36a4-share"><p>' + v36a4T('v36a4_share_d') + '</p><pre id="v36a4ShareText">' + v36a4Esc(v36a4T('v36a4_share_text')) + '</pre>' +
        '<div class="v36a4-share-ops"><button data-a4="copy">' + v36a4T('v36a4_copy') + '</button>' +
        '<button data-a4="confetti">' + v36a4T('v36a4_confetti') + '</button></div></div>';
    }
    body.innerHTML = head + content;

    body.querySelectorAll('[data-tab]').forEach(function (b) {
      b.onclick = function () { V36A4.s.tab = b.dataset.tab; V36A4.s.visited = true; v36a4Save(); v36a4Render(body); };
    });
    var copy = body.querySelector('[data-a4="copy"]');
    if (copy) copy.onclick = function () {
      var text = body.querySelector('#v36a4ShareText').textContent;
      try { navigator.clipboard.writeText(text); } catch (e) {}
      toast(v36a4T('v36a4_copied'));
    };
    var conf = body.querySelector('[data-a4="confetti"]');
    if (conf) conf.onclick = function () { v36a4Confetti(); };
  }

  function v36a4Confetti() {
    var host = document.getElementById('s-desktop') || document.body;
    var colors = ['#0067c0', '#8b5cf6', '#0f9d58', '#f0a500', '#e3008c'];
    for (var i = 0; i < 40; i++) {
      var p = document.createElement('i');
      p.className = 'v36a4-confetti';
      p.style.left = Math.random() * 100 + '%';
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = (Math.random() * .6) + 's';
      host.appendChild(p);
      (function (node) { setTimeout(function () { node.remove(); }, 2600); })(p);
    }
  }

  /* ---------- 应用注册 ---------- */
  var v36a4RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'anniversary') return v36a4Render(win.querySelector('.win-body'));
    return v36a4RenderOld.call(this, win, type, opts);
  };
  var v36a4TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'anniversary') return _t('app_anniversary');
    return v36a4TitleOld.call(this, type);
  };
  var v36a4IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'anniversary') {
      return '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2" fill="#8b5cf6"/><path d="M3 11h18" stroke="#fff" stroke-width="1.2"/><path d="M12 7V4M9 4h6" stroke="#f0a500" stroke-width="1.8"/></svg>';
    }
    return v36a4IconOld.call(this, type);
  };
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(V36A4.types);
  if (typeof V231_CATS !== 'undefined') V231_CATS.anniversary = 'system';

  /* ---------- 设置页 ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['celebration', 'set_celebration', '<svg viewBox="0 0 16 16"><rect x="2.5" y="6" width="11" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M8 6V3M5.5 3h5" stroke="currentColor" stroke-width="1.2"/></svg>']);
  }
  var v36a4BuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'celebration' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.anniversary = function () { AppWindows.open('anniversary'); };
      h.theme = function (v) { V36A4.s.anniversaryOn = v; v36a4Save(); v36a4ApplyTheme(); };
      h.confetti = function (v) { V36A4.s.confettiOn = v; v36a4Save(); };
      return [v34b2Group(_t('set_celebration'), [
        v34b2Switch('theme', _t('v36a4_set_theme'), _t('v36a4_set_theme_d'), V36A4.s.anniversaryOn),
        v34b2Switch('confetti', _t('v36a4_set_confetti'), _t('v36a4_set_confetti_d'), V36A4.s.confettiOn),
        v34b2Link('anniversary', _t('app_anniversary'), _t('v36a4_link_d'))
      ])];
    }
    return v36a4BuildOld.call(this, body, page);
  };

  /* ---------- 诊断 ---------- */
  var v36a4ChecksOld = v34bChecks;
  v34bChecks = function () {
    return v36a4ChecksOld().concat([['v36a4_c', typeof v36a4Render === 'function']]);
  };

  /* ---------- 命令面板 ---------- */
  var v36a4CmdsOld = v27Commands;
  v27Commands = function () {
    return v36a4CmdsOld().concat([
      { id: 'app:anniversary', group: 'apps', label: _t('app_anniversary'), mark: '🎂' }
    ]);
  };

  /* ---------- 启动横幅与首启彩纸 ---------- */
  function v36a4InjectBanner() {
    var start = document.getElementById('startMenu');
    if (!start || start.querySelector('.v36a4-banner')) return;
    var banner = document.createElement('div');
    banner.className = 'v36a4-banner';
    banner.innerHTML = '<b>16 DAYS ANNIVERSARY</b><span>' + v36a4T('v36a4_banner_sub') + '</span>';
    banner.setAttribute('data-open', 'anniversary');
    start.insertBefore(banner, start.querySelector('.start-section'));
  }
  function v36a4Boot() {
    v36a4InjectBanner();
    if (!V36A4.s.visited && V36A4.s.confettiOn) {
      V36A4.s.visited = true; v36a4Save();
      setTimeout(v36a4Confetti, 700);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', v36a4Boot);
  else v36a4Boot();
  document.addEventListener('langchange', function () { v36a4InjectBanner(); });

/* ============================================================
     36.0 Alpha 5 — WinUI rewrite + Icon Pack 2.0
     ============================================================ */
  var V36A5 = {
    version: '36.0.0-alpha.5+1',
    build: '1',
    types: ['winui', 'icongallery'],
    key: 'win11_v36a5_state',
    icons: {}
  };
  function v36a5Default() {
    return { winuiOn: true, iconPackOn: true, icons: 'all', tab: 'controls', preview: 42 };
  }
  V36A5.s = v36a5Default();
  try {
    var _v36a5 = JSON.parse(localStorage.getItem(V36A5.key) || '{}');
    if (_v36a5 && typeof _v36a5 === 'object') {
      ['winuiOn', 'iconPackOn', 'icons', 'tab', 'preview'].forEach(function (k) {
        if (typeof _v36a5[k] !== 'undefined') V36A5.s[k] = _v36a5[k];
      });
    }
  } catch (e) {}
  function v36a5Save() { try { localStorage.setItem(V36A5.key, JSON.stringify(V36A5.s)); } catch (e) {} }
  function v36a5Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v36a5T(k) { return _t(k) || k; }

  /* ---------- Icon Pack 2.0 ---------- */
  function v36a5Svg(color, glyph) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.4" fill="' + color + '"/>' +
      '<path d="M2.2 7.6h19.6v9.8H2.2z" fill="rgba(255,255,255,.10)"/>' +
      '<text x="12" y="16.2" text-anchor="middle" font-family="Segoe UI Symbol, Segoe UI" font-size="11.5" font-weight="700" fill="#fff">' + v36a5Esc(glyph) + '</text></svg>';
  }
  var V36A5_ICONS = {
    explorer: ['#f0a500', '▤'], edge: ['#0f6cbd', '◎'], settings: ['#0067c0', '⚙'],
    mail: ['#0f6cbd', '✉'], store: ['#8b5cf6', '▦'], photos: ['#0f9d58', '◇'],
    calc: ['#5c2d91', '＝'], notepad: ['#5c2d91', '▤'], paint: ['#e3008c', '✎'],
    clock: ['#2b6cb0', '◷'], cmd: ['#20242b', '>_'], player: ['#c4312b', '▶'],
    camera: ['#44546a', '◎'], weather: ['#0f6cbd', '☀'], printers: ['#5a6779', '▣'],
    bluetooth: ['#0067c0', 'ᛒ'], scheduler: ['#0f9d58', '◴'], eventviewer: ['#44546a', '≡'],
    sandbox: ['#8b5cf6', '◇'], devmgr: ['#0f9d58', '⌘'], diskmgmt: ['#2f6fbf', '▤'],
    regedit: ['#c2410c', '▧'], wt: ['#20242b', '>_'], services: ['#5a6779', '⚙'],
    taskmgr: ['#0067c0', '▥'], calendar: ['#c4312b', '▦'], todo: ['#0f9d58', '✓'],
    personalize: ['#8b5cf6', '❖'], update: ['#0f6cbd', '↻'], sticky: ['#f0a500', '▧'],
    focus: ['#c2410c', '◷'], power: ['#c4312b', '⏻'], restore: ['#5a6779', '↶'],
    phone: ['#0f9d58', '▯'], snip: ['#e3008c', '✂'], security: ['#0f9d58', '◈'],
    onedrive: ['#0067c0', '☁'], maps: ['#0f9d58', '⌖'], recorder: ['#c4312b', '●'],
    assistant: ['#8b5cf6', '✦'], clipboard: ['#0f6cbd', '▣'], notifications: ['#0f9d58', '♢'],
    stickies: ['#f0a500', '▧'], workspaces: ['#0067c0', '▦'], snaplab: ['#0067c0', '⊞'],
    windowgroups: ['#8b5cf6', '▥'], mailhub: ['#0f6cbd', '✉'], notifyhub: ['#0f9d58', '♢'],
    anniversary: ['#e3008c', '★'], winui: ['#0067c0', 'W'], icongallery: ['#8b5cf6', '◆']
  };
  Object.keys(V36A5_ICONS).forEach(function (k) {
    V36A5.icons[k] = v36a5Svg(V36A5_ICONS[k][0], V36A5_ICONS[k][1]);
  });

  function v36a5ApplyIcons() {
    var body = document.body;
    body.classList.toggle('v36a5-winui', !!V36A5.s.winuiOn);
    body.classList.toggle('v36a5-icons', !!V36A5.s.iconPackOn);
  }
  v36a5ApplyIcons();

  function v36a5PatchStatic(root) {
    if (!V36A5.s.iconPackOn) return;
    root = root || document;
    var nodes = root.querySelectorAll ? root.querySelectorAll('[data-open],[data-app]') : [];
    Array.prototype.forEach.call(nodes, function (el) {
      var type = el.dataset.open || el.dataset.app;
      if (!type || !V36A5.icons[type]) return;
      var host = el.querySelector('.win-icon') || el.querySelector('span.i14') || el.firstElementChild;
      if (host && host.tagName !== 'SPAN' && !host.querySelector) return;
      if (host && host.innerHTML !== undefined) host.innerHTML = V36A5.icons[type];
    });
  }

  /* ---------- WinUI Showcase ---------- */
  function v36a5RenderWinUI(body) {
    if (!body) return;
    var tab = V36A5.s.tab || 'controls';
    body.className = 'v29-app v36a5-app';
    body.innerHTML =
      '<div class="v29-head"><div><h2>' + v36a5Esc(v36a5T('app_winui')) + '</h2><p>' + v36a5Esc(v36a5T('v36a5_winui_sub')) + '</p></div><span class="v36a5-chip">WinUI 2.0</span></div>' +
      '<div class="v36a5-tabs">' + ['controls', 'materials', 'typography'].map(function (x) {
        return '<button data-tab="' + x + '" class="' + (tab === x ? 'on' : '') + '">' + v36a5Esc(v36a5T('v36a5_tab_' + x)) + '</button>';
      }).join('') + '</div>' +
      '<div class="v36a5-content">' + (tab === 'controls' ? v36a5ControlsHtml() : tab === 'materials' ? v36a5MaterialsHtml() : v36a5TypeHtml()) + '</div>';
    body.querySelectorAll('[data-tab]').forEach(function (b) {
      b.onclick = function () { V36A5.s.tab = b.dataset.tab; v36a5Save(); v36a5RenderWinUI(body); };
    });
    body.querySelectorAll('[data-demo]').forEach(function (b) {
      b.onclick = function () { toast(v36a5T('v36a5_demo') + ': ' + b.dataset.demo); };
    });
  }
  function v36a5ControlsHtml() {
    return '<div class="v36a5-card"><b>' + v36a5T('v36a5_buttons') + '</b>' +
      '<div class="v36a5-row"><button class="v36a5-btn primary" data-demo="primary">' + v36a5T('v36a5_primary') + '</button>' +
      '<button class="v36a5-btn" data-demo="secondary">' + v36a5T('v36a5_secondary') + '</button>' +
      '<button class="v36a5-btn subtle" data-demo="subtle">' + v36a5T('v36a5_subtle') + '</button></div></div>' +
      '<div class="v36a5-card"><b>' + v36a5T('v36a5_inputs') + '</b><div class="v36a5-row"><input placeholder="' + v36a5Esc(v36a5T('v36a5_input_ph')) + '"><select><option>Option 1</option><option>Option 2</option></select></div>' +
      '<label class="v36a5-switch"><span>' + v36a5T('v36a5_switch') + '</span><input type="checkbox" checked></label></div>' +
      '<div class="v36a5-card"><b>' + v36a5T('v36a5_progress') + '</b><div class="v36a5-progress"><i style="width:68%"></i></div><div class="v36a5-progress"><i style="width:34%"></i></div></div>' +
      '<div class="v36a5-card info"><b>' + v36a5T('v36a5_infobar') + '</b><p>' + v36a5T('v36a5_infobar_d') + '</p></div>';
  }
  function v36a5MaterialsHtml() {
    return '<div class="v36a5-materials">' +
      '<div class="v36a5-mat mica"><b>Mica</b><span>' + v36a5T('v36a5_mica_d') + '</span></div>' +
      '<div class="v36a5-mat acrylic"><b>Acrylic</b><span>' + v36a5T('v36a5_acrylic_d') + '</span></div>' +
      '<div class="v36a5-mat card"><b>Card</b><span>' + v36a5T('v36a5_card_d') + '</span></div>' +
      '</div>';
  }
  function v36a5TypeHtml() {
    return '<div class="v36a5-type"><h1>Segoe UI Variable Display</h1><h2>W weight 600 · 20px</h2><p>Segoe UI Variable Text · 13px · regular body copy for readable long-form information.</p><code>Segoe UI Variable / 11px / caption</code></div>';
  }

  /* ---------- Icon Gallery ---------- */
  function v36a5RenderGallery(body) {
    if (!body) return;
    var q = V36A5.s.icons === 'all' ? '' : V36A5.s.icons;
    body.className = 'v29-app v36a5-gallery';
    var list = Object.keys(V36A5.icons).filter(function (k) {
      return !q || q === 'all' || k.indexOf(q) >= 0;
    });
    body.innerHTML =
      '<div class="v29-head"><div><h2>' + v36a5Esc(v36a5T('app_icongallery')) + '</h2><p>' + v36a5Esc(v36a5T('v36a5_gallery_sub')) + '</p></div><span class="v36a5-chip">' + list.length + '</span></div>' +
      '<div class="v36a5-gallery-tools"><input id="v36a5IconSearch" placeholder="' + v36a5Esc(v36a5T('v36a5_icon_search')) + '" value="' + v36a5Esc(V36A5.s.icons === 'all' ? '' : V36A5.s.icons) + '">' +
      '<label>' + v36a5T('v36a5_size') + '<input id="v36a5Size" type="range" min="24" max="72" value="' + V36A5.s.preview + '"></label></div>' +
      '<div class="v36a5-icon-grid">' + list.map(function (k) {
        return '<button class="v36a5-icon-item" data-copy="' + k + '"><span style="width:' + V36A5.s.preview + 'px;height:' + V36A5.s.preview + 'px">' + V36A5.icons[k] + '</span><b>' + v36a5Esc(k) + '</b></button>';
      }).join('') + '</div>';
    var search = body.querySelector('#v36a5IconSearch');
    if (search) search.oninput = function () { V36A5.s.icons = search.value.trim() || 'all'; v36a5Save(); v36a5RenderGallery(body); var n = body.querySelector('#v36a5IconSearch'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
    var size = body.querySelector('#v36a5Size');
    if (size) size.oninput = function () { V36A5.s.preview = Number(size.value); v36a5Save(); v36a5RenderGallery(body); };
    body.querySelectorAll('[data-copy]').forEach(function (b) {
      b.onclick = function () {
        try { navigator.clipboard.writeText(V36A5.icons[b.dataset.copy]); } catch (e) {}
        toast(v36a5T('v36a5_copied') + ': ' + b.dataset.copy);
      };
    });
  }

  /* ---------- 应用接入 ---------- */
  var v36a5RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'winui') return v36a5RenderWinUI(win.querySelector('.win-body'));
    if (type === 'icongallery') return v36a5RenderGallery(win.querySelector('.win-body'));
    return v36a5RenderOld.call(this, win, type, opts);
  };
  var v36a5TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'winui') return v36a5T('app_winui');
    if (type === 'icongallery') return v36a5T('app_icongallery');
    return v36a5TitleOld.call(this, type);
  };
  var v36a5IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (V36A5.s.iconPackOn && V36A5.icons[type]) return V36A5.icons[type];
    return v36a5IconOld.call(this, type);
  };
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(V36A5.types);
  if (typeof V231_CATS !== 'undefined') { V231_CATS.winui = 'system'; V231_CATS.icongallery = 'creative'; }

  /* ---------- 设置页 ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['winui', 'set_winui', '<svg viewBox="0 0 16 16"><rect x="2" y="2" width="12" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M2 6h12M6 6v8" stroke="currentColor" stroke-width="1.2"/></svg>']);
  }
  var v36a5BuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'winui' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.winui = function (v) { V36A5.s.winuiOn = v; v36a5Save(); v36a5ApplyIcons(); };
      h.icons = function (v) { V36A5.s.iconPackOn = v; v36a5Save(); v36a5ApplyIcons(); };
      h.showcase = function () { AppWindows.open('winui'); };
      h.gallery = function () { AppWindows.open('icongallery'); };
      return [v34b2Group(_t('set_winui'), [
        v34b2Switch('winui', _t('v36a5_set_winui'), _t('v36a5_set_winui_d'), V36A5.s.winuiOn),
        v34b2Switch('icons', _t('v36a5_set_icons'), _t('v36a5_set_icons_d'), V36A5.s.iconPackOn),
        v34b2Link('showcase', _t('app_winui'), _t('v36a5_link_showcase_d')),
        v34b2Link('gallery', _t('app_icongallery'), _t('v36a5_link_gallery_d'))
      ])];
    }
    return v36a5BuildOld.call(this, body, page);
  };

  /* ---------- 诊断与命令面板 ---------- */
  var v36a5ChecksOld = v34bChecks;
  v34bChecks = function () {
    return v36a5ChecksOld().concat([
      ['v36a5_c_winui', typeof v36a5RenderWinUI === 'function'],
      ['v36a5_c_icons', Object.keys(V36A5.icons).length >= 40]
    ]);
  };
  var v36a5CmdsOld = v27Commands;
  v27Commands = function () {
    return v36a5CmdsOld().concat([
      { id: 'app:winui', group: 'apps', label: _t('app_winui'), mark: 'W' },
      { id: 'app:icongallery', group: 'apps', label: _t('app_icongallery'), mark: '◆' }
    ]);
  };

  /* ---------- 启动补丁 ---------- */
  function v36a5Boot() {
    v36a5ApplyIcons();
    v36a5PatchStatic(document);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', v36a5Boot);
  else v36a5Boot();
  document.addEventListener('click', function (e) {
    if (e.target.closest('#startBtn')) setTimeout(function () { v36a5PatchStatic(document.getElementById('startMenu')); }, 0);
  });
  document.addEventListener('langchange', function () {
    v36a5PatchStatic(document);
    $$('.app-window').forEach(function (win) {
      if (V36A5.types.indexOf(win.dataset.type) >= 0) AppWindows._renderContent(win, win.dataset.type, {});
    });
  });

/* ============================================================
     36.0 Pre-Beta Build 23a — mainline
     Pre-beta dashboard + stability center
     ============================================================ */
  var V36PB = {
    version: '36.0.0-pre-beta.23a+1',
    build: '23a',
    channel: 'pre-beta',
    types: ['prebeta', 'stability'],
    key: 'win11_v36pb_state'
  };
  function v36pbDefault() {
    return {
      tab: 'overview',
      feedback: true,
      flags: { winui: true, icons: true, mailhub: true, notifyhub: true, anniversary: true }
    };
  }
  V36PB.s = v36pbDefault();
  try {
    var _v36pb = JSON.parse(localStorage.getItem(V36PB.key) || '{}');
    if (_v36pb && typeof _v36pb === 'object') {
      ['tab', 'feedback'].forEach(function (k) { if (typeof _v36pb[k] !== 'undefined') V36PB.s[k] = _v36pb[k]; });
      if (_v36pb.flags && typeof _v36pb.flags === 'object') {
        Object.keys(V36PB.s.flags).forEach(function (k) {
          if (typeof _v36pb.flags[k] === 'boolean') V36PB.s.flags[k] = _v36pb.flags[k];
        });
      }
    }
  } catch (e) {}
  function v36pbSave() { try { localStorage.setItem(V36PB.key, JSON.stringify(V36PB.s)); } catch (e) {} }
  function v36pbEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v36pbT(k) { return _t(k) || k; }
  function v36pbHead(title, sub, extra) {
    return '<div class="v29-head"><div><h2>' + v36pbEsc(title) + '</h2><p>' + v36pbEsc(sub) + '</p></div>' + (extra || '') + '</div>';
  }

  /* ---------- Pre-Beta Dashboard ---------- */
  var V36PB_CHANGES = [
    ['v36pb_ch1', 'v36pb_ch1_d'], ['v36pb_ch2', 'v36pb_ch2_d'], ['v36pb_ch3', 'v36pb_ch3_d'], ['v36pb_ch4', 'v36pb_ch4_d']
  ];
  var V36PB_CHECKS = [
    ['v36pb_r1', 'v36pb_r1_d'], ['v36pb_r2', 'v36pb_r2_d'], ['v36pb_r3', 'v36pb_r3_d'], ['v36pb_r4', 'v36pb_r4_d']
  ];
  function v36pbRender(body) {
    if (!body) return;
    var tab = V36PB.s.tab || 'overview';
    body.className = 'v29-app v36pb-app';
    body.innerHTML = v36pbHead(v36pbT('app_prebeta'), v36pbT('v36pb_sub'), '<span class="v36pb-chip">' + v36pbEsc(V36PB.build) + '</span>') +
      '<div class="v36pb-tabs">' + ['overview', 'flags', 'changes'].map(function (x) {
        return '<button data-tab="' + x + '" class="' + (tab === x ? 'on' : '') + '">' + v36pbEsc(v36pbT('v36pb_tab_' + x)) + '</button>';
      }).join('') + '</div>' +
      '<div class="v36pb-body">' + (tab === 'overview' ? v36pbOverview() : tab === 'flags' ? v36pbFlags() : v36pbChanges()) + '</div>';
    body.querySelectorAll('[data-tab]').forEach(function (b) {
      b.onclick = function () { V36PB.s.tab = b.dataset.tab; v36pbSave(); v36pbRender(body); };
    });
    body.querySelectorAll('[data-flag]').forEach(function (b) {
      b.onchange = function () { V36PB.s.flags[b.dataset.flag] = b.checked; v36pbSave(); };
    });
    var stability = body.querySelector('[data-pb="stability"]');
    if (stability) stability.onclick = function () { AppWindows.open('stability'); };
  }
  function v36pbOverview() {
    return '<div class="v36pb-hero"><div><span>' + v36pbEsc(v36pbT('v36pb_channel')) + '</span><b>36.0 Pre-Beta</b><p>Build ' + v36pbEsc(V36PB.build) + ' · ' + v36pbEsc(v36pbT('v36pb_ready')) + '</p></div>' +
      '<button data-pb="stability">' + v36pbEsc(v36pbT('v36pb_open_stability')) + '</button></div>' +
      '<div class="v36pb-checks">' + V36PB_CHECKS.map(function (c) {
        return '<div class="v36pb-check"><span>✓</span><div><b>' + v36pbEsc(v36pbT(c[0])) + '</b><p>' + v36pbEsc(v36pbT(c[1])) + '</p></div></div>';
      }).join('') + '</div>';
  }
  function v36pbFlags() {
    return '<div class="v36pb-flags">' + Object.keys(V36PB.s.flags).map(function (k) {
      return '<label class="v36pb-flag"><span><b>' + v36pbEsc(v36pbT('v36pb_flag_' + k)) + '</b><small>' + v36pbEsc(v36pbT('v36pb_flag_' + k + '_d')) + '</small></span>' +
        '<input type="checkbox" data-flag="' + k + '" ' + (V36PB.s.flags[k] ? 'checked' : '') + '></label>';
    }).join('') + '</div>';
  }
  function v36pbChanges() {
    return '<div class="v36pb-changes">' + V36PB_CHANGES.map(function (c, i) {
      return '<div class="v36pb-change"><span>' + (i + 1) + '</span><div><b>' + v36pbEsc(v36pbT(c[0])) + '</b><p>' + v36pbEsc(v36pbT(c[1])) + '</p></div></div>';
    }).join('') + '</div>';
  }

  /* ---------- Stability Center ---------- */
  function v36pbRenderStability(body) {
    if (!body) return;
    var wins = Object.keys(state.openWindows || {}).length;
    var notices = (V36PB.s.flags.notifyhub && typeof V36A3 !== 'undefined') ? V36A3.s.notices.filter(function (n) { return !n.read; }).length : 0;
    var metrics = [
      [v36pbT('v36pb_windows'), wins],
      [v36pbT('v36pb_notices'), notices],
      [v36pbT('v36pb_uptime'), Math.round(performance.now() / 1000) + 's'],
      [v36pbT('v36pb_build'), V36PB.build]
    ];
    body.className = 'v29-app v36pb-stability';
    body.innerHTML = v36pbHead(v36pbT('app_stability'), v36pbT('v36pb_stab_sub'), '<span class="v36pb-chip">OK</span>') +
      '<div class="v36pb-metrics">' + metrics.map(function (m) {
        return '<div><span>' + v36pbEsc(m[0]) + '</span><b>' + v36pbEsc(m[1]) + '</b></div>';
      }).join('') + '</div>' +
      '<div class="v36pb-log"><b>' + v36pbEsc(v36pbT('v36pb_log')) + '</b>' +
        '<div>[pre-beta] channel = ' + V36PB.channel + '</div>' +
        '<div>[pre-beta] build = ' + V36PB.build + '</div>' +
        '<div>[pre-beta] flags = ' + Object.keys(V36PB.s.flags).filter(function (k) { return V36PB.s.flags[k]; }).length + '/' + Object.keys(V36PB.s.flags).length + '</div>' +
        '<div>[pre-beta] status = READY</div></div>';
  }

  /* ---------- 注册 ---------- */
  var v36pbRenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'prebeta') return v36pbRender(win.querySelector('.win-body'));
    if (type === 'stability') return v36pbRenderStability(win.querySelector('.win-body'));
    return v36pbRenderOld.call(this, win, type, opts);
  };
  var v36pbTitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'prebeta') return v36pbT('app_prebeta');
    if (type === 'stability') return v36pbT('app_stability');
    return v36pbTitleOld.call(this, type);
  };
  var v36pbIconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'prebeta' || type === 'stability') {
      return '<svg viewBox="0 0 24 24"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.4" fill="' + (type === 'prebeta' ? '#0067c0' : '#0f9d58') + '"/><text x="12" y="16" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">' + (type === 'prebeta' ? 'PB' : 'OK') + '</text></svg>';
    }
    return v36pbIconOld.call(this, type);
  };
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(V36PB.types);
  if (typeof V231_CATS !== 'undefined') { V231_CATS.prebeta = 'system'; V231_CATS.stability = 'system'; }

  /* ---------- 设置页 ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['prebeta', 'set_prebeta', '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M4 12h8" stroke="currentColor" stroke-width="1.2"/></svg>']);
  }
  var v36pbBuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'prebeta' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.dash = function () { AppWindows.open('prebeta'); };
      h.stability = function () { AppWindows.open('stability'); };
      h.feedback = function (v) { V36PB.s.feedback = v; v36pbSave(); };
      return [v34b2Group(_t('set_prebeta'), [
        '<div class="v34b2-card v34b2-row" data-search="build"><div class="v34b2-row-text"><b>' + v36pbEsc(v36pbT('v36pb_build')) + '</b><span>36.0.0-pre-beta.23a+1</span></div><b class="v34b2-value">23a</b></div>',
        v34b2Link('dash', _t('app_prebeta'), _t('v36pb_link_dash_d')),
        v34b2Link('stability', _t('app_stability'), _t('v36pb_link_stability_d')),
        v34b2Switch('feedback', _t('v36pb_feedback'), _t('v36pb_feedback_d'), V36PB.s.feedback)
      ])];
    }
    return v36pbBuildOld.call(this, body, page);
  };

  /* ---------- 诊断与命令面板 ---------- */
  var v36pbChecksOld = v34bChecks;
  v34bChecks = function () {
    return v36pbChecksOld().concat([
      ['v36pb_c_dash', typeof v36pbRender === 'function'],
      ['v36pb_c_stab', typeof v36pbRenderStability === 'function']
    ]);
  };
  var v36pbCmdsOld = v27Commands;
  v27Commands = function () {
    return v36pbCmdsOld().concat([
      { id: 'app:prebeta', group: 'apps', label: _t('app_prebeta'), mark: 'PB' },
      { id: 'app:stability', group: 'apps', label: _t('app_stability'), mark: 'OK' }
    ]);
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V36PB.types.indexOf(win.dataset.type) >= 0) AppWindows._renderContent(win, win.dataset.type, {});
    });
  });

/* ============================================================
     36.0 Build 32a — Milestone 1a
     Milestone center + release gates
     ============================================================ */
  var V36M1A = {
    version: '36.0.0-build.32a-milestone.1a+1',
    build: '32a',
    milestone: '1a',
    types: ['milestone', 'gates'],
    key: 'win11_v36m1a_state'
  };
  function v36m1aDefault() {
    return {
      tab: 'overview',
      signed: false,
      notes: '',
      gates: {
        build: 'pass', ui: 'pass', locale: 'pass', mail: 'pass', notify: 'pass', perf: 'review', docs: 'review'
      }
    };
  }
  V36M1A.s = v36m1aDefault();
  try {
    var _v36m1a = JSON.parse(localStorage.getItem(V36M1A.key) || '{}');
    if (_v36m1a && typeof _v36m1a === 'object') {
      ['tab', 'signed', 'notes'].forEach(function (k) { if (typeof _v36m1a[k] !== 'undefined') V36M1A.s[k] = _v36m1a[k]; });
      if (_v36m1a.gates && typeof _v36m1a.gates === 'object') {
        Object.keys(V36M1A.s.gates).forEach(function (k) {
          if (_v36m1a.gates[k]) V36M1A.s.gates[k] = _v36m1a.gates[k];
        });
      }
    }
  } catch (e) {}
  function v36m1aSave() { try { localStorage.setItem(V36M1A.key, JSON.stringify(V36M1A.s)); } catch (e) {} }
  function v36m1aEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v36m1aT(k) { return _t(k) || k; }
  function v36m1aHead(title, sub, extra) {
    return '<div class="v29-head"><div><h2>' + v36m1aEsc(title) + '</h2><p>' + v36m1aEsc(sub) + '</p></div>' + (extra || '') + '</div>';
  }
  function v36m1aGateList() {
    var g = V36M1A.s.gates;
    return [
      ['build', g.build], ['ui', g.ui], ['locale', g.locale], ['mail', g.mail],
      ['notify', g.notify], ['perf', g.perf], ['docs', g.docs]
    ];
  }
  function v36m1aProgress() {
    var list = v36m1aGateList();
    var passed = list.filter(function (x) { return x[1] === 'pass'; }).length;
    return Math.round(passed / list.length * 100);
  }
  function v36m1aStatus(s) {
    if (s === 'pass') return v36m1aT('v36m1a_pass');
    if (s === 'block') return v36m1aT('v36m1a_block');
    return v36m1aT('v36m1a_review');
  }

  /* ---------- Milestone Center ---------- */
  function v36m1aRender(body) {
    if (!body) return;
    var tab = V36M1A.s.tab || 'overview';
    body.className = 'v29-app v36m1a-app';
    body.innerHTML = v36m1aHead(v36m1aT('app_milestone'), v36m1aT('v36m1a_sub'), '<span class="v36m1a-chip">M1a</span>') +
      '<div class="v36m1a-tabs">' + ['overview', 'gateslist', 'changes'].map(function (x) {
        return '<button data-tab="' + x + '" class="' + (tab === x ? 'on' : '') + '">' + v36m1aEsc(v36m1aT('v36m1a_tab_' + x)) + '</button>';
      }).join('') + '</div>' +
      '<div class="v36m1a-body">' + (tab === 'overview' ? v36m1aOverview() : tab === 'gateslist' ? v36m1aGateSummary() : v36m1aChanges()) + '</div>';
    body.querySelectorAll('[data-tab]').forEach(function (b) {
      b.onclick = function () { V36M1A.s.tab = b.dataset.tab; v36m1aSave(); v36m1aRender(body); };
    });
    var sign = body.querySelector('[data-m="sign"]');
    if (sign) sign.onclick = function () {
      V36M1A.s.signed = !V36M1A.s.signed; v36m1aSave(); v36m1aRender(body);
    };
    var review = body.querySelector('[data-m="review"]');
    if (review) review.onclick = function () { AppWindows.open('gates'); };
  }
  function v36m1aOverview() {
    var p = v36m1aProgress();
    return '<div class="v36m1a-hero"><div><span>' + v36m1aEsc(v36m1aT('v36m1a_build')) + '</span><b>32a · Milestone 1a</b>' +
      '<p>' + v36m1aEsc(v36m1aT('v36m1a_hero_d')) + '</p></div><button data-m="review">' + v36m1aEsc(v36m1aT('v36m1a_open_gates')) + '</button></div>' +
      '<div class="v36m1a-progress"><span>' + v36m1aEsc(v36m1aT('v36m1a_gate_progress')) + '</span><div><i style="width:' + p + '%"></i></div><b>' + p + '%</b></div>' +
      '<div class="v36m1a-sign' + (V36M1A.s.signed ? ' on' : '') + '"><div><b>' + v36m1aEsc(v36m1aT('v36m1a_signoff')) + '</b><p>' + v36m1aEsc(v36m1aT(V36M1A.s.signed ? 'v36m1a_signed_d' : 'v36m1a_unsigned_d')) + '</p></div>' +
      '<button data-m="sign">' + v36m1aEsc(v36m1aT(V36M1A.s.signed ? 'v36m1a_undo' : 'v36m1a_sign')) + '</button></div>';
  }
  function v36m1aGateSummary() {
    return '<div class="v36m1a-gates">' + v36m1aGateList().map(function (x) {
      return '<div class="v36m1a-gate"><b>' + v36m1aEsc(v36m1aT('v36m1a_gate_' + x[0])) + '</b><span class="' + x[1] + '">' + v36m1aEsc(v36m1aStatus(x[1])) + '</span></div>';
    }).join('') + '</div>';
  }
  function v36m1aChanges() {
    var changes = [
      ['v36m1a_c1', 'v36m1a_c1_d'], ['v36m1a_c2', 'v36m1a_c2_d'],
      ['v36m1a_c3', 'v36m1a_c3_d'], ['v36m1a_c4', 'v36m1a_c4_d']
    ];
    return '<div class="v36m1a-changes">' + changes.map(function (c, i) {
      return '<div class="v36m1a-change"><span>' + (i + 1) + '</span><div><b>' + v36m1aEsc(v36m1aT(c[0])) + '</b><p>' + v36m1aEsc(v36m1aT(c[1])) + '</p></div></div>';
    }).join('') + '</div>';
  }

  /* ---------- Gate Review ---------- */
  function v36m1aRenderGates(body) {
    if (!body) return;
    body.className = 'v29-app v36m1a-gates-app';
    var p = v36m1aProgress();
    body.innerHTML = v36m1aHead(v36m1aT('app_gates'), v36m1aT('v36m1a_gates_sub'), '<span class="v36m1a-chip">' + p + '%</span>') +
      '<div class="v36m1a-gate-grid">' + v36m1aGateList().map(function (x) {
        return '<div class="v36m1a-gate-card"><div><b>' + v36m1aEsc(v36m1aT('v36m1a_gate_' + x[0])) + '</b><p>' + v36m1aEsc(v36m1aT('v36m1a_gate_' + x[0] + '_d')) + '</p></div>' +
          '<div class="v36m1a-gate-ops">' + ['pass', 'review', 'block'].map(function (s) {
            return '<button data-gate="' + x[0] + '" data-state="' + s + '" class="' + (x[1] === s ? 'on' : '') + '">' + v36m1aEsc(v36m1aT('v36m1a_' + s)) + '</button>';
          }).join('') + '</div></div>';
      }).join('') + '</div>' +
      '<label class="v36m1a-notes"><span>' + v36m1aEsc(v36m1aT('v36m1a_notes')) + '</span><textarea id="v36m1aNotes">' + v36m1aEsc(V36M1A.s.notes) + '</textarea></label>';
    body.querySelectorAll('[data-gate]').forEach(function (b) {
      b.onclick = function () { V36M1A.s.gates[b.dataset.gate] = b.dataset.state; v36m1aSave(); v36m1aRenderGates(body); };
    });
    var notes = body.querySelector('#v36m1aNotes');
    if (notes) notes.onchange = function () { V36M1A.s.notes = notes.value; v36m1aSave(); };
  }

  /* ---------- 注册 ---------- */
  var v36m1aRenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'milestone') return v36m1aRender(win.querySelector('.win-body'));
    if (type === 'gates') return v36m1aRenderGates(win.querySelector('.win-body'));
    return v36m1aRenderOld.call(this, win, type, opts);
  };
  var v36m1aTitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'milestone') return v36m1aT('app_milestone');
    if (type === 'gates') return v36m1aT('app_gates');
    return v36m1aTitleOld.call(this, type);
  };
  var v36m1aIconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'milestone' || type === 'gates') {
      return '<svg viewBox="0 0 24 24"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.4" fill="' + (type === 'milestone' ? '#8b5cf6' : '#0f9d58') + '"/><text x="12" y="16" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">' + (type === 'milestone' ? 'M1a' : 'GATE') + '</text></svg>';
    }
    return v36m1aIconOld.call(this, type);
  };
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(V36M1A.types);
  if (typeof V231_CATS !== 'undefined') { V231_CATS.milestone = 'system'; V231_CATS.gates = 'system'; }

  /* ---------- 设置页 ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['milestone', 'set_milestone', '<svg viewBox="0 0 16 16"><path d="M2 13h12M4 10V6M8 10V3M12 10V8" stroke="currentColor" stroke-width="1.4"/></svg>']);
  }
  var v36m1aBuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'milestone' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.milestone = function () { AppWindows.open('milestone'); };
      h.gates = function () { AppWindows.open('gates'); };
      h.sign = function (v) { V36M1A.s.signed = v; v36m1aSave(); };
      return [v34b2Group(_t('set_milestone'), [
        '<div class="v34b2-card v34b2-row" data-search="build"><div class="v34b2-row-text"><b>' + v36m1aEsc(v36m1aT('v36m1a_build')) + '</b><span>36.0.0-build.32a-milestone.1a+1</span></div><b class="v34b2-value">M1a</b></div>',
        v34b2Link('milestone', _t('app_milestone'), _t('v36m1a_link_milestone_d')),
        v34b2Link('gates', _t('app_gates'), _t('v36m1a_link_gates_d')),
        v34b2Switch('sign', _t('v36m1a_signoff'), _t('v36m1a_signoff_d'), V36M1A.s.signed)
      ])];
    }
    return v36m1aBuildOld.call(this, body, page);
  };

  /* ---------- 诊断与命令面板 ---------- */
  var v36m1aChecksOld = v34bChecks;
  v34bChecks = function () {
    return v36m1aChecksOld().concat([
      ['v36m1a_c_milestone', typeof v36m1aRender === 'function'],
      ['v36m1a_c_gates', typeof v36m1aRenderGates === 'function']
    ]);
  };
  var v36m1aCmdsOld = v27Commands;
  v27Commands = function () {
    return v36m1aCmdsOld().concat([
      { id: 'app:milestone', group: 'apps', label: _t('app_milestone'), mark: 'M' },
      { id: 'app:gates', group: 'apps', label: _t('app_gates'), mark: '✓' }
    ]);
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V36M1A.types.indexOf(win.dataset.type) >= 0) AppWindows._renderContent(win, win.dataset.type, {});
    });
  });

/* ============================================================
     36.0 Build 35a — Milestone 1.1a
     Automated gates + milestone history
     ============================================================ */
  var V36M11A = {
    version: '36.0.0-build.35a-milestone.1.1a+1',
    build: '35a',
    milestone: '1.1a',
    types: ['autoqa', 'gatehistory'],
    key: 'win11_v36m11a_state'
  };
  function v36m11aDefault() {
    return {
      tab: 'checks',
      signed: false,
      lastRun: 0,
      results: [],
      notes: ''
    };
  }
  V36M11A.s = v36m11aDefault();
  try {
    var _v36m11a = JSON.parse(localStorage.getItem(V36M11A.key) || '{}');
    if (_v36m11a && typeof _v36m11a === 'object') {
      ['tab', 'signed', 'lastRun', 'results', 'notes'].forEach(function (k) {
        if (typeof _v36m11a[k] !== 'undefined') V36M11A.s[k] = _v36m11a[k];
      });
    }
  } catch (e) {}
  function v36m11aSave() { try { localStorage.setItem(V36M11A.key, JSON.stringify(V36M11A.s)); } catch (e) {} }
  function v36m11aEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v36m11aT(k) { return _t(k) || k; }
  function v36m11aHead(title, sub, extra) {
    return '<div class="v29-head"><div><h2>' + v36m11aEsc(title) + '</h2><p>' + v36m11aEsc(sub) + '</p></div>' + (extra || '') + '</div>';
  }
  function v36m11aTime(ts) {
    if (!ts) return v36m11aT('v36m11a_never');
    return new Date(ts).toLocaleString();
  }

  /* ---------- Automated gates ---------- */
  function v36m11aRunChecks() {
    var rows = [];
    try {
      if (typeof v34bChecks === 'function') {
        v34bChecks().forEach(function (c) {
          rows.push({ key: c[0], ok: !!c[1] });
        });
      }
    } catch (e) {}
    if (!rows.length) {
      rows = [
        { key: 'v36m11a_chk_engine', ok: typeof AppWindows !== 'undefined' && typeof AppWindows.open === 'function' },
        { key: 'v36m11a_chk_locale', ok: typeof WX_LOCALES !== 'undefined' && Object.keys(WX_LOCALES).length >= 11 },
        { key: 'v36m11a_chk_build', ok: true }
      ];
    }
    V36M11A.s.results = rows;
    V36M11A.s.lastRun = Date.now();
    v36m11aSave();
    return rows;
  }
  function v36m11aRenderAutoQA(body) {
    if (!body) return;
    var tab = V36M11A.s.tab || 'checks';
    var rows = V36M11A.s.results;
    var passed = rows.filter(function (r) { return r.ok; }).length;
    var score = rows.length ? Math.round(passed / rows.length * 100) : 0;
    body.className = 'v29-app v36m11a-app';
    body.innerHTML = v36m11aHead(v36m11aT('app_autoqa'), v36m11aT('v36m11a_autoqa_sub'), '<span class="v36m11a-chip">' + score + '%</span>') +
      '<div class="v36m11a-tabs">' + ['checks', 'summary'].map(function (x) {
        return '<button data-tab="' + x + '" class="' + (tab === x ? 'on' : '') + '">' + v36m11aEsc(v36m11aT('v36m11a_tab_' + x)) + '</button>';
      }).join('') + '</div>' +
      '<div class="v36m11a-body">' +
        (tab === 'checks' ?
          '<div class="v36m11a-toolbar"><button data-m="run">' + v36m11aEsc(v36m11aT('v36m11a_run')) + '</button><span>' + v36m11aEsc(v36m11aT('v36m11a_last')) + ': ' + v36m11aEsc(v36m11aTime(V36M11A.s.lastRun)) + '</span></div>' +
          '<div class="v36m11a-checks">' + (rows.length ? rows.map(function (r) {
            return '<div class="v36m11a-check ' + (r.ok ? 'ok' : 'fail') + '"><span>' + (r.ok ? '✓' : '!') + '</span><b>' + v36m11aEsc(v36m11aT(r.key)) + '</b><em>' + v36m11aEsc(r.ok ? v36m11aT('v36m11a_pass') : v36m11aT('v36m11a_fail')) + '</em></div>';
          }).join('') : '<div class="v36m11a-empty">' + v36m11aEsc(v36m11aT('v36m11a_no_run')) + '</div>') + '</div>' :
          '<div class="v36m11a-summary"><div><span>' + v36m11aEsc(v36m11aT('v36m11a_score')) + '</span><b>' + score + '%</b></div>' +
          '<div><span>' + v36m11aEsc(v36m11aT('v36m11a_passed')) + '</span><b>' + passed + '/' + rows.length + '</b></div>' +
          '<div><span>' + v36m11aEsc(v36m11aT('v36m11a_signed')) + '</span><b>' + v36m11aEsc(V36M11A.s.signed ? v36m11aT('v36m11a_yes') : v36m11aT('v36m11a_no')) + '</b></div>' +
          '<button data-m="sign">' + v36m11aEsc(V36M11A.s.signed ? v36m11aT('v36m11a_undo') : v36m11aT('v36m11a_sign')) + '</button></div>') +
      '</div>';
    body.querySelectorAll('[data-tab]').forEach(function (b) {
      b.onclick = function () { V36M11A.s.tab = b.dataset.tab; v36m11aSave(); v36m11aRenderAutoQA(body); };
    });
    var run = body.querySelector('[data-m="run"]');
    if (run) run.onclick = function () {
      run.textContent = v36m11aT('v36m11a_running');
      setTimeout(function () { v36m11aRunChecks(); v36m11aRenderAutoQA(body); }, 260);
    };
    var sign = body.querySelector('[data-m="sign"]');
    if (sign) sign.onclick = function () { V36M11A.s.signed = !V36M11A.s.signed; v36m11aSave(); v36m11aRenderAutoQA(body); };
  }

  /* ---------- Milestone history ---------- */
  var V36M11A_HISTORY = [
    ['23a', 'v36m11a_h23', 'v36m11a_h23_d', 'pass'],
    ['32a', 'v36m11a_h32', 'v36m11a_h32_d', 'pass'],
    ['35a', 'v36m11a_h35', 'v36m11a_h35_d', 'review']
  ];
  function v36m11aRenderHistory(body) {
    if (!body) return;
    body.className = 'v29-app v36m11a-history-app';
    body.innerHTML = v36m11aHead(v36m11aT('app_gatehistory'), v36m11aT('v36m11a_history_sub'), '<span class="v36m11a-chip">1.1a</span>') +
      '<div class="v36m11a-timeline">' + V36M11A_HISTORY.map(function (h) {
        return '<div class="v36m11a-event ' + h[3] + '"><span>' + h[0] + '</span><div><b>' + v36m11aEsc(v36m11aT(h[1])) + '</b><p>' + v36m11aEsc(v36m11aT(h[2])) + '</p></div><em>' + v36m11aEsc(v36m11aT('v36m11a_' + h[3])) + '</em></div>';
      }).join('') + '</div>' +
      '<label class="v36m11a-notes"><span>' + v36m11aEsc(v36m11aT('v36m11a_notes')) + '</span><textarea id="v36m11aNotes">' + v36m11aEsc(V36M11A.s.notes) + '</textarea></label>';
    var notes = body.querySelector('#v36m11aNotes');
    if (notes) notes.onchange = function () { V36M11A.s.notes = notes.value; v36m11aSave(); };
  }

  /* ---------- 注册 ---------- */
  var v36m11aRenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'autoqa') return v36m11aRenderAutoQA(win.querySelector('.win-body'));
    if (type === 'gatehistory') return v36m11aRenderHistory(win.querySelector('.win-body'));
    return v36m11aRenderOld.call(this, win, type, opts);
  };
  var v36m11aTitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'autoqa') return v36m11aT('app_autoqa');
    if (type === 'gatehistory') return v36m11aT('app_gatehistory');
    return v36m11aTitleOld.call(this, type);
  };
  var v36m11aIconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'autoqa' || type === 'gatehistory') {
      return '<svg viewBox="0 0 24 24"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.4" fill="' + (type === 'autoqa' ? '#0f9d58' : '#8b5cf6') + '"/><text x="12" y="16" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">' + (type === 'autoqa' ? 'QA' : 'HIST') + '</text></svg>';
    }
    return v36m11aIconOld.call(this, type);
  };
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(V36M11A.types);
  if (typeof V231_CATS !== 'undefined') { V231_CATS.autoqa = 'system'; V231_CATS.gatehistory = 'system'; }

  /* ---------- 设置页 ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['autoqa', 'set_autoqa', '<svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>']);
  }
  var v36m11aBuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'autoqa' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.qa = function () { AppWindows.open('autoqa'); };
      h.history = function () { AppWindows.open('gatehistory'); };
      h.run = function () { v36m11aRunChecks(); };
      h.sign = function (v) { V36M11A.s.signed = v; v36m11aSave(); };
      return [v34b2Group(_t('set_autoqa'), [
        '<div class="v34b2-card v34b2-row" data-search="build"><div class="v34b2-row-text"><b>' + v36m11aEsc(v36m11aT('v36m11a_build')) + '</b><span>36.0.0-build.35a-milestone.1.1a+1</span></div><b class="v34b2-value">M1.1a</b></div>',
        v34b2Link('qa', _t('app_autoqa'), _t('v36m11a_link_qa_d')),
        v34b2Link('history', _t('app_gatehistory'), _t('v36m11a_link_history_d')),
        v34b2Switch('sign', _t('v36m11a_sign'), _t('v36m11a_sign_d'), V36M11A.s.signed)
      ])];
    }
    return v36m11aBuildOld.call(this, body, page);
  };

  /* ---------- 诊断与命令面板 ---------- */
  var v36m11aChecksOld = v34bChecks;
  v34bChecks = function () {
    return v36m11aChecksOld().concat([
      ['v36m11a_c_autoqa', typeof v36m11aRenderAutoQA === 'function'],
      ['v36m11a_c_history', typeof v36m11aRenderHistory === 'function']
    ]);
  };
  var v36m11aCmdsOld = v27Commands;
  v27Commands = function () {
    return v36m11aCmdsOld().concat([
      { id: 'app:autoqa', group: 'apps', label: _t('app_autoqa'), mark: 'QA' },
      { id: 'app:gatehistory', group: 'apps', label: _t('app_gatehistory'), mark: 'H' }
    ]);
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V36M11A.types.indexOf(win.dataset.type) >= 0) AppWindows._renderContent(win, win.dataset.type, {});
    });
  });

/* ============================================================
     36.0 Build 60a — Milestone 2
     Snipping, Paint, Desktop Organizer, Video Hub, Video Cut,
     Notepad Save-As and F11 fullscreen
     ============================================================ */
  var V36M2 = {
    version: '36.0.0-build.60a-milestone.2-1',
    build: '60a',
    milestone: '2',
    types: ['sniptool', 'paint2', 'deskorganizer', 'videohub', 'videocut'],
    key: 'win11_v36m2_state'
  };
  function v36m2Default() {
    return { notepadSaveAs: true, fullscreenHint: true, paintColor: '#0067c0', paintSize: 3, organizeMode: 'type' };
  }
  V36M2.s = v36m2Default();
  try {
    var _v36m2 = JSON.parse(localStorage.getItem(V36M2.key) || '{}');
    if (_v36m2 && typeof _v36m2 === 'object') {
      Object.keys(V36M2.s).forEach(function (k) { if (typeof _v36m2[k] !== 'undefined') V36M2.s[k] = _v36m2[k]; });
    }
  } catch (e) {}
  function v36m2Save() { try { localStorage.setItem(V36M2.key, JSON.stringify(V36M2.s)); } catch (e) {} }
  function v36m2Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v36m2T(k) { return _t(k) || k; }
  function v36m2Head(title, sub, extra) {
    return '<div class="v29-head"><div><h2>' + v36m2Esc(title) + '</h2><p>' + v36m2Esc(sub) + '</p></div>' + (extra || '') + '</div>';
  }
  function v36m2Download(url, name) {
    var a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function v36m2Icon(color, glyph) {
    return '<svg viewBox="0 0 24 24"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.4" fill="' + color + '"/><text x="12" y="16" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">' + glyph + '</text></svg>';
  }

  /* ---------- Snipping Tool ---------- */
  var V36M2_SNIP = { url: '' };
  function v36m2RenderSnip(body) {
    if (!body) return;
    body.className = 'v29-app v36m2-snip';
    body.innerHTML = v36m2Head(v36m2T('app_sniptool'), v36m2T('v36m2_snip_sub'), '<span class="v36m2-chip">PNG</span>') +
      '<div class="v36m2-toolbar"><button data-snip="capture">' + v36m2T('v36m2_capture') + '</button>' +
      '<button data-snip="demo">' + v36m2T('v36m2_demo') + '</button>' +
      '<button data-snip="save">' + v36m2T('v36m2_save_png') + '</button></div>' +
      '<div class="v36m2-snip-stage"><canvas id="v36m2SnipCanvas" width="640" height="360"></canvas>' +
      '<div id="v36m2SnipHint" class="v36m2-hint">' + v36m2T('v36m2_snip_hint') + '</div></div>';
    var canvas = body.querySelector('#v36m2SnipCanvas');
    var hint = body.querySelector('#v36m2SnipHint');
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#eef3fb'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#9aa8b8'; ctx.font = '14px Segoe UI'; ctx.textAlign = 'center';
    ctx.fillText(v36m2T('v36m2_snip_placeholder'), canvas.width / 2, canvas.height / 2);
    body.querySelector('[data-snip="capture"]').onclick = function () {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { toast(v36m2T('v36m2_snip_unsupported')); return; }
      navigator.mediaDevices.getDisplayMedia({ video: true }).then(function (stream) {
        var video = document.createElement('video');
        video.srcObject = stream; video.play();
        setTimeout(function () {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          V36M2_SNIP.url = canvas.toDataURL('image/png');
          hint.textContent = v36m2T('v36m2_snip_done');
          stream.getTracks().forEach(function (t) { t.stop(); });
        }, 350);
      }).catch(function () { toast(v36m2T('v36m2_snip_cancel')); });
    };
    body.querySelector('[data-snip="demo"]').onclick = function () {
      var g = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      g.addColorStop(0, '#0067c0'); g.addColorStop(1, '#8b5cf6');
      ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(40, 40, canvas.width - 80, canvas.height - 80);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 28px Segoe UI'; ctx.textAlign = 'left';
      ctx.fillText('Winexplore 60a', 70, 110);
      ctx.font = '15px Segoe UI'; ctx.fillText(v36m2T('v36m2_snip_demo'), 70, 145);
      V36M2_SNIP.url = canvas.toDataURL('image/png');
      hint.textContent = v36m2T('v36m2_snip_done');
    };
    body.querySelector('[data-snip="save"]').onclick = function () {
      if (!V36M2_SNIP.url) { toast(v36m2T('v36m2_snip_first')); return; }
      v36m2Download(V36M2_SNIP.url, 'winexplore-snip.png');
    };
  }

  /* ---------- Paint ---------- */
  var V36M2_PAINT = { drawing: false, color: V36M2.s.paintColor, size: V36M2.s.paintSize, erase: false };
  function v36m2RenderPaint(body) {
    if (!body) return;
    body.className = 'v29-app v36m2-paint';
    body.innerHTML = v36m2Head(v36m2T('app_paint2'), v36m2T('v36m2_paint_sub'), '<span class="v36m2-chip">CANVAS</span>') +
      '<div class="v36m2-toolbar"><input id="v36m2Color" type="color" value="' + V36M2_PAINT.color + '">' +
      '<input id="v36m2Size" type="range" min="1" max="20" value="' + V36M2_PAINT.size + '">' +
      '<button data-paint="pen">' + v36m2T('v36m2_pen') + '</button>' +
      '<button data-paint="erase">' + v36m2T('v36m2_erase') + '</button>' +
      '<button data-paint="clear">' + v36m2T('v36m2_clear') + '</button>' +
      '<button data-paint="save">' + v36m2T('v36m2_save_png') + '</button></div>' +
      '<canvas id="v36m2PaintCanvas" width="760" height="420"></canvas>';
    var canvas = body.querySelector('#v36m2PaintCanvas'), ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function pos(e) { var r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height }; }
    canvas.onmousedown = function (e) {
      V36M2_PAINT.drawing = true; var p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y);
    };
    canvas.onmousemove = function (e) {
      if (!V36M2_PAINT.drawing) return;
      var p = pos(e);
      ctx.strokeStyle = V36M2_PAINT.erase ? '#fff' : V36M2_PAINT.color;
      ctx.lineWidth = V36M2_PAINT.erase ? V36M2_PAINT.size * 3 : V36M2_PAINT.size;
      ctx.lineTo(p.x, p.y); ctx.stroke();
    };
    window.addEventListener('mouseup', function () { V36M2_PAINT.drawing = false; });
    body.querySelector('#v36m2Color').oninput = function () { V36M2_PAINT.color = this.value; V36M2.s.paintColor = this.value; v36m2Save(); V36M2_PAINT.erase = false; };
    body.querySelector('#v36m2Size').oninput = function () { V36M2_PAINT.size = Number(this.value); V36M2.s.paintSize = this.value; v36m2Save(); };
    body.querySelector('[data-paint="pen"]').onclick = function () { V36M2_PAINT.erase = false; };
    body.querySelector('[data-paint="erase"]').onclick = function () { V36M2_PAINT.erase = true; };
    body.querySelector('[data-paint="clear"]').onclick = function () { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); };
    body.querySelector('[data-paint="save"]').onclick = function () { v36m2Download(canvas.toDataURL('image/png'), 'winexplore-paint.png'); };
  }

  /* ---------- Desktop Organizer ---------- */
  function v36m2RenderOrganizer(body) {
    if (!body) return;
    body.className = 'v29-app v36m2-organizer';
    var icons = document.querySelectorAll('#desktopIcons .desk-icon');
    body.innerHTML = v36m2Head(v36m2T('app_deskorganizer'), v36m2T('v36m2_org_sub'), '<span class="v36m2-chip">' + icons.length + '</span>') +
      '<div class="v36m2-toolbar"><select id="v36m2OrgMode"><option value="name">' + v36m2T('v36m2_by_name') + '</option><option value="type">' + v36m2T('v36m2_by_type') + '</option></select>' +
      '<button data-org="sort">' + v36m2T('v36m2_sort') + '</button><button data-org="reset">' + v36m2T('v36m2_reset') + '</button></div>' +
      '<div class="v36m2-org-grid">' + Array.prototype.map.call(icons, function (el) {
        return '<div class="v36m2-org-item"><span>' + (el.querySelector('svg') || '').outerHTML + '</span><b>' + v36m2Esc(el.textContent.trim()) + '</b></div>';
      }).join('') + '</div>';
    var mode = body.querySelector('#v36m2OrgMode');
    mode.value = V36M2.s.organizeMode;
    mode.onchange = function () { V36M2.s.organizeMode = mode.value; v36m2Save(); };
    body.querySelector('[data-org="sort"]').onclick = function () {
      var host = document.getElementById('desktopIcons');
      var arr = Array.prototype.slice.call(host.querySelectorAll('.desk-icon'));
      arr.sort(function (a, b) {
        var an = a.textContent.trim(), bn = b.textContent.trim();
        if (V36M2.s.organizeMode === 'type') return (a.dataset.open || '').localeCompare(b.dataset.open || '') || an.localeCompare(bn);
        return an.localeCompare(bn);
      });
      arr.forEach(function (el) { host.appendChild(el); });
      toast(v36m2T('v36m2_org_done'));
      v36m2RenderOrganizer(body);
    };
    body.querySelector('[data-org="reset"]').onclick = function () {
      var host = document.getElementById('desktopIcons');
      Array.prototype.slice.call(host.querySelectorAll('.desk-icon')).reverse().forEach(function (el) { host.appendChild(el); });
      toast(v36m2T('v36m2_org_reset'));
      v36m2RenderOrganizer(body);
    };
  }

  /* ---------- Video Hub ---------- */
  var V36M2_VIDEO = { url: '', name: '', tasks: [] };
  function v36m2VideoToolbar(id) {
    return '<div class="v36m2-toolbar"><label class="v36m2-upload">' + v36m2T('v36m2_upload_video') +
      '<input type="file" accept="video/*" id="' + id + '" hidden></label></div>';
  }
  function v36m2RenderVideoHub(body) {
    if (!body) return;
    body.className = 'v29-app v36m2-video';
    body.innerHTML = v36m2Head(v36m2T('app_videohub'), v36m2T('v36m2_video_sub'), '<span class="v36m2-chip">LOCAL</span>') +
      v36m2VideoToolbar('v36m2VideoInput') +
      '<div class="v36m2-video-layout"><div><video id="v36m2Video" controls playsinline></video>' +
      '<canvas id="v36m2Thumb" width="320" height="180"></canvas></div>' +
      '<div class="v36m2-tasks"><b>' + v36m2T('v36m2_tasks') + '</b><div id="v36m2TaskList">' + v36m2TaskHtml() + '</div>' +
      '<button data-video="thumb">' + v36m2T('v36m2_make_thumb') + '</button>' +
      '<button data-video="info">' + v36m2T('v36m2_make_info') + '</button>' +
      '<button data-video="notes">' + v36m2T('v36m2_make_notes') + '</button></div></div>';
    var input = body.querySelector('#v36m2VideoInput'), video = body.querySelector('#v36m2Video');
    input.onchange = function () {
      var f = input.files[0]; if (!f) return;
      if (V36M2_VIDEO.url) URL.revokeObjectURL(V36M2_VIDEO.url);
      V36M2_VIDEO.url = URL.createObjectURL(f); V36M2_VIDEO.name = f.name; V36M2_VIDEO.tasks = [];
      video.src = V36M2_VIDEO.url;
      video.onloadedmetadata = function () {
        V36M2_VIDEO.tasks.push(v36m2T('v36m2_task_loaded') + ': ' + Math.round(video.duration) + 's');
        body.querySelector('#v36m2TaskList').innerHTML = v36m2TaskHtml();
      };
      toast(v36m2T('v36m2_video_loaded'));
    };
    body.querySelector('[data-video="thumb"]').onclick = function () {
      if (!video.videoWidth) { toast(v36m2T('v36m2_video_first')); return; }
      var c = body.querySelector('#v36m2Thumb'); c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
      V36M2_VIDEO.tasks.push(v36m2T('v36m2_task_thumb')); body.querySelector('#v36m2TaskList').innerHTML = v36m2TaskHtml();
    };
    body.querySelector('[data-video="info"]').onclick = function () {
      if (!video.videoWidth) { toast(v36m2T('v36m2_video_first')); return; }
      V36M2_VIDEO.tasks.push(v36m2T('v36m2_task_info') + ': ' + video.videoWidth + '×' + video.videoHeight);
      body.querySelector('#v36m2TaskList').innerHTML = v36m2TaskHtml();
    };
    body.querySelector('[data-video="notes"]').onclick = function () {
      V36M2_VIDEO.tasks.push(v36m2T('v36m2_task_notes') + ': ' + V36M2_VIDEO.name);
      body.querySelector('#v36m2TaskList').innerHTML = v36m2TaskHtml();
    };
  }
  function v36m2TaskHtml() {
    return V36M2_VIDEO.tasks.length ? V36M2_VIDEO.tasks.map(function (x) { return '<div>' + v36m2Esc(x) + '</div>'; }).join('') : '<div class="v36m2-hint">' + v36m2T('v36m2_no_tasks') + '</div>';
  }

  /* ---------- Video Cut ---------- */
  var V36M2_CUT = { url: '', name: '', recorder: null };
  function v36m2RenderVideoCut(body) {
    if (!body) return;
    body.className = 'v29-app v36m2-video v36m2-cut';
    body.innerHTML = v36m2Head(v36m2T('app_videocut'), v36m2T('v36m2_cut_sub'), '<span class="v36m2-chip">WEBM</span>') +
      v36m2VideoToolbar('v36m2CutInput') +
      '<video id="v36m2CutVideo" controls playsinline></video>' +
      '<div class="v36m2-cut-row"><label>' + v36m2T('v36m2_start') + '<input id="v36m2Start" type="range" min="0" max="10" step="0.1" value="0"></label>' +
      '<label>' + v36m2T('v36m2_end') + '<input id="v36m2End" type="range" min="0" max="10" step="0.1" value="5"></label></div>' +
      '<div class="v36m2-toolbar"><button data-cut="preview">' + v36m2T('v36m2_preview_clip') + '</button>' +
      '<button data-cut="export">' + v36m2T('v36m2_export_clip') + '</button><span id="v36m2CutStatus"></span></div>';
    var input = body.querySelector('#v36m2CutInput'), video = body.querySelector('#v36m2CutVideo');
    var start = body.querySelector('#v36m2Start'), end = body.querySelector('#v36m2End'), status = body.querySelector('#v36m2CutStatus');
    input.onchange = function () {
      var f = input.files[0]; if (!f) return;
      if (V36M2_CUT.url) URL.revokeObjectURL(V36M2_CUT.url);
      V36M2_CUT.url = URL.createObjectURL(f); V36M2_CUT.name = f.name; video.src = V36M2_CUT.url;
      video.onloadedmetadata = function () { start.max = end.max = video.duration; end.value = Math.min(5, video.duration); };
    };
    body.querySelector('[data-cut="preview"]').onclick = function () {
      if (!video.src) { toast(v36m2T('v36m2_video_first')); return; }
      video.currentTime = Number(start.value); video.play();
      var check = setInterval(function () {
        if (video.currentTime >= Number(end.value) || video.paused) { video.pause(); clearInterval(check); }
      }, 100);
    };
    body.querySelector('[data-cut="export"]').onclick = function () {
      if (!video.src) { toast(v36m2T('v36m2_video_first')); return; }
      if (!video.captureStream || typeof MediaRecorder === 'undefined') { toast(v36m2T('v36m2_cut_unsupported')); return; }
      var s = Number(start.value), e = Number(end.value);
      if (e <= s) { toast(v36m2T('v36m2_cut_range')); return; }
      var stream = video.captureStream(), chunks = [];
      try { V36M2_CUT.recorder = new MediaRecorder(stream, { mimeType: 'video/webm' }); }
      catch (err) { toast(v36m2T('v36m2_cut_unsupported')); return; }
      V36M2_CUT.recorder.ondataavailable = function (ev) { if (ev.data.size) chunks.push(ev.data); };
      V36M2_CUT.recorder.onstop = function () {
        var blob = new Blob(chunks, { type: 'video/webm' }), url = URL.createObjectURL(blob);
        v36m2Download(url, 'winexplore-clip.webm'); status.textContent = v36m2T('v36m2_cut_done');
      };
      video.currentTime = s; video.play(); V36M2_CUT.recorder.start();
      status.textContent = v36m2T('v36m2_cutting');
      setTimeout(function () { if (V36M2_CUT.recorder.state !== 'inactive') V36M2_CUT.recorder.stop(); video.pause(); }, (e - s) * 1000);
    };
  }

  /* ---------- Notepad Save-As patch ---------- */
  var v36m2NotepadOld = AppWindows._renderNotepad;
  AppWindows._renderNotepad = function (body, opts) {
    v36m2NotepadOld.call(this, body, opts);
    var bar = body.querySelector('.np__bar'); if (!bar || !V36M2.s.notepadSaveAs) return;
    var saveAs = document.createElement('button');
    saveAs.className = 'np__btn v36m2-np-btn'; saveAs.textContent = v36m2T('v36m2_save_as');
    var openLocal = document.createElement('button');
    openLocal.className = 'np__btn v36m2-np-btn'; openLocal.textContent = v36m2T('v36m2_open_local');
    var file = document.createElement('input'); file.type = 'file'; file.accept = '.txt,.md,.json,.js,.css,.html'; file.hidden = true;
    bar.appendChild(saveAs); bar.appendChild(openLocal); bar.appendChild(file);
    saveAs.onclick = function () {
      var name = (body.querySelector('#npName').value || 'notes.txt').trim() || 'notes.txt';
      var text = body.querySelector('#npArea').value || '';
      var url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      v36m2Download(url, name); toast(v36m2T('v36m2_save_as_done'));
    };
    openLocal.onclick = function () { file.click(); };
    file.onchange = function () {
      var f = file.files[0]; if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        body.querySelector('#npName').value = f.name;
        body.querySelector('#npArea').value = reader.result || '';
        body.querySelector('#npArea').dispatchEvent(new Event('input', { bubbles: true }));
        toast(v36m2T('v36m2_open_local_done'));
      };
      reader.readAsText(f);
    };
  };

  /* ---------- F11 fullscreen ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'F11') return;
    e.preventDefault();
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
  });

  /* ---------- 注册 ---------- */
  var v36m2RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'sniptool') return v36m2RenderSnip(win.querySelector('.win-body'));
    if (type === 'paint2') return v36m2RenderPaint(win.querySelector('.win-body'));
    if (type === 'deskorganizer') return v36m2RenderOrganizer(win.querySelector('.win-body'));
    if (type === 'videohub') return v36m2RenderVideoHub(win.querySelector('.win-body'));
    if (type === 'videocut') return v36m2RenderVideoCut(win.querySelector('.win-body'));
    return v36m2RenderOld.call(this, win, type, opts);
  };
  var v36m2TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'sniptool') return v36m2T('app_sniptool');
    if (type === 'paint2') return v36m2T('app_paint2');
    if (type === 'deskorganizer') return v36m2T('app_deskorganizer');
    if (type === 'videohub') return v36m2T('app_videohub');
    if (type === 'videocut') return v36m2T('app_videocut');
    return v36m2TitleOld.call(this, type);
  };
  var v36m2IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'sniptool') return v36m2Icon('#0f9d58', 'SC');
    if (type === 'paint2') return v36m2Icon('#e3008c', 'ART');
    if (type === 'deskorganizer') return v36m2Icon('#f0a500', 'ORG');
    if (type === 'videohub') return v36m2Icon('#8b5cf6', 'VID');
    if (type === 'videocut') return v36m2Icon('#c4312b', 'CUT');
    return v36m2IconOld.call(this, type);
  };
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(V36M2.types);
  if (typeof V231_CATS !== 'undefined') {
    V231_CATS.sniptool = 'creative'; V231_CATS.paint2 = 'creative';
    V231_CATS.deskorganizer = 'system'; V231_CATS.videohub = 'creative'; V231_CATS.videocut = 'creative';
  }

  /* ---------- 设置页 ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['m2tools', 'set_m2tools', '<svg viewBox="0 0 16 16"><rect x="2" y="2" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M5 5h6M5 8h6M5 11h4" stroke="currentColor" stroke-width="1.2"/></svg>']);
  }
  var v36m2BuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'm2tools' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.snip = function () { AppWindows.open('sniptool'); };
      h.paint = function () { AppWindows.open('paint2'); };
      h.organize = function () { AppWindows.open('deskorganizer'); };
      h.video = function () { AppWindows.open('videohub'); };
      h.cut = function () { AppWindows.open('videocut'); };
      h.saveas = function (v) { V36M2.s.notepadSaveAs = v; v36m2Save(); };
      h.fullscreen = function () { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); };
      return [v34b2Group(_t('set_m2tools'), [
        v34b2Link('snip', _t('app_sniptool'), _t('v36m2_link_snip_d')),
        v34b2Link('paint', _t('app_paint2'), _t('v36m2_link_paint_d')),
        v34b2Link('organize', _t('app_deskorganizer'), _t('v36m2_link_org_d')),
        v34b2Link('video', _t('app_videohub'), _t('v36m2_link_video_d')),
        v34b2Link('cut', _t('app_videocut'), _t('v36m2_link_cut_d')),
        v34b2Switch('saveas', _t('v36m2_save_as'), _t('v36m2_saveas_d'), V36M2.s.notepadSaveAs),
        v34b2Link('fullscreen', _t('v36m2_f11'), _t('v36m2_f11_d'))
      ])];
    }
    return v36m2BuildOld.call(this, body, page);
  };

  /* ---------- 诊断与命令面板 ---------- */
  var v36m2ChecksOld = v34bChecks;
  v34bChecks = function () {
    return v36m2ChecksOld().concat([
      ['v36m2_c_snip', typeof v36m2RenderSnip === 'function'],
      ['v36m2_c_paint', typeof v36m2RenderPaint === 'function'],
      ['v36m2_c_video', typeof v36m2RenderVideoHub === 'function' && typeof v36m2RenderVideoCut === 'function']
    ]);
  };
  var v36m2CmdsOld = v27Commands;
  v27Commands = function () {
    return v36m2CmdsOld().concat([
      { id: 'app:sniptool', group: 'apps', label: _t('app_sniptool'), mark: 'SC' },
      { id: 'app:paint2', group: 'apps', label: _t('app_paint2'), mark: 'ART' },
      { id: 'app:deskorganizer', group: 'apps', label: _t('app_deskorganizer'), mark: 'ORG' },
      { id: 'app:videohub', group: 'apps', label: _t('app_videohub'), mark: 'VID' },
      { id: 'app:videocut', group: 'apps', label: _t('app_videocut'), mark: 'CUT' }
    ]);
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V36M2.types.indexOf(win.dataset.type) >= 0) AppWindows._renderContent(win, win.dataset.type, {});
    });
  });

/* ============================================================
     36.0 Build 70a — Thorough Update
     System refresh + shortcut map + settings portability
     ============================================================ */
  var V36M70A = {
    version: '36.0.0-build.70a+1',
    build: '70a',
    types: ['sysrefresh', 'shortcutmap', 'settingsport'],
    key: 'win11_v36m70a_state'
  };
  function v36m70aDefault() {
    return { visual: true, motion: true, focus: true, compact: false, lastRefresh: 0 };
  }
  V36M70A.s = v36m70aDefault();
  try {
    var _v36m70a = JSON.parse(localStorage.getItem(V36M70A.key) || '{}');
    if (_v36m70a && typeof _v36m70a === 'object') {
      Object.keys(V36M70A.s).forEach(function (k) { if (typeof _v36m70a[k] !== 'undefined') V36M70A.s[k] = _v36m70a[k]; });
    }
  } catch (e) {}
  function v36m70aSave() { try { localStorage.setItem(V36M70A.key, JSON.stringify(V36M70A.s)); } catch (e) {} }
  function v36m70aEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v36m70aT(k) { return _t(k) || k; }
  function v36m70aHead(title, sub, extra) {
    return '<div class="v29-head"><div><h2>' + v36m70aEsc(title) + '</h2><p>' + v36m70aEsc(sub) + '</p></div>' + (extra || '') + '</div>';
  }
  function v36m70aApply() {
    var b = document.body;
    b.classList.toggle('v70a-visual', !!V36M70A.s.visual);
    b.classList.toggle('v70a-motion', !!V36M70A.s.motion);
    b.classList.toggle('v70a-focus', !!V36M70A.s.focus);
    b.classList.toggle('v70a-compact', !!V36M70A.s.compact);
  }
  v36m70aApply();

  /* ---------- System Refresh ---------- */
  var V36M70A_ITEMS = [
    ['visual', 'v70a_r_visual', 'v70a_r_visual_d'],
    ['motion', 'v70a_r_motion', 'v70a_r_motion_d'],
    ['focus', 'v70a_r_focus', 'v70a_r_focus_d'],
    ['compact', 'v70a_r_compact', 'v70a_r_compact_d']
  ];
  function v36m70aRenderRefresh(body) {
    if (!body) return;
    body.className = 'v29-app v70a-refresh-app';
    body.innerHTML = v36m70aHead(v36m70aT('app_sysrefresh'), v36m70aT('v70a_refresh_sub'), '<span class="v70a-chip">70a</span>') +
      '<div class="v70a-hero"><div><span>' + v36m70aEsc(v36m70aT('v70a_thorough')) + '</span><b>Build 70a</b><p>' + v36m70aEsc(v36m70aT('v70a_hero_d')) + '</p></div>' +
      '<button data-r="all">' + v36m70aEsc(v36m70aT('v70a_apply_all')) + '</button></div>' +
      '<div class="v70a-items">' + V36M70A_ITEMS.map(function (x) {
        return '<label class="v70a-item"><span><b>' + v36m70aEsc(v36m70aT(x[1])) + '</b><small>' + v36m70aEsc(v36m70aT(x[2])) + '</small></span>' +
          '<input type="checkbox" data-r="' + x[0] + '" ' + (V36M70A.s[x[0]] ? 'checked' : '') + '></label>';
      }).join('') + '</div>' +
      '<div class="v70a-foot">' + v36m70aEsc(v36m70aT('v70a_last')) + ': ' + (V36M70A.s.lastRefresh ? new Date(V36M70A.s.lastRefresh).toLocaleString() : v36m70aT('v70a_never')) + '</div>';
    body.querySelectorAll('[data-r]').forEach(function (b) {
      b.onchange = function () {
        V36M70A.s[b.dataset.r] = b.checked; v36m70aSave(); v36m70aApply();
      };
    });
    var all = body.querySelector('[data-r="all"]');
    if (all) all.onclick = function () {
      V36M70A_ITEMS.forEach(function (x) {
        if (x[0] !== 'compact') V36M70A.s[x[0]] = true;
      });
      V36M70A.s.lastRefresh = Date.now(); v36m70aSave(); v36m70aApply(); v36m70aRenderRefresh(body);
      toast(v36m70aT('v70a_applied'));
    };
  }

  /* ---------- Shortcut Map ---------- */
  var V36M70A_KEYS = [
    ['F11', 'v70a_k_fullscreen'], ['Ctrl + K', 'v70a_k_search'], ['Esc', 'v70a_k_escape'],
    ['Win', 'v70a_k_start'], ['Ctrl + S', 'v70a_k_save']
  ];
  function v36m70aRenderShortcuts(body) {
    if (!body) return;
    body.className = 'v29-app v70a-shortcuts';
    body.innerHTML = v36m70aHead(v36m70aT('app_shortcutmap'), v36m70aT('v70a_shortcuts_sub'), '<span class="v70a-chip">' + V36M70A_KEYS.length + '</span>') +
      '<div class="v70a-keys">' + V36M70A_KEYS.map(function (k) {
        return '<div class="v70a-key"><kbd>' + v36m70aEsc(k[0]) + '</kbd><span>' + v36m70aEsc(v36m70aT(k[1])) + '</span></div>';
      }).join('') + '</div>';
  }

  /* ---------- Settings Portability ---------- */
  function v36m70aSettingsKeys() {
    return Object.keys(localStorage).filter(function (k) { return k.indexOf('win11_') === 0 || k.indexOf('winexplore_') === 0; }).sort();
  }
  function v36m70aRenderPort(body) {
    if (!body) return;
    body.className = 'v29-app v70a-port';
    body.innerHTML = v36m70aHead(v36m70aT('app_settingsport'), v36m70aT('v70a_port_sub'), '<span class="v70a-chip">JSON</span>') +
      '<div class="v70a-toolbar"><button data-port="export">' + v36m70aEsc(v36m70aT('v70a_export')) + '</button>' +
      '<label class="v70a-upload">' + v36m70aEsc(v36m70aT('v70a_import')) + '<input id="v70aImport" type="file" accept="application/json,.json" hidden></label>' +
      '<button data-port="reset">' + v36m70aEsc(v36m70aT('v70a_reset')) + '</button></div>' +
      '<div class="v70a-keys">' + (v36m70aSettingsKeys().map(function (k) {
        return '<div class="v70a-key"><b>' + v36m70aEsc(k) + '</b></div>';
      }).join('') || '<div class="v70a-key">' + v36m70aEsc(v36m70aT('v70a_no_keys')) + '</div>') + '</div>';
    body.querySelector('[data-port="export"]').onclick = function () {
      var data = {}; v36m70aSettingsKeys().forEach(function (k) { data[k] = localStorage.getItem(k); });
      var url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      var a = document.createElement('a'); a.href = url; a.download = 'winexplore-settings.json'; document.body.appendChild(a); a.click(); a.remove();
      toast(v36m70aT('v70a_export_done'));
    };
    var file = body.querySelector('#v70aImport');
    file.onchange = function () {
      var f = file.files && file.files[0]; if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var data = JSON.parse(reader.result || '{}');
          Object.keys(data).forEach(function (k) { if (k.indexOf('win11_') === 0 || k.indexOf('winexplore_') === 0) localStorage.setItem(k, data[k]); });
          toast(v36m70aT('v70a_import_done')); v36m70aRenderPort(body);
        } catch (e) { toast(v36m70aT('v70a_import_fail')); }
      };
      reader.readAsText(f);
    };
    body.querySelector('[data-port="reset"]').onclick = function () {
      if (!window.confirm(v36m70aT('v70a_reset_confirm'))) return;
      v36m70aSettingsKeys().forEach(function (k) { localStorage.removeItem(k); });
      toast(v36m70aT('v70a_reset_done')); v36m70aRenderPort(body);
    };
  }

  /* ---------- Global shortcuts ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (document.getElementById('notificationCenter').getAttribute('aria-hidden') === 'false') document.getElementById('notificationCenter').setAttribute('aria-hidden', 'true');
      if (document.getElementById('startMenu').getAttribute('aria-hidden') === 'false') document.getElementById('startMenu').setAttribute('aria-hidden', 'true');
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      document.getElementById('startMenu').setAttribute('aria-hidden', 'false');
      var s = document.getElementById('startSearch'); if (s) s.focus();
    }
  });

  /* ---------- 注册 ---------- */
  var v36m70aRenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'sysrefresh') return v36m70aRenderRefresh(win.querySelector('.win-body'));
    if (type === 'shortcutmap') return v36m70aRenderShortcuts(win.querySelector('.win-body'));
    if (type === 'settingsport') return v36m70aRenderPort(win.querySelector('.win-body'));
    return v36m70aRenderOld.call(this, win, type, opts);
  };
  var v36m70aTitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'sysrefresh') return v36m70aT('app_sysrefresh');
    if (type === 'shortcutmap') return v36m70aT('app_shortcutmap');
    if (type === 'settingsport') return v36m70aT('app_settingsport');
    return v36m70aTitleOld.call(this, type);
  };
  var v36m70aIconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'sysrefresh' || type === 'shortcutmap' || type === 'settingsport') {
      var color = type === 'sysrefresh' ? '#0067c0' : type === 'shortcutmap' ? '#f0a500' : '#8b5cf6';
      var glyph = type === 'sysrefresh' ? 'RF' : type === 'shortcutmap' ? 'KEY' : 'CFG';
      return '<svg viewBox="0 0 24 24"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.4" fill="' + color + '"/><text x="12" y="16" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">' + glyph + '</text></svg>';
    }
    return v36m70aIconOld.call(this, type);
  };
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(V36M70A.types);
  if (typeof V231_CATS !== 'undefined') {
    V231_CATS.sysrefresh = 'system'; V231_CATS.shortcutmap = 'system'; V231_CATS.settingsport = 'system';
  }

  /* ---------- 设置页 ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['systemupdate', 'set_systemupdate', '<svg viewBox="0 0 16 16"><path d="M8 2v4M8 10v4M2 8h4M10 8h4" stroke="currentColor" stroke-width="1.4"/></svg>']);
  }
  var v36m70aBuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'systemupdate' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.refresh = function () { AppWindows.open('sysrefresh'); };
      h.keys = function () { AppWindows.open('shortcutmap'); };
      h.port = function () { AppWindows.open('settingsport'); };
      h.visual = function (v) { V36M70A.s.visual = v; v36m70aSave(); v36m70aApply(); };
      h.motion = function (v) { V36M70A.s.motion = v; v36m70aSave(); v36m70aApply(); };
      return [v34b2Group(_t('set_systemupdate'), [
        '<div class="v34b2-card v34b2-row" data-search="build"><div class="v34b2-row-text"><b>' + v36m70aEsc(v36m70aT('v70a_build')) + '</b><span>36.0.0-build.70a+1</span></div><b class="v34b2-value">70a</b></div>',
        v34b2Link('refresh', _t('app_sysrefresh'), _t('v70a_link_refresh_d')),
        v34b2Link('keys', _t('app_shortcutmap'), _t('v70a_link_keys_d')),
        v34b2Link('port', _t('app_settingsport'), _t('v70a_link_port_d')),
        v34b2Switch('visual', _t('v70a_r_visual'), _t('v70a_r_visual_d'), V36M70A.s.visual),
        v34b2Switch('motion', _t('v70a_r_motion'), _t('v70a_r_motion_d'), V36M70A.s.motion)
      ])];
    }
    return v36m70aBuildOld.call(this, body, page);
  };

  /* ---------- 诊断与命令面板 ---------- */
  var v36m70aChecksOld = v34bChecks;
  v34bChecks = function () {
    return v36m70aChecksOld().concat([
      ['v70a_c_refresh', typeof v36m70aRenderRefresh === 'function'],
      ['v70a_c_keys', V36M70A_KEYS.length >= 5],
      ['v70a_c_port', typeof v36m70aRenderPort === 'function']
    ]);
  };
  var v36m70aCmdsOld = v27Commands;
  v27Commands = function () {
    return v36m70aCmdsOld().concat([
      { id: 'app:sysrefresh', group: 'apps', label: _t('app_sysrefresh'), mark: 'RF' },
      { id: 'app:shortcutmap', group: 'apps', label: _t('app_shortcutmap'), mark: 'KEY' },
      { id: 'app:settingsport', group: 'apps', label: _t('app_settingsport'), mark: 'CFG' }
    ]);
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V36M70A.types.indexOf(win.dataset.type) >= 0) AppWindows._renderContent(win, win.dataset.type, {});
    });
  });

/* ============================================================
     36.0 Beta 1 — public beta
     Beta center + feedback + known issues + channels
     ============================================================ */
  var V36B1 = {
    version: '36.0.0-beta.1-1',
    build: 'B1',
    types: ['betacenter', 'feedback', 'knownissues', 'channels'],
    key: 'win11_v36b1_state'
  };
  function v36b1Default() {
    return {
      channel: 'beta',
      signed: false,
      includeDiagnostics: true,
      feedback: [
        { id: 'fb1', cat: 'feature', title: 'Video trim export', body: 'Keep the in/out trim flow in the Beta build.', votes: 12, status: 'triaged' },
        { id: 'fb2', cat: 'ui', title: 'Unified corners', body: 'The 70a visual refresh looks consistent.', votes: 8, status: 'new' }
      ]
    };
  }
  V36B1.s = v36b1Default();
  try {
    var _v36b1 = JSON.parse(localStorage.getItem(V36B1.key) || '{}');
    if (_v36b1 && typeof _v36b1 === 'object') {
      ['channel', 'signed', 'includeDiagnostics', 'feedback'].forEach(function (k) {
        if (typeof _v36b1[k] !== 'undefined') V36B1.s[k] = _v36b1[k];
      });
    }
  } catch (e) {}
  function v36b1Save() { try { localStorage.setItem(V36B1.key, JSON.stringify(V36B1.s)); } catch (e) {} }
  function v36b1Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v36b1T(k) { return _t(k) || k; }
  function v36b1Head(title, sub, extra) {
    return '<div class="v29-head"><div><h2>' + v36b1Esc(title) + '</h2><p>' + v36b1Esc(sub) + '</p></div>' + (extra || '') + '</div>';
  }
  function v36b1Uid(p) { return p + Date.now() + Math.floor(Math.random() * 999); }

  /* ---------- Beta Center ---------- */
  function v36b1RenderCenter(body) {
    if (!body) return;
    body.className = 'v29-app v36b1-app';
    body.innerHTML = v36b1Head(v36b1T('app_betacenter'), v36b1T('v36b1_center_sub'), '<span class="v36b1-chip">BETA 1</span>') +
      '<div class="v36b1-hero"><div><span>' + v36b1Esc(v36b1T('v36b1_channel')) + '</span><b>36.0 Beta 1</b>' +
      '<p>' + v36b1Esc(v36b1T('v36b1_hero_d')) + '</p></div><button data-b="feedback">' + v36b1Esc(v36b1T('v36b1_send_feedback')) + '</button></div>' +
      '<div class="v36b1-cards">' +
        '<button class="v36b1-card" data-b="feedback"><b>' + v36b1Esc(v36b1T('app_feedback')) + '</b><span>' + V36B1.s.feedback.length + '</span></button>' +
        '<button class="v36b1-card" data-b="issues"><b>' + v36b1Esc(v36b1T('app_knownissues')) + '</b><span>4</span></button>' +
        '<button class="v36b1-card" data-b="channels"><b>' + v36b1Esc(v36b1T('app_channels')) + '</b><span>' + v36b1Esc(V36B1.s.channel) + '</span></button>' +
      '</div>' +
      '<div class="v36b1-sign' + (V36B1.s.signed ? ' on' : '') + '"><div><b>' + v36b1Esc(v36b1T('v36b1_signoff')) + '</b><p>' + v36b1Esc(v36b1T(V36B1.s.signed ? 'v36b1_signed_d' : 'v36b1_unsigned_d')) + '</p></div>' +
      '<button data-b="sign">' + v36b1Esc(v36b1T(V36B1.s.signed ? 'v36b1_undo' : 'v36b1_sign')) + '</button></div>';
    body.querySelectorAll('[data-b]').forEach(function (b) {
      b.onclick = function () {
        if (b.dataset.b === 'sign') { V36B1.s.signed = !V36B1.s.signed; v36b1Save(); v36b1RenderCenter(body); return; }
        AppWindows.open(b.dataset.b);
      };
    });
  }

  /* ---------- Feedback Hub ---------- */
  var V36B1_CATS = ['bug', 'feature', 'ui', 'other'];
  function v36b1RenderFeedback(body) {
    if (!body) return;
    body.className = 'v29-app v36b1-feedback';
    body.innerHTML = v36b1Head(v36b1T('app_feedback'), v36b1T('v36b1_feedback_sub'), '<span class="v36b1-chip">' + V36B1.s.feedback.length + '</span>') +
      '<div class="v36b1-form"><select id="v36b1Cat">' + V36B1_CATS.map(function (c) { return '<option value="' + c + '">' + v36b1Esc(v36b1T('v36b1_cat_' + c)) + '</option>'; }).join('') + '</select>' +
      '<input id="v36b1Title" placeholder="' + v36b1Esc(v36b1T('v36b1_fb_title')) + '">' +
      '<textarea id="v36b1Body" placeholder="' + v36b1Esc(v36b1T('v36b1_fb_body')) + '"></textarea>' +
      '<button data-f="submit">' + v36b1Esc(v36b1T('v36b1_submit')) + '</button></div>' +
      '<div class="v36b1-list">' + V36B1.s.feedback.map(function (f) {
        return '<article class="v36b1-fb"><div><b>' + v36b1Esc(f.title) + '</b><small>' + v36b1Esc(v36b1T('v36b1_cat_' + f.cat)) + ' · ' + v36b1Esc(v36b1T('v36b1_' + f.status)) + '</small><p>' + v36b1Esc(f.body) + '</p></div>' +
          '<button data-vote="' + f.id + '">▲ ' + f.votes + '</button></article>';
      }).join('') + '</div>';
    body.querySelector('[data-f="submit"]').onclick = function () {
      var title = body.querySelector('#v36b1Title').value.trim();
      var text = body.querySelector('#v36b1Body').value.trim();
      if (!title) { toast(v36b1T('v36b1_fb_title')); return; }
      V36B1.s.feedback.unshift({ id: v36b1Uid('fb-'), cat: body.querySelector('#v36b1Cat').value, title: title, body: text, votes: 1, status: 'new' });
      v36b1Save(); v36b1RenderFeedback(body); toast(v36b1T('v36b1_submitted'));
    };
    body.querySelectorAll('[data-vote]').forEach(function (b) {
      b.onclick = function () {
        var f = V36B1.s.feedback.filter(function (x) { return x.id === b.dataset.vote; })[0];
        if (f) { f.votes++; v36b1Save(); v36b1RenderFeedback(body); }
      };
    });
  }

  /* ---------- Known Issues ---------- */
  var V36B1_ISSUES = [
    ['v36b1_i1', 'v36b1_i1_d', 'high'], ['v36b1_i2', 'v36b1_i2_d', 'medium'],
    ['v36b1_i3', 'v36b1_i3_d', 'medium'], ['v36b1_i4', 'v36b1_i4_d', 'low']
  ];
  function v36b1RenderIssues(body) {
    if (!body) return;
    body.className = 'v29-app v36b1-issues';
    body.innerHTML = v36b1Head(v36b1T('app_knownissues'), v36b1T('v36b1_issues_sub'), '<span class="v36b1-chip">4</span>') +
      '<div class="v36b1-issues">' + V36B1_ISSUES.map(function (x) {
        return '<article class="v36b1-issue ' + x[2] + '"><b>' + v36b1Esc(v36b1T(x[0])) + '</b><p>' + v36b1Esc(v36b1T(x[1])) + '</p><em>' + v36b1Esc(v36b1T('v36b1_' + x[2])) + '</em></article>';
      }).join('') + '</div>';
  }

  /* ---------- Channels ---------- */
  var V36B1_CHANNELS = ['releasepreview', 'beta', 'dev'];
  function v36b1RenderChannels(body) {
    if (!body) return;
    body.className = 'v29-app v36b1-channels';
    body.innerHTML = v36b1Head(v36b1T('app_channels'), v36b1T('v36b1_channels_sub'), '<span class="v36b1-chip">' + v36b1Esc(V36B1.s.channel) + '</span>') +
      '<div class="v36b1-channels">' + V36B1_CHANNELS.map(function (c) {
        return '<button class="v36b1-channel' + (V36B1.s.channel === c ? ' on' : '') + '" data-ch="' + c + '"><b>' + v36b1Esc(v36b1T('v36b1_ch_' + c)) + '</b><span>' + v36b1Esc(v36b1T('v36b1_ch_' + c + '_d')) + '</span></button>';
      }).join('') + '</div>' +
      '<label class="v36b1-set"><span>' + v36b1Esc(v36b1T('v36b1_diag')) + '</span><input type="checkbox" id="v36b1Diag" ' + (V36B1.s.includeDiagnostics ? 'checked' : '') + '></label>';
    body.querySelectorAll('[data-ch]').forEach(function (b) {
      b.onclick = function () { V36B1.s.channel = b.dataset.ch; v36b1Save(); v36b1RenderChannels(body); toast(v36b1T('v36b1_channel_saved')); };
    });
    body.querySelector('#v36b1Diag').onchange = function () { V36B1.s.includeDiagnostics = this.checked; v36b1Save(); };
  }

  /* ---------- 注册 ---------- */
  var v36b1RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'betacenter') return v36b1RenderCenter(win.querySelector('.win-body'));
    if (type === 'feedback') return v36b1RenderFeedback(win.querySelector('.win-body'));
    if (type === 'knownissues') return v36b1RenderIssues(win.querySelector('.win-body'));
    if (type === 'channels') return v36b1RenderChannels(win.querySelector('.win-body'));
    return v36b1RenderOld.call(this, win, type, opts);
  };
  var v36b1TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'betacenter') return v36b1T('app_betacenter');
    if (type === 'feedback') return v36b1T('app_feedback');
    if (type === 'knownissues') return v36b1T('app_knownissues');
    if (type === 'channels') return v36b1T('app_channels');
    return v36b1TitleOld.call(this, type);
  };
  var v36b1IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (V36B1.types.indexOf(type) >= 0) {
      var map = { betacenter: ['#0067c0', 'B1'], feedback: ['#0f9d58', 'FB'], knownissues: ['#c2410c', '!'], channels: ['#8b5cf6', 'CH'] };
      var d = map[type];
      return '<svg viewBox="0 0 24 24"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.4" fill="' + d[0] + '"/><text x="12" y="16" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">' + d[1] + '</text></svg>';
    }
    return v36b1IconOld.call(this, type);
  };
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(V36B1.types);
  if (typeof V231_CATS !== 'undefined') V36B1.types.forEach(function (t) { V231_CATS[t] = 'system'; });

  /* ---------- 设置页 ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['beta', 'set_beta', '<svg viewBox="0 0 16 16"><path d="M8 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M8 5v6" stroke="currentColor" stroke-width="1.2"/></svg>']);
  }
  var v36b1BuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'beta' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.center = function () { AppWindows.open('betacenter'); };
      h.feedback = function () { AppWindows.open('feedback'); };
      h.issues = function () { AppWindows.open('knownissues'); };
      h.channels = function () { AppWindows.open('channels'); };
      h.sign = function (v) { V36B1.s.signed = v; v36b1Save(); };
      return [v34b2Group(_t('set_beta'), [
        '<div class="v34b2-card v34b2-row" data-search="build"><div class="v34b2-row-text"><b>' + v36b1Esc(v36b1T('v36b1_build')) + '</b><span>36.0.0-beta.1-1</span></div><b class="v34b2-value">B1</b></div>',
        v34b2Link('center', _t('app_betacenter'), _t('v36b1_link_center_d')),
        v34b2Link('feedback', _t('app_feedback'), _t('v36b1_link_feedback_d')),
        v34b2Link('issues', _t('app_knownissues'), _t('v36b1_link_issues_d')),
        v34b2Link('channels', _t('app_channels'), _t('v36b1_link_channels_d')),
        v34b2Switch('sign', _t('v36b1_signoff'), _t('v36b1_signoff_d'), V36B1.s.signed)
      ])];
    }
    return v36b1BuildOld.call(this, body, page);
  };

  /* ---------- 诊断与命令面板 ---------- */
  var v36b1ChecksOld = v34bChecks;
  v34bChecks = function () {
    return v36b1ChecksOld().concat([
      ['v36b1_c_center', typeof v36b1RenderCenter === 'function'],
      ['v36b1_c_feedback', Array.isArray(V36B1.s.feedback)],
      ['v36b1_c_channels', V36B1_CHANNELS.indexOf(V36B1.s.channel) >= 0]
    ]);
  };
  var v36b1CmdsOld = v27Commands;
  v27Commands = function () {
    return v36b1CmdsOld().concat(V36B1.types.map(function (t) {
      return { id: 'app:' + t, group: 'apps', label: _t('app_' + t), mark: t === 'betacenter' ? 'B1' : t === 'feedback' ? 'FB' : t === 'knownissues' ? '!' : 'CH' };
    }));
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (V36B1.types.indexOf(win.dataset.type) >= 0) AppWindows._renderContent(win, win.dataset.type, {});
    });
  });

/* ============================================================
     Windows Simulator Tester — Beta 26310.2102
     ============================================================ */
  var SPLIT_INFO = {
    name: 'Windows Simulator Tester', channel: 'Tester', version: '26310.2102',
    full: '36.0.26310.2102', remote: 'Windows-Simulator-Tester', types: ['buildinfo'],
    key: 'win11_split_state'
  };
  function vSplitT(k) { return _t(k) || k; }
  function vSplitEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function vSplitRender(body) {
    if (!body) return;
    body.className = 'v29-app v-split-app';
    body.innerHTML = '<div class="v29-head"><div><h2>' + vSplitEsc(vSplitT('app_buildinfo')) + '</h2><p>' + vSplitEsc(vSplitT('v split_sub')) + '</p></div><span class="v-split-chip">' + vSplitEsc(SPLIT_INFO.channel) + '</span></div>' +
      '<div class="v-split-hero"><span>' + vSplitEsc(SPLIT_INFO.name) + '</span><b>' + vSplitEsc(SPLIT_INFO.version) + '</b><p>' + vSplitEsc(SPLIT_INFO.full) + '</p></div>' +
      '<div class="v-split-grid">' +
        '<div><span>' + vSplitEsc(vSplitT('v split_channel')) + '</span><b>' + vSplitEsc(SPLIT_INFO.channel) + '</b></div>' +
        '<div><span>' + vSplitEsc(vSplitT('v split_build')) + '</span><b>' + vSplitEsc(SPLIT_INFO.full) + '</b></div>' +
        '<div><span>' + vSplitEsc(vSplitT('v split_repo')) + '</span><b>' + vSplitEsc(SPLIT_INFO.remote) + '</b></div>' +
      '</div>';
  }
  var vSplitRenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'buildinfo') return vSplitRender(win.querySelector('.win-body'));
    return vSplitRenderOld.call(this, win, type, opts);
  };
  var vSplitTitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'buildinfo') return vSplitT('app_buildinfo');
    return vSplitTitleOld.call(this, type);
  };
  var vSplitIconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'buildinfo') return '<svg viewBox="0 0 24 24"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.4" fill="#0067c0"/><text x="12" y="16" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">INFO</text></svg>';
    return vSplitIconOld.call(this, type);
  };
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(SPLIT_INFO.types);
  if (typeof V231_CATS !== 'undefined') V231_CATS.buildinfo = 'system';
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['buildinfo', 'set_buildinfo', '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M8 7v5M8 4.5v.5" stroke="currentColor" stroke-width="1.2"/></svg>']);
  }
  var vSplitBuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'buildinfo' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.info = function () { AppWindows.open('buildinfo'); };
      return [v34b2Group(_t('set_buildinfo'), [
        '<div class="v34b2-card v34b2-row" data-search="build"><div class="v34b2-row-text"><b>' + vSplitEsc(vSplitT('v split_build')) + '</b><span>' + vSplitEsc(SPLIT_INFO.full) + '</span></div><b class="v34b2-value">' + vSplitEsc(SPLIT_INFO.channel) + '</b></div>',
        v34b2Link('info', _t('app_buildinfo'), _t('v split_info_d'))
      ])];
    }
    return vSplitBuildOld.call(this, body, page);
  };
  var vSplitChecksOld = v34bChecks;
  v34bChecks = function () { return vSplitChecksOld().concat([['v split_c_build', typeof vSplitRender === 'function']]); };
  var vSplitCmdsOld = v27Commands;
  v27Commands = function () { return vSplitCmdsOld().concat([{ id: 'app:buildinfo', group: 'apps', label: _t('app_buildinfo'), mark: 'INFO' }]); };

/* ============================================================
     Windows Simulator Dev 26320.2410
     Real files, removable media, real snipping, Base64 and web
     ============================================================ */
  var VDEV2410 = {
    version: '36.0.26320.2410',
    types: ['realfile', 'removable', 'base64'],
    key: 'win11_dev2410_state',
    files: [],
    devices: []
  };
  function vDevT(k) { return _t(k) || k; }
  function vDevEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function vDevSize(n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }
  function vDevDownload(data, name, type) {
    var url = typeof data === 'string' && data.indexOf('data:') === 0 ? data : URL.createObjectURL(new Blob([data], { type: type || 'application/octet-stream' }));
    var a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function vDevHead(title, sub, extra) {
    return '<div class="v29-head"><div><h2>' + vDevEsc(title) + '</h2><p>' + vDevEsc(sub) + '</p></div>' + (extra || '') + '</div>';
  }
  function vDevChip(text) { return '<span class="dev-chip">' + vDevEsc(text) + '</span>'; }

  /* ---------- Real files ---------- */
  function vDevFileRow(f, i) {
    return '<div class="dev-row"><span class="dev-file-icon">' + (/\.(png|jpg|jpeg|gif|webp)$/i.test(f.name) ? 'IMG' : 'TXT') + '</span>' +
      '<div><b>' + vDevEsc(f.name) + '</b><small>' + vDevSize(f.size) + ' · ' + vDevEsc(f.type || 'file') + '</small></div>' +
      '<button data-view="' + i + '">' + vDevEsc(vDevT('dev_view')) + '</button></div>';
  }
  function vDevRenderFiles(body) {
    if (!body) return;
    body.className = 'v29-app dev-app';
    body.innerHTML = vDevHead(vDevT('app_realfile'), vDevT('dev_files_sub'), vDevChip('FILE API')) +
      '<div class="dev-tools"><label class="dev-btn">' + vDevEsc(vDevT('dev_open_file')) + '<input id="devFileInput" type="file" multiple hidden></label>' +
      (window.showOpenFilePicker ? '<button id="devNativeOpen">' + vDevEsc(vDevT('dev_native_open')) + '</button>' : '') +
      '<button id="devSaveText">' + vDevEsc(vDevT('dev_save_text')) + '</button></div>' +
      '<div class="dev-drop" id="devDrop">' + vDevEsc(vDevT('dev_drop')) + '</div>' +
      '<div class="dev-list">' + (VDEV2410.files.length ? VDEV2410.files.map(vDevFileRow).join('') : '<div class="dev-empty">' + vDevEsc(vDevT('dev_no_files')) + '</div>') + '</div>' +
      '<textarea id="devFileText" class="dev-text" placeholder="' + vDevEsc(vDevT('dev_file_text')) + '"></textarea>';
    var input = body.querySelector('#devFileInput');
    if (input) input.onchange = function () { vDevAddFiles(Array.prototype.slice.call(input.files || []), body); };
    var drop = body.querySelector('#devDrop');
    drop.ondragover = function (e) { e.preventDefault(); };
    drop.ondrop = function (e) { e.preventDefault(); vDevAddFiles(Array.prototype.slice.call(e.dataTransfer.files || []), body); };
    var nativeOpen = body.querySelector('#devNativeOpen');
    if (nativeOpen) nativeOpen.onclick = function () {
      window.showOpenFilePicker({ multiple: true }).then(function (handles) {
        Promise.all(handles.map(function (h) { return h.getFile(); })).then(function (files) { vDevAddFiles(files, body); });
      }).catch(function () {});
    };
    body.querySelector('#devSaveText').onclick = function () {
      var text = body.querySelector('#devFileText').value || '';
      var name = 'winexplore-note.txt';
      if (window.showSaveFilePicker) {
        window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Text', accept: { 'text/plain': ['.txt'] } }] }).then(function (h) {
          return h.createWritable().then(function (w) { return w.write(text).then(function () { return w.close(); }); });
        }).then(function () { toast(vDevT('dev_saved')); }).catch(function () {});
      } else { vDevDownload(text, name, 'text/plain;charset=utf-8'); toast(vDevT('dev_saved')); }
    };
    body.querySelectorAll('[data-view]').forEach(function (b) {
      b.onclick = function () {
        var f = VDEV2410.files[Number(b.dataset.view)]; if (!f) return;
        var reader = new FileReader();
        reader.onload = function () { body.querySelector('#devFileText').value = String(reader.result || '').slice(0, 200000); };
        reader.readAsText(f);
      };
    });
  }
  function vDevAddFiles(files, body) {
    files.forEach(function (f) { VDEV2410.files.unshift({ name: f.name, size: f.size, type: f.type, file: f }); });
    VDEV2410.files = VDEV2410.files.slice(0, 30);
    vDevRenderFiles(body);
    toast(vDevT('dev_files_added'));
  }

  /* ---------- Removable media ---------- */
  function vDevRenderRemovable(body) {
    if (!body) return;
    body.className = 'v29-app dev-app';
    body.innerHTML = vDevHead(vDevT('app_removable'), vDevT('dev_removable_sub'), vDevChip('USB / CD')) +
      '<div class="dev-tools"><label class="dev-btn">' + vDevEsc(vDevT('dev_pick_volume')) + '<input id="devVolumeInput" type="file" webkitdirectory multiple hidden></label>' +
      '<button id="devUsbScan">' + vDevEsc(vDevT('dev_usb_scan')) + '</button></div>' +
      '<div class="dev-list" id="devVolumeList">' + VDEV2410.files.slice(0, 20).map(function (f) {
        return '<div class="dev-row"><span class="dev-file-icon">VOL</span><div><b>' + vDevEsc(f.name) + '</b><small>' + vDevSize(f.size) + '</small></div></div>';
      }).join('') || '<div class="dev-empty">' + vDevEsc(vDevT('dev_no_volume')) + '</div>' + '</div>' +
      '<div class="dev-list" id="devUsbList">' + (VDEV2410.devices.length ? VDEV2410.devices.map(function (d) {
        return '<div class="dev-row"><span class="dev-file-icon">USB</span><div><b>' + vDevEsc(d.productName || 'USB device') + '</b><small>' + vDevEsc(String(d.vendorId || '')) + ':' + vDevEsc(String(d.productId || '')) + '</small></div></div>';
      }).join('') : '<div class="dev-empty">' + vDevEsc(vDevT('dev_no_usb')) + '</div>') + '</div>';
    var vi = body.querySelector('#devVolumeInput');
    if (vi) vi.onchange = function () {
      VDEV2410.files = Array.prototype.slice.call(vi.files || []).map(function (f) {
        return { name: f.webkitRelativePath || f.name, size: f.size, type: f.type, file: f };
      }).slice(0, 100);
      vDevRenderRemovable(body); toast(vDevT('dev_volume_read'));
    };
    body.querySelector('#devUsbScan').onclick = function () {
      if (!navigator.usb) { toast(vDevT('dev_usb_unsupported')); return; }
      navigator.usb.getDevices().then(function (ds) {
        if (!ds.length && navigator.usb.requestDevice) return navigator.usb.requestDevice({ filters: [] }).then(function (d) { return [d]; });
        return ds;
      }).then(function (ds) { VDEV2410.devices = ds; vDevRenderRemovable(body); }).catch(function () {});
    };
  }

  /* ---------- Base64 ---------- */
  function vDevB64(bytes) {
    var bin = '', i, c;
    for (i = 0; i < bytes.length; i += 0x8000) {
      c = Array.prototype.slice.call(bytes.subarray(i, i + 0x8000));
      bin += String.fromCharCode.apply(null, c);
    }
    return btoa(bin);
  }
  function vDevUnb64(s) {
    var bin = atob(s.replace(/\s/g, '')), out = new Uint8Array(bin.length), i;
    for (i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function vDevRenderBase64(body) {
    if (!body) return;
    body.className = 'v29-app dev-app';
    body.innerHTML = vDevHead(vDevT('app_base64'), vDevT('dev_b64_sub'), vDevChip('BASE64')) +
      '<div class="dev-tabs"><button data-b64="text" class="on">' + vDevEsc(vDevT('dev_b64_text')) + '</button><button data-b64="file">' + vDevEsc(vDevT('dev_b64_file')) + '</button></div>' +
      '<div id="devB64TextPanel"><textarea id="devB64In" placeholder="' + vDevEsc(vDevT('dev_b64_in')) + '"></textarea>' +
      '<div class="dev-tools"><button id="devB64Encode">' + vDevEsc(vDevT('dev_encode')) + '</button><button id="devB64Decode">' + vDevEsc(vDevT('dev_decode')) + '</button></div>' +
      '<textarea id="devB64Out" placeholder="' + vDevEsc(vDevT('dev_b64_out')) + '"></textarea></div>' +
      '<div id="devB64FilePanel" hidden><label class="dev-btn">' + vDevEsc(vDevT('dev_pick_file')) + '<input id="devB64File" type="file" hidden></label>' +
      '<textarea id="devB64FileOut" placeholder="' + vDevEsc(vDevT('dev_b64_out')) + '"></textarea>' +
      '<div class="dev-tools"><button id="devB64ToFile">' + vDevEsc(vDevT('dev_b64_to_file')) + '</button></div></div>';
    body.querySelectorAll('[data-b64]').forEach(function (b) {
      b.onclick = function () {
        body.querySelectorAll('[data-b64]').forEach(function (x) { x.classList.toggle('on', x === b); });
        body.querySelector('#devB64TextPanel').hidden = b.dataset.b64 !== 'text';
        body.querySelector('#devB64FilePanel').hidden = b.dataset.b64 !== 'file';
      };
    });
    body.querySelector('#devB64Encode').onclick = function () {
      body.querySelector('#devB64Out').value = vDevB64(new TextEncoder().encode(body.querySelector('#devB64In').value));
    };
    body.querySelector('#devB64Decode').onclick = function () {
      try {
        var bytes = vDevUnb64(body.querySelector('#devB64In').value);
        body.querySelector('#devB64Out').value = new TextDecoder().decode(bytes);
      } catch (e) { toast(vDevT('dev_b64_fail')); }
    };
    body.querySelector('#devB64File').onchange = function () {
      var f = this.files && this.files[0]; if (!f) return;
      var reader = new FileReader();
      reader.onload = function () { body.querySelector('#devB64FileOut').value = vDevB64(new Uint8Array(reader.result)); };
      reader.readAsArrayBuffer(f);
    };
    body.querySelector('#devB64ToFile').onclick = function () {
      try { vDevDownload(vDevUnb64(body.querySelector('#devB64FileOut').value), 'decoded.bin'); }
      catch (e) { toast(vDevT('dev_b64_fail')); }
    };
  }

  /* ---------- Real snipping ---------- */
  var VDEV_SNIP = { stream: null, rect: null, start: null, drawing: false, canvas: null };
  function vDevRenderSnip(body) {
    if (!body) return;
    body.className = 'v29-app dev-app';
    body.innerHTML = vDevHead(vDevT('app_sniptool'), vDevT('dev_snip_sub'), vDevChip('LIVE')) +
      '<div class="dev-tools"><button id="devSnipCapture">' + vDevEsc(vDevT('dev_snip_capture')) + '</button>' +
      '<button id="devSnipFull">' + vDevEsc(vDevT('dev_snip_full')) + '</button>' +
      '<button id="devSnipCrop">' + vDevEsc(vDevT('dev_snip_crop')) + '</button>' +
      '<button id="devSnipCopy">' + vDevEsc(vDevT('dev_snip_copy')) + '</button></div>' +
      '<div class="dev-stage" id="devSnipStage"><canvas id="devSnipCanvas" width="900" height="520"></canvas><div class="dev-crop" id="devCrop"></div></div>' +
      '<div class="dev-hint" id="devSnipHint">' + vDevEsc(vDevT('dev_snip_hint')) + '</div>';
    var canvas = body.querySelector('#devSnipCanvas'), ctx = canvas.getContext('2d'), crop = body.querySelector('#devCrop'), hint = body.querySelector('#devSnipHint');
    VDEV_SNIP.canvas = canvas;
    ctx.fillStyle = '#eef3fb'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#9aa8b8'; ctx.font = '15px Segoe UI'; ctx.textAlign = 'center';
    ctx.fillText(vDevT('dev_snip_placeholder'), canvas.width / 2, canvas.height / 2);
    function setRect() {
      if (!VDEV_SNIP.rect) return;
      var r = VDEV_SNIP.rect;
      crop.style.left = r.x + 'px'; crop.style.top = r.y + 'px';
      crop.style.width = r.w + 'px'; crop.style.height = r.h + 'px';
    }
    function pos(e) {
      var b = canvas.getBoundingClientRect();
      return { x: Math.max(0, Math.min(canvas.width, (e.clientX - b.left) * canvas.width / b.width)), y: Math.max(0, Math.min(canvas.height, (e.clientY - b.top) * canvas.height / b.height)) };
    }
    canvas.onmousedown = function (e) { var p = pos(e); VDEV_SNIP.start = p; VDEV_SNIP.rect = { x: p.x, y: p.y, w: 0, h: 0 }; VDEV_SNIP.drawing = true; setRect(); };
    canvas.onmousemove = function (e) {
      if (!VDEV_SNIP.drawing) return;
      var p = pos(e), s = VDEV_SNIP.start;
      VDEV_SNIP.rect = { x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) };
      setRect();
    };
    window.addEventListener('mouseup', function () { VDEV_SNIP.drawing = false; });
    function cropped() {
      var r = VDEV_SNIP.rect;
      if (!r || r.w < 2 || r.h < 2) return null;
      var c = document.createElement('canvas'); c.width = r.w; c.height = r.h;
      c.getContext('2d').drawImage(canvas, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
      return c;
    }
    body.querySelector('#devSnipCapture').onclick = function () {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { toast(vDevT('dev_snip_unsupported')); return; }
      navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 1 } }).then(function (stream) {
        VDEV_SNIP.stream = stream;
        var video = document.createElement('video'); video.srcObject = stream; video.play();
        video.onloadedmetadata = function () {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          hint.textContent = vDevT('dev_snip_done');
          stream.getTracks().forEach(function (t) { t.stop(); });
          VDEV_SNIP.stream = null;
        };
      }).catch(function () { toast(vDevT('dev_snip_cancel')); });
    };
    body.querySelector('#devSnipFull').onclick = function () { vDevDownload(canvas.toDataURL('image/png'), 'dev-full-snip.png'); };
    body.querySelector('#devSnipCrop').onclick = function () {
      var c = cropped(); if (!c) { toast(vDevT('dev_snip_no_crop')); return; }
      vDevDownload(c.toDataURL('image/png'), 'dev-crop-snip.png');
    };
    body.querySelector('#devSnipCopy').onclick = function () {
      var c = cropped() || canvas;
      if (!navigator.clipboard || !window.ClipboardItem) { toast(vDevT('dev_copy_unsupported')); return; }
      c.toBlob(function (blob) { navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(function () { toast(vDevT('dev_copied')); }).catch(function () {}); });
    };
  }

  /* ---------- Browser with allowed real pages ---------- */
  var VDEV_ALLOWED = ['example.com', 'www.example.com', 'www.w3.org', 'developer.mozilla.org', 'en.wikipedia.org', 'www.wikipedia.org'];
  function vDevAllowed(url) {
    try {
      var u = new URL(url);
      return u.protocol === 'https:' && VDEV_ALLOWED.some(function (h) { return u.hostname === h || u.hostname.endsWith('.' + h); });
    } catch (e) { return false; }
  }
  var vDevEdgeOld = AppWindows._renderEdge;
  function vDevRenderEdge(body, url) {
    var target = url || 'https://example.com/';
    body.className = 'v29-app dev-browser';
    body.innerHTML = vDevHead(vDevT('app_realbrowser'), vDevT('dev_browser_sub'), vDevChip('IFRAME')) +
      '<div class="dev-address"><button id="devBack">' + vDevEsc(vDevT('dev_back')) + '</button><input id="devUrl" value="' + vDevEsc(target) + '"><button id="devGo">' + vDevEsc(vDevT('dev_go')) + '</button><a id="devExternal" target="_blank" rel="noopener">' + vDevEsc(vDevT('dev_external')) + '</a></div>' +
      '<div class="dev-quick">' + VDEV_ALLOWED.slice(0, 4).map(function (h) {
        return '<button data-url="https://' + h + '/">' + vDevEsc(h) + '</button>';
      }).join('') + '</div>' +
      '<div id="devBrowserNotice" class="dev-hint"></div>' +
      '<iframe id="devFrame" title="simulated browser" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe>';
    var frame = body.querySelector('#devFrame'), input = body.querySelector('#devUrl'), notice = body.querySelector('#devBrowserNotice'), ext = body.querySelector('#devExternal');
    function go(u) {
      input.value = u; ext.href = u;
      if (!vDevAllowed(u)) {
        frame.removeAttribute('src');
        notice.textContent = vDevT('dev_blocked');
        return;
      }
      notice.textContent = vDevT('dev_frame_note');
      frame.src = u;
    }
    body.querySelector('#devGo').onclick = function () { go(input.value.trim()); };
    input.onkeydown = function (e) { if (e.key === 'Enter') go(input.value.trim()); };
    body.querySelector('#devBack').onclick = function () { if (frame.contentWindow && frame.contentWindow.history.length > 1) frame.contentWindow.history.back(); };
    body.querySelectorAll('[data-url]').forEach(function (b) { b.onclick = function () { go(b.dataset.url); }; });
    go(target);
  }

  /* ---------- Register ---------- */
  var vDevRenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    var body = win.querySelector('.win-body');
    if (type === 'realfile') return vDevRenderFiles(body);
    if (type === 'removable') return vDevRenderRemovable(body);
    if (type === 'base64') return vDevRenderBase64(body);
    if (type === 'sniptool') return vDevRenderSnip(body);
    if (type === 'edge') return vDevRenderEdge(body, opts && opts.url);
    return vDevRenderOld.call(this, win, type, opts);
  };
  var vDevTitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'realfile') return vDevT('app_realfile');
    if (type === 'removable') return vDevT('app_removable');
    if (type === 'base64') return vDevT('app_base64');
    if (type === 'edge') return vDevT('app_realbrowser');
    return vDevTitleOld.call(this, type);
  };
  var vDevIconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'realfile') return vDevIcon('#0f9d58', 'FILE');
    if (type === 'removable') return vDevIcon('#f0a500', 'USB');
    if (type === 'base64') return vDevIcon('#8b5cf6', 'B64');
    if (type === 'edge') return vDevIcon('#0067c0', 'WEB');
    return vDevIconOld.call(this, type);
  };
  function vDevIcon(color, glyph) {
    return '<svg viewBox="0 0 24 24"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.4" fill="' + color + '"/><text x="12" y="16" text-anchor="middle" font-size="7" font-weight="700" fill="#fff">' + glyph + '</text></svg>';
  }
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(VDEV2410.types);
  if (typeof V231_CATS !== 'undefined') {
    V231_CATS.realfile = 'system'; V231_CATS.removable = 'system'; V231_CATS.base64 = 'system';
  }

  /* ---------- Settings, diagnostics, commands ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['dev2410', 'set_dev2410', '<svg viewBox="0 0 16 16"><path d="M3 5h10v8H3zM5 3h6" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>']);
  }
  var vDevBuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'dev2410' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.files = function () { AppWindows.open('realfile'); };
      h.removable = function () { AppWindows.open('removable'); };
      h.base64 = function () { AppWindows.open('base64'); };
      h.snip = function () { AppWindows.open('sniptool'); };
      h.browser = function () { AppWindows.open('edge'); };
      return [v34b2Group(_t('set_dev2410'), [
        v34b2Link('files', _t('app_realfile'), _t('dev_link_files_d')),
        v34b2Link('removable', _t('app_removable'), _t('dev_link_removable_d')),
        v34b2Link('base64', _t('app_base64'), _t('dev_link_base64_d')),
        v34b2Link('snip', _t('app_sniptool'), _t('dev_link_snip_d')),
        v34b2Link('browser', _t('app_realbrowser'), _t('dev_link_browser_d'))
      ])];
    }
    return vDevBuildOld.call(this, body, page);
  };
  var vDevChecksOld = v34bChecks;
  v34bChecks = function () {
    return vDevChecksOld().concat([
      ['dev_c_files', typeof vDevRenderFiles === 'function'],
      ['dev_c_b64', typeof vDevB64 === 'function' && typeof vDevUnb64 === 'function'],
      ['dev_c_web', VDEV_ALLOWED.length >= 4]
    ]);
  };
  var vDevCmdsOld = v27Commands;
  v27Commands = function () {
    return vDevCmdsOld().concat([
      { id: 'app:realfile', group: 'apps', label: _t('app_realfile'), mark: 'FILE' },
      { id: 'app:removable', group: 'apps', label: _t('app_removable'), mark: 'USB' },
      { id: 'app:base64', group: 'apps', label: _t('app_base64'), mark: 'B64' }
    ]);
  };

  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      if (VDEV2410.types.indexOf(win.dataset.type) >= 0 || win.dataset.type === 'edge' || win.dataset.type === 'sniptool') {
        AppWindows._renderContent(win, win.dataset.type, {});
      }
    });
  });

/* ============================================================
     Windows Simulator Dev 26320.3104 — Feature Update
     ============================================================ */
  var VDEV3104 = {
    version: '36.0.26320.3104',
    types: ['featurehub'],
    key: 'win11_dev3104_state'
  };
  function v3104T(k) { return _t(k) || k; }
  function v3104Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  VDEV3104.s = { tab: 'overview', preview: true };
  try {
    var _v3104 = JSON.parse(localStorage.getItem(VDEV3104.key) || '{}');
    if (_v3104 && typeof _v3104 === 'object') {
      if (_v3104.tab) VDEV3104.s.tab = _v3104.tab;
      if (typeof _v3104.preview === 'boolean') VDEV3104.s.preview = _v3104.preview;
    }
  } catch (e) {}
  function v3104Save() { try { localStorage.setItem(VDEV3104.key, JSON.stringify(VDEV3104.s)); } catch (e) {} }

  var VDEV3104_FEATURES = [
    ['realfile', 'f3104_files', 'f3104_files_d', 'pass'],
    ['removable', 'f3104_removable', 'f3104_removable_d', 'pass'],
    ['sniptool', 'f3104_snip', 'f3104_snip_d', 'pass'],
    ['base64', 'f3104_b64', 'f3104_b64_d', 'pass'],
    ['edge', 'f3104_web', 'f3104_web_d', 'review']
  ];
  function v3104Render(body) {
    if (!body) return;
    var tab = VDEV3104.s.tab || 'overview';
    body.className = 'v29-app f3104-app';
    body.innerHTML = '<div class="v29-head"><div><h2>' + v3104Esc(v3104T('app_featurehub')) + '</h2><p>' + v3104Esc(v3104T('f3104_sub')) + '</p></div><span class="f3104-chip">3104</span></div>' +
      '<div class="f3104-tabs">' + ['overview', 'features', 'rollout'].map(function (x) {
        return '<button data-tab="' + x + '" class="' + (tab === x ? 'on' : '') + '">' + v3104Esc(v3104T('f3104_tab_' + x)) + '</button>';
      }).join('') + '</div><div class="f3104-body">' +
      (tab === 'overview' ? v3104Overview() : tab === 'features' ? v3104Features() : v3104Rollout()) + '</div>';
    body.querySelectorAll('[data-tab]').forEach(function (b) {
      b.onclick = function () { VDEV3104.s.tab = b.dataset.tab; v3104Save(); v3104Render(body); };
    });
    body.querySelectorAll('[data-open-feature]').forEach(function (b) {
      b.onclick = function () { AppWindows.open(b.dataset.openFeature); };
    });
    var preview = body.querySelector('#f3104Preview');
    if (preview) preview.onchange = function () { VDEV3104.s.preview = preview.checked; v3104Save(); };
  }
  function v3104Overview() {
    return '<div class="f3104-hero"><span>FEATURE UPDATE</span><b>26320.3104</b><p>' + v3104Esc(v3104T('f3104_hero_d')) + '</p></div>' +
      '<div class="f3104-grid">' + VDEV3104_FEATURES.map(function (f) {
        return '<button class="f3104-card" data-open-feature="' + f[0] + '"><b>' + v3104Esc(v3104T(f[1])) + '</b><span>' + v3104Esc(v3104T(f[2])) + '</span><em class="' + f[3] + '">' + v3104Esc(v3104T(f[3] === 'pass' ? 'f3104_pass' : 'f3104_review')) + '</em></button>';
      }).join('') + '</div>';
  }
  function v3104Features() {
    return '<div class="f3104-list">' + VDEV3104_FEATURES.map(function (f, i) {
      return '<article><span>' + (i + 1) + '</span><div><b>' + v3104Esc(v3104T(f[1])) + '</b><p>' + v3104Esc(v3104T(f[2])) + '</p></div><button data-open-feature="' + f[0] + '">' + v3104Esc(v3104T('f3104_open')) + '</button></article>';
    }).join('') + '</div>';
  }
  function v3104Rollout() {
    return '<div class="f3104-rollout"><div><span>' + v3104Esc(v3104T('f3104_channel')) + '</span><b>Dev</b></div>' +
      '<div><span>' + v3104Esc(v3104T('f3104_build')) + '</span><b>' + VDEV3104.version + '</b></div>' +
      '<div><span>' + v3104Esc(v3104T('f3104_status')) + '</span><b>' + v3104Esc(v3104T('f3104_rolling')) + '</b></div>' +
      '<label class="f3104-switch"><span>' + v3104Esc(v3104T('f3104_preview')) + '</span><input id="f3104Preview" type="checkbox" ' + (VDEV3104.s.preview ? 'checked' : '') + '></label></div>';
  }

  var v3104RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'featurehub') return v3104Render(win.querySelector('.win-body'));
    return v3104RenderOld.call(this, win, type, opts);
  };
  var v3104TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'featurehub') return v3104T('app_featurehub');
    return v3104TitleOld.call(this, type);
  };
  var v3104IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'featurehub') return '<svg viewBox="0 0 24 24"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.4" fill="#0067c0"/><text x="12" y="16" text-anchor="middle" font-size="7" font-weight="700" fill="#fff">FEAT</text></svg>';
    return v3104IconOld.call(this, type);
  };
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(VDEV3104.types);
  if (typeof V231_CATS !== 'undefined') V231_CATS.featurehub = 'system';
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['featurehub', 'set_featurehub', '<svg viewBox="0 0 16 16"><path d="M2 12l4-4 3 3 5-6" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>']);
  }
  var v3104BuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'featurehub' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.feature = function () { AppWindows.open('featurehub'); };
      return [v34b2Group(_t('set_featurehub'), [
        '<div class="v34b2-card v34b2-row" data-search="build"><div class="v34b2-row-text"><b>' + v3104Esc(v3104T('f3104_build')) + '</b><span>36.0.26320.3104</span></div><b class="v34b2-value">3104</b></div>',
        v34b2Link('feature', _t('app_featurehub'), _t('f3104_link_d'))
      ])];
    }
    return v3104BuildOld.call(this, body, page);
  };
  var v3104ChecksOld = v34bChecks;
  v34bChecks = function () { return v3104ChecksOld().concat([['f3104_c_hub', typeof v3104Render === 'function']]); };
  var v3104CmdsOld = v27Commands;
  v27Commands = function () { return v3104CmdsOld().concat([{ id: 'app:featurehub', group: 'apps', label: _t('app_featurehub'), mark: 'FEAT' }]); };
  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) { if (win.dataset.type === 'featurehub') AppWindows._renderContent(win, 'featurehub', {}); });
  });

/* ============================================================
     Windows Simulator Tester — merged Beta + Dev + Tester
     ============================================================ */
  var VMERGE = { types: ['mergehub'], version: '36.0.26310.1203' };
  function vMergeT(k) { return _t(k) || k; }
  function vMergeEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var VMERGE_ROWS = [
    ['beta', '36.0.26300.1234', 'Stable'],
    ['dev', '36.0.26320.3104', 'Dev'],
    ['tester', '36.0.26310.1203', 'Tester']
  ];
  var VMERGE_ACTIONS = [
    ['buildinfo', 'merge_open_build'], ['featurehub', 'merge_open_feature'],
    ['realfile', 'merge_open_files'], ['removable', 'merge_open_usb'],
    ['base64', 'merge_open_b64'], ['sniptool', 'merge_open_snip'], ['edge', 'merge_open_web']
  ];
  function vMergeRender(body) {
    if (!body) return;
    body.className = 'v29-app merge-app';
    body.innerHTML = '<div class="v29-head"><div><h2>' + vMergeEsc(vMergeT('app_mergehub')) + '</h2><p>' + vMergeEsc(vMergeT('merge_sub')) + '</p></div><span class="merge-chip">MERGED</span></div>' +
      '<div class="merge-hero"><span>Windows Simulator Tester</span><b>36.0.26310.1203</b><p>' + vMergeEsc(vMergeT('merge_hero_d')) + '</p></div>' +
      '<div class="merge-section"><b>' + vMergeEsc(vMergeT('merge_channels')) + '</b><div class="merge-rows">' + VMERGE_ROWS.map(function (r) {
        return '<div class="merge-row"><span>' + vMergeEsc(vMergeT('merge_' + r[0])) + '</span><b>' + r[1] + '</b><em>' + r[2] + '</em></div>';
      }).join('') + '</div></div>' +
      '<div class="merge-section"><b>' + vMergeEsc(vMergeT('merge_features')) + '</b><div class="merge-actions">' + VMERGE_ACTIONS.map(function (a) {
        return '<button data-open="' + a[0] + '">' + vMergeEsc(vMergeT(a[1])) + '</button>';
      }).join('') + '</div></div>';
    body.querySelectorAll('[data-open]').forEach(function (b) {
      b.onclick = function () { AppWindows.open(b.dataset.open); };
    });
  }
  var vMergeRenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    if (type === 'mergehub') return vMergeRender(win.querySelector('.win-body'));
    return vMergeRenderOld.call(this, win, type, opts);
  };
  var vMergeTitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'mergehub') return vMergeT('app_mergehub');
    return vMergeTitleOld.call(this, type);
  };
  var vMergeIconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'mergehub') return '<svg viewBox="0 0 24 24"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.4" fill="#e3008c"/><text x="12" y="16" text-anchor="middle" font-size="7" font-weight="700" fill="#fff">MERGE</text></svg>';
    return vMergeIconOld.call(this, type);
  };
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(VMERGE.types);
  if (typeof V231_CATS !== 'undefined') V231_CATS.mergehub = 'system';
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['mergehub', 'set_mergehub', '<svg viewBox="0 0 16 16"><path d="M2 4h5l2 4h5M2 12h5l2-4" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>']);
  }
  var vMergeBuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'mergehub' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.merge = function () { AppWindows.open('mergehub'); };
      return [v34b2Group(_t('set_mergehub'), [
        v34b2Link('merge', _t('app_mergehub'), _t('merge_link_d'))
      ])];
    }
    return vMergeBuildOld.call(this, body, page);
  };
  var vMergeChecksOld = v34bChecks;
  v34bChecks = function () { return vMergeChecksOld().concat([['merge_c_hub', typeof vMergeRender === 'function']]); };
  var vMergeCmdsOld = v27Commands;
  v27Commands = function () { return vMergeCmdsOld().concat([{ id: 'app:mergehub', group: 'apps', label: _t('app_mergehub'), mark: 'MERGE' }]); };
  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) { if (win.dataset.type === 'mergehub') AppWindows._renderContent(win, 'mergehub', {}); });
  });

/* ============================================================
     Windows Simulator Tester 26310.2102
     File management + Debugging API
     ============================================================ */
  var VTESTER2102 = {
    version: '36.0.26310.2102',
    types: ['filemanager', 'debugtools'],
    key: 'win11_tester2102_state',
    files: [],
    logs: [],
    launched: false,
    b64Seed: ''
  };
  var VTESTER2102_ARGS = [
    'changeUI', 'clickON', 'newFile', 'LocalhostStarting', 'ChangeLocalhost',
    'disconnectLocalhost', 'base64Test', 'merge', 'editionChange', 'ver',
    'openGithub', 'base64', 'testbuild', 'mergeNewestFile', 'buildmulti'
  ];
  VTESTER2102.s = { localhostPort: '8765', edition: 'Tester', offline: false, clickOn: false };
  try {
    var _t2102 = JSON.parse(localStorage.getItem(VTESTER2102.key) || '{}');
    if (_t2102 && typeof _t2102 === 'object') {
      Object.keys(VTESTER2102.s).forEach(function (k) { if (typeof _t2102[k] !== 'undefined') VTESTER2102.s[k] = _t2102[k]; });
    }
  } catch (e) {}
  function t2102Save() { try { localStorage.setItem(VTESTER2102.key, JSON.stringify(VTESTER2102.s)); } catch (e) {} }
  function t2102T(k) { return _t(k) || k; }
  function t2102Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function t2102Size(n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }
  function t2102Head(title, sub, extra) {
    return '<div class="v29-head"><div><h2>' + t2102Esc(title) + '</h2><p>' + t2102Esc(sub) + '</p></div>' + (extra || '') + '</div>';
  }
  function t2102Log(msg, level) {
    VTESTER2102.logs.unshift({ t: new Date().toLocaleTimeString(), msg: String(msg), level: level || 'info' });
    VTESTER2102.logs = VTESTER2102.logs.slice(0, 60);
  }
  function t2102Download(data, name, type) {
    var url = URL.createObjectURL(new Blob([data], { type: type || 'application/octet-stream' }));
    var a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- File management ---------- */
  function t2102AddFiles(files, handles) {
    var list = Array.prototype.slice.call(files || []);
    list.forEach(function (f, i) {
      VTESTER2102.files.unshift({ name: f.name, size: f.size, type: f.type, file: f, handle: handles && handles[i] });
    });
    VTESTER2102.files = VTESTER2102.files.slice(0, 100);
  }
  function t2102RenderFiles(body) {
    if (!body) return;
    var filter = (body.querySelector('#t2102Search') && body.querySelector('#t2102Search').value || '').toLowerCase();
    var rows = VTESTER2102.files.filter(function (f) { return !filter || f.name.toLowerCase().indexOf(filter) >= 0; });
    body.className = 'v29-app t2102-app';
    body.innerHTML = t2102Head(t2102T('app_filemanager'), t2102T('fm_sub'), '<span class="t2102-chip">FILE MGMT</span>') +
      '<div class="t2102-tools"><label class="t2102-btn">' + t2102Esc(t2102T('fm_open_files')) + '<input id="t2102Files" type="file" multiple hidden></label>' +
      '<label class="t2102-btn">' + t2102Esc(t2102T('fm_open_folder')) + '<input id="t2102Folder" type="file" webkitdirectory multiple hidden></label>' +
      (window.showDirectoryPicker ? '<button id="t2102Dir">' + t2102Esc(t2102T('fm_system_dir')) + '</button>' : '') +
      '<button id="t2102New">' + t2102Esc(t2102T('fm_new')) + '</button>' +
      '<input id="t2102Search" placeholder="' + t2102Esc(t2102T('fm_search')) + '"></div>' +
      '<div class="t2102-list">' + (rows.length ? rows.map(function (f) {
        var i = VTESTER2102.files.indexOf(f);
        return '<div class="t2102-row"><span class="t2102-icon">' + (f.handle ? 'DIR' : 'FILE') + '</span>' +
          '<div><b>' + t2102Esc(f.name) + '</b><small>' + t2102Size(f.size) + ' · ' + t2102Esc(f.type || t2102T('fm_file')) + '</small></div>' +
          '<button data-act="view" data-i="' + i + '">' + t2102Esc(t2102T('fm_view')) + '</button>' +
          '<button data-act="rename" data-i="' + i + '">' + t2102Esc(t2102T('fm_rename')) + '</button>' +
          '<button data-act="delete" data-i="' + i + '">' + t2102Esc(t2102T('fm_delete')) + '</button></div>';
      }).join('') : '<div class="t2102-empty">' + t2102Esc(t2102T('fm_empty')) + '</div>') + '</div>' +
      '<textarea id="t2102Text" class="t2102-text" placeholder="' + t2102Esc(t2102T('fm_content')) + '"></textarea>' +
      '<div class="t2102-tools"><button id="t2102Save">' + t2102Esc(t2102T('fm_save')) + '</button><span id="t2102Status" class="t2102-status"></span></div>';
    var fi = body.querySelector('#t2102Files');
    fi.onchange = function () { t2102AddFiles(fi.files); t2102RenderFiles(body); };
    var fo = body.querySelector('#t2102Folder');
    fo.onchange = function () {
      var arr = Array.prototype.slice.call(fo.files || []).map(function (f) {
        return { name: f.webkitRelativePath || f.name, size: f.size, type: f.type, file: f };
      });
      VTESTER2102.files = arr.concat(VTESTER2102.files).slice(0, 100);
      t2102RenderFiles(body);
    };
    var dir = body.querySelector('#t2102Dir');
    if (dir) dir.onclick = function () {
      window.showDirectoryPicker().then(async function (handle) {
        var files = [], handles = [];
        for await (var entry of handle.values()) {
          if (entry.kind === 'file') { files.push(await entry.getFile()); handles.push(entry); }
        }
        t2102AddFiles(files, handles); t2102RenderFiles(body);
        t2102Log('showDirectoryPicker: ' + files.length, 'ok');
      }).catch(function () {});
    };
    var search = body.querySelector('#t2102Search');
    search.oninput = function () {
      var pos = search.selectionStart, val = search.value;
      t2102RenderFiles(body);
      var s = body.querySelector('#t2102Search'); s.value = val; s.focus(); s.setSelectionRange(pos, pos);
    };
    body.querySelector('#t2102New').onclick = function () {
      var name = window.prompt(t2102T('fm_new_name'), 'new-file.txt'); if (!name) return;
      VTESTER2102.files.unshift({ name: name, size: 0, type: 'text/plain', file: new File([''], name, { type: 'text/plain' }) });
      t2102RenderFiles(body);
    };
    body.querySelectorAll('[data-act]').forEach(function (b) {
      b.onclick = function () {
        var f = VTESTER2102.files[Number(b.dataset.i)]; if (!f) return;
        if (b.dataset.act === 'view') {
          var r = new FileReader();
          r.onload = function () { body.querySelector('#t2102Text').value = String(r.result || '').slice(0, 200000); };
          r.readAsText(f.file);
        } else if (b.dataset.act === 'rename') {
          var name = window.prompt(t2102T('fm_new_name'), f.name); if (!name) return;
          if (f.handle && f.handle.rename) { f.handle.rename(name).then(function () { f.name = name; t2102RenderFiles(body); }).catch(function () {}); }
          else { f.name = name; t2102RenderFiles(body); }
        } else if (b.dataset.act === 'delete') {
          if (!window.confirm(t2102T('fm_delete_confirm'))) return;
          if (f.handle && f.handle.remove) f.handle.remove().catch(function () {});
          VTESTER2102.files.splice(Number(b.dataset.i), 1); t2102RenderFiles(body);
        }
      };
    });
    body.querySelector('#t2102Save').onclick = function () {
      var text = body.querySelector('#t2102Text').value || '';
      var name = window.prompt(t2102T('fm_save_name'), 'winexplore-note.txt'); if (!name) return;
      if (window.showSaveFilePicker) {
        window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Text', accept: { 'text/plain': ['.txt'] } }] }).then(function (h) {
          return h.createWritable().then(function (w) { return w.write(text).then(function () { return w.close(); }); });
        }).then(function () { body.querySelector('#t2102Status').textContent = t2102T('fm_saved'); }).catch(function () {});
      } else { t2102Download(text, name, 'text/plain;charset=utf-8'); body.querySelector('#t2102Status').textContent = t2102T('fm_saved'); }
    };
    if (VTESTER2102.newFilePending) {
      VTESTER2102.newFilePending = false;
      VTESTER2102.files.unshift({ name: 'new-file.txt', size: 0, type: 'text/plain', file: new File([''], 'new-file.txt', { type: 'text/plain' }) });
      t2102RenderFiles(body);
    }
  }

  /* ---------- Debugging API ---------- */
  function t2102ArgsFromUrl() {
    try {
      var p = new URLSearchParams(location.search);
      var devtools = p.get('devtools') || '';
      var raw = p.get('debug') || p.get('args') || '';
      if (!raw && devtools) raw = 'testbuild';
      return raw.split(/[,\s]+/).filter(Boolean);
    } catch (e) { return []; }
  }
  function t2102RenderDebug(body) {
    if (!body) return;
    body.className = 'v29-app t2102-app';
    body.innerHTML = t2102Head(t2102T('app_debugtools'), t2102T('dbg_sub'), '<span class="t2102-chip">DEBUG API</span>') +
      '<div class="t2102-tools"><button id="t2102RunAll">' + t2102Esc(t2102T('dbg_run_all')) + '</button>' +
      '<label class="t2102-btn">' + t2102Esc(t2102T('dbg_merge_file')) + '<input id="t2102MergeInput" type="file" accept="application/json,.json" hidden></label></div>' +
      '<div class="t2102-grid">' + VTESTER2102_ARGS.map(function (a) {
        return '<button data-arg="' + a + '">' + t2102Esc(a) + '</button>';
      }).join('') + '</div>' +
      '<div class="t2102-console" id="t2102Console">' + VTESTER2102.logs.map(function (l) {
        return '<div class="' + l.level + '"><span>' + t2102Esc(l.t) + '</span>' + t2102Esc(l.msg) + '</div>';
      }).join('') + '</div>';
    body.querySelectorAll('[data-arg]').forEach(function (b) {
      b.onclick = function () { t2102RunArg(b.dataset.arg, body); };
    });
    body.querySelector('#t2102RunAll').onclick = function () {
      VTESTER2102_ARGS.forEach(function (a) { t2102RunArg(a, body); });
    };
    body.querySelector('#t2102MergeInput').onchange = function () {
      var f = this.files && this.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var data = JSON.parse(r.result || '{}');
          Object.keys(data).forEach(function (k) { if (k.indexOf('win11_') === 0 || k.indexOf('winexplore_') === 0) localStorage.setItem(k, data[k]); });
          t2102Log('mergeNewestFile: ok', 'ok');
        } catch (e) { t2102Log('mergeNewestFile: invalid JSON', 'err'); }
        t2102RenderDebug(body);
      };
      r.readAsText(f);
    };
  }
  function t2102RunArg(arg, body) {
    t2102Log('> ' + arg);
    if (arg === 'changeUI') {
      document.body.classList.toggle('v70a-visual');
      document.body.classList.toggle('v70a-focus');
      t2102Log('changeUI: toggled visual/focus layer', 'ok');
    } else if (arg === 'clickON') {
      VTESTER2102.s.clickOn = !VTESTER2102.s.clickOn; t2102Save();
      document.body.classList.toggle('t2102-clickon', VTESTER2102.s.clickOn);
      t2102Log('clickON: ' + VTESTER2102.s.clickOn, 'ok');
    } else if (arg === 'newFile') {
      VTESTER2102.newFilePending = true; AppWindows.open('filemanager');
      t2102Log('newFile: file manager opened', 'ok');
    } else if (arg === 'LocalhostStarting') {
      t2102Log('LocalhostStarting: http://localhost:' + VTESTER2102.s.localhostPort + ' — run python serve.py', 'ok');
    } else if (arg === 'ChangeLocalhost') {
      var port = window.prompt(t2102T('dbg_port'), VTESTER2102.s.localhostPort);
      if (port) { VTESTER2102.s.localhostPort = port; t2102Save(); t2102Log('ChangeLocalhost: ' + port, 'ok'); }
    } else if (arg === 'disconnectLocalhost') {
      VTESTER2102.s.offline = true; t2102Save();
      t2102Log('disconnectLocalhost: offline flag set', 'warn');
    } else if (arg === 'base64Test' || arg === 'base64') {
      VTESTER2102.b64Seed = arg === 'base64Test' ? 'V2luZXhwbG9yZSAyMTAy' : '';
      AppWindows.open('base64');
      t2102Log(arg + ': base64 tool opened', 'ok');
    } else if (arg === 'merge') {
      AppWindows.open('mergehub'); t2102Log('merge: merge hub opened', 'ok');
    } else if (arg === 'editionChange') {
      var ed = window.prompt(t2102T('dbg_edition'), VTESTER2102.s.edition);
      if (ed) { VTESTER2102.s.edition = ed; t2102Save(); t2102Log('editionChange: ' + ed, 'ok'); }
    } else if (arg === 'ver') {
      AppWindows.open('buildinfo'); t2102Log('ver: ' + VTESTER2102.version, 'ok');
    } else if (arg === 'openGithub') {
      window.open('https://github.com/Chentiansuing/Windows-Simulator-Tester', '_blank');
      t2102Log('openGithub: launched', 'ok');
    } else if (arg === 'testbuild') {
      var checks = typeof v34bChecks === 'function' ? v34bChecks() : [];
      var pass = checks.filter(function (c) { return c[1]; }).length;
      t2102Log('testbuild: ' + pass + '/' + checks.length + ' checks passed', pass === checks.length ? 'ok' : 'warn');
    } else if (arg === 'mergeNewestFile') {
      var input = document.querySelector('#t2102MergeInput'); if (input) input.click();
      t2102Log('mergeNewestFile: choose a JSON file', 'warn');
    } else if (arg === 'buildmulti') {
      t2102Log('buildmulti: source pipeline ready — work/build_multi.py', 'ok');
      AppWindows.open('settings');
    } else {
      t2102Log('unknown parameter: ' + arg, 'err');
    }
    if (body) t2102RenderDebug(body);
  }

  /* ---------- Register ---------- */
  var t2102RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    var body = win.querySelector('.win-body');
    if (type === 'filemanager') return t2102RenderFiles(body);
    if (type === 'debugtools') return t2102RenderDebug(body);
    if (type === 'base64' && VTESTER2102.b64Seed) {
      var r = t2102RenderOld.call(this, win, type, opts);
      setTimeout(function () { var i = body.querySelector('#devB64In'); if (i) i.value = VTESTER2102.b64Seed; }, 0);
      return r;
    }
    return t2102RenderOld.call(this, win, type, opts);
  };
  var t2102TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'filemanager') return t2102T('app_filemanager');
    if (type === 'debugtools') return t2102T('app_debugtools');
    return t2102TitleOld.call(this, type);
  };
  var t2102IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'filemanager') return t2102Icon('#0f9d58', 'FILE');
    if (type === 'debugtools') return t2102Icon('#e3008c', 'DBG');
    return t2102IconOld.call(this, type);
  };
  function t2102Icon(color, glyph) {
    return '<svg viewBox="0 0 24 24"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.4" fill="' + color + '"/><text x="12" y="16" text-anchor="middle" font-size="7" font-weight="700" fill="#fff">' + glyph + '</text></svg>';
  }
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(VTESTER2102.types);
  if (typeof V231_CATS !== 'undefined') { V231_CATS.filemanager = 'system'; V231_CATS.debugtools = 'system'; }

  /* ---------- Settings / diagnostics / commands ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['tester2102', 'set_tester2102', '<svg viewBox="0 0 16 16"><path d="M3 4h10v8H3zM5 10h6" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>']);
  }
  var t2102BuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'tester2102' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.files = function () { AppWindows.open('filemanager'); };
      h.debug = function () { AppWindows.open('debugtools'); };
      return [v34b2Group(_t('set_tester2102'), [
        v34b2Link('files', _t('app_filemanager'), _t('fm_link_d')),
        v34b2Link('debug', _t('app_debugtools'), _t('dbg_link_d'))
      ])];
    }
    return t2102BuildOld.call(this, body, page);
  };
  var t2102ChecksOld = v34bChecks;
  v34bChecks = function () {
    return t2102ChecksOld().concat([
      ['t2102_c_files', typeof t2102RenderFiles === 'function'],
      ['t2102_c_debug', VTESTER2102_ARGS.length >= 15]
    ]);
  };
  var t2102CmdsOld = v27Commands;
  v27Commands = function () {
    return t2102CmdsOld().concat([
      { id: 'app:filemanager', group: 'apps', label: _t('app_filemanager'), mark: 'FILE' },
      { id: 'app:debugtools', group: 'apps', label: _t('app_debugtools'), mark: 'DBG' }
    ]);
  };

  /* ---------- Launch by parameters ---------- */
  document.addEventListener('click', function (e) {
    if (!VTESTER2102.s.clickOn) return;
    t2102Log('click: ' + (e.target && e.target.tagName || 'unknown') + ' @' + e.clientX + ',' + e.clientY);
  });
  setTimeout(function () {
    if (VTESTER2102.launched) return;
    VTESTER2102.launched = true;
    var args = t2102ArgsFromUrl();
    if (!args.length) return;
    AppWindows.open('debugtools');
    setTimeout(function () {
      args.forEach(function (a) { t2102Log('startup: ' + a); });
      args.forEach(function (a) { t2102RunArg(a, document.querySelector('.app-window[data-type="debugtools"] .win-body')); });
    }, 120);
  }, 80);

/* ============================================================
     Windows Simulator Tester 26310.3105 — Mega Update
     Edge fully available, self-developed SimFilter ad blocker,
     extended allowlist, Certificate Inspector, certutil, Bluetooth
     ============================================================ */
  var V3105 = {
    version: '36.0.26310.3105',
    types: ['adfilter', 'certinspect', 'certutil', 'bluetooth3105'],
    key: 'win11_tester3105_state',
    s: { filterOn: true, blocked: 0, custom: [], favs: [], demoBt: false },
    adLog: [],
    btDevices: [],
    btLog: [],
    cuLines: [],
    cuHistory: [],
    lastEdgeUrl: 'https://example.com/',
    tabs: [{ id: 1, url: 'https://example.com/', title: 'example.com', hist: ['https://example.com/'], hi: 0 }],
    tabSeq: 1,
    activeTab: 1
  };
  try {
    var _v3105saved = JSON.parse(localStorage.getItem(V3105.key) || '{}');
    if (_v3105saved && typeof _v3105saved === 'object') {
      Object.keys(V3105.s).forEach(function (k) {
        if (typeof _v3105saved[k] !== 'undefined') V3105.s[k] = _v3105saved[k];
      });
    }
  } catch (e) {}
  function v3105Save() { try { localStorage.setItem(V3105.key, JSON.stringify(V3105.s)); } catch (e) {} }
  function v3105T(k) { return (_t(k) || k); }
  function v3105Esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function v3105Head(title, sub, extra) {
    return '<div class="v29-head"><div><h2>' + v3105Esc(title) + '</h2><p>' + v3105Esc(sub) + '</p></div>' + (extra || '') + '</div>';
  }
  function v3105Chip(text, cls) { return '<span class="v3105-chip ' + (cls || '') + '">' + v3105Esc(text) + '</span>'; }
  function v3105Log(list, msg, level) {
    list.unshift({ t: new Date().toLocaleTimeString(), msg: String(msg), level: level || 'info' });
    if (list.length > 80) list.length = 80;
  }
  function v3105Download(data, name, type) {
    var url = URL.createObjectURL(new Blob([data], { type: type || 'application/octet-stream' }));
    var a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function v3105Hex(bytes) {
    var out = [], i;
    for (i = 0; i < bytes.length; i++) out.push(('0' + bytes[i].toString(16)).slice(-2));
    return out.join('');
  }
  function v3105HexPairs(bytes) { return v3105Hex(bytes).toUpperCase().match(/.{1,2}/g).join(':'); }
  function v3105Bytes(str) { return new TextEncoder().encode(str); }
  function v3105MD5(bytes) {
    var S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22, 5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
             4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23, 6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
    var K = [], i, j, q;
    for (i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
    var len = bytes.length, total = (((len + 8) >> 6) + 1) * 64, msg = new Uint8Array(total);
    msg.set(bytes); msg[len] = 128;
    var bits = len * 8;
    for (i = 0; i < 8; i++) msg[total - 8 + i] = (Math.floor(bits / Math.pow(256, i))) & 255;
    var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    for (var off = 0; off < total; off += 64) {
      var M = [];
      for (j = 0; j < 16; j++) M[j] = (msg[off+j*4] | (msg[off+j*4+1] << 8) | (msg[off+j*4+2] << 16) | (msg[off+j*4+3] << 24)) >>> 0;
      var A = a0, B = b0, C = c0, D = d0, F, g;
      for (var k = 0; k < 64; k++) {
        if (k < 16) { F = (B & C) | (~B & D); g = k; }
        else if (k < 32) { F = (D & B) | (~D & C); g = (5 * k + 1) % 16; }
        else if (k < 48) { F = B ^ C ^ D; g = (3 * k + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * k) % 16; }
        F = (F + A + K[k] + M[g]) >>> 0;
        A = D; D = C; C = B;
        B = (B + (((F << S[k]) | (F >>> (32 - S[k]))))) >>> 0;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    var out = new Uint8Array(16), w = [a0, b0, c0, d0];
    for (q = 0; q < 4; q++) { out[q*4] = w[q] & 255; out[q*4+1] = (w[q] >>> 8) & 255; out[q*4+2] = (w[q] >>> 16) & 255; out[q*4+3] = (w[q] >>> 24) & 255; }
    return out;
  }
  function v3105Fallback(bytes) {
    var out = new Uint8Array(32), i, h = 0x811c9dc5;
    for (i = 0; i < 32; i++) {
      for (var j = 0; j < bytes.length; j++) { h ^= bytes[j] + i; h = (h * 16777619) >>> 0; }
      out[i] = h & 255;
    }
    return out;
  }
  function v3105Digest(algo, bytes) {
    var a = String(algo || 'SHA256').toUpperCase().replace('-', '');
    if (a === 'MD5') return Promise.resolve(v3105MD5(bytes));
    if (window.crypto && crypto.subtle && (a === 'SHA256' || a === 'SHA1')) {
      var name = a === 'SHA256' ? 'SHA-256' : 'SHA-1';
      return crypto.subtle.digest(name, bytes).then(function (buf) { return new Uint8Array(buf); })
        .catch(function () { return v3105Fallback(bytes); });
    }
    return Promise.resolve(v3105Fallback(bytes));
  }
  function v3105Fingerprint(text) {
    return v3105Digest('SHA256', v3105Bytes(String(text))).then(v3105HexPairs);
  }
  function v3105PemBytes(pem) {
    var m = String(pem).match(/-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/);
    if (!m) return null;
    try {
      var bin = atob(m[1].replace(/\s/g, '')), out = new Uint8Array(bin.length), i;
      for (i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    } catch (e) { return null; }
  }

  /* ---------- Extended allowlist ("白名单更多") ---------- */
  var V3105_CATS = [
    { id: 'search', key: 'ed_cat_search', hosts: ['bing.com', 'www.bing.com', 'duckduckgo.com', 'www.google.com', 'www.ecosia.org', 'search.brave.com', 'www.startpage.com'] },
    { id: 'reference', key: 'ed_cat_reference', hosts: ['example.com', 'www.example.com', 'example.org', 'example.net', 'www.iana.org', 'www.rfc-editor.org', 'www.w3.org', 'www.wikipedia.org', 'en.wikipedia.org', 'zh.wikipedia.org', 'www.britannica.com', 'www.wikidata.org'] },
    { id: 'developer', key: 'ed_cat_developer', hosts: ['developer.mozilla.org', 'developer.chrome.com', 'learn.microsoft.com', 'docs.python.org', 'github.com', 'raw.githubusercontent.com', 'stackoverflow.com', 'codepen.io', 'jsfiddle.net', 'www.npmjs.com', 'pypi.org', 'nodejs.org', 'www.rust-lang.org', 'www.typescriptlang.org', 'react.dev', 'vuejs.org', 'go.dev', 'www.gnu.org', 'www.apache.org'] },
    { id: 'tools', key: 'ed_cat_tools', hosts: ['httpbin.org', 'jsonplaceholder.typicode.com', 'www.json.org', 'postman-echo.com', 'reqres.in', 'www.httpwatch.com', 'www.ietf.org', 'datatracker.ietf.org'] },
    { id: 'community', key: 'ed_cat_community', hosts: ['www.openstreetmap.org', 'archive.org', 'www.wikimedia.org', 'creativecommons.org', 'www.mozilla.org', 'www.linuxfoundation.org', 'www.ecma-international.org'] }
  ];
  var V3105_ALLOWED = [];
  V3105_CATS.forEach(function (c) { c.hosts.forEach(function (h) { V3105_ALLOWED.push(h); }); });
  var V3105_EMBED_OK = ['example.com', 'www.example.com', 'example.org', 'example.net', 'www.w3.org', 'httpbin.org',
    'jsonplaceholder.typicode.com', 'postman-echo.com', 'www.iana.org', 'www.rfc-editor.org', 'developer.mozilla.org',
    'en.wikipedia.org', 'zh.wikipedia.org', 'www.wikipedia.org'];
  function v3105Host(url) { try { return new URL(url).hostname; } catch (e) { return ''; } }
  function v3105Allowed(url) {
    var h;
    try { var u = new URL(url); if (u.protocol !== 'https:' && u.protocol !== 'http:') return false; h = u.hostname; }
    catch (e) { return false; }
    return V3105_ALLOWED.some(function (x) { return h === x || h.slice(-(x.length + 1)) === '.' + x; });
  }
  function v3105NormUrl(raw) {
    var s = String(raw || '').trim();
    if (!s) return 'https://example.com/';
    if (!/^[a-z]+:\/\//i.test(s)) s = 'https://' + s;
    try { return new URL(s).href; } catch (e) { return s; }
  }

  /* ---------- Self-developed SimFilter ad blocker ---------- */
  /* Rule grammar (native to SimFilter, no third-party lists):
       ||host^          domain + subdomain match
       *keyword*        substring match on full URL
       |prefix          URL starts with prefix
       @@rule           exception (always allow)
  */
  var V3105_RULES = [
    { id: 'SF001', p: '||doubleclick.net^', c: 'ads' },
    { id: 'SF002', p: '||googlesyndication.com^', c: 'ads' },
    { id: 'SF003', p: '||googleadservices.com^', c: 'ads' },
    { id: 'SF004', p: '||adservice.google.com^', c: 'ads' },
    { id: 'SF005', p: '||ads.pubmatic.com^', c: 'ads' },
    { id: 'SF006', p: '||adnxs.com^', c: 'ads' },
    { id: 'SF007', p: '||criteo.com^', c: 'ads' },
    { id: 'SF008', p: '||taboola.com^', c: 'ads' },
    { id: 'SF009', p: '||outbrain.com^', c: 'ads' },
    { id: 'SF010', p: '||amazon-adsystem.com^', c: 'ads' },
    { id: 'SF011', p: '*banner_ad*', c: 'ads' },
    { id: 'SF012', p: '*sponsored_content*', c: 'ads' },
    { id: 'SF013', p: '||google-analytics.com^', c: 'track' },
    { id: 'SF014', p: '||googletagmanager.com^', c: 'track' },
    { id: 'SF015', p: '||facebook.net^', c: 'track' },
    { id: 'SF016', p: '||connect.facebook.net^', c: 'track' },
    { id: 'SF017', p: '||hotjar.com^', c: 'track' },
    { id: 'SF018', p: '||scorecardresearch.com^', c: 'track' },
    { id: 'SF019', p: '||mixpanel.com^', c: 'track' },
    { id: 'SF020', p: '||segment.io^', c: 'track' },
    { id: 'SF021', p: '*utm_track=*', c: 'track' },
    { id: 'SF022', p: '||coinhive.com^', c: 'mine' },
    { id: 'SF023', p: '||cryptoloot.pro^', c: 'mine' },
    { id: 'SF024', p: '||coin-hive.com^', c: 'mine' },
    { id: 'SF025', p: '*miner.js*', c: 'mine' },
    { id: 'SF026', p: '||popads.net^', c: 'popup' },
    { id: 'SF027', p: '||popcash.net^', c: 'popup' },
    { id: 'SF028', p: '||onclickads.net^', c: 'popup' },
    { id: 'SF029', p: '*popup_under*', c: 'popup' },
    { id: 'SF030', p: '||malware-test.ru^', c: 'malware' },
    { id: 'SF031', p: '*phishing_login*', c: 'malware' },
    { id: 'SF032', p: '||tracking-blocked.invalid^', c: 'malware' },
    { id: 'SF033', p: '@@||example.com^', c: 'allow' },
    { id: 'SF034', p: '@@||www.w3.org^', c: 'allow' },
    { id: 'SF035', p: '@@||developer.mozilla.org^', c: 'allow' }
  ];
  function v3105RuleRe(p) {
    var s = String(p), exception = s.indexOf('@@') === 0;
    if (exception) s = s.slice(2);
    var re = null;
    if (s.indexOf('||') === 0 && s.slice(-1) === '^') {
      var host = s.slice(2, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      re = new RegExp('(^|https?:\\/\\/)([^/]*\\.)?' + host + '([:/]|$)', 'i');
    } else if (s.charAt(0) === '*' && s.slice(-1) === '*') {
      var kw = s.slice(1, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      re = new RegExp(kw, 'i');
    } else if (s.charAt(0) === '|') {
      re = new RegExp('^' + s.slice(1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    } else {
      re = new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }
    return { re: re, exception: exception };
  }
  function v3105AllRules() {
    return V3105_RULES.concat((V3105.s.custom || []).map(function (r) { return r; }));
  }
  function v3105AdCheck(url) {
    if (!V3105.s.filterOn) return { blocked: false };
    var rules = v3105AllRules(), i, allow = null, hit = null;
    for (i = 0; i < rules.length; i++) {
      var r = v3105RuleRe(rules[i].p);
      if (!r.re.test(url)) continue;
      if (r.exception) { allow = rules[i]; break; }
      if (!hit) hit = rules[i];
    }
    if (allow) return { blocked: false, exception: allow };
    if (hit) return { blocked: true, rule: hit };
    return { blocked: false };
  }
  function v3105RecordBlock(url, rule) {
    V3105.s.blocked = (V3105.s.blocked || 0) + 1;
    v3105Save();
    v3105Log(V3105.adLog, (rule ? rule.id + ' ' + rule.p + '  ' : '') + url, 'err');
  }
  function v3105CatName(c) { return v3105T('ad_' + c); }
  function v3105RenderAdFilter(body) {
    if (!body) return;
    var custom = V3105.s.custom || [], total = V3105_RULES.length + custom.length;
    body.className = 'v29-app v3105-app';
    body.innerHTML = v3105Head(v3105T('app_adfilter'), v3105T('af_sub'), v3105Chip('SIMFILTER', 'chip-pink')) +
      '<div class="v3105-statbar">' +
        '<div class="v3105-stat"><b>' + total + '</b><span>' + v3105Esc(v3105T('af_total_rules')) + '</span></div>' +
        '<div class="v3105-stat"><b>' + custom.length + '</b><span>' + v3105Esc(v3105T('af_custom')) + '</span></div>' +
        '<div class="v3105-stat"><b id="v3105Blocked">' + (V3105.s.blocked || 0) + '</b><span>' + v3105Esc(v3105T('af_blocked')) + '</span></div>' +
        '<button id="v3105Toggle" class="v3105-btn primary">' + v3105Esc(V3105.s.filterOn ? v3105T('af_on') : v3105T('af_off')) + '</button>' +
      '</div>' +
      '<div class="v3105-note">' + v3105Esc(v3105T('af_engine')) + '</div>' +
      '<div class="v3105-tools"><input id="v3105TestUrl" type="text" placeholder="' + v3105Esc(v3105T('af_test_ph')) + '">' +
        '<button id="v3105Test">' + v3105Esc(v3105T('af_test')) + '</button>' +
        '<button id="v3105Export">' + v3105Esc(v3105T('af_export')) + '</button>' +
        '<label class="v3105-btn">' + v3105Esc(v3105T('af_import')) + '<input id="v3105ImportFile" type="file" accept=".json" hidden></label></div>' +
      '<div id="v3105TestResult" class="v3105-result"></div>' +
      '<div class="v3105-tools"><input id="v3105NewRule" type="text" placeholder="' + v3105Esc(v3105T('af_add_ph')) + '">' +
        '<select id="v3105NewCat">' + ['ads','track','mine','popup','malware','allow'].map(function (c) {
          return '<option value="' + c + '">' + v3105Esc(v3105CatName(c)) + '</option>'; }).join('') + '</select>' +
        '<button id="v3105AddRule">' + v3105Esc(v3105T('af_add')) + '</button></div>' +
      '<div class="v3105-table"><div class="v3105-tr v3105-th"><span>ID</span><span>' + v3105Esc(v3105T('af_rule')) + '</span><span>' + v3105Esc(v3105T('af_cat')) + '</span><span></span></div>' +
        v3105AllRules().map(function (r, i) {
          return '<div class="v3105-tr"><span class="v3105-mono">' + v3105Esc(r.id) + '</span><span class="v3105-mono">' + v3105Esc(r.p) + '</span>' +
            '<span class="v3105-cat cat-' + v3105Esc(r.c) + '">' + v3105Esc(v3105CatName(r.c)) + '</span>' +
            '<span>' + (i >= V3105_RULES.length ? '<button data-del="' + (i - V3105_RULES.length) + '">' + v3105Esc(v3105T('af_del')) + '</button>' : '') + '</span></div>';
        }).join('') + '</div>' +
      '<div class="v3105-subhead">' + v3105Esc(v3105T('af_log')) + '</div>' +
      '<div class="v3105-console" id="v3105AdLog">' + (V3105.adLog.length ? V3105.adLog.map(function (l) {
        return '<div class="' + l.level + '"><span>' + v3105Esc(l.t) + '</span>' + v3105Esc(l.msg) + '</div>';
      }).join('') : '<div class="v3105-muted">' + v3105Esc(v3105T('af_log_empty')) + '</div>') + '</div>';
    body.querySelector('#v3105Toggle').onclick = function () {
      V3105.s.filterOn = !V3105.s.filterOn; v3105Save(); v3105RenderAdFilter(body); toast(v3105T(V3105.s.filterOn ? 'af_on' : 'af_off'));
    };
    body.querySelector('#v3105Test').onclick = function () {
      var url = v3105NormUrl(body.querySelector('#v3105TestUrl').value || 'https://example.com/ads');
      var r = v3105AdCheck(url), box = body.querySelector('#v3105TestResult');
      if (r.blocked) {
        box.className = 'v3105-result bad';
        box.innerHTML = '<b>' + v3105Esc(v3105T('af_block')) + '</b> · ' + v3105Esc(r.rule.id) + ' · ' + v3105Esc(r.rule.p) + ' · ' + v3105Esc(v3105CatName(r.rule.c));
      } else {
        box.className = 'v3105-result good';
        box.innerHTML = '<b>' + v3105Esc(v3105T('af_allow')) + '</b>' + (r.exception ? ' · ' + v3105Esc(r.exception.id) : '') + (V3105.s.filterOn ? '' : ' · ' + v3105Esc(v3105T('af_off')));
      }
    };
    body.querySelector('#v3105Export').onclick = function () {
      v3105Download(JSON.stringify({ engine: 'SimFilter', version: V3105.version, rules: v3105AllRules() }, null, 2), 'simfilter-rules.json', 'application/json');
    };
    body.querySelector('#v3105ImportFile').onchange = function () {
      var f = this.files && this.files[0]; if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var d = JSON.parse(String(fr.result));
          if (d && Array.isArray(d.rules)) {
            V3105.s.custom = d.rules.filter(function (r) { return r && r.p && r.id; }).map(function (r, i) {
              return { id: 'USR' + String(i + 1).padStart(3, '0'), p: String(r.p), c: r.c || 'ads' };
            });
            v3105Save(); v3105RenderAdFilter(body); toast(v3105T('af_import'));
          }
        } catch (e) { toast('JSON error'); }
      };
      fr.readAsText(f);
    };
    body.querySelector('#v3105AddRule').onclick = function () {
      var p = body.querySelector('#v3105NewRule').value.trim();
      if (!p) { toast(v3105T('af_add_ph')); return; }
      V3105.s.custom = (V3105.s.custom || []).concat([{ id: 'USR' + String((V3105.s.custom || []).length + 1).padStart(3, '0'), p: p, c: body.querySelector('#v3105NewCat').value }]);
      v3105Save(); v3105RenderAdFilter(body);
    };
    body.querySelectorAll('[data-del]').forEach(function (b) {
      b.onclick = function () { V3105.s.custom.splice(Number(b.dataset.del), 1); v3105Save(); v3105RenderAdFilter(body); };
    });
  }

  /* ---------- Certificate Inspector ---------- */
  function v3105CertInfo(url) {
    var host = v3105Host(url) || 'example.com', now = new Date();
    var from = new Date(now.getTime() - 92 * 86400000), to = new Date(now.getTime() + 306 * 86400000);
    return {
      url: url, host: host, cn: host,
      san: [host, '*.' + host.replace(/^www\./, ''), 'www.' + host.replace(/^www\./, '')],
      issuer: 'Windows Simulator Root CA - G2',
      from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10),
      serial: '', sig: 'ECDSA with SHA-256', key: 'EC P-256 (256 bit)', tls: 'TLS 1.3 / AES-256-GCM',
      chain: ['Windows Simulator Root CA - G2', 'Simulator Intermediate CA - R2', host]
    };
  }
  function v3105RenderCert(body, initialUrl) {
    if (!body) return;
    var url = initialUrl || V3105.lastEdgeUrl || 'https://example.com/';
    body.className = 'v29-app v3105-app';
    body.innerHTML = v3105Head(v3105T('app_certinspect'), v3105T('ct_sub'), v3105Chip('WEB CRYPTO', 'chip-blue')) +
      '<div class="v3105-tools"><input id="v3105CertUrl" type="text" value="' + v3105Esc(url) + '">' +
        '<button id="v3105CertGo" class="v3105-btn primary">' + v3105Esc(v3105T('ct_check')) + '</button>' +
        '<button id="v3105CertOpen">' + v3105Esc(v3105T('ct_open')) + '</button></div>' +
      '<div class="v3105-notice">' + v3105Esc(v3105T('ct_notice')) + '</div>' +
      '<div id="v3105CertBody"></div>' +
      '<div class="v3105-subhead">' + v3105Esc(v3105T('ct_pem')) + '</div>' +
      '<textarea id="v3105Pem" class="v3105-textarea" placeholder="' + v3105Esc(v3105T('ct_pem_ph')) + '"></textarea>' +
      '<div class="v3105-tools"><button id="v3105PemParse">' + v3105Esc(v3105T('ct_pem_parse')) + '</button></div>' +
      '<div id="v3105PemOut" class="v3105-result"></div>';
    function render(target) {
      var info = v3105CertInfo(target), host = body.querySelector('#v3105CertBody');
      host.innerHTML = '<div class="v3105-certhead"><span class="v3105-lock">&#128274;</span><div><b>' + v3105Esc(info.cn) + '</b>' +
        '<span class="v3105-badge good">' + v3105Esc(v3105T('ct_secure')) + '</span>' +
        '<span class="v3105-badge">' + v3105Esc(v3105T('ct_sim')) + '</span></div></div>' +
        '<div class="v3105-kv">' + [
          [v3105T('ct_cn'), info.cn], [v3105T('ct_san'), info.san.join(', ')],
          [v3105T('ct_issuer'), info.issuer], [v3105T('ct_from'), info.from], [v3105T('ct_to'), info.to],
          [v3105T('ct_sig'), info.sig], [v3105T('ct_key'), info.key], [v3105T('ct_tls'), info.tls],
          [v3105T('ct_chain'), info.chain.join('  →  ')]
        ].map(function (p) { return '<div><span>' + v3105Esc(p[0]) + '</span><b>' + v3105Esc(p[1]) + '</b></div>'; }).join('') + '</div>' +
        '<div class="v3105-fp"><span>' + v3105Esc(v3105T('ct_fp')) + '</span><code id="v3105Fp">computing…</code>' +
        '<button id="v3105FpCopy">' + v3105Esc(v3105T('ct_copy')) + '</button></div>' +
        '<div class="v3105-tools"><button id="v3105CertExport">' + v3105Esc(v3105T('ct_export')) + '</button></div>';
      v3105Fingerprint('cert|' + info.cn + '|' + V3105.version).then(function (fp) {
        var el = body.querySelector('#v3105Fp'); if (el) el.textContent = fp;
        info.serial = fp.replace(/:/g, '').slice(0, 32).toUpperCase();
        var kv = body.querySelector('.v3105-kv'); if (kv) {
          var row = document.createElement('div');
          row.innerHTML = '<span>' + v3105Esc(v3105T('ct_serial')) + '</span><b>' + v3105Esc(info.serial) + '</b>';
          kv.appendChild(row);
        }
        body.querySelector('#v3105FpCopy').onclick = function () {
          if (navigator.clipboard) navigator.clipboard.writeText(fp).then(function () { toast(v3105T('ct_copy_ok')); }).catch(function () {});
          else toast(fp);
        };
        body.querySelector('#v3105CertExport').onclick = function () {
          info.fingerprint_sha256 = fp; info.simulated = true;
          v3105Download(JSON.stringify(info, null, 2), 'certificate-' + info.cn + '.json', 'application/json');
        };
      });
    }
    body.querySelector('#v3105CertGo').onclick = function () {
      var target = v3105NormUrl(body.querySelector('#v3105CertUrl').value);
      body.querySelector('#v3105CertUrl').value = target;
      V3105.lastEdgeUrl = target; render(target);
    };
    body.querySelector('#v3105CertOpen').onclick = function () {
      var target = v3105NormUrl(body.querySelector('#v3105CertUrl').value), existing = null;
      $$('.app-window').forEach(function (w) { if (w.dataset.type === 'edge') existing = w; });
      if (existing) {
        AppWindows._renderContent(existing, 'edge', { url: target });
        if (AppWindows.focus) AppWindows.focus(existing.dataset.id);
      } else { AppWindows.open('edge', { url: target }); }
    };
    body.querySelector('#v3105PemParse').onclick = function () {
      var bytes = v3105PemBytes(body.querySelector('#v3105Pem').value), out = body.querySelector('#v3105PemOut');
      if (!bytes) { out.className = 'v3105-result bad'; out.textContent = v3105T('ct_pem_ph'); return; }
      out.className = 'v3105-result good'; out.textContent = v3105T('ct_fp') + ': computing…';
      v3105Digest('SHA256', bytes).then(function (d) {
        out.textContent = v3105T('ct_fp') + ': ' + v3105HexPairs(d) + '  ·  ' + bytes.length + ' bytes DER';
      });
    };
    render(url);
  }

  /* ---------- certutil command terminal ---------- */
  function v3105CuPrint(line, level) {
    v3105Log(V3105.cuLines, line, level || 'info');
    var out = document.querySelector('#v3105CuOut');
    if (out) { out.innerHTML = V3105.cuLines.slice().reverse().map(function (l) {
      return '<div class="' + l.level + '">' + v3105Esc(l.msg) + '</div>';
    }).join(''); out.scrollTop = out.scrollHeight; }
  }
  function v3105CuBanner() {
    var lines = [
      'Microsoft Windows [Version 10.0.26310.3105]',
      '(c) Microsoft Corporation. All rights reserved.',
      '',
      'C:\\Users\\Simulator> certutil -?  (type "help" for the Simulator command list)',
      'CertUtil: ' + v3105T('cu_ready')
    ];
    V3105.cuLines = [];
    lines.forEach(function (l) { v3105Log(V3105.cuLines, l, l.indexOf('CertUtil') === 0 ? 'ok' : 'info'); });
  }
  function v3105CuPrintBanner() {
    var out = document.querySelector('#v3105CuOut');
    if (out) out.innerHTML = V3105.cuLines.slice().reverse().map(function (l) {
      return '<div class="' + l.level + '">' + v3105Esc(l.msg) + '</div>';
    }).join('');
  }
  function v3105CuHelp() {
    [
      'certutil -?                     : this help',
      'certutil -dump <url>           : dump certificate fields',
      'certutil -verify <url>         : verify certificate chain',
      'certutil -fingerprint <url>    : SHA-256 fingerprint',
      'certutil -hashfile <alg>       : pick a local file, SHA256 / SHA1 / MD5',
      'certutil -store <name>         : list Root / CA / My certificate stores',
      'certutil -addstore <store> <cn>: add a simulated certificate',
      'certutil -delstore <store> <cn>: remove a simulated certificate',
      'certutil -url <url>            : URL retrieval / allowlist check',
      'certutil -ping                 : connectivity check',
      'cls                            : clear screen',
      'ver                            : build version'
    ].forEach(function (l) { v3105CuPrint('  ' + l); });
    v3105CuPrint('CertUtil: ' + v3105T('cu_ok'), 'ok');
  }
  var V3105_STORE = { Root: ['Windows Simulator Root CA - G2', 'Simulator Trusted Root - R1'], CA: ['Simulator Intermediate CA - R2'], My: [] };
  function v3105CuExec(raw, body) {
    var line = String(raw || '').trim();
    if (!line) return;
    V3105.cuHistory.push(line);
    v3105CuPrint('C:\\Users\\Simulator> ' + line);
    var parts = line.split(/\s+/), cmd = parts[0].toLowerCase();
    if (cmd === 'cls') { V3105.cuLines = []; v3105CuPrintBanner(); return; }
    if (cmd === 'ver') { v3105CuPrint('Windows Simulator Tester ' + V3105.version); return; }
    if (cmd === 'help' || (cmd === 'certutil' && (parts[1] === '-?' || !parts[1]))) { v3105CuHelp(); return; }
    if (cmd === 'exit') { AppWindows.close && AppWindows.close(body.closest('.app-window')); return; }
    if (cmd !== 'certutil') { v3105CuPrint('CertUtil: ' + v3105T('cu_err') + ' — ' + line, 'err'); return; }
    var sub = (parts[1] || '').toLowerCase(), arg = parts[2] || '', arg2 = parts[3] || '';
    if (sub === '-dump' || sub === '-verify' || sub === '-fingerprint' || sub === '-url') {
      var url = v3105NormUrl(arg || V3105.lastEdgeUrl), info = v3105CertInfo(url);
      v3105CuPrint('URL  : ' + url);
      v3105CuPrint('Host : ' + info.cn);
      if (sub === '-url') {
        v3105CuPrint('Allowlist : ' + (v3105Allowed(url) ? 'ALLOWED (' + V3105_ALLOWED.length + ' entries)' : 'NOT IN ALLOWLIST'), v3105Allowed(url) ? 'ok' : 'warn');
        var ad = v3105AdCheck(url);
        v3105CuPrint('SimFilter : ' + (ad.blocked ? 'BLOCKED by ' + ad.rule.id : 'PASSED'), ad.blocked ? 'err' : 'ok');
      } else if (sub === '-verify') {
        v3105CuPrint('Chain 0: ' + info.chain[2] + '  [Leaf]  OK');
        v3105CuPrint('Chain 1: ' + info.chain[1] + '  OK');
        v3105CuPrint('Chain 2: ' + info.chain[0] + '  [Root]  Trusted');
        v3105CuPrint('Verifcation: chain built, signature ECDSA/SHA-256, valid ' + info.from + ' → ' + info.to);
      } else {
        v3105CuPrint('Subject    : CN=' + info.cn);
        v3105CuPrint('SAN        : ' + info.san.join(', '));
        v3105CuPrint('Issuer     : ' + info.issuer);
        v3105CuPrint('NotBefore  : ' + info.from + '   NotAfter : ' + info.to);
        v3105CuPrint('Signature  : ' + info.sig + '   Public Key : ' + info.key);
        v3105CuPrint('Protocol   : ' + info.tls);
      }
      v3105Fingerprint('certutil|' + info.cn).then(function (fp) {
        v3105CuPrint('SHA-256 hash of certificate : ' + fp.replace(/:/g, ' '));
        v3105CuPrint('CertUtil: -' + sub.slice(1) + ' ' + v3105T('cu_ok'), 'ok');
        v3105CuPrintBanner();
      });
      return;
    }
    if (sub === '-hashfile') {
      var alg = (arg || 'SHA256').toUpperCase().replace('-', '');
      if (['SHA256','SHA1','MD5'].indexOf(alg) < 0) { v3105CuPrint('CertUtil: ' + v3105T('cu_err') + ' — use SHA256 / SHA1 / MD5', 'err'); return; }
      v3105CuPrint('Algorithm : ' + alg + '   (' + v3105T('cu_pick') + ')');
      var inp = body.querySelector('#v3105CuFile');
      if (inp) {
        inp.value = '';
        inp.onchange = function () {
          var f = inp.files && inp.files[0]; if (!f) return;
          var fr = new FileReader();
          fr.onload = function () {
            var bytes = new Uint8Array(fr.result);
            v3105Digest(alg, bytes).then(function (d) {
              v3105CuPrint('File  : ' + f.name + '  (' + bytes.length + ' bytes)');
              v3105CuPrint(alg + ' hash of ' + f.name + ' :');
              v3105CuPrint('  ' + v3105Hex(d));
              v3105CuPrint('CertUtil: -hashfile ' + v3105T('cu_ok'), 'ok');
              v3105CuPrintBanner();
            });
          };
          fr.readAsArrayBuffer(f);
        };
        inp.click();
      } else { v3105CuPrint('CertUtil: file picker unavailable', 'err'); }
      return;
    }
    if (sub === '-store') {
      var store = V3105_STORE[arg] ? arg : 'Root';
      v3105CuPrint('================ Certificate Store: ' + store + ' ================', 'ok');
      (V3105_STORE[store] || []).forEach(function (cn, i) { v3105CuPrint('  ' + (i + 1) + '. ' + cn + '   [Simulated]'); });
      if (!(V3105_STORE[store] || []).length) v3105CuPrint('  (empty store)');
      v3105CuPrint('CertUtil: -store ' + v3105T('cu_ok'), 'ok');
      return;
    }
    if (sub === '-addstore' || sub === '-delstore') {
      var sname = arg || 'My', cn = arg2 || parts.slice(3).join(' ') || 'Simulator Cert';
      if (!V3105_STORE[sname]) V3105_STORE[sname] = [];
      if (sub === '-addstore') { V3105_STORE[sname].push(cn); v3105CuPrint('Added "' + cn + '" to ' + sname, 'ok'); }
      else { V3105_STORE[sname] = V3105_STORE[sname].filter(function (x) { return x !== cn; }); v3105CuPrint('Removed "' + cn + '" from ' + sname, 'warn'); }
      v3105CuPrint('CertUtil: ' + sub + ' ' + v3105T('cu_ok'), 'ok');
      return;
    }
    if (sub === '-ping') {
      v3105CuPrint('PING simulator.local ::1 :  time<1ms  TTL=64');
      v3105CuPrint('CertUtil: -ping ' + v3105T('cu_ok'), 'ok');
      return;
    }
    v3105CuPrint('CertUtil: ' + v3105T('cu_err') + ' — ' + sub, 'err');
  }
  function v3105RenderCertutil(body, initialCmd) {
    if (!body) return;
    body.className = 'v29-app v3105-app';
    body.innerHTML = v3105Head(v3105T('app_certutil'), v3105T('cu_sub'), v3105Chip('CMD', 'chip-green')) +
      '<div class="v3105-term" id="v3105CuOut"></div>' +
      '<div class="v3105-termline"><span>C:\\Users\\Simulator&gt;</span><input id="v3105CuIn" type="text" placeholder="' + v3105Esc(v3105T('cu_ph')) + '" autocomplete="off"><button id="v3105CuRun">' + v3105Esc(v3105T('cu_run')) + '</button></div>' +
      '<div class="v3105-tools"><button id="v3105CuHelp">' + v3105Esc(v3105T('cu_help')) + '</button><button id="v3105CuClear">' + v3105Esc(v3105T('cu_clear')) + '</button><input id="v3105CuFile" type="file" hidden></div>';
    if (!V3105.cuLines.length) v3105CuBanner();
    v3105CuPrintBanner();
    var input = body.querySelector('#v3105CuIn'), hi = V3105.cuHistory.length;
    function run() { v3105CuExec(input.value, body); input.value = ''; hi = V3105.cuHistory.length; }
    body.querySelector('#v3105CuRun').onclick = run;
    input.onkeydown = function (e) {
      if (e.key === 'Enter') run();
      else if (e.key === 'ArrowUp') { if (hi > 0) { hi--; input.value = V3105.cuHistory[hi] || ''; } e.preventDefault(); }
      else if (e.key === 'ArrowDown') { if (hi < V3105.cuHistory.length - 1) { hi++; input.value = V3105.cuHistory[hi] || ''; } else { hi = V3105.cuHistory.length; input.value = ''; } e.preventDefault(); }
    };
    body.querySelector('#v3105CuHelp').onclick = function () { v3105CuPrint('C:\\Users\\Simulator> certutil -?'); v3105CuHelp(); v3105CuPrintBanner(); };
    body.querySelector('#v3105CuClear').onclick = function () { V3105.cuLines = []; v3105CuPrintBanner(); };
    if (initialCmd) { input.value = initialCmd; run(); }
    setTimeout(function () { try { input.focus(); } catch (e) {} }, 0);
  }

  /* ---------- Bluetooth (Web Bluetooth + demo fallback) ---------- */
  function v3105BtSupported() { return !!(navigator.bluetooth && window.isSecureContext); }
  function v3105BtDemo() {
    return [
      { id: 'BT-DEMO-01', name: 'Simulator Wireless Mouse', services: ['180F Battery', '1812 HID'], demo: true },
      { id: 'BT-DEMO-02', name: 'Simulator Headset LE', services: ['180A Device Info', '180F Battery'], demo: true },
      { id: 'BT-DEMO-03', name: 'Simulator Sensor Tag', services: ['1809 Health Thermometer', '181A Environmental'], demo: true }
    ];
  }
  function v3105BtLog(msg, level) {
    v3105Log(V3105.btLog, msg, level || 'info');
    var out = document.querySelector('#v3105BtLog');
    if (out) out.innerHTML = V3105.btLog.slice().reverse().map(function (l) {
      return '<div class="' + l.level + '"><span>' + v3105Esc(l.t) + '</span>' + v3105Esc(l.msg) + '</div>';
    }).join('');
  }
  function v3105RenderBluetooth(body) {
    if (!body) return;
    var supported = v3105BtSupported(), demo = !!(V3105.s.demoBt || !supported);
    var devices = demo && !V3105.btDevices.length ? v3105BtDemo() : V3105.btDevices;
    body.className = 'v29-app v3105-app';
    body.innerHTML = v3105Head(v3105T('app_bt3105'), v3105T('bt_sub'), v3105Chip(demo ? 'DEMO' : 'WEB BLUETOOTH', demo ? 'chip-amber' : 'chip-blue')) +
      '<div class="v3105-statbar">' +
        '<div class="v3105-stat"><b>' + devices.length + '</b><span>' + v3105Esc(v3105T('bt_devs3105')) + '</span></div>' +
        '<div class="v3105-stat"><b>' + (supported ? v3105T('bt_avail') : v3105T('bt_unavail')) + '</b><span>' + v3105Esc(v3105T('bt_status')) + '</span></div>' +
        '<button id="v3105BtMode" class="v3105-btn">' + v3105Esc(demo ? v3105T('bt_live') : v3105T('bt_demo')) + '</button>' +
      '</div>' +
      '<div class="v3105-note">' + (supported ? v3105Esc(v3105T('bt_link_d')) : v3105Esc(v3105T('bt_unsupported'))) + '</div>' +
      '<div class="v3105-tools"><button id="v3105BtScan" class="v3105-btn primary">' + v3105Esc(v3105T('bt_scan')) + '</button>' +
        '<button id="v3105BtList">' + v3105Esc(v3105T('bt_list')) + '</button>' +
        '<button id="v3105BtClear">' + v3105Esc(v3105T('bt_clear')) + '</button></div>' +
      '<div class="v3105-devlist">' + (devices.length ? devices.map(function (d, i) {
        return '<div class="v3105-dev"><span class="v3105-bticon">&#9835;</span><div><b>' + v3105Esc(d.name || d.id) + '</b>' +
          '<small>' + v3105Esc(d.id) + ' · ' + v3105Esc((d.services || []).join(', ') || '—') + (d.demo ? ' · DEMO' : '') + '</small></div>' +
          '<button data-btconn="' + i + '">' + v3105Esc(d.connected ? v3105T('bt_disc3105') : v3105T('bt_conn3105')) + '</button></div>';
      }).join('') : '<div class="v3105-empty">' + v3105Esc(v3105T('bt_empty')) + '</div>') + '</div>' +
      '<div class="v3105-subhead">' + v3105Esc(v3105T('bt_log')) + '</div>' +
      '<div class="v3105-console" id="v3105BtLog">' + (V3105.btLog.length ? V3105.btLog.slice().reverse().map(function (l) {
        return '<div class="' + l.level + '"><span>' + v3105Esc(l.t) + '</span>' + v3105Esc(l.msg) + '</div>';
      }).join('') : '<div class="v3105-muted">—</div>') + '</div>';
    body.querySelector('#v3105BtMode').onclick = function () {
      V3105.s.demoBt = !demo; V3105.btDevices = []; v3105Save();
      v3105BtLog('Mode: ' + (V3105.s.demoBt ? 'DEMO' : 'LIVE'), 'warn');
      v3105RenderBluetooth(body);
    };
    body.querySelector('#v3105BtScan').onclick = function () {
      if (demo || !supported) {
        V3105.btDevices = v3105BtDemo().map(function (d) { return d; });
        v3105BtLog('DEMO scan complete — 3 simulated devices', 'ok');
        v3105RenderBluetooth(body); return;
      }
      v3105BtLog('navigator.bluetooth.requestDevice() …');
      navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: ['battery_service', 'device_information'] })
        .then(function (d) {
          V3105.btDevices.unshift({ id: d.id, name: d.name || 'Bluetooth device', services: ['GATT'], device: d });
          v3105BtLog('Device selected: ' + (d.name || d.id), 'ok');
          d.addEventListener && d.addEventListener('gattserverdisconnected', function () { v3105BtLog('GATT disconnected: ' + (d.name || d.id), 'warn'); });
          v3105RenderBluetooth(body);
        }).catch(function (e) { v3105BtLog('requestDevice: ' + (e && e.message || e) + ' — switching to DEMO', 'err'); V3105.s.demoBt = true; v3105Save(); v3105RenderBluetooth(body); });
    };
    body.querySelector('#v3105BtList').onclick = function () {
      if (demo || !supported || !navigator.bluetooth.getDevices) { v3105BtLog('DEMO: 3 previously paired devices', 'warn'); return; }
      navigator.bluetooth.getDevices().then(function (ds) {
        v3105BtLog('Paired devices: ' + ds.length, 'ok');
        V3105.btDevices = ds.map(function (d) { return { id: d.id, name: d.name || 'Bluetooth device', services: ['GATT'], device: d }; });
        v3105RenderBluetooth(body);
      }).catch(function (e) { v3105BtLog('getDevices: ' + (e && e.message || e), 'err'); });
    };
    body.querySelector('#v3105BtClear').onclick = function () { V3105.btDevices = []; V3105.btLog = []; v3105RenderBluetooth(body); };
    body.querySelectorAll('[data-btconn]').forEach(function (b) {
      b.onclick = function () {
        var d = devices[Number(b.dataset.btconn)]; if (!d) return;
        if (d.demo || !d.device || !d.device.gatt) {
          d.connected = !d.connected;
          v3105BtLog('DEMO GATT ' + (d.connected ? 'connected to ' : 'disconnected from ') + d.name, d.connected ? 'ok' : 'warn');
          v3105RenderBluetooth(body); return;
        }
        if (d.connected) {
          d.device.gatt.disconnect(); d.connected = false; v3105BtLog('GATT disconnected', 'warn'); v3105RenderBluetooth(body); return;
        }
        d.device.gatt.connect().then(function (s) { d.connected = true; v3105BtLog('GATT connected: ' + (s.device.name || d.id), 'ok'); v3105RenderBluetooth(body); })
          .catch(function (e) { v3105BtLog('GATT connect failed: ' + (e && e.message || e), 'err'); });
      };
    });
    if (supported && navigator.bluetooth.getAvailability) {
      navigator.bluetooth.getAvailability().then(function (a) { v3105BtLog('Adapter available: ' + a); }).catch(function () {});
    }
  }

  /* ---------- Edge: fully available browser ---------- */
  function v3105ActiveTab() {
    for (var i = 0; i < V3105.tabs.length; i++) if (V3105.tabs[i].id === V3105.activeTab) return V3105.tabs[i];
    return V3105.tabs[0];
  }
  function v3105FavToggle(url) {
    var favs = V3105.s.favs || [], i = favs.indexOf(url);
    if (i >= 0) favs.splice(i, 1); else favs.unshift(url);
    V3105.s.favs = favs; v3105Save();
  }
  function v3105IsFav(url) { return (V3105.s.favs || []).indexOf(url) >= 0; }
  function v3105RenderEdge(body, initialUrl) {
    if (!body) return;
    if (initialUrl) { var t0 = v3105ActiveTab(); t0.url = v3105NormUrl(initialUrl); t0.hist = [t0.url]; t0.hi = 0; }
    var tab = v3105ActiveTab(), url = tab.url, host = v3105Host(url);
    V3105.lastEdgeUrl = url;
    var favs = V3105.s.favs || [];
    body.className = 'v29-app v3105-app v3105-edge';
    body.innerHTML = v3105Head(v3105T('app_edgefull'), v3105T('ed_sub'),
        v3105Chip(V3105_ALLOWED.length + ' ' + v3105T('ed_sites_count'), 'chip-blue') + v3105Chip(V3105.s.filterOn ? 'SIMFILTER ON' : 'SIMFILTER OFF', V3105.s.filterOn ? 'chip-green' : 'chip-amber')) +
      '<div class="v3105-tabbar">' + V3105.tabs.map(function (t) {
        return '<div class="v3105-tab' + (t.id === V3105.activeTab ? ' on' : '') + '" data-tab="' + t.id + '"><span>' + v3105Esc(v3105Host(t.url) || 'new tab') + '</span><b data-close="' + t.id + '">×</b></div>';
      }).join('') + '<button id="v3105NewTab" class="v3105-tab-add">+</button></div>' +
      '<div class="v3105-toolbar">' +
        '<button id="v3105Back" title="' + v3105Esc(v3105T('ed_back')) + '">‹</button>' +
        '<button id="v3105Fwd" title="' + v3105Esc(v3105T('ed_fwd')) + '">›</button>' +
        '<button id="v3105Reload" title="' + v3105Esc(v3105T('ed_reload')) + '">⟳</button>' +
        '<button id="v3105Home" title="' + v3105Esc(v3105T('ed_home3105')) + '">⌂</button>' +
        '<span class="v3105-locksm" id="v3105CertBtn" title="' + v3105Esc(v3105T('ed_cert')) + '">&#128274;</span>' +
        '<input id="v3105Url" type="text" value="' + v3105Esc(url) + '">' +
        '<button id="v3105Fav" class="' + (v3105IsFav(url) ? 'on' : '') + '">' + (v3105IsFav(url) ? '★' : '☆') + '</button>' +
        '<button id="v3105Go" class="v3105-btn primary">' + v3105Esc(v3105T('ed_go')) + '</button>' +
        '<a id="v3105External" target="_blank" rel="noopener">' + v3105Esc(v3105T('ed_external')) + '</a>' +
      '</div>' +
      '<div class="v3105-cats">' + V3105_CATS.map(function (c) {
        return '<div class="v3105-catgroup"><b>' + v3105Esc(v3105T(c.key)) + '</b><div>' + c.hosts.slice(0, 8).map(function (h) {
          return '<button data-site="https://' + h + '/">' + v3105Esc(h) + '</button>';
        }).join('') + '</div></div>';
      }).join('') + '</div>' +
      (favs.length ? '<div class="v3105-cats"><div class="v3105-catgroup"><b>★ ' + v3105Esc(v3105T('ed_fav')) + '</b><div>' + favs.slice(0, 8).map(function (u) {
        return '<button data-site="' + v3105Esc(u) + '">' + v3105Esc(v3105Host(u)) + '</button>'; }).join('') + '</div></div></div>' : '') +
      '<div class="v3105-statusline"><span>' + v3105Esc(v3105T('ed_secure')) + ': ' + v3105Esc(host) + '</span><span>' +
        v3105Esc(v3105T('af_blocked')) + ': ' + (V3105.s.blocked || 0) + '</span><span>' + v3105Esc(v3105T('ed_sites_count')) + ': ' + V3105_ALLOWED.length + '</span></div>' +
      '<div class="v3105-framewrap"><div id="v3105FrameOverlay" class="v3105-overlay" hidden></div>' +
        '<iframe id="v3105Frame" title="Edge simulated browser" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"></iframe></div>' +
      '<div class="v3105-note">' + v3105Esc(v3105T('ed_note')) + '</div>';
    var frame = body.querySelector('#v3105Frame'), input = body.querySelector('#v3105Url'),
        overlay = body.querySelector('#v3105FrameOverlay'), ext = body.querySelector('#v3105External');
    function showOverlay(html, cls) { overlay.hidden = false; overlay.className = 'v3105-overlay ' + (cls || ''); overlay.innerHTML = html; frame.removeAttribute('src'); }
    function navigate(u, push, silent) {
      u = v3105NormUrl(u);
      var check = v3105AdCheck(u);
      if (check.blocked) {
        if (!silent) v3105RecordBlock(u, check.rule);
        showOverlay('<div class="v3105-block"><span>⛔</span><h3>' + v3105Esc(v3105T('ed_blocked')) + '</h3>' +
          '<p>' + v3105Esc(v3105T('ed_blocked_d')) + '</p><code>' + v3105Esc(check.rule.id + '  ' + check.rule.p + '  ·  ' + v3105CatName(check.rule.c)) + '</code>' +
          '<button id="v3105Bypass">' + v3105Esc(v3105T('ed_bypass')) + '</button></div>', 'is-blocked');
        body.querySelector('#v3105Bypass').onclick = function () { load(u, true, true); };
        tab.url = u; input.value = u; ext.href = u; V3105.lastEdgeUrl = u;
        updateStatus(); return;
      }
      load(u, push, false);
    }
    function load(u, push, bypass) {
      overlay.hidden = true; frame.removeAttribute('src');
      tab.url = u; input.value = u; ext.href = u; V3105.lastEdgeUrl = u;
      if (push !== false) {
        tab.hist = tab.hist.slice(0, tab.hi + 1);
        tab.hist.push(u); tab.hi = tab.hist.length - 1;
        if (tab.hist.length > 40) { tab.hist.shift(); tab.hi--; }
      }
      if (!v3105Allowed(u)) {
        showOverlay('<div class="v3105-block"><span>&#128274;</span><h3>' + v3105Esc(v3105T('ed_allow_hint')) + '</h3>' +
          '<p>' + v3105Esc(u) + '</p><code>' + V3105_ALLOWED.length + ' allowlisted hosts</code>' +
          '<button id="v3105OpenExt">' + v3105Esc(v3105T('ed_external')) + '</button></div>', 'is-allow');
        body.querySelector('#v3105OpenExt').onclick = function () { window.open(u, '_blank', 'noopener'); };
      } else {
        frame.src = u;
        if (V3105_EMBED_OK.indexOf(v3105Host(u)) < 0) {
          var note = body.querySelector('.v3105-note');
          if (note) note.textContent = v3105T('ed_note') + ' · ' + v3105Host(u) + ' may block embedding — use the external link.';
        }
      }
      updateStatus();
    }
    function updateStatus() {
      var st = body.querySelector('.v3105-statusline');
      if (st) st.innerHTML = '<span>' + v3105Esc(v3105T('ed_secure')) + ': ' + v3105Esc(v3105Host(tab.url)) + '</span><span>' +
        v3105Esc(v3105T('af_blocked')) + ': ' + (V3105.s.blocked || 0) + '</span><span>' + v3105Esc(v3105T('ed_sites_count')) + ': ' + V3105_ALLOWED.length + '</span>';
    }
    body.querySelector('#v3105Go').onclick = function () { navigate(input.value, true); };
    input.onkeydown = function (e) { if (e.key === 'Enter') navigate(input.value, true); };
    body.querySelector('#v3105Back').onclick = function () {
      if (tab.hi > 0) { tab.hi--; load(tab.hist[tab.hi], false); } else { v3105T('ed_back') && toast(v3105T('ed_back')); }
    };
    body.querySelector('#v3105Fwd').onclick = function () {
      if (tab.hi < tab.hist.length - 1) { tab.hi++; load(tab.hist[tab.hi], false); }
    };
    body.querySelector('#v3105Reload').onclick = function () { load(tab.url, false); };
    body.querySelector('#v3105Home').onclick = function () { navigate('https://example.com/', true); };
    body.querySelector('#v3105Fav').onclick = function () { v3105FavToggle(tab.url); v3105RenderEdge(body); };
    body.querySelector('#v3105CertBtn').onclick = function () { AppWindows.open('certinspect', { url: tab.url }); };
    body.querySelector('#v3105NewTab').onclick = function () {
      V3105.tabSeq++; V3105.tabs.push({ id: V3105.tabSeq, url: 'https://example.com/', title: 'new', hist: ['https://example.com/'], hi: 0 });
      V3105.activeTab = V3105.tabSeq; v3105RenderEdge(body);
    };
    body.querySelectorAll('[data-tab]').forEach(function (el) {
      el.onclick = function (e) {
        if (e.target.dataset.close) return;
        V3105.activeTab = Number(el.dataset.tab); v3105RenderEdge(body);
      };
    });
    body.querySelectorAll('[data-close]').forEach(function (el) {
      el.onclick = function (e) {
        e.stopPropagation();
        if (V3105.tabs.length === 1) { toast('last tab'); return; }
        V3105.tabs = V3105.tabs.filter(function (t) { return t.id !== Number(el.dataset.close); });
        if (V3105.activeTab === Number(el.dataset.close)) V3105.activeTab = V3105.tabs[0].id;
        v3105RenderEdge(body);
      };
    });
    body.querySelectorAll('[data-site]').forEach(function (b) { b.onclick = function () { navigate(b.dataset.site, true); }; });
    navigate(url, false, true);
  }

  /* ---------- Register ---------- */
  var v3105RenderOld = AppWindows._renderContent;
  AppWindows._renderContent = function (win, type, opts) {
    var body = win.querySelector('.win-body');
    if (type === 'edge') return v3105RenderEdge(body, opts && opts.url);
    if (type === 'adfilter') return v3105RenderAdFilter(body);
    if (type === 'certinspect') return v3105RenderCert(body, opts && opts.url);
    if (type === 'certutil') return v3105RenderCertutil(body, opts && opts.cmd);
    if (type === 'bluetooth3105') return v3105RenderBluetooth(body);
    return v3105RenderOld.call(this, win, type, opts);
  };
  var v3105TitleOld = AppWindows._defaultTitle;
  AppWindows._defaultTitle = function (type) {
    if (type === 'edge') return v3105T('app_edgefull');
    if (type === 'adfilter') return v3105T('app_adfilter');
    if (type === 'certinspect') return v3105T('app_certinspect');
    if (type === 'certutil') return v3105T('app_certutil');
    if (type === 'bluetooth3105') return v3105T('app_bt3105');
    return v3105TitleOld.call(this, type);
  };
  var v3105IconOld = AppWindows._defaultIcon;
  AppWindows._defaultIcon = function (type) {
    if (type === 'edge') return v3105Icon('#0067c0', 'EDGE');
    if (type === 'adfilter') return v3105Icon('#e3008c', 'ADF');
    if (type === 'certinspect') return v3105Icon('#0f9d58', 'CRT');
    if (type === 'certutil') return v3105Icon('#4b5563', 'CMD');
    if (type === 'bluetooth3105') return v3105Icon('#0067c0', 'BT');
    return v3105IconOld.call(this, type);
  };
  function v3105Icon(color, glyph) {
    return '<svg viewBox="0 0 24 24"><rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.4" fill="' + color + '"/><text x="12" y="16" text-anchor="middle" font-size="6.4" font-weight="700" fill="#fff">' + glyph + '</text></svg>';
  }
  if (typeof V27 !== 'undefined') V27.types = V27.types.concat(V3105.types);
  if (typeof V231_CATS !== 'undefined') {
    V3105.types.forEach(function (t) { V231_CATS[t] = 'system'; });
  }

  /* ---------- Settings / diagnostics / commands ---------- */
  if (typeof V34B2_PAGES !== 'undefined') {
    V34B2_PAGES.splice(1, 0, ['tester3105', 'set_tester3105', '<svg viewBox="0 0 16 16"><path d="M3 4h10v8H3zM5 8h6" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>']);
  }
  var v3105BuildOld = v34b2BuildPage;
  v34b2BuildPage = function (body, page) {
    if (page === 'tester3105' && typeof v34b2Group === 'function') {
      var h = {}; V34B2.handlers = h;
      h.edge = function () { AppWindows.open('edge'); };
      h.adfilter = function () { AppWindows.open('adfilter'); };
      h.cert = function () { AppWindows.open('certinspect'); };
      h.certutil = function () { AppWindows.open('certutil'); };
      h.bluetooth3105 = function () { AppWindows.open('bluetooth3105'); };
      return [v34b2Group(_t('set_tester3105'), [
        v34b2Link('edge', _t('app_edgefull'), _t('ed_link_d')),
        v34b2Link('adfilter', _t('app_adfilter'), _t('af_link_d')),
        v34b2Link('cert', _t('app_certinspect'), _t('ct_link_d')),
        v34b2Link('certutil', _t('app_certutil'), _t('cu_link_d')),
        v34b2Link('bluetooth3105', _t('app_bt3105'), _t('bt_link_d'))
      ])];
    }
    return v3105BuildOld.call(this, body, page);
  };
  var v3105ChecksOld = v34bChecks;
  v34bChecks = function () {
    return v3105ChecksOld().concat([
      ['t3105_c_edge', typeof v3105RenderEdge === 'function' && V3105_ALLOWED.length >= 40],
      ['t3105_c_filter', typeof v3105AdCheck === 'function' && V3105_RULES.length >= 30],
      ['t3105_c_crypto', typeof v3105Fingerprint === 'function' && typeof v3105MD5 === 'function'],
      ['t3105_c_certutil', typeof v3105CuExec === 'function'],
      ['t3105_c_bluetooth', typeof v3105RenderBluetooth === 'function'],
      ['t3105_c_cert', typeof v3105RenderCert === 'function']
    ]);
  };
  var v3105CmdsOld = v27Commands;
  v27Commands = function () {
    return v3105CmdsOld().concat([
      { id: 'app:edge', group: 'apps', label: _t('app_edgefull'), mark: 'EDGE' },
      { id: 'app:adfilter', group: 'apps', label: _t('app_adfilter'), mark: 'ADF' },
      { id: 'app:certinspect', group: 'apps', label: _t('app_certinspect'), mark: 'CRT' },
      { id: 'app:certutil', group: 'apps', label: _t('app_certutil'), mark: 'CMD' },
      { id: 'app:bluetooth3105', group: 'apps', label: _t('app_bt3105'), mark: 'BT' }
    ]);
  };
  document.addEventListener('langchange', function () {
    $$('.app-window').forEach(function (win) {
      var type = win.dataset.type;
      if (type === 'edge' || V3105.types.indexOf(type) >= 0) {
        AppWindows._renderContent(win, type, {});
      }
    });
  });
  window.__simulator3105 = V3105;

  window.__installer = {
    go: go, state: state,
    openWindow: function (type, opts) { return AppWindows.open(type, opts); },
    openApp: openAppType, applyTheme: applyTheme, renderCalendar: renderCalendar,
    toggleFullscreen: toggleFullscreen, fsList: fsList, savePrefs: savePrefs,
    openTaskView: openTaskView, createDesktop: createDesktop, switchDesktop: switchDesktop,
    openSearch: openSearch, toggleWidgets: toggleWidgets,
    snap: function (id, mode) { return AppWindows.snap(id, mode); }
  };

  // 依赖：语言包必须先从 locales/*.json 加载完成（需要 http 环境，file:// 下 fetch 会被拦截）
  function bootApp() {
    loadPrefs();
    initDisk();
    renderDisk();
    $('#deviceInput').value = state.deviceName;
    applyTheme();
    _apply();
    updateVersionBadge();
    fsList(function () { /* v5.0：预取 Temp 目录文件列表 */ });
    var startId = (location.hash || '').replace('#', '');
    if (startId && document.getElementById('s-' + startId)) { go(startId); }
    else { go('boot'); }
  }

  if (window.__i18n && window.__i18n.ready) {
    window.__i18n.ready.then(bootApp);
  } else {
    bootApp();
  }
})();
