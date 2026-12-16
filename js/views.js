// ================================================================
// MALANGA v3 – PANELES
// Inicio · Ventas · Cuentas por cobrar · Gastos · Cuentas por pagar ·
// Costos y producción · Contabilidad completa · Capital por socio
// ================================================================
(function () {
  'use strict';
  var L = window.Ledger, App = window.App, esc = window.escapeHtml;
  var money = function (v) { return window.formatMoney(v); };
  var nf = function (v, d) { return window.formatNumber(v, d === undefined ? 0 : d); };
  var state = App.state;
  var MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function monthLabel(m) { var p = String(m).split('-'); return p.length === 2 ? MONTHS[Number(p[1]) - 1] + ' ' + p[0].slice(2) : m; }
  function pct(v) { return (isFinite(v) ? v : 0).toLocaleString('es-ES', { maximumFractionDigits: 1 }) + ' %'; }

  // ----------------------------------------------------------------
  // PERIODO (compartido por todos los paneles)
  // ----------------------------------------------------------------
  function iso(d) { d = new Date(d); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function presetRange(p) {
    var now = new Date(), y = now.getFullYear(), m = now.getMonth();
    if (p === 'mes') return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) };
    if (p === 'mes-ant') return { from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) };
    if (p === 'trim') { var q = Math.floor(m / 3) * 3; return { from: iso(new Date(y, q, 1)), to: iso(new Date(y, q + 3, 0)) }; }
    if (p === 'anio') return { from: y + '-01-01', to: y + '-12-31' };
    if (p === 'anio-ant') return { from: (y - 1) + '-01-01', to: (y - 1) + '-12-31' };
    if (p === '12m') return { from: iso(new Date(y, m - 11, 1)), to: iso(new Date(y, m + 1, 0)) };
    return { from: '', to: '' };
  }
  function period() { return state.period || { from: '', to: '' }; }
  function periodText() {
    var p = period();
    if (!p.from && !p.to) return 'Todo el proyecto';
    return (p.from ? window.formatDate(p.from) : 'inicio') + ' – ' + (p.to ? window.formatDate(p.to) : 'hoy');
  }
  function periodBar(opts) {
    opts = opts || {};
    var p = period(), preset = state.periodPreset || 'todo';
    var presets = [['todo', 'Todo'], ['mes', 'Este mes'], ['mes-ant', 'Mes anterior'], ['trim', 'Trimestre'], ['anio', 'Este año'], ['anio-ant', 'Año anterior'], ['12m', '12 meses']];
    var h = '<div class="period-bar card"><div class="period-presets">' + presets.map(function (x) { return '<button class="chip sm' + (preset === x[0] ? ' active' : '') + '" data-period="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="period-dates">' + (opts.onlyTo ? '' : '<label class="mini-field">Desde<input type="date" data-period-from value="' + esc(p.from) + '"></label>') +
      '<label class="mini-field">' + (opts.onlyTo ? 'Fecha de corte' : 'Hasta') + '<input type="date" data-period-to value="' + esc(p.to) + '"></label>' +
      (opts.land ? landSelect() : '') + (opts.extra || '') + '</div></div>';
    return h;
  }
  function landSelect() {
    var lands = L.records('lands');
    if (!lands.length) return '';
    return '<label class="mini-field">Terreno<select data-period-land><option value="">Todos</option>' + lands.map(function (l) { return '<option value="' + esc(l.id) + '"' + (state.periodLand === l.id ? ' selected' : '') + '>' + esc(l.name || l.id) + '</option>'; }).join('') + '</select></label>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-period]'); if (!b) return;
    state.periodPreset = b.dataset.period; state.period = presetRange(b.dataset.period); App.renderNow();
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches('[data-period-from]')) { state.period = Object.assign({}, period(), { from: t.value }); state.periodPreset = 'custom'; App.renderNow(); }
    if (t.matches('[data-period-to]')) { state.period = Object.assign({}, period(), { to: t.value }); state.periodPreset = 'custom'; App.renderNow(); }
    if (t.matches('[data-period-land]')) { state.periodLand = t.value; App.renderNow(); }
  });
  function opts(extra) { var p = period(); return Object.assign({ from: p.from, to: p.to }, extra || {}); }

  // ----------------------------------------------------------------
  // COMPONENTES
  // ----------------------------------------------------------------
  function header(icon, title, sub, actions) {
    return '<div class="page-header"><div><h1 class="page-title">' + icon + ' ' + title + '</h1><p class="page-subtitle">' + (sub || '') + '</p></div>' + (actions ? '<div class="page-actions">' + actions + '</div>' : '') + '</div>';
  }
  function kpi(label, value, sub, tone, icon) {
    return '<div class="kpi ' + (tone || '') + '"><div class="kpi-label">' + (icon ? '<span>' + icon + '</span>' : '') + label + '</div><div class="kpi-value">' + value + '</div>' + (sub ? '<div class="kpi-sub">' + sub + '</div>' : '') + '</div>';
  }
  function card(title, body, extra) { return '<section class="card' + (extra ? ' ' + extra : '') + '"><h3 class="card-title">' + title + '</h3>' + body + '</section>'; }
  function progress(value, max, label, tone) {
    var p = max > 0 ? Math.min(100, value / max * 100) : 0;
    return '<div class="progress-wrap"><div class="progress-label"><span>' + label + '</span><strong>' + pct(max > 0 ? value / max * 100 : 0) + '</strong></div><div class="progress"><div class="progress-fill ' + (tone || '') + '" style="width:' + p.toFixed(1) + '%"></div></div></div>';
  }
  function hbars(items, fmt) {
    if (!items.length) return '<p class="muted">Sin datos en el periodo.</p>';
    var max = Math.max.apply(null, items.map(function (i) { return Math.abs(i.value); })) || 1;
    var total = items.reduce(function (s, i) { return s + i.value; }, 0) || 1;
    return '<div class="hbars">' + items.map(function (i) {
      return '<div class="hbar"><div class="hbar-top"><span class="hbar-label">' + esc(i.label) + '</span><span class="hbar-value">' + (fmt || money)(i.value) + ' <small>' + pct(i.value / total * 100) + '</small></span></div><div class="hbar-track"><div class="hbar-fill" style="width:' + (Math.abs(i.value) / max * 100).toFixed(1) + '%;' + (i.color ? 'background:' + i.color : '') + '"></div></div></div>';
    }).join('') + '</div>';
  }
  // Gráfico de barras agrupadas (SVG)
  function barChart(rows, series, opt) {
    opt = opt || {};
    var fmt = opt.fmt || money;
    if (!rows.length) return '<p class="muted">Sin datos en el periodo.</p>';
    rows = rows.slice(-18);
    var W = 640, H = 240, pl = 58, pr = 10, pt = 14, pb = 30;
    var vals = []; rows.forEach(function (r) { series.forEach(function (s) { vals.push(r[s.key] || 0); }); if (opt.line) vals.push(r[opt.line.key] || 0); });
    var max = Math.max.apply(null, vals.concat([0])), min = Math.min.apply(null, vals.concat([0]));
    if (max === min) max = min + 1;
    var nice = niceScale(min, max), y = function (v) { return pt + (nice.max - v) / (nice.max - nice.min) * (H - pt - pb); };
    var gw = (W - pl - pr) / rows.length, bw = Math.max(3, Math.min(26, gw * 0.7 / series.length));
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart" role="img" preserveAspectRatio="xMidYMid meet">';
    nice.ticks.forEach(function (t) { s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(t) + '" y2="' + y(t) + '" class="grid' + (t === 0 ? ' zero' : '') + '"/><text x="' + (pl - 6) + '" y="' + (y(t) + 4) + '" class="axis" text-anchor="end">' + short(t) + '</text>'; });
    rows.forEach(function (r, i) {
      var gx = pl + i * gw + (gw - bw * series.length) / 2;
      series.forEach(function (se, j) {
        var v = r[se.key] || 0, y0 = y(0), y1 = y(v);
        s += '<rect x="' + (gx + j * bw).toFixed(1) + '" y="' + Math.min(y0, y1).toFixed(1) + '" width="' + (bw - 1).toFixed(1) + '" height="' + Math.max(1, Math.abs(y0 - y1)).toFixed(1) + '" rx="2" fill="' + se.color + '"><title>' + monthLabel(r.month) + ' · ' + se.label + ': ' + fmt(v) + '</title></rect>';
      });
      if (rows.length <= 12 || i % Math.ceil(rows.length / 12) === 0) s += '<text x="' + (pl + i * gw + gw / 2) + '" y="' + (H - 10) + '" class="axis" text-anchor="middle">' + monthLabel(r.month) + '</text>';
    });
    if (opt.line) {
      var pts = rows.map(function (r, i) { return (pl + i * gw + gw / 2).toFixed(1) + ',' + y(r[opt.line.key] || 0).toFixed(1); });
      s += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + opt.line.color + '" stroke-width="2.5" stroke-linejoin="round"/>';
      rows.forEach(function (r, i) { s += '<circle cx="' + (pl + i * gw + gw / 2).toFixed(1) + '" cy="' + y(r[opt.line.key] || 0).toFixed(1) + '" r="3" fill="' + opt.line.color + '"><title>' + monthLabel(r.month) + ' · ' + opt.line.label + ': ' + money(r[opt.line.key]) + '</title></circle>'; });
    }
    s += '</svg>';
    var legend = series.concat(opt.line ? [opt.line] : []).map(function (x) { return '<span><i style="background:' + x.color + '"></i>' + x.label + '</span>'; }).join('');
    return '<div class="chart-legend">' + legend + '</div>' + s;
  }
  function niceScale(min, max) {
    var range = max - min, step = Math.pow(10, Math.floor(Math.log10(range / 4))), err = range / 4 / step;
    step *= err >= 5 ? 10 : err >= 2 ? 5 : err >= 1.5 ? 2 : 1;
    var lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, ticks = [];
    for (var v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
    return { min: lo, max: hi, ticks: ticks };
  }
  function short(v) { var a = Math.abs(v); return (a >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : a >= 1e3 ? (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + 'k' : String(Math.round(v))); }
  function donut(items) {
    var total = items.reduce(function (s, i) { return s + Math.max(0, i.value); }, 0);
    if (!total) return '<p class="muted">Sin datos.</p>';
    var r = 54, c = 2 * Math.PI * r, off = 0, s = '<div class="donut-wrap"><svg viewBox="0 0 140 140" class="donut"><circle cx="70" cy="70" r="' + r + '" fill="none" stroke="var(--border)" stroke-width="18"/>';
    items.forEach(function (i) { var len = Math.max(0, i.value) / total * c; s += '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="' + i.color + '" stroke-width="18" stroke-dasharray="' + len.toFixed(2) + ' ' + (c - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 70 70)"><title>' + esc(i.label) + ': ' + money(i.value) + '</title></circle>'; off += len; });
    s += '<text x="70" y="66" text-anchor="middle" class="donut-total">' + short(total) + '</text><text x="70" y="84" text-anchor="middle" class="axis">total</text></svg><div class="donut-legend">';
    items.forEach(function (i) { s += '<div><i style="background:' + i.color + '"></i><span>' + esc(i.label) + '</span><strong>' + pct(Math.max(0, i.value) / total * 100) + '</strong></div>'; });
    return s + '</div></div>';
  }
  var PALETTE = ['#2d6a4f', '#e09f3e', '#4361ee', '#9d4edd', '#e63946', '#2a9d8f', '#f4a261', '#577590', '#90be6d', '#b5838d', '#6d597a', '#43aa8b'];
  var C_IN = '#2d9d68', C_OUT = '#d9534f', C_LINE = '#3a6ea5';

  function table(headers, rows, foot, cls) {
    var h = '<div class="table-wrap"><table class="data-table ' + (cls || '') + '"><thead><tr>' + headers.map(function (x) { return '<th class="' + (x.num ? 'num' : '') + '">' + x.label + '</th>'; }).join('') + '</tr></thead><tbody>';
    if (!rows.length) h += '<tr><td colspan="' + headers.length + '" class="muted center">Sin datos en el periodo.</td></tr>';
    rows.forEach(function (r) {
      h += '<tr' + (r._cls ? ' class="' + r._cls + '"' : '') + '>' + headers.map(function (x, i) { return '<td class="' + (x.num ? 'num' : '') + '" data-label="' + x.label + '">' + (r[i] === undefined ? '' : r[i]) + '</td>'; }).join('') + '</tr>';
    });
    h += '</tbody>';
    if (foot) h += '<tfoot><tr>' + foot.map(function (f, i) { return '<td class="' + (headers[i] && headers[i].num ? 'num' : '') + '"><strong>' + (f === undefined ? '' : f) + '</strong></td>'; }).join('') + '</tr></tfoot>';
    return h + '</table></div>';
  }
  function deniedNotice() {
    var d = Object.keys(state.denied || {});
    if (!d.length) return '';
    return '<div class="notice warning">🔒 Sin permiso de lectura en: <strong>' + d.join(', ') + '</strong>. Publica <code>firebase/database.rules.json</code> en Firebase para ver todos los datos.</div>';
  }
  function exportBtn(id) { return '<button class="btn btn-secondary btn-sm" data-csv="' + id + '">⬇️ CSV</button>'; }
  var CSV = {};
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-csv]'); if (!b) return; var f = CSV[b.dataset.csv]; if (f) App.downloadCSV(b.dataset.csv + '_' + window.todayISO() + '.csv', f()); });
  function dec(v) { return String(Math.round(v * 100) / 100).replace('.', ','); }

  // ================================================================
  // INICIO
  // ================================================================
  App.registerView('dashboard', function () {
    var o = opts(), is = L.incomeStatement(o), prod = L.production(o), bs = L.balanceSheet({ to: o.to });
    var cash = bs.balances['1.1.01'].balance + bs.balances['1.1.02'].balance;
    var cxc = bs.balances['1.1.03'].balance, cxp = bs.balances['2.1.01'].balance + bs.balances['2.1.02'].balance;
    var monthly = L.monthlyPL(o), goal = Number(L.settings().productionGoalKg) || 0;
    var costItems = costComposition(prod.costByAccount);
    var alerts = computeAlerts();
    var h = header('📊', 'Panel de control', esc(L.settings().companyName || 'Malanga') + ' · ' + periodText(),
      '<button class="btn btn-primary btn-sm" data-action="new" data-entity="sales">＋ Venta</button><button class="btn btn-secondary btn-sm" data-action="new" data-entity="expenses">＋ Gasto</button>');
    h += deniedNotice() + periodBar();
    h += '<div class="kpi-grid">' +
      kpi('Ventas', money(is.ingresos), nf(prod.soldKg) + ' kg vendidos', 'pos', '💰') +
      kpi('Costos y gastos', money(is.costos + is.gastos), 'Producción ' + money(is.costos), 'neg', '💸') +
      kpi('Resultado', money(is.resultado), 'Margen ' + pct(is.margenPct), is.resultado >= 0 ? 'pos' : 'neg', is.resultado >= 0 ? '📈' : '📉') +
      kpi('Caja y bancos', money(cash), 'Saldo al ' + (o.to ? window.formatDate(o.to) : 'día de hoy'), cash >= 0 ? '' : 'neg', '🏦') +
      kpi('Por cobrar', money(cxc), L.receivables().length + ' ventas pendientes', cxc > 0 ? 'warn' : '', '💳') +
      kpi('Por pagar', money(cxp), 'Jornales y proveedores', cxp > 0 ? 'warn' : '', '📮') +
      kpi('Producción', nf(prod.totalHarvestKg) + ' kg', prod.yieldKgHa ? nf(prod.yieldKgHa) + ' kg/ha' : 'Stock ' + nf(prod.stockKg) + ' kg', '', '🌾') +
      kpi('Costo por kg', prod.costPerKg ? money(prod.costPerKg) : '—', prod.avgPrice ? 'Precio medio ' + money(prod.avgPrice) + '/kg' : 'Sin ventas aún', prod.avgPrice && prod.costPerKg > prod.avgPrice ? 'neg' : '', '⚖️') +
      '</div>';
    h += '<div class="grid-2-1">' + card('Ingresos vs. costos por mes', barChart(monthly, [{ key: 'ingresos', label: 'Ingresos', color: C_IN }, { key: 'costos', label: 'Costos', color: C_OUT }], { line: { key: 'resultado', label: 'Resultado', color: C_LINE } })) +
      card('Punto de equilibrio', breakEvenBlock(prod, goal)) + '</div>';
    h += '<div class="grid-2">' + card('¿En qué se va el dinero?', donut(costItems.slice(0, 8))) + card('⚠️ Alertas <span class="badge">' + alerts.length + '</span>', alerts.length ? '<div class="alert-list">' + alerts.map(function (a) { return '<div class="alert-item ' + a.type + '"' + (a.go ? ' data-section="' + a.go + '"' : '') + '><span>' + a.icon + '</span><div>' + a.message + '</div></div>'; }).join('') + '</div>' : '<p class="muted">✅ Todo en orden.</p>') + '</div>';
    h += card('Actividad reciente', recentActivity());
    return h;
  });

  function breakEvenBlock(prod, goal) {
    var h = '';
    if (!prod.avgPrice) return '<p class="muted">Registra ventas (o un precio de referencia en Configuración) para calcular el punto de equilibrio.</p>';
    h += '<div class="be-figures"><div><span>Necesitas vender</span><strong>' + nf(prod.breakEvenKg) + ' kg</strong><small>a ' + money(prod.avgPrice) + '/kg para cubrir ' + money(prod.totalCosts) + '</small></div>' +
      '<div><span>Precio mínimo</span><strong>' + (prod.breakEvenPrice ? money(prod.breakEvenPrice) + '/kg' : '—') + '</strong><small>con la producción actual</small></div></div>';
    h += progress(prod.soldKg, prod.breakEvenKg, 'Vendido ' + nf(prod.soldKg) + ' de ' + nf(prod.breakEvenKg) + ' kg', prod.soldKg >= prod.breakEvenKg ? 'pos' : '');
    if (goal) h += progress(prod.totalHarvestKg, goal, 'Meta de producción: ' + nf(prod.totalHarvestKg) + ' / ' + nf(goal) + ' kg');
    return h;
  }
  function costComposition(byAcc) {
    return Object.keys(byAcc).map(function (k, i) { return { label: (L.ACC[k] || { name: k }).name, value: L.round2(byAcc[k]), code: k }; })
      .filter(function (x) { return x.value > 0; }).sort(function (a, b) { return b.value - a.value; })
      .map(function (x, i) { x.color = PALETTE[i % PALETTE.length]; return x; });
  }
  function computeAlerts() {
    var out = [], soon = Date.now() + 30 * 86400000;
    L.records('lands').forEach(function (l) { if (l.status === 'ACTIVO' && l.rentalEnd && new Date(l.rentalEnd).getTime() < soon) out.push({ type: 'warning', icon: '📅', message: 'Alquiler de <strong>' + esc(l.name) + '</strong> vence el ' + window.formatDate(l.rentalEnd), go: 'lands' }); });
    L.records('incidents').forEach(function (i) { if (i.status !== 'RESOLVED') out.push({ type: i.severity === 'ALTA' ? 'danger' : 'warning', icon: '🚨', message: 'Incidencia ' + esc((i.type || '').toLowerCase()) + ': ' + esc(String(i.description || '').slice(0, 60)), go: 'incidents' }); });
    var rec = L.receivables(), old = rec.filter(function (r) { return r.days > 30; });
    if (rec.length) out.push({ type: old.length ? 'danger' : 'warning', icon: '💳', message: rec.length + ' ventas por cobrar (' + money(rec.reduce(function (s, r) { return s + r.pending; }, 0)) + ')' + (old.length ? ', ' + old.length + ' con más de 30 días' : ''), go: 'cxc' });
    var pay = L.payables(); if (pay.length) out.push({ type: 'warning', icon: '📮', message: pay.length + ' pagos pendientes (' + money(pay.reduce(function (s, r) { return s + r.amount; }, 0)) + ')', go: 'cxp' });
    var bs = L.balanceSheet({}); var cash = bs.balances['1.1.01'].balance + bs.balances['1.1.02'].balance;
    if (cash < 0) out.push({ type: 'danger', icon: '🏦', message: 'Caja negativa (' + money(cash) + '): faltan aportaciones o hay gastos sin financiar.', go: 'conta-flujo' });
    var prod = L.production({}); if (prod.unconverted) out.push({ type: 'info', icon: 'ℹ️', message: nf(prod.unconverted) + ' "unidades" cosechadas no se pueden convertir a kg y no cuentan en los indicadores.', go: 'harvests' });
    return out;
  }
  function recentActivity() {
    var logs = Object.values(state.data.auditLogs || {}).filter(function (l) { return l && l.timestamp; }).sort(function (a, b) { return b.timestamp - a.timestamp; }).slice(0, 8);
    if (!logs.length) return '<p class="muted">Sin actividad reciente.</p>';
    return '<div class="timeline">' + logs.map(function (l) { return '<div class="tl-item"><span class="tl-dot ' + (l.action || '') + '"></span><div><div>' + esc(l.description || '') + '</div><small class="muted">' + esc(l.userName || '') + ' · ' + window.formatDateTime(l.timestamp) + '</small></div></div>'; }).join('') + '</div>';
  }

  // ================================================================
  // VENTAS
  // ================================================================
  App.registerView('panel-ventas', function () {
    var o = opts({ landId: state.periodLand || '' });
    var sales = L.records('sales').filter(function (s) { return L.inRange(L.recDate(s), o.from, o.to) && (!o.landId || s.landId === o.landId); });
    var total = 0, paid = 0, kg = 0, customers = {}, byMonth = {}, byQuality = {};
    sales.forEach(function (s) {
      var t = L.saleTotal(s), p = L.salePaid(s), k = L.toKg(s.quantity, s.unit) || 0, c = (s.customer || 'Sin nombre').trim();
      total += t; paid += p; kg += k;
      customers[c] = customers[c] || { name: c, total: 0, kg: 0, n: 0, pending: 0 }; customers[c].total += t; customers[c].kg += k; customers[c].n++; customers[c].pending += t - p;
      var m = L.recDate(s).slice(0, 7); if (m) { byMonth[m] = byMonth[m] || { month: m, ventas: 0, cobrado: 0 }; byMonth[m].ventas += t; byMonth[m].cobrado += p; }
    });
    var avg = kg ? total / kg : 0, cust = Object.values(customers).sort(function (a, b) { return b.total - a.total; });
    var months = Object.keys(byMonth).sort().map(function (k) { return byMonth[k]; });
    var h = header('📈', 'Panel de ventas', periodText(), '<button class="btn btn-primary btn-sm" data-action="new" data-entity="sales">＋ Nueva venta</button>');
    h += periodBar({ land: true });
    h += '<div class="kpi-grid">' + kpi('Total vendido', money(total), sales.length + ' ventas', 'pos', '💰') + kpi('Cobrado', money(paid), pct(total ? paid / total * 100 : 0) + ' del total', '', '✅') +
      kpi('Por cobrar', money(total - paid), '', total - paid > 0 ? 'warn' : '', '⏳') + kpi('Kg vendidos', nf(kg), sales.length ? nf(kg / sales.length) + ' kg por venta' : '', '', '📦') +
      kpi('Precio medio', avg ? money(avg) + '/kg' : '—', avg ? money(avg * 45.359237) + '/quintal' : '', '', '🏷️') + kpi('Clientes', cust.length, cust[0] ? 'Principal: ' + esc(cust[0].name) : '', '', '🤝') + '</div>';
    h += '<div class="grid-2-1">' + card('Ventas y cobros por mes', barChart(months, [{ key: 'ventas', label: 'Vendido', color: C_IN }, { key: 'cobrado', label: 'Cobrado', color: C_LINE }])) +
      card('Ranking de clientes', hbars(cust.slice(0, 8).map(function (c) { return { label: c.name, value: L.round2(c.total) }; }))) + '</div>';
    CSV['clientes'] = function () { return cust.map(function (c) { return { Cliente: c.name, Ventas: c.n, Kg: dec(c.kg), Total: dec(c.total), 'Precio medio kg': dec(c.kg ? c.total / c.kg : 0), Pendiente: dec(c.pending) }; }); };
    h += card('Clientes <span class="card-actions">' + exportBtn('clientes') + '</span>', table([{ label: 'Cliente' }, { label: 'Ventas', num: 1 }, { label: 'Kg', num: 1 }, { label: 'Total', num: 1 }, { label: 'Precio medio/kg', num: 1 }, { label: 'Pendiente', num: 1 }],
      cust.map(function (c) { return [esc(c.name), c.n, nf(c.kg), money(c.total), c.kg ? money(c.total / c.kg) : '—', c.pending > 0.004 ? '<span class="neg-text">' + money(c.pending) + '</span>' : '—']; }),
      ['Total', sales.length, nf(kg), money(total), avg ? money(avg) : '—', money(total - paid)]));
    return h;
  });

  App.registerView('cxc', function () {
    var rec = L.receivables(), total = rec.reduce(function (s, r) { return s + r.pending; }, 0);
    var aging = { '0-30': 0, '31-60': 0, '61-90': 0, '+90': 0 };
    rec.forEach(function (r) { aging[r.days <= 30 ? '0-30' : r.days <= 60 ? '31-60' : r.days <= 90 ? '61-90' : '+90'] += r.pending; });
    var h = header('💳', 'Cuentas por cobrar', rec.length + ' ventas pendientes de cobro');
    h += '<div class="kpi-grid">' + kpi('Total por cobrar', money(total), '', total ? 'warn' : '', '💳') + Object.keys(aging).map(function (k) { return kpi(k + ' días', money(aging[k]), '', k === '+90' && aging[k] ? 'neg' : ''); }).join('') + '</div>';
    h += card('Detalle', table([{ label: 'Fecha' }, { label: 'Cliente' }, { label: 'Total', num: 1 }, { label: 'Cobrado', num: 1 }, { label: 'Pendiente', num: 1 }, { label: 'Antigüedad' }, { label: '' }],
      rec.map(function (r) { return [window.formatDate(r.date), esc(r.customer), money(r.total), money(r.paid), '<strong>' + money(r.pending) + '</strong>', '<span class="tag ' + (r.days > 60 ? 'danger' : r.days > 30 ? 'warning' : 'info') + '">' + r.days + ' días</span>', '<button class="btn btn-primary btn-sm" data-cobro="' + esc(r.id) + '">Registrar cobro</button>']; }),
      ['Total', '', '', '', money(total), '', '']));
    return h;
  }, function (root) {
    root.querySelectorAll('[data-cobro]').forEach(function (b) { b.addEventListener('click', function () { cobroDialog(b.dataset.cobro); }); });
  });

  function cobroDialog(id) {
    var s = (state.data.sales || {})[id]; if (!s) return;
    var total = L.saleTotal(s), paid = L.salePaid(s), pending = L.round2(total - paid);
    var m = App.openModal('<div class="modal-header"><div class="modal-title">💳 Registrar cobro</div><button class="modal-close" data-dismiss="modal">×</button></div><div class="modal-body">' +
      '<p><strong>' + esc(s.customer || 'Cliente') + '</strong> · venta del ' + window.formatDate(s.date) + '<br>Total ' + money(total) + ' · cobrado ' + money(paid) + ' · <strong>pendiente ' + money(pending) + '</strong></p>' +
      '<div class="form-grid"><div class="form-group"><label>Importe que se cobra</label><input type="number" id="cobro-amt" step="0.01" min="0" max="' + pending + '" value="' + pending + '" inputmode="decimal"></div>' +
      '<div class="form-group"><label>Método</label><select id="cobro-method">' + ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA', 'OTRO'].map(function (x) { return '<option' + (x === s.paymentMethod ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div></div></div>' +
      '<div class="form-actions"><button class="btn btn-secondary" data-dismiss="modal">Cancelar</button><button class="btn btn-primary" id="cobro-ok">Guardar cobro</button></div>');
    m.querySelector('#cobro-ok').onclick = async function () {
      var amt = Number(m.querySelector('#cobro-amt').value) || 0;
      if (amt <= 0 || amt > pending + 0.001) return App.toast('⚠️ Importe no válido (máximo ' + money(pending) + ')');
      var newPaid = L.round2(paid + amt), status = newPaid >= total - 0.004 ? 'COBRADO' : 'PARCIAL';
      try {
        await window.updateRecord('sales', id, { paidAmount: newPaid, paymentStatus: status, paymentMethod: m.querySelector('#cobro-method').value, lastPaymentAt: window.todayISO(), updatedBy: App.user().uid });
        App.audit('update', 'sales', id, 'Registró cobro de ' + money(amt) + ' a ' + (s.customer || 'cliente'));
        App.closeModal(); App.toast('✅ Cobro registrado');
      } catch (err) { App.toast(App.permissionHint(err, 'sales')); }
    };
  }

  // ================================================================
  // GASTOS
  // ================================================================
  var SOURCE_LABEL = { expenses: 'Gastos generales', seeds: 'Semillas', agriculturalProducts: 'Abonos/productos', workLogs: 'Jornales', cropActivities: 'Labores', incidents: 'Incidencias', fixedAssets: 'Depreciación de activos', accountingEntries: 'Asientos manuales' };
  App.registerView('panel-gastos', function () {
    var o = opts({ landId: state.periodLand || '' });
    var entries = L.buildEntries(o), byAcc = {}, byLand = {}, byMonth = {}, byProvider = {}, tot = { costo: 0, gasto: 0 };
    entries.forEach(function (e) {
      e.lines.forEach(function (l) {
        var t = (L.ACC[l.account] || {}).type; if (t !== 'costo' && t !== 'gasto') return;
        var v = l.debit - l.credit; tot[t] += v;
        byAcc[l.account] = (byAcc[l.account] || 0) + v;
        var ln = e.landId ? L.nameOf('lands', e.landId) : 'Sin terreno';
        byLand[ln] = byLand[ln] || { label: ln, costo: 0, gasto: 0 }; byLand[ln][t] += v;
        var m = (e.date || '').slice(0, 7); if (m) { byMonth[m] = byMonth[m] || { month: m, costo: 0, gasto: 0 }; byMonth[m][t] += v; }
      });
    });
    L.records('expenses').concat(L.records('seeds'), L.records('agriculturalProducts')).forEach(function (r) {
      if (!r.provider || !L.inRange(L.recDate(r), o.from, o.to)) return;
      var v = Number(r.amount) || Number(r.total) || 0; byProvider[r.provider] = (byProvider[r.provider] || 0) + v;
    });
    var total = tot.costo + tot.gasto, prod = L.production(o), pay = L.payables();
    function accList(type) {
      return Object.keys(byAcc).filter(function (k) { return (L.ACC[k] || {}).type === type && byAcc[k]; }).sort(function (x, y) { return byAcc[y] - byAcc[x]; })
        .map(function (k, i) { return { label: L.ACC[k].name, value: L.round2(byAcc[k]), code: k, color: type === 'costo' ? '#e09f3e' : C_OUT }; });
    }
    var costos = accList('costo'), gastos = accList('gasto');
    function listTable(items, sum) {
      return table([{ label: 'Cuenta' }, { label: 'Concepto' }, { label: 'Importe', num: 1 }, { label: '%', num: 1 }],
        items.map(function (c) { return ['<code>' + c.code + '</code>', esc(c.label), money(c.value), pct(sum ? c.value / sum * 100 : 0)]; }), ['', 'Total', money(sum), '100 %']);
    }
    var h = header('📉', 'Costos de producción vs. gastos operativos', periodText(), '<button class="btn btn-primary btn-sm" data-action="new" data-entity="expenses">＋ Gasto</button><button class="btn btn-secondary btn-sm" data-action="new" data-entity="workLogs">＋ Jornal</button>');
    h += periodBar({ land: true });
    h += '<div class="kpi-grid">' + kpi('Costos de producción', money(tot.costo), pct(total ? tot.costo / total * 100 : 0) + ' del total · van al costo del kg', 'warn', '🌱') +
      kpi('Gastos operativos', money(tot.gasto), pct(total ? tot.gasto / total * 100 : 0) + ' del total · administración y otros', 'neg', '🧰') +
      kpi('Total', money(total), entries.length + ' movimientos', '', '💸') +
      kpi('Costo de producción por kg', prod.totalHarvestKg ? money(tot.costo / prod.totalHarvestKg) : '—', nf(prod.totalHarvestKg) + ' kg cosechados', '', '⚖️') +
      kpi('Costo total por kg', prod.costPerKg ? money(prod.costPerKg) : '—', 'Incluye gastos operativos', '', '🧮') +
      kpi('Pendiente de pago', money(pay.reduce(function (s, p) { return s + p.amount; }, 0)), pay.length + ' registros', pay.length ? 'warn' : '', '📮') + '</div>';
    var months = Object.keys(byMonth).sort().map(function (k) { return byMonth[k]; });
    h += card('Evolución mensual', barChart(months, [{ key: 'costo', label: 'Costos de producción', color: '#e09f3e' }, { key: 'gasto', label: 'Gastos operativos', color: C_OUT }]));
    CSV['costos_produccion'] = function () { return costos.map(function (c) { return { Cuenta: c.code, Concepto: c.label, Importe: dec(c.value) }; }); };
    CSV['gastos_operativos'] = function () { return gastos.map(function (c) { return { Cuenta: c.code, Concepto: c.label, Importe: dec(c.value) }; }); };
    h += '<div class="grid-2">' + card('🌱 Costos de producción <span class="card-actions">' + exportBtn('costos_produccion') + '</span>', hbars(costos) + '<h4 class="sub-title">Detalle</h4>' + listTable(costos, tot.costo)) +
      card('🧰 Gastos operativos <span class="card-actions">' + exportBtn('gastos_operativos') + '</span>', hbars(gastos) + '<h4 class="sub-title">Detalle</h4>' + listTable(gastos, tot.gasto)) + '</div>';
    var lands = Object.values(byLand).sort(function (x, y) { return (y.costo + y.gasto) - (x.costo + x.gasto); });
    h += card('Por terreno / proyecto', table([{ label: 'Terreno' }, { label: 'Costos de producción', num: 1 }, { label: 'Gastos operativos', num: 1 }, { label: 'Total', num: 1 }],
      lands.map(function (x) { return [esc(x.label), money(x.costo), money(x.gasto), '<strong>' + money(x.costo + x.gasto) + '</strong>']; }), ['Total', money(tot.costo), money(tot.gasto), money(total)]));
    var provs = Object.keys(byProvider).map(function (k) { return { label: k, value: L.round2(byProvider[k]) }; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 10);
    if (provs.length) h += card('Principales proveedores', hbars(provs));
    h += '<p class="hint">Los gastos generales se clasifican por su categoría (p. ej. alquiler, semilla, riego = costo; alimentación, reparaciones, administración = gasto). Puedes cambiarlo en cada gasto con el campo "Clasificación". La depreciación de activos con terreno es costo; sin terreno, gasto.</p>';
    return h;
  });

  App.registerView('cxp', function () {
    var pay = L.payables(), total = pay.reduce(function (s, p) { return s + p.amount; }, 0);
    var h = header('📮', 'Cuentas por pagar', 'Jornales no pagados y gastos pendientes');
    h += '<div class="kpi-grid">' + kpi('Total por pagar', money(total), pay.length + ' registros', total ? 'warn' : '', '📮') +
      kpi('Jornales', money(pay.filter(function (p) { return p.entity === 'workLogs'; }).reduce(function (s, p) { return s + p.amount; }, 0)), '', '', '👷') +
      kpi('Proveedores', money(pay.filter(function (p) { return p.entity === 'expenses'; }).reduce(function (s, p) { return s + p.amount; }, 0)), '', '', '🏪') + '</div>';
    h += card('Detalle', table([{ label: 'Fecha' }, { label: 'Tipo' }, { label: 'A quién' }, { label: 'Concepto' }, { label: 'Importe', num: 1 }, { label: '' }],
      pay.map(function (p) { return [window.formatDate(p.date), p.entity === 'workLogs' ? '<span class="tag info">Jornal</span>' : '<span class="tag">Gasto</span>', esc(p.who), esc(p.concept), money(p.amount), '<button class="btn btn-primary btn-sm" data-pagar="' + p.entity + ':' + esc(p.id) + '">Marcar pagado</button>']; }),
      ['Total', '', '', '', money(total), '']));
    return h;
  }, function (root) {
    root.querySelectorAll('[data-pagar]').forEach(function (b) {
      b.addEventListener('click', async function () {
        var p = b.dataset.pagar.split(':'), data = p[0] === 'workLogs' ? { paid: true } : { paymentStatus: 'PAGADO' };
        b.disabled = true;
        try { await window.updateRecord(p[0], p[1], Object.assign(data, { paidAt: window.todayISO(), updatedBy: App.user().uid })); App.audit('update', p[0], p[1], 'Marcó como pagado'); App.toast('✅ Marcado como pagado'); }
        catch (err) { b.disabled = false; App.toast(App.permissionHint(err, p[0])); }
      });
    });
  });

  // ================================================================
  // COSTOS Y PRODUCCIÓN
  // ================================================================
  App.registerView('panel-produccion', function () {
    var o = opts(), prod = L.production(o), goal = Number(L.settings().productionGoalKg) || 0;
    var harvests = L.records('harvests').filter(function (h) { return L.inRange(L.recDate(h), o.from, o.to); });
    var byQuality = {}, byMonth = {};
    harvests.forEach(function (x) { var k = L.toKg(x.quantity, x.unit) || 0; byQuality[x.quality || 'N/D'] = (byQuality[x.quality || 'N/D'] || 0) + k; var m = L.recDate(x).slice(0, 7); if (m) { byMonth[m] = byMonth[m] || { month: m, kg: 0 }; byMonth[m].kg += k; } });
    var margin = prod.salesTotal - prod.totalCosts;
    var h = header('🏭', 'Costos y producción', periodText() + ' · unidades convertidas a kg', '<button class="btn btn-primary btn-sm" data-action="new" data-entity="harvests">＋ Cosecha</button>');
    h += periodBar();
    h += '<div class="kpi-grid">' + kpi('Cosechado', nf(prod.totalHarvestKg) + ' kg', nf(prod.totalHarvestKg / 45.359237, 1) + ' quintales', '', '🌾') + kpi('Vendido', nf(prod.soldKg) + ' kg', 'Stock disponible ' + nf(prod.stockKg) + ' kg', '', '📦') +
      kpi('Rendimiento', prod.yieldKgHa ? nf(prod.yieldKgHa) + ' kg/ha' : '—', nf(prod.totalAreaHa, 2) + ' ha en uso', '', '📐') + kpi('Costo total', money(prod.totalCosts), '', 'neg', '💸') +
      kpi('Costo por kg', prod.costPerKg ? money(prod.costPerKg) : '—', prod.avgPrice ? 'Precio medio ' + money(prod.avgPrice) : '', prod.avgPrice && prod.costPerKg > prod.avgPrice ? 'neg' : 'pos', '⚖️') +
      kpi('Margen', money(margin), prod.salesTotal ? pct(margin / prod.salesTotal * 100) + ' sobre ventas' : '', margin >= 0 ? 'pos' : 'neg', '📈') + '</div>';
    h += '<div class="grid-2-1">' + card('Producción por mes (kg)', barChart(Object.keys(byMonth).sort().map(function (k) { return byMonth[k]; }), [{ key: 'kg', label: 'Kg cosechados', color: '#2d6a4f' }], { fmt: function (v) { return nf(v) + ' kg'; } })) +
      card('Punto de equilibrio', breakEvenBlock(prod, goal) + '<h4 class="sub-title">Calidad de la cosecha</h4>' + hbars(Object.keys(byQuality).map(function (k) { return { label: k, value: L.round2(byQuality[k]), color: k === 'ALTA' ? '#2d9d68' : k === 'MEDIA' ? '#e09f3e' : '#d9534f' }; }), function (v) { return nf(v) + ' kg'; })) + '</div>';
    CSV['costos_por_terreno'] = function () { return prod.lands.map(function (l) { return { Terreno: l.name, Hectareas: dec(l.areaHa), 'Kg cosechados': dec(l.harvestKg), 'Kg vendidos': dec(l.soldKg), Ventas: dec(l.salesTotal), Costos: dec(l.costs), 'Costo por kg': dec(l.costPerKg), 'Kg por ha': dec(l.yieldKgHa), 'Costo por ha': dec(l.costPerHa), Margen: dec(l.margin), 'Equilibrio kg': dec(l.breakEvenKg) }; }); };
    h += card('Centros de costo: rentabilidad por terreno <span class="card-actions">' + exportBtn('costos_por_terreno') + '</span>',
      table([{ label: 'Terreno' }, { label: 'Ha', num: 1 }, { label: 'Cosechado kg', num: 1 }, { label: 'Kg/ha', num: 1 }, { label: 'Costos', num: 1 }, { label: 'Costo/ha', num: 1 }, { label: 'Costo/kg', num: 1 }, { label: 'Ventas', num: 1 }, { label: 'Margen', num: 1 }, { label: 'Equilibrio kg', num: 1 }],
        prod.lands.map(function (l) { return [esc(l.name) + (l.status ? ' <span class="tag ' + (l.status === 'ACTIVO' ? 'success' : 'muted') + '">' + esc(l.status.toLowerCase()) + '</span>' : ''), l.areaHa ? nf(l.areaHa, 2) : '—', nf(l.harvestKg), l.yieldKgHa ? nf(l.yieldKgHa) : '—', money(l.costs), l.costPerHa ? money(l.costPerHa) : '—', l.costPerKg ? money(l.costPerKg) : '—', money(l.salesTotal), '<span class="' + (l.margin >= 0 ? 'pos-text' : 'neg-text') + '">' + money(l.margin) + '</span>', l.breakEvenKg ? nf(l.breakEvenKg) : '—']; }),
        ['Total', nf(prod.totalAreaHa, 2), nf(prod.totalHarvestKg), prod.yieldKgHa ? nf(prod.yieldKgHa) : '—', money(prod.totalCosts), '', prod.costPerKg ? money(prod.costPerKg) : '—', money(prod.salesTotal), money(prod.salesTotal - prod.totalCosts), nf(prod.breakEvenKg)]));
    h += card('Estructura del costo por kg', costPerKgTable(prod));
    h += '<p class="hint">Conversión: 1 libra = 0,4536 kg · 1 arroba = 11,34 kg · 1 quintal = 45,36 kg · 1 saco = ' + nf(L.settings().kgPerSack || 45.36, 2) + ' kg (configurable).</p>';
    return h;
  });
  function costPerKgTable(prod) {
    var comp = costComposition(prod.costByAccount);
    if (!prod.totalHarvestKg) return '<p class="muted">Registra cosechas para calcular el costo unitario.</p>';
    return table([{ label: 'Concepto' }, { label: 'Importe', num: 1 }, { label: 'Por kg', num: 1 }, { label: '% del costo', num: 1 }],
      comp.map(function (c) { return [esc(c.label), money(c.value), money(c.value / prod.totalHarvestKg), pct(c.value / (prod.totalCosts || 1) * 100)]; }),
      ['Total', money(prod.totalCosts), money(prod.costPerKg), '100 %']);
  }

  // ================================================================
  // CONTABILIDAD
  // ================================================================
  App.registerView('conta-resumen', function () {
    var o = opts(), is = L.incomeStatement(o), bs = L.balanceSheet({ to: o.to }), flow = L.cashFlow({ to: o.to });
    var b = bs.balances, cash = b['1.1.01'].balance + b['1.1.02'].balance;
    var h = header('📒', 'Contabilidad', 'Partida doble generada automáticamente desde ventas, gastos, jornales, insumos y aportaciones · ' + periodText());
    h += deniedNotice() + periodBar();
    h += '<div class="kpi-grid">' + kpi('Ingresos', money(is.ingresos), '', 'pos', '📥') + kpi('Costos + gastos', money(is.costos + is.gastos), '', 'neg', '📤') + kpi('Resultado del periodo', money(is.resultado), 'Margen ' + pct(is.margenPct), is.resultado >= 0 ? 'pos' : 'neg', '🧮') +
      kpi('Activo total', money(bs.activo), 'Caja y bancos ' + money(cash), '', '🏦') + kpi('Pasivo', money(bs.pasivo), '', bs.pasivo ? 'warn' : '', '📮') + kpi('Patrimonio + resultado', money(bs.patrimonio + bs.resultado), bs.cuadra ? '✔ Balance cuadrado' : '✖ Revisar asientos', bs.cuadra ? 'pos' : 'neg', '⚖️') + '</div>';
    h += '<div class="grid-2-1">' + card('Saldo de caja acumulado', barChart(flow, [{ key: 'in', label: 'Entradas', color: C_IN }, { key: 'out', label: 'Salidas', color: C_OUT }], { line: { key: 'cumulative', label: 'Saldo', color: C_LINE } })) +
      card('Accesos', '<div class="link-list">' + [['conta-resultados', '📑 Estado de resultados'], ['conta-balance', '⚖️ Balance general'], ['conta-flujo', '🌊 Flujo de caja'], ['conta-diario', '📔 Libro diario'], ['conta-mayor', '📚 Libro mayor'], ['conta-comprobacion', '✔️ Balance de comprobación'], ['accountingEntries', '✍️ Asientos manuales'], ['conta-socios', '🤝 Capital por socio'], ['fondos', '🧭 Destino de los aportes'], ['conta-activos', '🏗️ Activos fijos y depreciación']].map(function (x) { return '<a href="#' + x[0] + '" data-section="' + x[0] + '">' + x[1] + '<span>›</span></a>'; }).join('') + '</div>') + '</div>';
    h += '<div class="notice info">ℹ️ Cada venta, gasto, jornal, compra de semillas o abonos, labor con coste, incidencia con coste y aportación genera su asiento automáticamente. Para préstamos, retiros de socios, compras de equipos u otros ajustes usa <a href="#accountingEntries" data-section="accountingEntries">asientos manuales</a>.</div>';
    return h;
  });

  App.registerView('conta-resultados', function () {
    var o = opts({ landId: state.periodLand || '' }), is = L.incomeStatement(o), b = is.balances;
    function rows(type) { return Object.keys(b).filter(function (k) { return b[k].account.type === type && b[k].balance; }).sort().map(function (k) { return '<tr><td class="indent">' + k + ' ' + esc(b[k].account.name) + '</td><td class="num">' + money(b[k].balance) + '</td><td class="num muted">' + pct(is.ingresos ? b[k].balance / is.ingresos * 100 : 0) + '</td></tr>'; }).join(''); }
    function line(label, v, cls) { return '<tr class="' + (cls || 'subtotal') + '"><td>' + label + '</td><td class="num">' + money(v) + '</td><td class="num">' + pct(is.ingresos ? v / is.ingresos * 100 : 0) + '</td></tr>'; }
    CSV['estado_resultados'] = function () { return Object.keys(b).filter(function (k) { return ['ingreso', 'costo', 'gasto'].indexOf(b[k].account.type) !== -1 && b[k].balance; }).sort().map(function (k) { return { Cuenta: k, Nombre: b[k].account.name, Tipo: L.TYPE_LABEL[b[k].account.type], Importe: dec(b[k].balance) }; }).concat([{ Cuenta: '', Nombre: 'RESULTADO NETO', Tipo: '', Importe: dec(is.resultado) }]); };
    var h = header('📑', 'Estado de resultados', periodText() + (o.landId ? ' · ' + esc(L.nameOf('lands', o.landId)) : ''), exportBtn('estado_resultados') + '<button class="btn btn-secondary btn-sm" onclick="window.print()">🖨️ Imprimir</button>');
    h += periodBar({ land: true });
    h += '<div class="card statement"><table class="fin-table"><thead><tr><th>Concepto</th><th class="num">Importe</th><th class="num">% ventas</th></tr></thead><tbody>' +
      '<tr class="section"><td colspan="3">INGRESOS</td></tr>' + rows('ingreso') + line('Total ingresos', is.ingresos) +
      '<tr class="section"><td colspan="3">COSTO DE PRODUCCIÓN</td></tr>' + rows('costo') + line('Total costo de producción', is.costos) +
      line('UTILIDAD BRUTA', is.margenBruto, 'total') +
      '<tr class="section"><td colspan="3">GASTOS OPERATIVOS</td></tr>' + rows('gasto') + line('Total gastos operativos', is.gastos) +
      line(is.resultado >= 0 ? 'UTILIDAD NETA DEL PERIODO' : 'PÉRDIDA NETA DEL PERIODO', is.resultado, 'grand ' + (is.resultado >= 0 ? 'pos' : 'neg')) +
      '</tbody></table></div>';
    var monthly = L.monthlyPL(o);
    if (monthly.length > 1) {
      h += card('Resultado mensual', table([{ label: 'Mes' }, { label: 'Ingresos', num: 1 }, { label: 'Costos y gastos', num: 1 }, { label: 'Resultado', num: 1 }],
        monthly.map(function (m) { return [monthLabel(m.month), money(m.ingresos), money(m.costos), '<span class="' + (m.resultado >= 0 ? 'pos-text' : 'neg-text') + '">' + money(m.resultado) + '</span>']; }),
        ['Total', money(is.ingresos), money(is.costos + is.gastos), money(is.resultado)]));
    }
    return h;
  });

  App.registerView('conta-balance', function () {
    var o = opts(), bs = L.balanceSheet({ to: o.to }), b = bs.balances;
    function block(type) {
      var groups = {};
      Object.keys(b).sort().forEach(function (k) { var a = b[k].account; if (a.type !== type || !b[k].balance) return; (groups[a.group] = groups[a.group] || []).push(k); });
      return Object.keys(groups).map(function (g) { return '<tr class="section"><td colspan="2">' + esc(g) + '</td></tr>' + groups[g].map(function (k) { return '<tr><td class="indent">' + k + ' ' + esc(b[k].account.name) + '</td><td class="num">' + money(L.signed(b[k])) + '</td></tr>'; }).join(''); }).join('') || '<tr><td class="muted indent" colspan="2">Sin saldos</td></tr>';
    }
    var h = header('⚖️', 'Balance general', 'Situación al ' + (o.to ? window.formatDate(o.to) : window.formatDate(window.todayISO())), '<button class="btn btn-secondary btn-sm" onclick="window.print()">🖨️ Imprimir</button>');
    h += periodBar({ onlyTo: true });
    h += '<div class="notice ' + (bs.cuadra ? 'success' : 'danger') + '">' + (bs.cuadra ? '✔ El balance cuadra: Activo = Pasivo + Patrimonio.' : '✖ Diferencia de ' + money(bs.activo - bs.totalPP) + '. Revisa los asientos manuales descuadrados.') + '</div>';
    h += '<div class="grid-2"><div class="card statement"><table class="fin-table"><thead><tr><th>ACTIVO</th><th class="num"></th></tr></thead><tbody>' + block('activo') + '<tr class="grand"><td>TOTAL ACTIVO</td><td class="num">' + money(bs.activo) + '</td></tr></tbody></table></div>' +
      '<div class="card statement"><table class="fin-table"><thead><tr><th>PASIVO Y PATRIMONIO</th><th class="num"></th></tr></thead><tbody>' + block('pasivo') + '<tr class="subtotal"><td>Total pasivo</td><td class="num">' + money(bs.pasivo) + '</td></tr>' +
      block('patrimonio') + '<tr><td class="indent">Resultado acumulado del ejercicio</td><td class="num ' + (bs.resultado >= 0 ? 'pos-text' : 'neg-text') + '">' + money(bs.resultado) + '</td></tr>' +
      '<tr class="subtotal"><td>Total patrimonio</td><td class="num">' + money(bs.patrimonio + bs.resultado) + '</td></tr>' +
      '<tr class="grand"><td>TOTAL PASIVO + PATRIMONIO</td><td class="num">' + money(bs.totalPP) + '</td></tr></tbody></table></div></div>';
    var ratio = bs.pasivo ? bs.activo / bs.pasivo : 0;
    h += '<div class="kpi-grid">' + kpi('Liquidez (activo/pasivo)', ratio ? nf(ratio, 2) : '—', 'Mayor a 1 es saludable', ratio && ratio < 1 ? 'neg' : '') + kpi('Endeudamiento', pct(bs.activo ? bs.pasivo / bs.activo * 100 : 0), 'Pasivo sobre activo') + kpi('Rentabilidad del capital', pct(bs.patrimonio ? bs.resultado / bs.patrimonio * 100 : 0), 'Resultado / capital aportado', bs.resultado >= 0 ? 'pos' : 'neg') + '</div>';
    return h;
  });

  App.registerView('conta-flujo', function () {
    var o = opts(), flow = L.cashFlow(o), allBefore = o.from ? L.cashFlow({ to: prevDay(o.from) }) : [];
    var opening = allBefore.length ? allBefore[allBefore.length - 1].cumulative : 0;
    var tin = 0, tout = 0, op = 0, fin = 0, inv = 0;
    flow.forEach(function (m) { tin += m.in; tout += m.out; op += m.operativo; fin += m.financiacion; inv += m.inversion; m.cumulative = L.round2(m.cumulative + opening); });
    CSV['flujo_caja'] = function () { return flow.map(function (m) { return { Mes: m.month, Entradas: dec(m.in), Salidas: dec(m.out), Neto: dec(m.net), Operativo: dec(m.operativo), Inversion: dec(m.inversion), Financiacion: dec(m.financiacion), 'Saldo acumulado': dec(m.cumulative) }; }); };
    var h = header('🌊', 'Flujo de caja', 'Efectivo y bancos · ' + periodText(), exportBtn('flujo_caja'));
    h += periodBar();
    h += '<div class="kpi-grid">' + kpi('Saldo inicial', money(opening), '', '', '🏁') + kpi('Entradas', money(tin), '', 'pos', '⬇️') + kpi('Salidas', money(tout), '', 'neg', '⬆️') +
      kpi('Flujo operativo', money(op), 'Ventas cobradas − pagos', op >= 0 ? 'pos' : 'neg', '🌱') + kpi('Inversión', money(inv), 'Compra y venta de activos fijos', '', '🏗️') + kpi('Financiación', money(fin), 'Aportes de socios, préstamos', '', '🤝') + kpi('Saldo final', money(opening + tin - tout), '', opening + tin - tout >= 0 ? '' : 'neg', '🏦') + '</div>';
    h += card('Entradas, salidas y saldo', barChart(flow, [{ key: 'in', label: 'Entradas', color: C_IN }, { key: 'out', label: 'Salidas', color: C_OUT }], { line: { key: 'cumulative', label: 'Saldo', color: C_LINE } }));
    h += card('Detalle mensual', table([{ label: 'Mes' }, { label: 'Entradas', num: 1 }, { label: 'Salidas', num: 1 }, { label: 'Neto', num: 1 }, { label: 'Operativo', num: 1 }, { label: 'Inversión', num: 1 }, { label: 'Financiación', num: 1 }, { label: 'Saldo', num: 1 }],
      flow.map(function (m) { return [monthLabel(m.month), money(m.in), money(m.out), '<span class="' + (m.net >= 0 ? 'pos-text' : 'neg-text') + '">' + money(m.net) + '</span>', money(m.operativo), money(m.inversion), money(m.financiacion), '<strong>' + money(m.cumulative) + '</strong>']; }),
      ['Total', money(tin), money(tout), money(tin - tout), money(op), money(inv), money(fin), money(opening + tin - tout)]));
    return h;
  });
  function prevDay(d) { var x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - 1); return iso(x); }

  App.registerView('conta-diario', function () {
    var o = opts({ landId: state.periodLand || '' }), ui = state.listUI.diario = state.listUI.diario || {};
    var entries = L.buildEntries(o);
    if (ui.src) entries = entries.filter(function (e) { return e.source === ui.src; });
    if (ui.q) { var q = ui.q.toLowerCase(); entries = entries.filter(function (e) { return e.description.toLowerCase().indexOf(q) !== -1 || e.lines.some(function (l) { return l.account.indexOf(q) === 0; }); }); }
    var td = 0, tc = 0; entries.forEach(function (e) { e.lines.forEach(function (l) { td += l.debit; tc += l.credit; }); });
    CSV['libro_diario'] = function () { var r = []; entries.forEach(function (e) { e.lines.forEach(function (l) { r.push({ Asiento: e.number, Fecha: e.date, Ref: e.ref, Descripcion: e.description, Cuenta: l.account, 'Nombre cuenta': (L.ACC[l.account] || {}).name || '', Debe: dec(l.debit), Haber: dec(l.credit) }); }); }); return r; };
    var srcOpts = '<label class="mini-field">Origen<select id="diario-src"><option value="">Todos</option>' + Object.keys(SOURCE_LABEL).concat(['sales', 'contributions']).map(function (k) { return '<option value="' + k + '"' + (ui.src === k ? ' selected' : '') + '>' + ({ sales: 'Ventas', contributions: 'Aportaciones' }[k] || SOURCE_LABEL[k]) + '</option>'; }).join('') + '</select></label>';
    var h = header('📔', 'Libro diario', entries.length + ' asientos · ' + periodText(), exportBtn('libro_diario') + '<button class="btn btn-primary btn-sm" data-new-entry="1">＋ Asiento manual</button>');
    h += periodBar({ land: true, extra: srcOpts + '<div class="search-box compact"><span class="search-icon">🔍</span><input type="search" id="diario-q" data-keep="q-diario" value="' + esc(ui.q || '') + '" placeholder="Descripción o cuenta"></div>' });
    var shown = entries.slice(-400).reverse();
    h += '<div class="card journal">';
    if (!shown.length) h += '<p class="muted center">Sin asientos en el periodo.</p>';
    shown.forEach(function (e) {
      h += '<div class="j-entry"><div class="j-head"><span class="j-num">#' + e.number + '</span><span class="j-date">' + window.formatDate(e.date) + '</span><span class="tag ' + (e.manual ? 'info' : '') + '">' + e.ref + '</span><span class="j-desc">' + esc(e.description) + '</span>' +
        (e.sourceId ? '<button class="btn-icon" title="Ver origen" ' + (e.manual ? 'data-edit-entry="' + esc(e.sourceId) + '"' : 'data-action="view" data-entity="' + e.source + '" data-id="' + esc(e.sourceId) + '"') + '>' + (e.manual ? '✏️' : '👁️') + '</button>' : '') + '</div>' +
        '<table class="j-lines">' + e.lines.map(function (l) { return '<tr><td class="' + (l.credit ? 'credit-acc' : '') + '">' + l.account + ' · ' + esc((L.ACC[l.account] || {}).name || l.account) + (l.partnerId ? ' <small class="muted">(' + esc(L.nameOf('partners', l.partnerId)) + ')</small>' : '') + '</td><td class="num">' + (l.debit ? money(l.debit) : '') + '</td><td class="num">' + (l.credit ? money(l.credit) : '') + '</td></tr>'; }).join('') + '</table></div>';
    });
    h += '<div class="j-total"><span>Sumas iguales</span><span class="num">Debe ' + money(td) + '</span><span class="num">Haber ' + money(tc) + '</span></div></div>';
    if (entries.length > 400) h += '<p class="hint">Mostrando los 400 asientos más recientes. Exporta a CSV para ver todos.</p>';
    return h;
  }, function (root) {
    var ui = state.listUI.diario;
    var s = root.querySelector('#diario-src'); if (s) s.onchange = function () { ui.src = s.value; App.renderNow(); };
    var q = root.querySelector('#diario-q'); if (q) q.oninput = window.debounce(function () { ui.q = q.value; App.renderNow(); }, 250);
  });

  App.registerView('conta-mayor', function () {
    var o = opts(), ui = state.listUI.mayor = state.listUI.mayor || {};
    var code = ui.code || '1.1.01', acc = L.ACC[code] || { name: code };
    var rows = L.ledgerFor(code, o), td = 0, tc = 0; rows.forEach(function (r) { td += r.debit; tc += r.credit; });
    CSV['libro_mayor_' + code] = function () { return rows.map(function (r) { return { Fecha: r.date, Asiento: r.number, Ref: r.ref, Descripcion: r.description, Debe: dec(r.debit), Haber: dec(r.credit), Saldo: dec(r.balance) }; }); };
    var sel = '<label class="mini-field wide">Cuenta<select id="mayor-acc">' + L.ACCOUNTS.map(function (a) { return '<option value="' + a.code + '"' + (a.code === code ? ' selected' : '') + '>' + a.code + ' · ' + esc(a.name) + '</option>'; }).join('') + '</select></label>';
    var h = header('📚', 'Libro mayor', code + ' · ' + esc(acc.name), exportBtn('libro_mayor_' + code));
    h += periodBar({ extra: sel });
    h += '<div class="kpi-grid">' + kpi('Debe', money(td)) + kpi('Haber', money(tc)) + kpi('Saldo', money(rows.length ? rows[rows.length - 1].balance : 0), acc.nature === 'C' ? 'Saldo acreedor' : 'Saldo deudor') + kpi('Movimientos', rows.length) + '</div>';
    h += card('Movimientos', table([{ label: 'Fecha' }, { label: 'Asiento' }, { label: 'Descripción' }, { label: 'Debe', num: 1 }, { label: 'Haber', num: 1 }, { label: 'Saldo', num: 1 }],
      rows.map(function (r) { return [window.formatDate(r.date), '#' + r.number + ' <span class="tag">' + r.ref + '</span>', esc(r.description), r.debit ? money(r.debit) : '', r.credit ? money(r.credit) : '', '<strong>' + money(r.balance) + '</strong>']; }),
      ['Totales', '', '', money(td), money(tc), money(rows.length ? rows[rows.length - 1].balance : 0)]));
    return h;
  }, function (root) { var s = root.querySelector('#mayor-acc'); if (s) s.onchange = function () { state.listUI.mayor.code = s.value; App.renderNow(); }; });

  App.registerView('conta-comprobacion', function () {
    var o = opts(), b = L.balances(L.buildEntries(o)), keys = Object.keys(b).filter(function (k) { return b[k].debit || b[k].credit; }).sort();
    var td = 0, tc = 0, sd = 0, sc = 0;
    var rows = keys.map(function (k) {
      var x = b[k], net = x.debit - x.credit; td += x.debit; tc += x.credit; if (net >= 0) sd += net; else sc += -net;
      return ['<a href="#conta-mayor" data-mayor="' + k + '">' + k + '</a>', esc(x.account.name), money(x.debit), money(x.credit), net > 0 ? money(net) : '', net < 0 ? money(-net) : ''];
    });
    CSV['balance_comprobacion'] = function () { return keys.map(function (k) { var x = b[k], n = x.debit - x.credit; return { Cuenta: k, Nombre: x.account.name, Debe: dec(x.debit), Haber: dec(x.credit), 'Saldo deudor': dec(n > 0 ? n : 0), 'Saldo acreedor': dec(n < 0 ? -n : 0) }; }); };
    var ok = Math.abs(td - tc) < 0.01;
    var h = header('✔️', 'Balance de comprobación', periodText(), exportBtn('balance_comprobacion'));
    h += periodBar();
    h += '<div class="notice ' + (ok ? 'success' : 'danger') + '">' + (ok ? '✔ Sumas iguales: el debe y el haber cuadran.' : '✖ Descuadre de ' + money(td - tc) + '. Revisa los asientos manuales.') + '</div>';
    h += card('Sumas y saldos', table([{ label: 'Cuenta' }, { label: 'Nombre' }, { label: 'Debe', num: 1 }, { label: 'Haber', num: 1 }, { label: 'Saldo deudor', num: 1 }, { label: 'Saldo acreedor', num: 1 }], rows, ['', 'Totales', money(td), money(tc), money(sd), money(sc)]));
    return h;
  }, function (root) { root.querySelectorAll('[data-mayor]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); state.listUI.mayor = { code: a.dataset.mayor }; App.go('conta-mayor'); }; }); });

  App.registerView('conta-plan', function () {
    var h = header('🗂️', 'Plan de cuentas', L.ACCOUNTS.length + ' cuentas');
    var groups = {}; L.ACCOUNTS.forEach(function (a) { (groups[a.type] = groups[a.type] || []).push(a); });
    var map = {}; Object.keys(L.EXPENSE_MAP).forEach(function (k) { (map[L.EXPENSE_MAP[k]] = map[L.EXPENSE_MAP[k]] || []).push(k); });
    h += '<div class="grid-2">' + Object.keys(groups).map(function (t) {
      return card(L.TYPE_LABEL[t], '<table class="fin-table">' + groups[t].map(function (a) { return '<tr><td><code>' + a.code + '</code></td><td>' + esc(a.name) + (map[a.code] ? '<br><small class="muted">Gastos: ' + map[a.code].join(', ').toLowerCase() + '</small>' : '') + '</td><td class="num"><span class="tag">' + (a.nature === 'D' ? 'Deudora' : 'Acreedora') + '</span></td></tr>'; }).join('') + '</table>');
    }).join('') + '</div>';
    h += card('Asientos automáticos', '<table class="fin-table"><tr><td>Venta</td><td>Debe Caja/Bancos (cobrado) + Cuentas por cobrar (pendiente) · Haber Ventas</td></tr><tr><td>Aportación</td><td>Debe Caja/Bancos · Haber Capital del socio</td></tr><tr><td>Gasto</td><td>Debe cuenta según categoría · Haber Caja/Bancos o Proveedores por pagar</td></tr><tr><td>Semillas / abonos</td><td>Debe Semillas / Abonos / Agroquímicos · Haber Caja/Bancos</td></tr><tr><td>Jornal</td><td>Debe Mano de obra · Haber Caja (pagado) o Jornales por pagar</td></tr><tr><td>Labor / incidencia</td><td>Debe Labores / Pérdidas · Haber Caja</td></tr></table>');
    return h;
  });

  // ---------------- ASIENTOS MANUALES ----------------
  App.registerView('accountingEntries', function () {
    var list = L.records('accountingEntries').sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    var h = header('✍️', 'Asientos manuales', 'Préstamos, retiros de socios, compra de equipos, ajustes y aperturas', '<button class="btn btn-primary btn-sm" data-new-entry="1">＋ Nuevo asiento</button>');
    h += '<div class="notice info">Usa plantillas rápidas: ' + TEMPLATES.map(function (t, i) { return '<button class="chip sm" data-template="' + i + '">' + t.label + '</button>'; }).join(' ') + '</div>';
    if (!list.length) return h + App.emptyState('✍️', 'Sin asientos manuales', 'Los asientos de ventas, gastos, jornales, etc. se generan solos. Aquí registras lo demás.');
    h += card('Asientos', table([{ label: 'Fecha' }, { label: 'Descripción' }, { label: 'Cuentas' }, { label: 'Importe', num: 1 }, { label: '' }],
      list.map(function (e) {
        var ls = Array.isArray(e.lines) ? e.lines : Object.values(e.lines || {}), d = ls.reduce(function (s, l) { return s + (Number(l.debit) || 0); }, 0);
        var mine = App.isAdmin() || e.createdBy === App.user().uid;
        return [window.formatDate(e.date), esc(e.description || ''), ls.map(function (l) { return '<code>' + esc(l.account) + '</code>'; }).join(' '), money(d), mine ? '<button class="btn-icon" data-edit-entry="' + esc(e.id) + '">✏️</button><button class="btn-icon danger" data-action="delete" data-entity="accountingEntries" data-id="' + esc(e.id) + '">🗑️</button>' : ''];
      })));
    return h;
  });

  var TEMPLATES = [
    { label: 'Retiro de socio', description: 'Retiro / distribución a socio', lines: [{ account: '3.1.02', debit: '', partner: true }, { account: '1.1.01', credit: '' }] },
    { label: 'Préstamo recibido', description: 'Préstamo recibido', lines: [{ account: '1.1.02', debit: '' }, { account: '2.1.03', credit: '' }] },
    { label: 'Pago de préstamo', description: 'Pago de cuota de préstamo', lines: [{ account: '2.1.03', debit: '' }, { account: '6.1.06', debit: '' }, { account: '1.1.02', credit: '' }] },
    { label: 'Compra de equipo', description: 'Compra de maquinaria / equipo', lines: [{ account: '1.2.01', debit: '' }, { account: '1.1.01', credit: '' }] },
    { label: 'Depósito en banco', description: 'Depósito de efectivo en banco', lines: [{ account: '1.1.02', debit: '' }, { account: '1.1.01', credit: '' }] },
    { label: 'Otro ingreso', description: 'Otro ingreso', lines: [{ account: '1.1.01', debit: '' }, { account: '4.2.01', credit: '' }] }
  ];

  function entryDialog(existing, tpl) {
    var e = existing || { date: window.todayISO(), description: tpl ? tpl.description : '', lines: tpl ? tpl.lines.map(function (l) { return Object.assign({}, l); }) : [{ account: '', debit: '' }, { account: '', credit: '' }] };
    var lines = Array.isArray(e.lines) ? e.lines.slice() : Object.values(e.lines || {});
    var partners = L.records('partners');
    function accOpts(sel) { return '<option value="">— Cuenta —</option>' + L.ACCOUNTS.map(function (a) { return '<option value="' + a.code + '"' + (a.code === sel ? ' selected' : '') + '>' + a.code + ' ' + esc(a.name) + '</option>'; }).join(''); }
    function partnerOpts(sel) { return '<option value="">(sin socio)</option>' + partners.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.name || p.email) + '</option>'; }).join(''); }
    function lineRow(l) { return '<div class="je-line"><select class="je-acc">' + accOpts(l.account) + '</select><input class="je-d" type="number" step="0.01" min="0" placeholder="Debe" inputmode="decimal" value="' + (l.debit || '') + '"><input class="je-c" type="number" step="0.01" min="0" placeholder="Haber" inputmode="decimal" value="' + (l.credit || '') + '"><select class="je-p" title="Socio (para cuentas de patrimonio)">' + partnerOpts(l.partnerId) + '</select><button type="button" class="btn-icon danger je-del">✕</button></div>'; }
    var m = App.openModal('<div class="modal-header"><div class="modal-title">✍️ ' + (existing ? 'Editar' : 'Nuevo') + ' asiento</div><button class="modal-close" data-dismiss="modal">×</button></div><div class="modal-body">' +
      '<div class="form-grid"><div class="form-group"><label>Fecha</label><input type="date" id="je-date" value="' + esc(e.date) + '"></div><div class="form-group"><label>Terreno (opcional)</label><select id="je-land"><option value="">—</option>' + L.records('lands').map(function (l) { return '<option value="' + esc(l.id) + '"' + (l.id === e.landId ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="form-group wide"><label>Descripción</label><input id="je-desc" value="' + esc(e.description) + '" placeholder="Ej.: Préstamo Banco X"></div></div>' +
      '<div class="je-head"><span>Cuenta</span><span>Debe</span><span>Haber</span><span>Socio</span><span></span></div><div id="je-lines">' + lines.map(lineRow).join('') + '</div>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="je-add">＋ Línea</button><div id="je-sum" class="je-sum"></div></div>' +
      '<div class="form-actions"><button class="btn btn-secondary" data-dismiss="modal">Cancelar</button><button class="btn btn-primary" id="je-save">💾 Guardar asiento</button></div>', { wide: true });
    var box = m.querySelector('#je-lines');
    function read() { return Array.prototype.map.call(box.querySelectorAll('.je-line'), function (r) { return { account: r.querySelector('.je-acc').value, debit: Number(r.querySelector('.je-d').value) || 0, credit: Number(r.querySelector('.je-c').value) || 0, partnerId: r.querySelector('.je-p').value || '' }; }); }
    function sum() { var ls = read(), d = 0, c = 0; ls.forEach(function (l) { d += l.debit; c += l.credit; }); var ok = Math.abs(d - c) < 0.005 && d > 0; m.querySelector('#je-sum').innerHTML = 'Debe <strong>' + money(d) + '</strong> · Haber <strong>' + money(c) + '</strong> · ' + (ok ? '<span class="pos-text">✔ Cuadrado</span>' : '<span class="neg-text">Diferencia ' + money(d - c) + '</span>'); return ok; }
    box.addEventListener('input', sum); box.addEventListener('change', sum);
    box.addEventListener('click', function (ev) { if (ev.target.classList.contains('je-del') && box.children.length > 2) { ev.target.parentNode.remove(); sum(); } });
    m.querySelector('#je-add').onclick = function () { box.insertAdjacentHTML('beforeend', lineRow({})); };
    sum();
    m.querySelector('#je-save').onclick = async function () {
      var ls = read().filter(function (l) { return l.account && (l.debit || l.credit); });
      if (ls.length < 2 || !sum()) return App.toast('⚠️ El asiento necesita al menos dos líneas y debe = haber.');
      if (ls.some(function (l) { return l.debit && l.credit; })) return App.toast('⚠️ Cada línea va al debe o al haber, no a ambos.');
      var data = { date: m.querySelector('#je-date').value || window.todayISO(), description: m.querySelector('#je-desc').value.trim() || 'Asiento manual', landId: m.querySelector('#je-land').value, lines: ls.map(function (l) { var o = { account: l.account, debit: L.round2(l.debit), credit: L.round2(l.credit) }; if (l.partnerId) o.partnerId = l.partnerId; return o; }), projectId: window.APP_CONFIG.defaultProjectId };
      try {
        if (existing) { data.createdBy = existing.createdBy || App.user().uid; data.updatedBy = App.user().uid; await window.updateRecord('accountingEntries', existing.id, data); App.audit('update', 'accountingEntries', existing.id, 'Modificó asiento: ' + data.description); }
        else { data.createdBy = App.user().uid; var id = await window.createRecord('accountingEntries', data); App.audit('create', 'accountingEntries', id, 'Creó asiento: ' + data.description); }
        App.closeModal(); App.toast('✅ Asiento guardado');
      } catch (err) { App.toast(App.permissionHint(err, 'accountingEntries')); }
    };
  }
  document.addEventListener('click', function (ev) {
    var n = ev.target.closest('[data-new-entry]'); if (n) return entryDialog(null);
    var t = ev.target.closest('[data-template]'); if (t) return entryDialog(null, TEMPLATES[Number(t.dataset.template)]);
    var ed = ev.target.closest('[data-edit-entry]'); if (ed) { var r = (state.data.accountingEntries || {})[ed.dataset.editEntry]; if (r) { r.id = r.id || ed.dataset.editEntry; entryDialog(r); } }
  });

  // ---------------- SOCIOS ----------------
  App.registerView('conta-socios', function () {
    var o = opts(), pa = L.partnerAccounts({ to: o.to });
    CSV['capital_socios'] = function () { return pa.list.map(function (p) { return { Socio: p.name, Aportes: dec(p.aportes), Retiros: dec(p.retiros), Participacion: dec(p.participacion * 100), 'Resultado asignado': dec(p.resultadoAsignado), Saldo: dec(p.saldo) }; }); };
    var h = header('🤝', 'Capital por socio', 'Aportes, participación y resultado que corresponde a cada socio al ' + (o.to ? window.formatDate(o.to) : 'día de hoy'), exportBtn('capital_socios') + '<button class="btn btn-primary btn-sm" data-action="new" data-entity="contributions">＋ Aportación</button>');
    h += periodBar({ onlyTo: true });
    h += '<div class="kpi-grid">' + kpi('Capital aportado', money(pa.totalAportes), pa.list.length + ' socios', '', '🏦') + kpi('Resultado acumulado', money(pa.resultado), 'A repartir según participación', pa.resultado >= 0 ? 'pos' : 'neg', '🧮') + kpi('Patrimonio de los socios', money(pa.list.reduce(function (s, p) { return s + p.saldo; }, 0)), '', '', '🤝') + '</div>';
    h += '<div class="grid-2-1">' + card('Detalle por socio', table([{ label: 'Socio' }, { label: 'Aportes', num: 1 }, { label: 'Retiros', num: 1 }, { label: 'Participación', num: 1 }, { label: 'Resultado asignado', num: 1 }, { label: 'Saldo', num: 1 }],
      pa.list.map(function (p) { return ['<strong>' + esc(p.name) + '</strong>', money(p.aportes), p.retiros ? money(p.retiros) : '—', pct(p.participacion * 100), '<span class="' + (p.resultadoAsignado >= 0 ? 'pos-text' : 'neg-text') + '">' + money(p.resultadoAsignado) + '</span>', '<strong>' + money(p.saldo) + '</strong>']; }),
      ['Total', money(pa.totalAportes), money(pa.list.reduce(function (s, p) { return s + p.retiros; }, 0)), '100 %', money(pa.resultado), money(pa.list.reduce(function (s, p) { return s + p.saldo; }, 0))])) +
      card('Participación', donut(pa.list.map(function (p, i) { return { label: p.name, value: p.aportes || (pa.totalAportes ? 0 : 1), color: PALETTE[i % PALETTE.length] }; }))) + '</div>';
    h += '<p class="hint">La participación se calcula sobre el capital aportado (si nadie ha aportado aún, a partes iguales). Los retiros se registran con la plantilla "Retiro de socio" en Asientos manuales.</p>';
    return h;
  });

  // ================================================================
  // DESTINO DE LOS APORTES (¿a dónde va el dinero?)
  // ================================================================
  var DEST_LABEL = { CAPITAL_TRABAJO: 'Capital de trabajo', ALQUILER_TERRENO: 'Alquiler / compra de terreno', SIEMBRA_INSUMOS: 'Semillas e insumos', MANO_OBRA: 'Mano de obra', ACTIVO_FIJO: 'Compra de activo fijo', DEUDAS: 'Pago de deudas', OTRO: 'Otro', ESPECIE: 'Aporte en especie (activo)' };
  App.registerView('fondos', function () {
    var o = opts(), funds = L.fundsByLand(o), partners = L.records('partners');
    var noLand = L.records('contributions').filter(function (c) { return !c.landId && L.inRange(L.recDate(c), o.from, o.to); });
    var tA = 0, tI = 0, tV = 0, tS = 0; funds.forEach(function (f) { tA += f.aportes; tI += f.invertido; tV += f.ventas; tS += f.saldo; });
    CSV['fondos_por_terreno'] = function () { return funds.map(function (f) { return { Terreno: f.name, Aportes: dec(f.aportes), Ventas: dec(f.ventas), 'Costos produccion': dec(f.costos), 'Gastos operativos': dec(f.gastos), 'Activos fijos': dec(f.activos), Invertido: dec(f.invertido), Saldo: dec(f.saldo) }; }); };
    var h = header('🧭', 'Destino de los aportes', 'Cuánto aportó cada socio a cada terreno o proyecto y en qué se ha usado · ' + periodText(), exportBtn('fondos_por_terreno') + '<button class="btn btn-primary btn-sm" data-action="new" data-entity="contributions">＋ Aportación</button>');
    h += periodBar();
    if (noLand.length) h += '<div class="notice warning">⚠️ ' + noLand.length + ' aportaciones (' + money(noLand.reduce(function (s, c) { return s + (Number(c.amount) || 0); }, 0)) + ') no están vinculadas a ningún terreno y cuentan como <strong>fondo común</strong>. <a href="#integridad" data-section="integridad">Asignarlas ahora</a></div>';
    h += '<div class="kpi-grid">' + kpi('Aportado', money(tA), 'Dinero y bienes de los socios', '', '🏦') + kpi('Ventas', money(tV), '', 'pos', '💰') + kpi('Invertido', money(tI), 'Costos + gastos + activos', 'neg', '💸') + kpi('Saldo por usar', money(tS), 'Aportes + ventas − invertido', tS >= 0 ? 'pos' : 'neg', '🧮') + '</div>';
    h += card('Fondos por terreno / proyecto', table([{ label: 'Terreno / proyecto' }, { label: 'Aportes', num: 1 }, { label: 'Ventas', num: 1 }, { label: 'Costos producción', num: 1 }, { label: 'Gastos operativos', num: 1 }, { label: 'Activos fijos', num: 1 }, { label: 'Saldo', num: 1 }],
      funds.map(function (f) { return ['<strong>' + esc(f.name) + '</strong>', money(f.aportes), money(f.ventas), money(f.costos), money(f.gastos), money(f.activos), '<span class="' + (f.saldo >= 0 ? 'pos-text' : 'neg-text') + '">' + money(f.saldo) + '</span>']; }),
      ['Total', money(tA), money(tV), money(funds.reduce(function (s, f) { return s + f.costos; }, 0)), money(funds.reduce(function (s, f) { return s + f.gastos; }, 0)), money(funds.reduce(function (s, f) { return s + f.activos; }, 0)), money(tS)]));
    // Matriz socio × terreno
    var pids = {}; funds.forEach(function (f) { Object.keys(f.byPartner).forEach(function (p) { pids[p] = 1; }); });
    var pl = Object.keys(pids);
    if (pl.length) {
      var heads = [{ label: 'Socio' }].concat(funds.filter(function (f) { return f.aportes; }).map(function (f) { return { label: esc(f.name), num: 1 }; })).concat([{ label: 'Total', num: 1 }]);
      var fl = funds.filter(function (f) { return f.aportes; });
      h += card('Aportes por socio y terreno', table(heads, pl.map(function (p) {
        var tot = 0; var row = [esc(p ? L.nameOf('partners', p) : 'Sin socio')];
        fl.forEach(function (f) { var v = f.byPartner[p] || 0; tot += v; row.push(v ? money(v) : '—'); });
        row.push('<strong>' + money(tot) + '</strong>'); return row;
      })));
    }
    var dest = {}; funds.forEach(function (f) { Object.keys(f.byDestination).forEach(function (d) { dest[d] = (dest[d] || 0) + f.byDestination[d]; }); });
    h += '<div class="grid-2">' + card('Destino declarado de los aportes', hbars(Object.keys(dest).map(function (d, i) { return { label: DEST_LABEL[d] || d, value: L.round2(dest[d]), color: PALETTE[i % PALETTE.length] }; }).sort(function (a, b) { return b.value - a.value; }))) +
      card('Uso real del dinero por terreno', hbars(funds.filter(function (f) { return f.invertido; }).map(function (f) { return { label: f.name, value: f.invertido }; }).sort(function (a, b) { return b.value - a.value; }))) + '</div>';
    return h;
  });

  // ================================================================
  // ACTIVOS FIJOS Y DEPRECIACIÓN
  // ================================================================
  var ASSET_CAT = { MAQUINARIA: 'Maquinaria', RIEGO: 'Riego', HERRAMIENTAS: 'Herramientas', VEHICULO: 'Vehículo', CONSTRUCCION: 'Construcción', TERRENO: 'Terreno propio', OTRO: 'Otro' };
  App.registerView('conta-activos', function () {
    var o = opts(), cut = o.to || window.todayISO();
    var assets = L.records('fixedAssets').filter(function (a) { return String(a.acquisitionDate || '') <= cut; });
    var tc = 0, td = 0, tm = 0, byCat = {};
    var rows = assets.map(function (a) {
      var sch = L.assetSchedule(a, cut), cost = Number(a.cost) || 0, disposed = (a.status === 'VENDIDO' || a.status === 'BAJA') && a.disposalDate && a.disposalDate <= cut;
      var book = disposed ? 0 : L.round2(cost - sch.total);
      if (!disposed) { tc += cost; td += sch.total; tm += sch.monthly; byCat[a.category || 'OTRO'] = (byCat[a.category || 'OTRO'] || 0) + book; }
      var pctDep = cost ? sch.total / (cost - (Number(a.residualValue) || 0) || 1) * 100 : 0;
      return { a: a, sch: sch, cost: cost, book: book, disposed: disposed, pct: Math.min(100, pctDep) };
    });
    CSV['activos_fijos'] = function () { return rows.map(function (r) { return { Activo: r.a.name, Tipo: ASSET_CAT[r.a.category] || r.a.category, Terreno: r.a.landId ? L.nameOf('lands', r.a.landId) : '', Adquisicion: r.a.acquisitionDate, Costo: dec(r.cost), 'Vida util anos': r.sch.life, 'Depreciacion mensual': dec(r.sch.monthly), 'Depreciacion acumulada': dec(r.sch.total), 'Valor en libros': dec(r.book), Estado: r.a.status || 'EN_USO' }; }); };
    var h = header('📉', 'Activos fijos y depreciación', 'Valores al ' + window.formatDate(cut) + ' · método lineal mensual', exportBtn('activos_fijos') + '<button class="btn btn-primary btn-sm" data-action="new" data-entity="fixedAssets">＋ Activo fijo</button>');
    h += periodBar({ onlyTo: true });
    h += '<div class="kpi-grid">' + kpi('Costo de activos en uso', money(tc), assets.length + ' activos registrados', '', '🏗️') + kpi('Depreciación acumulada', money(td), '', 'neg', '📉') + kpi('Valor en libros', money(tc - td), '', 'pos', '📘') + kpi('Depreciación mensual', money(tm), money(tm * 12) + ' al año', '', '🗓️') + '</div>';
    if (!assets.length) return h + App.emptyState('🏗️', 'Aún no hay activos fijos', 'Registra maquinaria, bombas, sistemas de riego, vehículos, bodegas o terrenos propios. La depreciación se calcula sola cada mes.', '<div class="empty-action"><button class="btn btn-primary btn-sm" data-action="new" data-entity="fixedAssets">＋ Registrar activo</button></div>');
    h += '<div class="grid-2-1">' + card('Detalle', table([{ label: 'Activo' }, { label: 'Terreno' }, { label: 'Costo', num: 1 }, { label: 'Dep. mensual', num: 1 }, { label: 'Dep. acumulada', num: 1 }, { label: 'Valor en libros', num: 1 }, { label: 'Vida usada' }, { label: '' }],
      rows.map(function (r) { return ['<strong>' + esc(r.a.name || '') + '</strong><br><small class="muted">' + esc(ASSET_CAT[r.a.category] || r.a.category || '') + ' · ' + window.formatDate(r.a.acquisitionDate) + (r.disposed ? ' · <span class="tag muted">' + (r.a.status === 'VENDIDO' ? 'vendido' : 'de baja') + '</span>' : '') + '</small>', r.a.landId ? esc(L.nameOf('lands', r.a.landId)) : '<span class="muted">Administración</span>', money(r.cost), money(r.sch.monthly), money(r.sch.total), '<strong>' + money(r.book) + '</strong>', r.sch.life ? '<div class="progress mini"><div class="progress-fill" style="width:' + r.pct.toFixed(0) + '%"></div></div><small class="muted">' + r.pct.toFixed(0) + ' % de ' + r.sch.life + ' años</small>' : '<small class="muted">No se deprecia</small>', '<button class="btn-icon" data-action="edit" data-entity="fixedAssets" data-id="' + esc(r.a.id) + '">✏️</button>']; }),
      ['Total en uso', '', money(tc), money(tm), money(td), money(tc - td), '', ''])) +
      card('Valor en libros por tipo', hbars(Object.keys(byCat).map(function (k, i) { return { label: ASSET_CAT[k] || k, value: L.round2(byCat[k]), color: PALETTE[i % PALETTE.length] }; }))) + '</div>';
    h += '<p class="hint">Cada mes se genera un asiento de depreciación: si el activo está asignado a un terreno, va a costo de producción (5.1.11) de ese terreno; si no, a gasto operativo (6.1.07). Al vender o dar de baja se registra la ganancia o pérdida.</p>';
    return h;
  });
})();
