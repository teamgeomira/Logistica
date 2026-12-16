// ================================================================
// MALANGA v3 – NÚCLEO DE LA APLICACIÓN
// Firebase, sesión, navegación, listas, formularios, administración.
// Los paneles (Inicio, Ventas, Gastos, Producción, Contabilidad) están
// en js/views.js y se registran con App.registerView().
// ================================================================
(function () {
  'use strict';

  // ----------------------------------------------------------------
  // UTILIDADES GLOBALES
  // ----------------------------------------------------------------
  window.formatDate = function (ts) {
    if (!ts) return '';
    try {
      if (typeof ts === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ts)) { var p = ts.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
      var d = new Date(ts); if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString('es-ES', { year: 'numeric', month: '2-digit', day: '2-digit' });
    } catch (e) { return ''; }
  };
  window.formatDateTime = function (ts) {
    if (!ts) return '';
    try { var d = new Date(ts); if (isNaN(d.getTime())) return ''; return d.toLocaleString('es-ES', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  };
  // Agrupa miles siempre (es-ES por defecto no agrupa números de 4 cifras)
  function fmtNum(n, min, max) {
    try { return new Intl.NumberFormat('es-ES', { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: 'always' }).format(n); }
    catch (e) { return n.toLocaleString('es-ES', { minimumFractionDigits: min, maximumFractionDigits: max }); }
  }
  window.formatMoney = function (amount) {
    var n = Number(amount); if (!isFinite(n)) n = 0;
    if (Math.abs(n) < 0.005) n = 0;
    var sym = (window.APP_CONFIG && window.APP_CONFIG.currencySymbol) || '$';
    return (n < 0 ? '-' : '') + sym + fmtNum(Math.abs(n), 2, 2);
  };
  window.formatNumber = function (n, d) {
    n = Number(n); if (!isFinite(n)) n = 0;
    return fmtNum(n, d || 0, d === undefined ? 2 : d);
  };
  window.escapeHtml = function (str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  };
  window.todayISO = function () {
    var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10);
  };
  window.debounce = function (fn, delay) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, delay || 300); }; };
  var esc = window.escapeHtml;

  // ----------------------------------------------------------------
  // FIREBASE
  // ----------------------------------------------------------------
  try {
    var fbApp = firebase.initializeApp(window.FIREBASE_CONFIG);
    window.auth = firebase.auth(fbApp);
    window.db = firebase.database(fbApp);
  } catch (error) { console.error('❌ Error al inicializar Firebase:', error); }

  var TS = function () { return firebase.database.ServerValue.TIMESTAMP; };

  // Algunas colecciones existen en su ruta original (p. ej. "partners") y además
  // pueden guardarse en "projects/malanga-app/..." cuando las reglas de la base
  // compartida no permiten escribir en la original. Se leen AMBAS rutas y se
  // combinan; cada registro se actualiza en la ruta donde realmente está.
  var APP_ROOT = 'projects/malanga-app';
  var ALT = { partners: APP_ROOT + '/partners', fixedAssets: APP_ROOT + '/fixedAssets', accountingEntries: APP_ROOT + '/accountingEntries', appSettings: APP_ROOT + '/settings' };
  var origin = {}; // origin[entity][id] = ruta base donde vive el registro
  function pathsOf(entity) { return ALT[entity] ? [entity, ALT[entity]] : [entity]; }
  window.dbPath = function (entity, id) {
    if (id && origin[entity] && origin[entity][id]) return origin[entity][id];
    return entity;
  };
  function isDenied(err) { return err && /permission/i.test(err.code || err.message || ''); }
  // Ejecuta fn(ruta) en la ruta original y, si las reglas lo impiden, en la alternativa
  async function withFallback(entity, id, fn) {
    var known = id && origin[entity] && origin[entity][id];
    var list = known ? [known] : pathsOf(entity);
    var lastErr;
    for (var i = 0; i < list.length; i++) {
      try { var r = await fn(list[i]); if (id) { origin[entity] = origin[entity] || {}; origin[entity][id] = list[i]; } return r; }
      catch (err) { lastErr = err; if (!isDenied(err)) throw err; }
    }
    throw lastErr;
  }
  window.dbWrite = withFallback;

  window.subscribeToEntity = function (entity, callback, onError) {
    var paths = pathsOf(entity), parts = {}, ok = 0, refs = [];
    function emit() {
      var merged = {}; origin[entity] = {};
      paths.forEach(function (p) {
        var d = parts[p] || {};
        if (entity === 'appSettings') { Object.assign(merged, d); return; }
        Object.keys(d).forEach(function (k) { if (d[k] && typeof d[k] === 'object' && !merged[k]) { merged[k] = d[k]; origin[entity][k] = p; } });
      });
      try { callback(merged); } catch (e) { console.error('Error en ' + entity, e); }
    }
    paths.forEach(function (p) {
      var ref = window.db.ref(p);
      var handler = function (snap) { parts[p] = snap.val() || {}; ok++; emit(); };
      ref.on('value', handler, function (err) {
        console.warn('Sin acceso a ' + p + ':', err && err.code);
        parts[p] = {};
        if (paths.length === 1 || (p === paths[paths.length - 1] && !ok)) { if (onError) onError(err); } else emit();
      });
      refs.push([ref, handler]);
    });
    return function () { refs.forEach(function (x) { x[0].off('value', x[1]); }); };
  };
  window.createRecord = async function (entity, data) {
    return withFallback(entity, null, async function (base) {
      var newRef = window.db.ref(base).push();
      await newRef.set(Object.assign({}, data, { id: newRef.key, createdAt: TS(), updatedAt: TS() }));
      origin[entity] = origin[entity] || {}; origin[entity][newRef.key] = base;
      return newRef.key;
    });
  };
  window.setRecord = async function (entity, id, data) {
    return withFallback(entity, id, function (base) { return window.db.ref(base + '/' + id).set(data); });
  };
  window.updateRecord = async function (entity, id, data) {
    return withFallback(entity, id, function (base) { return window.db.ref(base + '/' + id).update(Object.assign({}, data, { updatedAt: TS() })); });
  };
  window.softDeleteRecord = async function (entity, id, userId) {
    return window.updateRecord(entity, id, { deleted: true, deletedAt: TS(), deletedBy: userId || null });
  };
  window.writeAudit = async function (action, entity, entityId, description, userId, userName) {
    try {
      var r = window.db.ref('auditLogs').push();
      await r.set({ id: r.key, userId: userId || null, userName: userName || 'Usuario', action: action, entity: entity, entityId: entityId || null, description: description, timestamp: TS() });
    } catch (e) { console.warn('Auditoría no registrada:', e && e.code); }
  };

  // ----------------------------------------------------------------
  // ESTADO
  // ----------------------------------------------------------------
  var state = {
    currentUser: null, userProfile: null, data: {}, denied: {}, unsubs: [],
    currentSection: 'dashboard', currentChild: null, online: true, toastTimer: null,
    settings: {}, isInitialized: false, listUI: {}, period: { from: '', to: '' }
  };
  window.state = state;

  var ENTITIES = ['users', 'lands', 'expenses', 'contributions', 'workers', 'workLogs', 'seeds', 'agriculturalProducts',
    'cropActivities', 'incidents', 'harvests', 'sales', 'journal', 'attachments', 'auditLogs', 'partners', 'appSettings', 'accountingEntries', 'fixedAssets'];

  var VIEWS = {};
  var App = window.App = {
    state: state,
    registerView: function (id, render, after) { VIEWS[id] = { render: render, after: after }; },
    rerender: function () { scheduleRender(); },
    renderNow: function () { renderCurrentView(); },
    go: function (id) { navigate(id); },
    toast: showToast, showForm: showForm, closeModal: closeModal, openModal: openModal,
    isAdmin: isAdmin, user: function () { return { uid: state.currentUser && state.currentUser.uid, name: userName() }; },
    audit: function (action, entity, id, desc) { return window.writeAudit(action, entity, id, desc, state.currentUser && state.currentUser.uid, userName()); },
    permissionHint: permissionHint
  };

  function userName() { var p = state.userProfile || {}; return p.name || p.email || 'Usuario'; }
  function isAdmin() {
    var p = state.userProfile || {};
    return p.role === 'ADMIN' || (state.currentUser && state.currentUser.email === window.APP_CONFIG.superAdminEmail);
  }
  function permissionHint(err, entity) {
    if (err && /permission/i.test(err.code || err.message || '')) {
      return '🔒 Tu usuario no tiene permiso para guardar en "' + entity + '". En esta sección solo pueden guardar los administradores o quien creó el registro.';
    }
    return '❌ ' + ((err && err.message) || 'Error desconocido');
  }

  // ----------------------------------------------------------------
  // NAVEGACIÓN
  // ----------------------------------------------------------------
  function findNav(id) {
    for (var i = 0; i < window.NAV_SECTIONS.length; i++) {
      var s = window.NAV_SECTIONS[i];
      if (s.id === id) return { item: s, parent: null };
      if (s.children) for (var j = 0; j < s.children.length; j++) if (s.children[j].id === id) return { item: s.children[j], parent: s };
    }
    return null;
  }
  function navigate(id) {
    var f = findNav(id); if (!f) return;
    if (f.item.type === 'group') { state.currentSection = f.item.id; state.currentChild = (state.lastChild && state.lastChild[f.item.id]) || f.item.children[0].id; }
    else if (f.parent) { state.currentSection = f.parent.id; state.currentChild = f.item.id; }
    else { state.currentSection = f.item.id; state.currentChild = null; }
    state.lastChild = state.lastChild || {};
    if (state.currentChild) state.lastChild[state.currentSection] = state.currentChild;
    try { history.replaceState(null, '', '#' + (state.currentChild || state.currentSection)); } catch (e) {}
    closeSidebar();
    renderNavigation();
    renderCurrentView();
    var main = document.getElementById('main-content'); if (main) main.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function renderNavigation() {
    var sidebar = document.getElementById('sidebar'), bottom = document.getElementById('bottom-nav');
    if (!sidebar || !bottom) return;
    var activeLeaf = state.currentChild || state.currentSection;
    var sh = '<div class="sidebar-brand"><span class="brand-logo">🌱</span><div><div class="brand-name">' + esc(Ledger.settings().companyName || 'Malanga') + '</div><div class="brand-sub">Gestión agrícola · v' + window.APP_CONFIG.version + '</div></div></div>';
    window.NAV_SECTIONS.forEach(function (s) {
      if (s.adminOnly && !isAdmin()) return;
      if (s.type === 'group') {
        var open = state.currentSection === s.id;
        sh += '<div class="nav-group' + (open ? ' open' : '') + '"><button class="nav-group-title" data-toggle-group="' + s.id + '"><span class="nav-icon">' + s.icon + '</span><span class="nav-label">' + s.label + '</span><span class="chev">▾</span></button><div class="nav-group-items">';
        s.children.forEach(function (c) {
          sh += '<a href="#' + c.id + '" class="nav-item' + (activeLeaf === c.id ? ' active' : '') + '" data-section="' + c.id + '"><span class="nav-icon">' + c.icon + '</span><span class="nav-label">' + c.label + '</span></a>';
        });
        sh += '</div></div>';
      } else {
        sh += '<a href="#' + s.id + '" class="nav-item top' + (activeLeaf === s.id ? ' active' : '') + '" data-section="' + s.id + '"><span class="nav-icon">' + s.icon + '</span><span class="nav-label">' + s.label + '</span></a>';
      }
    });
    sidebar.innerHTML = sh;

    var bh = '';
    window.NAV_SECTIONS.filter(function (s) { return s.bottom; }).forEach(function (s) {
      bh += '<button class="nav-btn' + (state.currentSection === s.id ? ' active' : '') + '" data-section="' + s.id + '"><span class="nav-icon">' + s.icon + '</span><span class="nav-label">' + s.label + '</span></button>';
    });
    bh += '<button class="nav-btn" data-open-menu="1"><span class="nav-icon">☰</span><span class="nav-label">Más</span></button>';
    bottom.innerHTML = bh;
  }

  var renderQueued = false;
  function scheduleRender() {
    if (renderQueued) return; renderQueued = true;
    requestAnimationFrame(function () { renderQueued = false; renderCurrentView(); });
  }

  function renderCurrentView() {
    var main = document.getElementById('main-content');
    if (!main || !state.currentUser) return;
    var id = state.currentChild || state.currentSection;
    var f = findNav(id) || findNav('dashboard');
    var item = f.item, parent = f.parent;
    // Conservar foco/cursor del buscador
    var active = document.activeElement, activeKey = active && active.getAttribute && active.getAttribute('data-keep');
    var selStart = active && active.selectionStart;
    var html = '';
    try {
      if (parent && parent.children.length > 1) html += renderSubnav(parent);
      if (VIEWS[item.id]) html += VIEWS[item.id].render(item) || '';
      else if (item.entity) html += renderList(item.entity);
      else html += emptyState('🚧', 'Sección en construcción', '');
    } catch (err) {
      console.error('Error al renderizar ' + id, err);
      html += emptyState('⚠️', 'Error al cargar esta sección', esc(err.message));
    }
    main.innerHTML = '<div class="view animate-fade-in">' + html + '</div>';
    if (VIEWS[item.id] && VIEWS[item.id].after) { try { VIEWS[item.id].after(main); } catch (e) { console.error(e); } }
    if (item.entity) bindList(item.entity, main);
    if (activeKey) {
      var el = main.querySelector('[data-keep="' + activeKey + '"]');
      if (el) { el.focus(); try { if (selStart != null) el.setSelectionRange(selStart, selStart); } catch (e) {} }
    }
  }
  App.renderSubnav = renderSubnav;
  function renderSubnav(parent) {
    var cur = state.currentChild;
    return '<div class="subnav" role="tablist">' + parent.children.map(function (c) {
      return '<button class="chip' + (c.id === cur ? ' active' : '') + '" data-section="' + c.id + '">' + c.icon + ' ' + c.label + '</button>';
    }).join('') + '</div>';
  }
  function emptyState(icon, title, desc, action) {
    return '<div class="empty-state"><div class="empty-icon">' + icon + '</div><div class="empty-title">' + title + '</div>' + (desc ? '<div class="empty-desc">' + desc + '</div>' : '') + (action || '') + '</div>';
  }
  App.emptyState = emptyState;

  // ----------------------------------------------------------------
  // LISTAS (tabla en escritorio, tarjetas en móvil)
  // ----------------------------------------------------------------
  function fieldOf(config, name) { return (config.fields || []).find(function (f) { return f.name === name; }); }
  function optionLabel(field, value) {
    if (!field || !field.options) return value;
    var o = field.options.find(function (x) { return (typeof x === 'object' ? x.value : x) === value; });
    return o ? (typeof o === 'object' ? o.label : o) : value;
  }
  function refName(field, value) {
    if (!value) return '';
    var f = Ledger.findRef(field.optionsFrom, value);
    return f ? (f.rec.name || f.rec.email || f.rec.product || value) + (f.rec.deleted ? ' (archivado)' : '') : '⚠ enlace roto';
  }
  function refBroken(field, value) {
    if (!value) return false;
    var f = Ledger.findRef(field.optionsFrom, value);
    return !f || !!f.rec.deleted;
  }
  App.refName = refName; App.refBroken = refBroken;
  var TAG_CLASS = { COSTO: 'warning', GASTO: 'danger', EN_USO: 'success', VENDIDO: 'muted', BAJA: 'muted', ACTIVO: 'success', COBRADO: 'success', RESOLVED: 'success', PAGADO: 'success', ALTA: 'success', FINALIZADO: 'muted',
    PENDIENTE: 'warning', PARCIAL: 'info', IN_PROGRESS: 'info', PLANIFICADO: 'info', MEDIA: 'warning', OPEN: 'danger', INACTIVO: 'muted', BAJA: 'danger' };

  function cellHtml(config, name, rec) {
    var field = fieldOf(config, name), v = rec[name];
    if (field && field.optionsFrom) {
      if (refBroken(field, v)) return '<a href="#integridad" data-section="integridad" class="tag danger" title="El registro enlazado no existe o está archivado. Toca para reparar.">' + esc(refName(field, v)) + '</a>';
      return v ? esc(refName(field, v)) : '<span class="muted">—</span>';
    }
    if (name === 'costType' && !v && rec.category && window.Ledger) { var c = Ledger.expenseClass(rec); return '<span class="tag ' + (c === 'COSTO' ? 'warning' : 'danger') + '" title="Clasificado automáticamente por la categoría">' + (c === 'COSTO' ? 'COSTO' : 'GASTO') + ' · auto</span>'; }
    if (v === undefined || v === null || v === '') return '<span class="muted">—</span>';
    if (field && field.type === 'date') return window.formatDate(v);
    if (field && field.type === 'checkbox') return v ? '<span class="tag success">Sí</span>' : '<span class="tag warning">No</span>';
    if (field && field.money) return window.formatMoney(v);
    if (field && field.type === 'number') return window.formatNumber(v);
    if (field && field.type === 'select') { var lbl = optionLabel(field, v); return '<span class="tag ' + (TAG_CLASS[v] || TAG_CLASS[name === 'severity' && v === 'ALTA' ? 'OPEN' : ''] || '') + '">' + esc(lbl) + '</span>'; }
    var s = String(v); return esc(s.length > 80 ? s.slice(0, 80) + '…' : s);
  }

  function listRecords(entity) {
    var config = window.ENTITY_CONFIG[entity] || {};
    var ui = state.listUI[entity] || {};
    var dateField = config.dateField || 'date';
    var recs = Ledger.records(entity);
    if (ui.cls && entity === 'expenses') recs = recs.filter(function (r) { return Ledger.expenseClass(r) === ui.cls; });
    if (ui.from || ui.to) recs = recs.filter(function (r) { return Ledger.inRange(String(r[dateField] || '').slice(0, 10), ui.from, ui.to); });
    if (ui.q) {
      var q = ui.q.toLowerCase();
      recs = recs.filter(function (r) {
        return (config.listFields || []).some(function (n) {
          var f = fieldOf(config, n); var v = f && f.optionsFrom ? refName(f, r[n]) : r[n];
          return String(v == null ? '' : v).toLowerCase().indexOf(q) !== -1;
        }) || String(r.notes || '').toLowerCase().indexOf(q) !== -1;
      });
    }
    var sortKey = ui.sort || (fieldOf(config, 'date') ? 'date' : 'createdAt'), dir = ui.dir || 'desc';
    recs.sort(function (a, b) {
      var x = a[sortKey], y = b[sortKey];
      if (typeof x === 'number' || typeof y === 'number') { x = Number(x) || 0; y = Number(y) || 0; } else { x = String(x || ''); y = String(y || ''); }
      var c = x < y ? -1 : x > y ? 1 : ((a.createdAt || 0) - (b.createdAt || 0));
      return dir === 'asc' ? c : -c;
    });
    return recs;
  }
  App.listRecords = listRecords;

  function renderList(entity) {
    var config = window.ENTITY_CONFIG[entity];
    if (!config) return emptyState('❌', 'Entidad no configurada', '');
    var ui = state.listUI[entity] = state.listUI[entity] || {};
    var recs = listRecords(entity);
    var cols = config.listFields;
    var canCreate = config.fields && config.fields.length;
    var amountField = config.amountField;
    var total = amountField ? recs.reduce(function (s, r) { return s + (Number(r[amountField]) || 0); }, 0) : 0;
    var hasDate = !!fieldOf(config, config.dateField || 'date');

    var h = '<div class="page-header"><div><h1 class="page-title">' + config.icon + ' ' + config.label + '</h1>' +
      '<p class="page-subtitle">' + recs.length + ' registro' + (recs.length === 1 ? '' : 's') + (amountField ? ' · Total ' + window.formatMoney(total) : '') + '</p></div>' +
      '<div class="page-actions">' +
      '<button class="btn btn-secondary btn-sm" data-export="' + entity + '">⬇️ CSV</button>' +
      (canCreate ? '<button class="btn btn-primary btn-sm" data-action="new" data-entity="' + entity + '">＋ Nuevo</button>' : '') + '</div></div>';

    if (config.filterField === 'costType') {
      h += '<div class="subnav">' + [['', 'Todos'], ['COSTO', '🌱 Costos de producción'], ['GASTO', '🧰 Gastos operativos']].map(function (x) { return '<button class="chip sm' + ((ui.cls || '') === x[0] ? ' active' : '') + '" data-list-cls="' + entity + ':' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    }
    h += '<div class="toolbar"><div class="search-box"><span class="search-icon">🔍</span><input type="search" data-keep="q-' + entity + '" data-list-q="' + entity + '" value="' + esc(ui.q || '') + '" placeholder="Buscar en ' + config.label.toLowerCase() + '…"></div>';
    if (hasDate) h += '<label class="mini-field">Desde<input type="date" data-list-from="' + entity + '" value="' + esc(ui.from || '') + '"></label><label class="mini-field">Hasta<input type="date" data-list-to="' + entity + '" value="' + esc(ui.to || '') + '"></label>' + (ui.from || ui.to || ui.q ? '<button class="btn btn-ghost btn-sm" data-list-clear="' + entity + '">Limpiar</button>' : '');
    h += '</div>';

    if (!recs.length) {
      return h + emptyState('📭', ui.q || ui.from || ui.to ? 'Sin resultados con estos filtros' : 'Aún no hay ' + config.label.toLowerCase(), '',
        canCreate ? '<div class="empty-action"><button class="btn btn-primary btn-sm" data-action="new" data-entity="' + entity + '">＋ Crear ' + config.singular.toLowerCase() + '</button></div>' : '');
    }

    h += '<div class="table-wrap"><table class="data-table"><thead><tr>';
    cols.forEach(function (n) {
      var f = fieldOf(config, n), label = f ? f.label.replace(/\s*\(.*\)$/, '') : n;
      var isNum = f && (f.type === 'number');
      var arrow = (ui.sort === n) ? (ui.dir === 'asc' ? ' ▲' : ' ▼') : '';
      h += '<th class="' + (isNum ? 'num' : '') + '" data-sort="' + entity + ':' + n + '">' + esc(label) + arrow + '</th>';
    });
    h += '<th class="actions-col"></th></tr></thead><tbody>';
    recs.forEach(function (r) {
      var canEdit = isAdmin() || r.createdBy === (state.currentUser && state.currentUser.uid);
      h += '<tr data-row="' + esc(r.id) + '">';
      cols.forEach(function (n) {
        var f = fieldOf(config, n), isNum = f && f.type === 'number';
        h += '<td class="' + (isNum ? 'num' : '') + '" data-label="' + esc(f ? f.label.replace(/\s*\(.*\)$/, '') : n) + '">' + cellHtml(config, n, r) + '</td>';
      });
      h += '<td class="actions-col">';
      if (canCreate) {
        h += '<button class="btn-icon" data-action="view" data-entity="' + entity + '" data-id="' + esc(r.id) + '" title="Ver detalle">👁️</button>';
        if (canEdit) h += '<button class="btn-icon" data-action="edit" data-entity="' + entity + '" data-id="' + esc(r.id) + '" title="Editar">✏️</button><button class="btn-icon danger" data-action="delete" data-entity="' + entity + '" data-id="' + esc(r.id) + '" title="Eliminar">🗑️</button>';
      }
      h += '</td></tr>';
    });
    h += '</tbody>';
    if (amountField) {
      h += '<tfoot><tr>';
      cols.forEach(function (n, i) { h += '<td class="' + (n === amountField ? 'num' : '') + '">' + (i === 0 ? '<strong>Total</strong>' : n === amountField ? '<strong>' + window.formatMoney(total) + '</strong>' : '') + '</td>'; });
      h += '<td></td></tr></tfoot>';
    }
    h += '</table></div>';
    return h;
  }

  function bindList(entity, root) {
    var q = root.querySelector('[data-list-q]');
    if (q) q.addEventListener('input', window.debounce(function () { state.listUI[entity].q = q.value; renderCurrentView(); }, 250));
    var fr = root.querySelector('[data-list-from]'), to = root.querySelector('[data-list-to]');
    if (fr) fr.addEventListener('change', function () { state.listUI[entity].from = fr.value; renderCurrentView(); });
    if (to) to.addEventListener('change', function () { state.listUI[entity].to = to.value; renderCurrentView(); });
  }

  // ----------------------------------------------------------------
  // EXPORTAR CSV
  // ----------------------------------------------------------------
  function downloadCSV(filename, rows) {
    if (!rows.length) { showToast('No hay datos para exportar'); return; }
    var headers = Object.keys(rows[0]);
    var csv = [headers.join(';')].concat(rows.map(function (r) {
      return headers.map(function (h) { var v = r[h]; v = v == null ? '' : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';');
    })).join('\r\n');
    var blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  App.downloadCSV = downloadCSV;
  function exportEntity(entity) {
    var config = window.ENTITY_CONFIG[entity];
    var rows = listRecords(entity).map(function (r) {
      var o = {};
      config.fields.forEach(function (f) {
        var v = r[f.name];
        if (f.optionsFrom) v = refName(f, v);
        else if (f.type === 'checkbox') v = v ? 'Sí' : 'No';
        else if (f.type === 'number' && v !== undefined && v !== '') v = String(v).replace('.', ',');
        o[f.label] = v == null ? '' : v;
      });
      return o;
    });
    downloadCSV(entity + '_' + window.todayISO() + '.csv', rows);
  }

  // ----------------------------------------------------------------
  // MODALES Y FORMULARIOS
  // ----------------------------------------------------------------
  function openModal(html, opts) {
    var modal = document.getElementById('modal');
    modal.innerHTML = '<div class="modal-content' + (opts && opts.wide ? ' wide' : '') + '">' + html + '</div>';
    modal.classList.remove('hidden');
    document.body.classList.add('modal-open');
    modal.querySelectorAll('[data-dismiss]').forEach(function (b) { b.addEventListener('click', closeModal); });
    return modal;
  }
  function closeModal() {
    var modal = document.getElementById('modal');
    if (modal) { modal.classList.add('hidden'); modal.innerHTML = ''; }
    document.body.classList.remove('modal-open');
  }

  function suggestions(entity, field) {
    var seen = {};
    Ledger.records(entity).forEach(function (r) { var v = r[field]; if (v) seen[String(v).trim()] = 1; });
    return Object.keys(seen).sort();
  }

  function getOptions(field) {
    var src = field.optionsFrom;
    if (src) {
      var list = Ledger.records(src);
      if (src === 'partners' && !list.length) list = Ledger.records('users').map(function (u) { u.id = u.uid || u.id; return u; });
      return list.filter(function (r) { return r.active !== false && r.status !== 'INACTIVO'; }).map(function (r) { return { value: (src === 'partners' && r.uid) ? r.uid : (r.id || r.uid), label: r.name || r.email || r.product || r.id }; })
        .sort(function (a, b) { return String(a.label).localeCompare(String(b.label)); });
    }
    return (field.options || []).map(function (o) { return typeof o === 'object' ? o : { value: o, label: o }; });
  }

  function buildFormFields(entity, record) {
    record = record || {};
    var config = window.ENTITY_CONFIG[entity];
    var groups = config.fieldGroups || [{ title: 'Datos', fields: config.fields.map(function (f) { return f.name; }) }];
    var h = '';
    groups.forEach(function (g) {
      var fs = config.fields.filter(function (f) { return g.fields.indexOf(f.name) !== -1; });
      if (!fs.length) return;
      h += '<fieldset class="field-group"><legend>' + esc(g.title) + '</legend><div class="form-grid">';
      fs.forEach(function (f) {
        var v = record[f.name] !== undefined ? record[f.name] : (f.defaultValue !== undefined ? f.defaultValue : '');
        if (f.type === 'date' && !v && !f.noDefault) v = window.todayISO();
        var req = f.required ? ' required' : '', ro = f.readOnly ? ' readonly tabindex="-1"' : '';
        var wide = f.type === 'textarea' ? ' wide' : '';
        h += '<div class="form-group' + wide + '" data-field="' + f.name + '"><label for="f_' + f.name + '">' + esc(f.label) + (f.required ? ' <span class="required">*</span>' : '') + '</label>';
        if (f.type === 'textarea') {
          h += '<textarea id="f_' + f.name + '" name="' + f.name + '" rows="' + (f.rows || 3) + '"' + req + '>' + esc(v) + '</textarea>';
        } else if (f.type === 'select') {
          h += '<select id="f_' + f.name + '" name="' + f.name + '"' + req + '>' + (f.required ? '<option value="">— Seleccionar —</option>' : '<option value="">— Ninguno —</option>');
          var opts = getOptions(f), found = false;
          if (v && f.optionsFrom && !opts.some(function (o) { return String(o.value) === String(v); })) {
            var fr = Ledger.findRef(f.optionsFrom, v);
            if (fr) { var alt = opts.find(function (o) { return o.value === fr.key || o.value === fr.rec.uid || o.value === fr.rec.id; }); if (alt) v = alt.value; }
          }
          opts.forEach(function (o) { var sel = String(v) === String(o.value); if (sel) found = true; h += '<option value="' + esc(o.value) + '"' + (sel ? ' selected' : '') + '>' + esc(o.label) + '</option>'; });
          if (v && !found) h += '<option value="' + esc(v) + '" selected>' + esc(f.optionsFrom ? refName(f, v) : v) + '</option>';
          h += '</select>';
        } else if (f.type === 'checkbox') {
          h += '<label class="switch"><input type="checkbox" id="f_' + f.name + '" name="' + f.name + '"' + (v ? ' checked' : '') + '><span class="slider"></span><span class="switch-label">' + (v ? 'Sí' : 'No') + '</span></label>';
        } else {
          var list = f.suggest ? ' list="dl_' + f.name + '"' : '';
          h += '<input type="' + f.type + '" id="f_' + f.name + '" name="' + f.name + '" value="' + esc(v) + '"' + req + ro + list +
            (f.step ? ' step="' + f.step + '"' : '') + (f.min !== undefined ? ' min="' + f.min + '"' : '') + (f.type === 'number' ? ' inputmode="decimal"' : '') + '>';
          if (f.suggest) h += '<datalist id="dl_' + f.name + '">' + suggestions(entity, f.name).map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist>';
        }
        if (f.hint) h += '<small class="hint">' + esc(f.hint) + '</small>';
        h += '</div>';
      });
      h += '</div></fieldset>';
    });
    return h;
  }

  function recalc(entity, form) {
    var config = window.ENTITY_CONFIG[entity];
    config.fields.forEach(function (f) {
      if (!f.calculatedFrom) return;
      var t = form.querySelector('[name="' + f.name + '"]'); if (!t) return;
      var r = f.calculatedFrom.reduce(function (acc, n) { var i = form.querySelector('[name="' + n + '"]'); return acc * (i ? parseFloat(i.value) || 0 : 0); }, 1);
      t.value = f.money ? r.toFixed(2) : r;
    });
    if (entity === 'sales') {
      var st = form.querySelector('[name="paymentStatus"]'), pg = form.querySelector('[data-field="paidAmount"]');
      if (st && pg) pg.style.display = st.value === 'PARCIAL' ? '' : 'none';
    }
    if (entity === 'fixedAssets') {
      var src = form.querySelector('[name="source"]'), stt = form.querySelector('[name="status"]');
      var show = function (n, on) { var el = form.querySelector('[data-field="' + n + '"]'); if (el) el.style.display = on ? '' : 'none'; };
      show('partnerId', src && src.value === 'APORTE_SOCIO');
      show('disposalDate', stt && stt.value !== 'EN_USO'); show('saleValue', stt && stt.value === 'VENDIDO');
    }
  }

  function showForm(entity, record, preset) {
    var config = window.ENTITY_CONFIG[entity];
    if (!config || !config.fields || !config.fields.length) { showToast('Esta sección no tiene formulario.'); return; }
    var isEdit = !!record;
    var modal = openModal(
      '<div class="modal-header"><div class="modal-title">' + config.icon + ' ' + (isEdit ? 'Editar ' : 'Nuevo ') + config.singular.toLowerCase() + '</div><button class="modal-close" data-dismiss="modal" aria-label="Cerrar">×</button></div>' +
      '<form id="entity-form" novalidate><div class="modal-body">' + (config.formNote ? '<div class="notice info">ℹ️ ' + esc(config.formNote) + '</div>' : '') + buildFormFields(entity, record || preset) + '</div>' +
      '<div class="form-actions"><button type="button" class="btn btn-secondary" data-dismiss="modal">Cancelar</button><button type="submit" class="btn btn-primary">💾 Guardar</button></div></form>', { wide: config.fields.length > 6 });
    var form = modal.querySelector('#entity-form');
    form.addEventListener('input', function () { recalc(entity, form); });
    form.addEventListener('change', function (e) {
      recalc(entity, form);
      if (e.target.type === 'checkbox') { var l = e.target.parentNode.querySelector('.switch-label'); if (l) l.textContent = e.target.checked ? 'Sí' : 'No'; }
      if (entity === 'workLogs' && e.target.name === 'workerId') {
        var w = (state.data.workers || {})[e.target.value], rate = form.querySelector('[name="rate"]');
        if (w && rate && !rate.value) { rate.value = w.rate || ''; recalc(entity, form); }
      }
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); handleFormSubmit(entity, record, form); });
    recalc(entity, form);
    var first = form.querySelector('input:not([readonly]):not([type=checkbox]), select, textarea'); if (first && window.innerWidth > 700) first.focus();
  }

  async function handleFormSubmit(entity, record, form) {
    var config = window.ENTITY_CONFIG[entity];
    recalc(entity, form);
    // Validación
    var missing = config.fields.filter(function (f) { if (!f.required) return false; var el = form.querySelector('[name="' + f.name + '"]'); return el && !String(el.value).trim(); });
    form.querySelectorAll('.invalid').forEach(function (el) { el.classList.remove('invalid'); });
    if (missing.length) {
      missing.forEach(function (f) { var el = form.querySelector('[name="' + f.name + '"]'); if (el) el.classList.add('invalid'); });
      showToast('⚠️ Completa: ' + missing.map(function (f) { return f.label; }).join(', '));
      return;
    }
    var fd = new FormData(form), data = {};
    config.fields.forEach(function (f) {
      var v = fd.get(f.name);
      if (f.type === 'number') v = v !== '' && v !== null ? Number(v) : (f.allowEmpty ? '' : 0);
      else if (f.type === 'checkbox') v = fd.get(f.name) === 'on';
      else v = v == null ? '' : String(v).trim();
      data[f.name] = v;
    });
    if (entity === 'sales') {
      if (data.paymentStatus === 'COBRADO') data.paidAmount = data.total;
      else if (data.paymentStatus === 'PENDIENTE') data.paidAmount = 0;
      else if (data.paidAmount > data.total) { showToast('⚠️ El importe cobrado no puede superar el total'); return; }
    }
    if (entity === 'fixedAssets') {
      if (data.source === 'APORTE_SOCIO' && !data.partnerId) { showToast('⚠️ Indica qué socio aporta el activo'); return; }
      if (data.status !== 'EN_USO' && !data.disposalDate) { showToast('⚠️ Indica la fecha de venta o baja'); return; }
      if (data.source !== 'APORTE_SOCIO') data.partnerId = data.partnerId || '';
    }
    if (data.partnerId && entity === 'contributions') { var p = (state.data.partners || {})[data.partnerId] || (state.data.users || {})[data.partnerId]; if (p) data.partnerName = p.name || p.email; }
    data.projectId = (record && record.projectId) || window.APP_CONFIG.defaultProjectId;
    var uid = state.currentUser ? state.currentUser.uid : null;
    var btn = form.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Guardando…';
    try {
      if (record) {
        data.updatedBy = uid; data.createdBy = record.createdBy || uid;
        await window.updateRecord(entity, record.id, data);
        App.audit('update', entity, record.id, 'Modificó ' + config.singular.toLowerCase() + describe(entity, data));
        showToast('✅ ' + config.singular + ' actualizado');
      } else {
        data.createdBy = uid;
        var id = await window.createRecord(entity, data);
        App.audit('create', entity, id, 'Creó ' + config.singular.toLowerCase() + describe(entity, data));
        showToast('✅ ' + config.singular + ' guardado');
      }
      closeModal();
    } catch (err) {
      console.error(err); showToast(permissionHint(err, entity));
      btn.disabled = false; btn.textContent = '💾 Guardar';
    }
  }
  function describe(entity, d) {
    var amt = d.total || d.amount || d.cost;
    var what = d.concept || d.customer || d.name || d.product || d.variety || d.activity || d.title || '';
    return (what ? ': ' + what : '') + (amt ? ' (' + window.formatMoney(amt) + ')' : '');
  }

  function showDetail(entity, id) {
    var config = window.ENTITY_CONFIG[entity], r = (state.data[entity] || {})[id];
    if (!r) return;
    var rows = config.fields.map(function (f) { return '<div class="detail-row"><span>' + esc(f.label) + '</span><strong>' + cellHtml(config, f.name, r) + '</strong></div>'; }).join('');
    var meta = '<div class="detail-meta">Creado ' + window.formatDateTime(r.createdAt) + (r.updatedAt && r.updatedAt !== r.createdAt ? ' · actualizado ' + window.formatDateTime(r.updatedAt) : '') + '</div>';
    var canEdit = isAdmin() || r.createdBy === (state.currentUser && state.currentUser.uid);
    openModal('<div class="modal-header"><div class="modal-title">' + config.icon + ' ' + config.singular + '</div><button class="modal-close" data-dismiss="modal">×</button></div><div class="modal-body"><div class="detail-list">' + rows + '</div>' + meta + '</div>' +
      '<div class="form-actions"><button class="btn btn-secondary" data-dismiss="modal">Cerrar</button>' + (canEdit ? '<button class="btn btn-primary" data-action="edit" data-entity="' + entity + '" data-id="' + esc(id) + '">✏️ Editar</button>' : '') + '</div>');
  }

  function confirmDialog(title, message, okLabel) {
    return new Promise(function (resolve) {
      var m = openModal('<div class="modal-header"><div class="modal-title">' + title + '</div></div><div class="modal-body"><p>' + message + '</p></div><div class="form-actions"><button class="btn btn-secondary" data-no>Cancelar</button><button class="btn btn-danger" data-yes>' + (okLabel || 'Confirmar') + '</button></div>');
      m.querySelector('[data-no]').onclick = function () { closeModal(); resolve(false); };
      m.querySelector('[data-yes]').onclick = function () { closeModal(); resolve(true); };
    });
  }
  App.confirm = confirmDialog;

  async function confirmDelete(entity, id) {
    var config = window.ENTITY_CONFIG[entity];
    var ok = await confirmDialog('Eliminar ' + config.singular.toLowerCase(), 'El registro se archivará (no se borra físicamente) y dejará de contar en los totales y en la contabilidad.', 'Eliminar');
    if (!ok) return;
    try {
      await window.softDeleteRecord(entity, id, state.currentUser && state.currentUser.uid);
      App.audit('delete', entity, id, 'Eliminó ' + config.singular.toLowerCase());
      showToast('🗑️ Registro archivado');
    } catch (err) { showToast(permissionHint(err, entity)); }
  }

  // ----------------------------------------------------------------
  // VISTAS DE ADMINISTRACIÓN (usuarios, archivos, auditoría, configuración)
  // ----------------------------------------------------------------
  App.registerView('users', function () {
    if (!isAdmin()) return emptyState('🚫', 'Sin permisos', 'Solo los administradores pueden gestionar usuarios.');
    var users = Object.keys(state.data.users || {}).map(function (k) { var u = state.data.users[k]; u.uid = u.uid || k; return u; });
    var h = '<div class="page-header"><div><h1 class="page-title">🔐 Usuarios</h1><p class="page-subtitle">' + users.length + ' usuarios con acceso</p></div></div>';
    if (!users.length) return h + emptyState('📭', 'No hay usuarios', '');
    h += '<div class="table-wrap"><table class="data-table"><thead><tr><th>Nombre</th><th>Email</th><th>Rol</th><th>Estado</th><th class="actions-col"></th></tr></thead><tbody>';
    users.forEach(function (u) {
      var me = state.currentUser && u.uid === state.currentUser.uid;
      h += '<tr><td data-label="Nombre"><strong>' + esc(u.name || 'Sin nombre') + '</strong>' + (me ? ' <span class="tag info">tú</span>' : '') + '</td><td data-label="Email">' + esc(u.email || '') + '</td>' +
        '<td data-label="Rol"><span class="tag ' + (u.role === 'ADMIN' ? 'info' : '') + '">' + esc(u.role || 'SOCIO') + '</span></td>' +
        '<td data-label="Estado"><span class="tag ' + (u.active !== false ? 'success' : 'danger') + '">' + (u.active !== false ? 'Activo' : 'Inactivo') + '</span></td><td class="actions-col">' +
        (me ? '' : '<button class="btn btn-ghost btn-sm" data-action="toggle-role" data-id="' + esc(u.uid) + '" data-role="' + (u.role === 'ADMIN' ? 'SOCIO' : 'ADMIN') + '">' + (u.role === 'ADMIN' ? 'Hacer socio' : 'Hacer admin') + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-action="toggle-active" data-id="' + esc(u.uid) + '" data-active="' + (u.active !== false ? 'false' : 'true') + '">' + (u.active !== false ? 'Desactivar' : 'Activar') + '</button>') + '</td></tr>';
    });
    return h + '</tbody></table></div>';
  });

  App.registerView('attachments', function () {
    var list = Ledger.records('attachments').sort(function (a, b) { return (b.uploadedAt || 0) - (a.uploadedAt || 0); });
    var h = '<div class="page-header"><div><h1 class="page-title">📎 Archivos</h1><p class="page-subtitle">Facturas, recibos y fotos del proyecto</p></div></div>';
    h += '<div class="card upload-box"><input type="file" id="attachment-file" accept=".jpg,.jpeg,.png,.webp,.pdf"><button class="btn btn-primary" id="upload-attachment-btn">⬆️ Subir archivo</button><div id="upload-progress" class="hint"></div></div>';
    if (!list.length) return h + emptyState('📭', 'No hay archivos', '');
    h += '<div class="table-wrap"><table class="data-table"><thead><tr><th>Archivo</th><th>Subido</th><th>Tamaño</th><th class="actions-col"></th></tr></thead><tbody>';
    list.forEach(function (a) {
      h += '<tr><td data-label="Archivo">' + esc(a.fileName || 'Archivo') + '</td><td data-label="Subido">' + window.formatDateTime(a.uploadedAt) + '</td><td data-label="Tamaño">' + (a.fileSize ? window.formatNumber(a.fileSize / 1024, 0) + ' KB' : '') + '</td><td class="actions-col"><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="' + esc(a.url) + '">Abrir</a></td></tr>';
    });
    return h + '</tbody></table></div>';
  });

  App.registerView('auditLogs', function () {
    var ui = state.listUI.audit = state.listUI.audit || {};
    var logs = Object.values(state.data.auditLogs || {}).filter(function (l) { return l && l.timestamp; }).sort(function (a, b) { return b.timestamp - a.timestamp; });
    if (ui.q) { var q = ui.q.toLowerCase(); logs = logs.filter(function (l) { return [l.userName, l.action, l.entity, l.description].join(' ').toLowerCase().indexOf(q) !== -1; }); }
    var h = '<div class="page-header"><div><h1 class="page-title">🧾 Auditoría</h1><p class="page-subtitle">Historial de cambios (' + logs.length + ')</p></div></div>';
    if (config.filterField === 'costType') {
      h += '<div class="subnav">' + [['', 'Todos'], ['COSTO', '🌱 Costos de producción'], ['GASTO', '🧰 Gastos operativos']].map(function (x) { return '<button class="chip sm' + ((ui.cls || '') === x[0] ? ' active' : '') + '" data-list-cls="' + entity + ':' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    }
    h += '<div class="toolbar"><div class="search-box"><span class="search-icon">🔍</span><input type="search" data-keep="q-audit" id="audit-q" value="' + esc(ui.q || '') + '" placeholder="Buscar por usuario, acción o descripción…"></div></div>';
    if (!logs.length) return h + emptyState('📭', 'Sin registros', '');
    var ACT = { create: ['success', 'Creó'], update: ['info', 'Modificó'], delete: ['danger', 'Eliminó'], register: ['info', 'Registro'] };
    h += '<div class="table-wrap"><table class="data-table"><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Descripción</th></tr></thead><tbody>';
    logs.slice(0, 300).forEach(function (l) {
      var a = ACT[l.action] || ['', l.action];
      h += '<tr><td data-label="Fecha">' + window.formatDateTime(l.timestamp) + '</td><td data-label="Usuario">' + esc(l.userName || '') + '</td><td data-label="Acción"><span class="tag ' + a[0] + '">' + esc(a[1]) + '</span></td><td data-label="Descripción">' + esc(l.description || '') + '</td></tr>';
    });
    h += '</tbody></table></div>';
    if (logs.length > 300) h += '<p class="hint">Mostrando los 300 más recientes.</p>';
    return h;
  }, function (root) {
    var q = root.querySelector('#audit-q');
    if (q) q.addEventListener('input', window.debounce(function () { state.listUI.audit.q = q.value; renderCurrentView(); }, 250));
  });

  App.registerView('configuracion', function () {
    if (!isAdmin()) return emptyState('🚫', 'Sin permisos', 'Solo los administradores pueden cambiar la configuración.');
    var s = Ledger.settings();
    function inp(id, label, val, type, extra) { return '<div class="form-group"><label for="' + id + '">' + label + '</label><input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val) + '"' + (extra || '') + '></div>'; }
    function chk(id, label, val, hint) { return '<div class="form-group wide"><label class="switch"><input type="checkbox" id="' + id + '"' + (val !== false ? ' checked' : '') + '><span class="slider"></span><span class="switch-label">' + label + '</span></label>' + (hint ? '<small class="hint">' + hint + '</small>' : '') + '</div>'; }
    return '<div class="page-header"><div><h1 class="page-title">⚙️ Configuración</h1><p class="page-subtitle">Parámetros generales, contables y de producción</p></div></div>' +
      '<div class="grid-2">' +
      '<div class="card"><h3 class="card-title">🏢 Empresa y moneda</h3><div class="form-grid">' + inp('cfg-company', 'Nombre de la empresa', s.companyName) + inp('cfg-email', 'Email', s.companyEmail, 'email') + inp('cfg-phone', 'Teléfono', s.companyPhone) + inp('cfg-project', 'Proyecto / ciclo', s.defaultProject) + inp('cfg-symbol', 'Símbolo de moneda', s.currencySymbol) + inp('cfg-currency', 'Código de moneda', s.currency) + inp('cfg-tax', 'Tasa de impuesto (%)', s.taxRate, 'number', ' step="0.01" min="0"') + '</div></div>' +
      '<div class="card"><h3 class="card-title">🌾 Producción</h3><div class="form-grid">' + inp('cfg-sack', 'Kg por saco', s.kgPerSack, 'number', ' step="0.01" min="0"') + inp('cfg-price', 'Precio de referencia por kg', s.referencePricePerKg, 'number', ' step="0.01" min="0"') + inp('cfg-goal', 'Meta de producción (kg)', s.productionGoalKg, 'number', ' step="1" min="0"') + '</div><small class="hint">El precio de referencia se usa para el punto de equilibrio mientras no haya ventas.</small></div>' +
      '<div class="card"><h3 class="card-title">📒 Contabilidad</h3><div class="form-grid">' +
      chk('cfg-acts', 'Contabilizar el coste de Labores', s.includeActivityCosts, 'Desactívalo si el coste de las labores ya está registrado como jornales o productos.') +
      chk('cfg-incs', 'Contabilizar el coste de Incidencias', s.includeIncidentCosts, 'Pérdidas por plagas, clima, robos, etc.') + '</div></div>' +
      '</div><div class="config-actions"><button class="btn btn-primary" id="save-config-btn">💾 Guardar configuración</button></div>';
  }, function (root) {
    var b = root.querySelector('#save-config-btn'); if (b) b.addEventListener('click', saveConfig);
  });

  async function saveConfig() {
    function v(id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; }
    function c(id) { var el = document.getElementById(id); return el ? el.checked : true; }
    var s = {
      companyName: v('cfg-company') || 'Malanga Agrícola', companyEmail: v('cfg-email'), companyPhone: v('cfg-phone'),
      defaultProject: v('cfg-project') || 'malanga-2026', currencySymbol: v('cfg-symbol') || '$', currency: v('cfg-currency') || 'USD',
      taxRate: parseFloat(v('cfg-tax')) || 0, kgPerSack: parseFloat(v('cfg-sack')) || 45.36, referencePricePerKg: parseFloat(v('cfg-price')) || 0,
      productionGoalKg: parseFloat(v('cfg-goal')) || 0, includeActivityCosts: c('cfg-acts'), includeIncidentCosts: c('cfg-incs'),
      updatedAt: TS(), updatedBy: state.currentUser ? state.currentUser.uid : null
    };
    try {
      await window.dbWrite('appSettings', null, function (base) { return window.db.ref(base).update(s); });
      App.audit('update', 'appSettings', 'appSettings', 'Actualizó la configuración');
      showToast('✅ Configuración guardada');
    } catch (err) { showToast(permissionHint(err, 'appSettings')); }
  }

  // ----------------------------------------------------------------
  // AUTENTICACIÓN
  // ----------------------------------------------------------------
  function showLogin() { document.getElementById('login-screen').classList.remove('hidden'); document.getElementById('app-screen').classList.add('hidden'); }
  function showApp() { document.getElementById('login-screen').classList.add('hidden'); document.getElementById('app-screen').classList.remove('hidden'); }

  function initAuth() {
    if (state.isInitialized) return; state.isInitialized = true;
    window.auth.onAuthStateChanged(async function (user) {
      try {
        if (!user) { teardown(); state.currentUser = null; state.userProfile = null; showLogin(); resetLoginButton(); return; }
        var ref = window.db.ref('users/' + user.uid), snap = await ref.get(), profile = snap.val();
        if (!profile) { await window.auth.signOut(); showLogin(); loginMsg('Usuario no registrado en el sistema. Pide acceso al administrador.'); return; }
        if (profile.active === false) { await window.auth.signOut(); showLogin(); loginMsg('Usuario inactivo. Contacta al administrador.'); return; }
        state.currentUser = user; state.userProfile = profile; state.data = {};
        var hash = (location.hash || '').replace('#', '');
        showApp(); updateUserBadge(); subscribeAll();
        if (hash && findNav(hash)) navigate(hash); else navigate('dashboard');
        showToast('Bienvenido, ' + (profile.name || profile.email || 'socio'));
      } catch (error) {
        console.error('Error en autenticación:', error); showLogin(); loginMsg('No se pudo cargar tu perfil: ' + (error.code || error.message));
      }
    });
  }
  function teardown() { state.unsubs.forEach(function (u) { try { u(); } catch (e) {} }); state.unsubs = []; }
  function subscribeAll() {
    teardown();
    ENTITIES.forEach(function (entity) {
      state.unsubs.push(window.subscribeToEntity(entity, function (data) {
        state.data[entity] = data;
        if (entity === 'appSettings') applySettings(data);
        if (entity === 'users' && state.currentUser && data[state.currentUser.uid]) { state.userProfile = data[state.currentUser.uid]; updateUserBadge(); }
        scheduleRender();
      }, function (err) { state.denied[entity] = err && err.code; state.data[entity] = state.data[entity] || {}; scheduleRender(); }));
    });
  }
  function applySettings(s) {
    state.settings = s || {};
    if (s && s.currencySymbol) window.APP_CONFIG.currencySymbol = s.currencySymbol;
    renderNavigation();
  }
  function updateUserBadge() {
    var p = state.userProfile || {}, n = p.name || p.email || 'Usuario';
    var ne = document.getElementById('user-name'), av = document.getElementById('user-avatar'), rl = document.getElementById('user-role');
    if (ne) ne.textContent = n; if (av) av.textContent = n.charAt(0).toUpperCase(); if (rl) rl.textContent = isAdmin() ? 'Administrador' : 'Socio';
  }
  function loginMsg(msg) { var e = document.getElementById('login-error'); if (e) { e.textContent = msg; e.classList.add('visible'); } }
  function resetLoginButton() { var b = document.getElementById('login-btn'), c = document.getElementById('login-btn-content'); if (b) b.disabled = false; if (c) c.textContent = 'Entrar'; }

  function handleLogin(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    var email = document.getElementById('login-email').value.trim(), pass = document.getElementById('login-password').value;
    var errEl = document.getElementById('login-error'); errEl.textContent = ''; errEl.classList.remove('visible');
    if (!email || !pass) return loginMsg('Completa el correo y la contraseña.');
    var btn = document.getElementById('login-btn'), c = document.getElementById('login-btn-content');
    btn.disabled = true; c.innerHTML = '<span class="spinner"></span> Entrando…';
    window.auth.signInWithEmailAndPassword(email, pass).catch(function (err) {
      var M = { 'auth/user-not-found': 'Usuario no encontrado.', 'auth/wrong-password': 'Contraseña incorrecta.', 'auth/invalid-credential': 'Correo o contraseña incorrectos.', 'auth/invalid-login-credentials': 'Correo o contraseña incorrectos.', 'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.', 'auth/invalid-email': 'Email inválido.', 'auth/user-disabled': 'Usuario desactivado.', 'auth/network-request-failed': 'Error de red. Revisa tu conexión.' };
      loginMsg(M[err.code] || 'No se pudo iniciar sesión.'); resetLoginButton();
    });
  }
  function handleResetPassword() {
    var email = document.getElementById('login-email').value.trim();
    if (!email) return loginMsg('Escribe tu correo y pulsa de nuevo "¿Olvidaste tu contraseña?".');
    window.auth.sendPasswordResetEmail(email).then(function () { showToast('📧 Te enviamos un correo para restablecer la contraseña.'); })
      .catch(function () { loginMsg('No se pudo enviar el correo de recuperación.'); });
  }

  // ----------------------------------------------------------------
  // UI GENERAL
  // ----------------------------------------------------------------
  function showToast(message) {
    var t = document.getElementById('toast'); if (!t) return;
    t.textContent = message; t.classList.remove('hidden');
    clearTimeout(state.toastTimer); state.toastTimer = setTimeout(function () { t.classList.add('hidden'); }, message.length > 80 ? 7000 : 3500);
  }
  function openSidebar() { document.getElementById('sidebar').classList.add('open'); document.getElementById('sidebar-overlay').classList.add('visible'); }
  function closeSidebar() { var s = document.getElementById('sidebar'), o = document.getElementById('sidebar-overlay'); if (s) s.classList.remove('open'); if (o) o.classList.remove('visible'); }

  function showQuickMenu() {
    var items = [['sales', 'Venta'], ['expenses', 'Gasto'], ['workLogs', 'Jornal'], ['harvests', 'Cosecha'], ['seeds', 'Semilla'], ['agriculturalProducts', 'Abono/producto'], ['cropActivities', 'Labor'], ['contributions', 'Aportación'], ['fixedAssets', 'Activo fijo'], ['incidents', 'Incidencia'], ['journal', 'Nota de bitácora']];
    var m = openModal('<div class="modal-header"><div class="modal-title">⚡ Registro rápido</div><button class="modal-close" data-dismiss="modal">×</button></div><div class="modal-body"><div class="quick-grid">' +
      items.map(function (i) { return '<button class="quick-item" data-quick="' + i[0] + '"><span class="qi-icon">' + window.ENTITY_CONFIG[i[0]].icon + '</span><span class="qi-label">' + i[1] + '</span></button>'; }).join('') + '</div></div>');
    m.querySelectorAll('[data-quick]').forEach(function (b) { b.addEventListener('click', function () { showForm(b.dataset.quick); }); });
  }

  function handleGlobalClick(e) {
    var t = e.target.closest('[data-action],[data-section],[data-toggle-group],[data-open-menu],[data-export],[data-sort],[data-list-clear],[data-list-cls]');
    if (!t) return;
    if (t.dataset.section) { e.preventDefault(); navigate(t.dataset.section); return; }
    if (t.dataset.toggleGroup) { t.parentNode.classList.toggle('open'); return; }
    if (t.dataset.openMenu) { openSidebar(); return; }
    if (t.dataset.export) { exportEntity(t.dataset.export); return; }
    if (t.dataset.listCls !== undefined) { var pc = t.dataset.listCls.split(':'); state.listUI[pc[0]] = state.listUI[pc[0]] || {}; state.listUI[pc[0]].cls = pc[1]; renderCurrentView(); return; }
    if (t.dataset.listClear) { state.listUI[t.dataset.listClear] = { sort: state.listUI[t.dataset.listClear].sort, dir: state.listUI[t.dataset.listClear].dir }; renderCurrentView(); return; }
    if (t.dataset.sort) {
      var p = t.dataset.sort.split(':'), ui = state.listUI[p[0]] = state.listUI[p[0]] || {};
      ui.dir = ui.sort === p[1] && ui.dir === 'desc' ? 'asc' : 'desc'; ui.sort = p[1]; renderCurrentView(); return;
    }
    var a = t.dataset.action, ent = t.dataset.entity, id = t.dataset.id;
    if (a === 'new') showForm(ent, null, t.dataset.preset ? JSON.parse(t.dataset.preset) : null);
    else if (a === 'edit') { var r = (state.data[ent] || {})[id]; if (r) { if (!r.id) r.id = id; showForm(ent, r); } }
    else if (a === 'view') showDetail(ent, id);
    else if (a === 'delete') confirmDelete(ent, id);
    else if (a === 'toggle-role') window.updateRecord('users', id, { role: t.dataset.role }).then(function () { showToast('Rol actualizado'); }).catch(function (err) { showToast(permissionHint(err, 'users')); });
    else if (a === 'toggle-active') window.updateRecord('users', id, { active: t.dataset.active === 'true' }).then(function () { showToast('Estado actualizado'); }).catch(function (err) { showToast(permissionHint(err, 'users')); });
  }

  // Cloudinary
  function uploadAttachment(file) {
    var c = window.CLOUDINARY_CONFIG;
    if (!c.cloudName || c.cloudName === 'TU_CLOUD_NAME') { showToast('⚠️ Configura cloudName de Cloudinary en js/config.js para subir archivos.'); return; }
    var fd = new FormData(); fd.append('file', file); fd.append('upload_preset', c.uploadPreset); fd.append('folder', c.folder);
    var xhr = new XMLHttpRequest(); xhr.open('POST', 'https://api.cloudinary.com/v1_1/' + c.cloudName + '/upload', true);
    xhr.upload.onprogress = function (e) { var el = document.getElementById('upload-progress'); if (el && e.lengthComputable) el.textContent = 'Subiendo… ' + Math.round(e.loaded / e.total * 100) + '%'; };
    xhr.onload = async function () {
      if (xhr.status < 200 || xhr.status >= 300) return showToast('❌ Error al subir archivo.');
      try {
        var r = JSON.parse(xhr.responseText);
        await window.createRecord('attachments', { url: r.secure_url, publicId: r.public_id, resourceType: r.resource_type, fileName: file.name, fileSize: file.size, uploadedBy: state.currentUser.uid, uploadedAt: TS(), projectId: window.APP_CONFIG.defaultProjectId });
        showToast('✅ Archivo subido');
      } catch (err) { showToast(permissionHint(err, 'attachments')); }
    };
    xhr.onerror = function () { showToast('❌ Error de red al subir archivo.'); };
    xhr.send(fd);
  }

  function initUI() {
    var lf = document.getElementById('login-form');
    if (lf) lf.addEventListener('submit', handleLogin);
    var rp = document.getElementById('reset-password'); if (rp) rp.addEventListener('click', handleResetPassword);
    document.getElementById('logout-btn').addEventListener('click', function () { window.auth.signOut().then(function () { showToast('Sesión cerrada'); }); });
    document.getElementById('fab').addEventListener('click', showQuickMenu);
    document.getElementById('menu-toggle').addEventListener('click', function () { var s = document.getElementById('sidebar'); if (s.classList.contains('open')) closeSidebar(); else openSidebar(); });
    document.getElementById('sidebar-overlay').addEventListener('click', closeSidebar);
    document.getElementById('modal').addEventListener('click', function (e) { if (e.target.id === 'modal') closeModal(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeModal(); closeSidebar(); } });
    document.addEventListener('click', handleGlobalClick);
    document.addEventListener('click', function (e) {
      if (e.target.id !== 'upload-attachment-btn') return;
      var f = document.getElementById('attachment-file').files[0];
      if (!f) return showToast('Selecciona un archivo primero.');
      if (['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].indexOf(f.type) === -1) return showToast('Usa JPG, PNG, WEBP o PDF.');
      if (f.size > 5 * 1024 * 1024) return showToast('Archivo demasiado grande (máx. 5 MB).');
      uploadAttachment(f);
    });
    window.addEventListener('hashchange', function () { var h = location.hash.replace('#', ''); var cur = state.currentChild || state.currentSection; if (h && h !== cur && findNav(h) && state.currentUser) navigate(h); });
    window.db.ref('.info/connected').on('value', function (snap) {
      state.online = snap.val() === true;
      var el = document.getElementById('connection-status');
      if (el) { el.className = 'connection-status ' + (state.online ? 'online' : 'offline'); el.title = state.online ? 'Conectado' : 'Sin conexión – los cambios se sincronizarán al reconectar'; }
    });
  }

  // Exponer para módulos antiguos
  window.renderCurrentView = renderCurrentView;
  window.renderNavigation = renderNavigation;
  window.showToast = showToast;

  document.addEventListener('DOMContentLoaded', function () { initUI(); initAuth(); });
})();
