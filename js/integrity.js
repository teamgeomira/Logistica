// ================================================================
// MALANGA v3 – ENLACES Y DATOS
// Detecta referencias rotas (terreno, socio, trabajador inexistente o
// archivado), permite reasignarlas, restaurar el destino o vincular las
// aportaciones sin terreno. Nunca borra registros: solo cambia el campo
// del enlace y deja constancia en Auditoría.
// ================================================================
(function () {
  'use strict';
  var L = window.Ledger, App = window.App, esc = window.escapeHtml, state = App.state;

  var REFS = [
    ['contributions', 'partnerId', 'partners'], ['contributions', 'landId', 'lands'],
    ['expenses', 'landId', 'lands'], ['expenses', 'partnerId', 'partners'],
    ['seeds', 'landId', 'lands'], ['seeds', 'partnerId', 'partners'],
    ['agriculturalProducts', 'landId', 'lands'], ['agriculturalProducts', 'partnerId', 'partners'],
    ['workLogs', 'workerId', 'workers'], ['workLogs', 'landId', 'lands'],
    ['cropActivities', 'landId', 'lands'], ['incidents', 'landId', 'lands'], ['harvests', 'landId', 'lands'],
    ['sales', 'landId', 'lands'], ['sales', 'partnerId', 'partners'],
    ['fixedAssets', 'landId', 'lands'], ['fixedAssets', 'partnerId', 'partners'], ['accountingEntries', 'landId', 'lands']
  ];
  var TARGET_LABEL = { partners: 'socio', lands: 'terreno', workers: 'trabajador' };

  function label(entity) { return (window.ENTITY_CONFIG[entity] || {}).label || entity; }
  function fieldLabel(entity, f) { var c = window.ENTITY_CONFIG[entity] || {}; var x = (c.fields || []).find(function (y) { return y.name === f; }); return x ? x.label : f; }

  function scan() {
    var groups = {};
    REFS.forEach(function (r) {
      var entity = r[0], field = r[1], target = r[2], tdata = state.data[target] || {};
      L.records(entity).forEach(function (rec) {
        var v = rec[field]; if (!v) return;
        var fr = L.findRef(target, v), t = fr && fr.src === target ? fr.rec : null, reason = null;
        if (!fr) reason = 'missing';
        else if (fr.src === 'users') {
          // Apunta a un usuario: solo es problema si no existe ninguna ficha de socio vinculada
          if (L.partnerKey(v) !== fr.key || !L.records('partners').length) return;
          reason = 'user';
        } else if (t.deleted) reason = 'archived';
        if (!reason) return;
        var key = entity + '|' + field + '|' + v;
        if (!groups[key]) groups[key] = { key: key, entity: entity, field: field, target: target, value: v, reason: reason, ids: [], hint: '', user: fr && fr.src === 'users' ? fr.rec : null, targetRec: t, targetKey: fr ? fr.key : v };
        groups[key].ids.push(rec.id);
        if (!groups[key].hint) groups[key].hint = rec.partnerName || rec.workerName || rec.landName || '';
      });
    });
    return Object.values(groups).sort(function (a, b) { return a.reason === b.reason ? b.ids.length - a.ids.length : (a.reason === 'missing' ? -1 : 1); });
  }

  function optionsFor(target) {
    return L.records(target).map(function (r) { return { value: r.id, label: r.name || r.email || r.id }; }).sort(function (a, b) { return String(a.label).localeCompare(String(b.label)); });
  }
  // Sugerencia: socio con el mismo email o nombre
  function suggest(g) {
    var cands = [];
    if (g.user) cands.push(g.user.email, g.user.name);
    if (g.targetRec) cands.push(g.targetRec.email, g.targetRec.name);
    cands.push(g.hint);
    cands = cands.filter(Boolean).map(function (x) { return String(x).toLowerCase().trim(); });
    if (!cands.length) return '';
    var m = L.records(g.target).find(function (r) { return cands.indexOf(String(r.email || '').toLowerCase().trim()) !== -1 || cands.indexOf(String(r.name || '').toLowerCase().trim()) !== -1; });
    return m ? m.id : '';
  }

  App.registerView('integridad', function () {
    if (!App.isAdmin()) return App.emptyState('🚫', 'Sin permisos', 'Solo los administradores pueden reparar datos.');
    var groups = scan(), noLand = L.records('contributions').filter(function (c) { return !c.landId; });
    var unclassified = L.records('expenses').filter(function (e) { return !e.costType; });
    var noId = []; Object.keys(state.data).forEach(function (ent) { if (['users', 'appSettings', 'auditLogs'].indexOf(ent) !== -1) return; var d = state.data[ent] || {}; Object.keys(d).forEach(function (k) { if (d[k] && typeof d[k] === 'object' && !d[k].id) noId.push([ent, k]); }); });
    var totalBroken = groups.reduce(function (s, g) { return s + g.ids.length; }, 0);

    var h = '<div class="page-header"><div><h1 class="page-title">🔗 Enlaces y datos</h1><p class="page-subtitle">Revisión de la base de datos sin borrar nada: solo se corrigen los enlaces</p></div>' +
      '<div class="page-actions"><button class="btn btn-secondary btn-sm" id="backup-btn">💾 Descargar copia de seguridad</button></div></div>';
    h += '<div class="notice info">ℹ️ Antes de reparar, descarga una copia de seguridad. Cada cambio queda registrado en Auditoría con el valor anterior.</div>';
    h += '<div class="kpi-grid">' +
      kpiH('Enlaces rotos', totalBroken, groups.length + ' grupos', totalBroken ? 'neg' : 'pos', '🔗') +
      kpiH('Aportes sin terreno', noLand.length, window.formatMoney(noLand.reduce(function (s, c) { return s + (Number(c.amount) || 0); }, 0)), noLand.length ? 'warn' : 'pos', '🧭') +
      kpiH('Gastos sin clasificar', unclassified.length, 'Se clasifican por categoría', '', '🏷️') +
      kpiH('Registros sin id interno', noId.length, '', noId.length ? 'warn' : 'pos', '🆔') + '</div>';

    // 1. Enlaces rotos
    h += '<section class="card"><h3 class="card-title">1 · Enlaces rotos</h3>';
    if (!groups.length) h += '<p class="pos-text">✔ No hay enlaces rotos.</p>';
    else {
      h += '<div class="table-wrap"><table class="data-table"><thead><tr><th>Dónde</th><th>Problema</th><th class="num">Registros</th><th>Solución</th></tr></thead><tbody>';
      groups.forEach(function (g, i) {
        var why = g.reason === 'missing' ? '<span class="tag danger">El ' + TARGET_LABEL[g.target] + ' no existe</span>'
          : g.reason === 'archived' ? '<span class="tag warning">El ' + TARGET_LABEL[g.target] + ' "' + esc(g.targetRec.name || g.value) + '" está archivado</span>'
          : '<span class="tag info">Apunta al usuario "' + esc(g.user.name || g.user.email) + '", que no tiene ficha de socio</span>';
        var sug = suggest(g);
        var sel = '<select data-fix-sel="' + i + '"><option value="">— Elegir ' + TARGET_LABEL[g.target] + ' —</option><option value="__none__">Quitar enlace (sin asignar)</option>' + optionsFor(g.target).map(function (o) { return '<option value="' + esc(o.value) + '"' + (o.value === sug ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') + '</select>';
        var extra = g.reason === 'archived' ? '<button class="btn btn-ghost btn-sm" data-fix-restore="' + i + '">♻️ Restaurar ' + TARGET_LABEL[g.target] + '</button>'
          : g.reason === 'user' ? '<button class="btn btn-ghost btn-sm" data-fix-mkpartner="' + i + '">👥 Crear ficha de socio</button>' : '';
        h += '<tr><td data-label="Dónde">' + esc(label(g.entity)) + ' · ' + esc(fieldLabel(g.entity, g.field)) + (g.hint ? '<br><small class="muted">Nombre guardado: ' + esc(g.hint) + '</small>' : '') + '<br><small class="muted"><code>' + esc(g.value) + '</code></small></td>' +
          '<td data-label="Problema">' + why + '</td><td class="num" data-label="Registros">' + g.ids.length + '</td>' +
          '<td data-label="Solución"><div class="fix-actions">' + sel + '<button class="btn btn-primary btn-sm" data-fix-apply="' + i + '">Reasignar</button>' + extra + '</div></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '</section>';

    // 2. Aportes sin terreno
    h += '<section class="card"><h3 class="card-title">2 · Aportaciones sin terreno / proyecto</h3>';
    if (!noLand.length) h += '<p class="pos-text">✔ Todas las aportaciones tienen destino.</p>';
    else {
      var lands = L.records('lands');
      h += '<div class="toolbar"><label class="mini-field">Terreno / proyecto<select id="bulk-land"><option value="">— Elegir —</option>' + lands.map(function (l) { return '<option value="' + esc(l.id) + '">' + esc(l.name) + '</option>'; }).join('') + '</select></label>' +
        '<label class="mini-field">Destino del dinero<select id="bulk-dest"><option value="">(no cambiar)</option>' + window.ENTITY_CONFIG.contributions.fields.find(function (f) { return f.name === 'destination'; }).options.map(function (o) { return '<option value="' + o.value + '">' + esc(o.label) + '</option>'; }).join('') + '</select></label>' +
        '<button class="btn btn-primary btn-sm" id="bulk-apply">Asignar a las seleccionadas</button></div>';
      h += '<div class="table-wrap"><table class="data-table"><thead><tr><th><input type="checkbox" id="bulk-all" checked></th><th>Fecha</th><th>Socio</th><th>Concepto</th><th class="num">Importe</th></tr></thead><tbody>';
      noLand.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).forEach(function (c) {
        h += '<tr><td><input type="checkbox" class="bulk-cb" value="' + esc(c.id) + '" checked></td><td data-label="Fecha">' + window.formatDate(c.date) + '</td><td data-label="Socio">' + esc(c.partnerName || L.nameOf('partners', c.partnerId)) + '</td><td data-label="Concepto">' + esc(c.concept || '') + '</td><td class="num" data-label="Importe">' + window.formatMoney(c.amount) + '</td></tr>';
      });
      h += '</tbody></table></div>';
      if (!lands.length) h += '<p class="hint">Primero crea los terrenos o proyectos en Producción → Terrenos.</p>';
    }
    h += '</section>';

    // 3. Clasificación de gastos
    h += '<section class="card"><h3 class="card-title">3 · Clasificación costo / gasto</h3>';
    if (!unclassified.length) h += '<p class="pos-text">✔ Todos los gastos tienen clasificación.</p>';
    else {
      var nc = unclassified.filter(function (e) { return L.expenseClass(e) === 'COSTO'; }).length;
      h += '<p>' + unclassified.length + ' gastos antiguos no tienen el campo "Clasificación". Se están tratando automáticamente según su categoría: <strong>' + nc + ' como costo de producción</strong> y <strong>' + (unclassified.length - nc) + ' como gasto operativo</strong>. Puedes guardar esta clasificación en cada registro (luego podrás cambiar cualquiera a mano).</p><button class="btn btn-primary btn-sm" id="classify-btn">Guardar clasificación</button>';
    }
    h += '</section>';

    // 4. ids
    if (noId.length) h += '<section class="card"><h3 class="card-title">4 · Registros sin id interno</h3><p>' + noId.length + ' registros no tienen el campo <code>id</code> (por ejemplo, creados con una versión antigua). Se puede completar sin cambiar nada más.</p><button class="btn btn-primary btn-sm" id="fixid-btn">Completar ids</button></section>';
    state._integrityGroups = groups; state._integrityNoId = noId;
    return h;
  }, function (root) {
    var groups = state._integrityGroups || [];
    function by(sel, fn) { root.querySelectorAll(sel).forEach(function (b) { b.addEventListener('click', fn); }); }
    var bk = root.querySelector('#backup-btn'); if (bk) bk.onclick = backup;
    by('[data-fix-apply]', function () {
      var g = groups[this.dataset.fixApply], sel = root.querySelector('[data-fix-sel="' + this.dataset.fixApply + '"]').value;
      if (!sel) return App.toast('Elige a qué ' + TARGET_LABEL[g.target] + ' reasignar.');
      reassign(g, sel === '__none__' ? '' : sel, this);
    });
    by('[data-fix-restore]', async function () {
      var g = groups[this.dataset.fixRestore]; this.disabled = true;
      try { await window.updateRecord(g.target, g.targetKey, { deleted: false, restoredAt: Date.now() }); App.audit('update', g.target, g.value, 'Restauró ' + TARGET_LABEL[g.target] + ' archivado para reparar enlaces'); App.toast('♻️ Restaurado'); }
      catch (err) { this.disabled = false; App.toast(App.permissionHint(err, g.target)); }
    });
    by('[data-fix-mkpartner]', async function () {
      var g = groups[this.dataset.fixMkpartner], u = g.user || {}; this.disabled = true;
      try {
        await window.setRecord('partners', g.value, { id: g.value, name: u.name || u.email || 'Socio', email: u.email || '', status: 'ACTIVO', joinDate: window.todayISO(), userId: g.value, createdBy: App.user().uid, createdAt: Date.now(), updatedAt: Date.now(), projectId: window.APP_CONFIG.defaultProjectId });
        App.audit('create', 'partners', g.value, 'Creó ficha de socio para el usuario ' + (u.name || u.email) + ' (repara enlaces)');
        App.toast('✅ Ficha de socio creada: los registros quedan enlazados sin modificarlos');
      } catch (err) { this.disabled = false; App.toast(App.permissionHint(err, 'partners')); }
    });
    var all = root.querySelector('#bulk-all'); if (all) all.onchange = function () { root.querySelectorAll('.bulk-cb').forEach(function (c) { c.checked = all.checked; }); };
    var ba = root.querySelector('#bulk-apply'); if (ba) ba.onclick = async function () {
      var land = root.querySelector('#bulk-land').value, dest = root.querySelector('#bulk-dest').value;
      var ids = Array.prototype.filter.call(root.querySelectorAll('.bulk-cb'), function (c) { return c.checked; }).map(function (c) { return c.value; });
      if (!land) return App.toast('Elige el terreno o proyecto.');
      if (!ids.length) return App.toast('Selecciona al menos una aportación.');
      ba.disabled = true;
      var r = await applyUpdates(ids.map(function (id) { var f = { landId: land }; if (dest) f.destination = dest; return ['contributions', id, f]; }), 'Vinculó aportaciones al terreno ' + L.nameOf('lands', land));
      if (r.fail) ba.disabled = false;
    };
    var cb = root.querySelector('#classify-btn'); if (cb) cb.onclick = async function () {
      cb.disabled = true;
      var r = await applyUpdates(L.records('expenses').filter(function (e) { return !e.costType; }).map(function (e) { return ['expenses', e.id, { costType: L.expenseClass(e) }]; }), 'Guardó la clasificación costo/gasto');
      if (r.fail) cb.disabled = false;
    };
    var fi = root.querySelector('#fixid-btn'); if (fi) fi.onclick = async function () {
      fi.disabled = true;
      var r = await applyUpdates((state._integrityNoId || []).map(function (x) { return [x[0], x[1], { id: x[1] }]; }), 'Completó ids internos');
      if (r.fail) fi.disabled = false;
    };
  });

  // Escribe registro por registro: si alguno no está permitido, los demás se guardan igual
  async function applyUpdates(items, what) {
    var res = await Promise.allSettled(items.map(function (it) { return window.updateRecord(it[0], it[1], Object.assign({ updatedBy: App.user().uid }, it[2])); }));
    var ok = res.filter(function (r) { return r.status === 'fulfilled'; }).length, fail = res.length - ok;
    if (ok) App.audit('update', items[0][0], null, what + ' (' + ok + ' registros)');
    App.toast(fail ? '⚠️ ' + ok + ' guardados, ' + fail + ' sin permiso (registros creados por otro usuario; requiere rol ADMIN en users)' : '✅ ' + ok + ' registros actualizados');
    return { ok: ok, fail: fail };
  }
  App.applyUpdates = applyUpdates;

  function kpiH(label, value, sub, tone, icon) { return '<div class="kpi ' + (tone || '') + '"><div class="kpi-label"><span>' + icon + '</span>' + label + '</div><div class="kpi-value">' + value + '</div>' + (sub ? '<div class="kpi-sub">' + sub + '</div>' : '') + '</div>'; }

  async function reassign(g, newVal, btn) {
    var from = g.reason === 'user' ? ((g.user && (g.user.name || g.user.email)) || g.value) : (g.hint || g.value);
    var to = newVal ? L.nameOf(g.target, newVal) : 'sin asignar';
    var ok = await App.confirm('Reasignar enlaces', 'Se cambiará el campo "' + esc(fieldLabel(g.entity, g.field)) + '" en <strong>' + g.ids.length + '</strong> registros de ' + esc(label(g.entity)) + ': <br><code>' + esc(from) + '</code> → <strong>' + esc(to) + '</strong>.<br>No se borra ningún registro.', 'Reasignar');
    if (!ok) return;
    if (btn) btn.disabled = true;
    var r = await applyUpdates(g.ids.map(function (id) {
      var f = {}; f[g.field] = newVal;
      if (g.entity === 'contributions' && g.field === 'partnerId' && newVal) f.partnerName = L.nameOf('partners', newVal);
      return [g.entity, id, f];
    }), 'Reparó enlaces de ' + label(g.entity) + '.' + g.field + ': ' + g.value + ' (' + from + ') → ' + (newVal || '(vacío)') + ' (' + to + ')');
    if (r.fail && btn) btn.disabled = false;
  }

  function backup() {
    var blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), app: 'malanga', version: window.APP_CONFIG.version, data: state.data }, null, 2)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'malanga_copia_' + window.todayISO() + '.json'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    App.toast('💾 Copia de seguridad descargada');
  }

  App.scanLinks = scan;
})();
