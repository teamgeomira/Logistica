// ================================================================
// MALANGA – MOTOR CONTABLE v3
// Genera la contabilidad por partida doble a partir de los registros
// operativos (ventas, gastos, jornales, semillas, abonos, labores,
// incidencias, aportaciones) + asientos manuales. No modifica datos:
// todo se calcula en memoria a partir de lo que ya existe en Firebase.
// ================================================================
(function () {
  'use strict';

  // ---------------------------------------------------------------
  // PLAN DE CUENTAS
  // type: activo | pasivo | patrimonio | ingreso | costo | gasto
  // nature: D (saldo deudor) | C (saldo acreedor)
  // ---------------------------------------------------------------
  var ACCOUNTS = [
    { code: '1.1.01', name: 'Caja (efectivo)', type: 'activo', nature: 'D', group: 'Activo corriente' },
    { code: '1.1.02', name: 'Bancos', type: 'activo', nature: 'D', group: 'Activo corriente' },
    { code: '1.1.03', name: 'Cuentas por cobrar – clientes', type: 'activo', nature: 'D', group: 'Activo corriente' },
    { code: '1.1.04', name: 'Anticipos y otros por cobrar', type: 'activo', nature: 'D', group: 'Activo corriente' },
    { code: '1.2.01', name: 'Maquinaria y equipos', type: 'activo', nature: 'D', group: 'Activo fijo' },
    { code: '1.2.02', name: 'Terrenos propios', type: 'activo', nature: 'D', group: 'Activo fijo' },
    { code: '1.2.03', name: 'Construcciones e instalaciones', type: 'activo', nature: 'D', group: 'Activo fijo' },
    { code: '1.2.04', name: 'Sistemas de riego', type: 'activo', nature: 'D', group: 'Activo fijo' },
    { code: '1.2.05', name: 'Vehículos', type: 'activo', nature: 'D', group: 'Activo fijo' },
    { code: '1.2.06', name: 'Herramientas y equipos menores', type: 'activo', nature: 'D', group: 'Activo fijo' },
    { code: '1.2.09', name: 'Otros activos fijos', type: 'activo', nature: 'D', group: 'Activo fijo' },
    { code: '1.2.99', name: '(−) Depreciación acumulada', type: 'activo', nature: 'C', group: 'Activo fijo' },
    { code: '2.1.01', name: 'Jornales por pagar', type: 'pasivo', nature: 'C', group: 'Pasivo corriente' },
    { code: '2.1.02', name: 'Proveedores por pagar', type: 'pasivo', nature: 'C', group: 'Pasivo corriente' },
    { code: '2.1.03', name: 'Préstamos', type: 'pasivo', nature: 'C', group: 'Pasivo corriente' },
    { code: '3.1.01', name: 'Capital aportado por socios', type: 'patrimonio', nature: 'C', group: 'Patrimonio' },
    { code: '3.1.02', name: 'Retiros / distribuciones a socios', type: 'patrimonio', nature: 'D', group: 'Patrimonio' },
    { code: '3.2.01', name: 'Resultados acumulados', type: 'patrimonio', nature: 'C', group: 'Patrimonio' },
    { code: '4.1.01', name: 'Ventas de malanga', type: 'ingreso', nature: 'C', group: 'Ingresos' },
    { code: '4.2.01', name: 'Otros ingresos', type: 'ingreso', nature: 'C', group: 'Ingresos' },
    { code: '4.2.02', name: 'Ganancia en venta de activos', type: 'ingreso', nature: 'C', group: 'Ingresos' },
    { code: '5.1.01', name: 'Semillas', type: 'costo', nature: 'D', group: 'Costo de producción' },
    { code: '5.1.02', name: 'Abonos y fertilizantes', type: 'costo', nature: 'D', group: 'Costo de producción' },
    { code: '5.1.03', name: 'Agroquímicos (herbicidas, insecticidas, fungicidas)', type: 'costo', nature: 'D', group: 'Costo de producción' },
    { code: '5.1.04', name: 'Mano de obra – jornales', type: 'costo', nature: 'D', group: 'Costo de producción' },
    { code: '5.1.05', name: 'Labores agrícolas', type: 'costo', nature: 'D', group: 'Costo de producción' },
    { code: '5.1.06', name: 'Alquiler de terreno', type: 'costo', nature: 'D', group: 'Costo de producción' },
    { code: '5.1.07', name: 'Riego', type: 'costo', nature: 'D', group: 'Costo de producción' },
    { code: '5.1.08', name: 'Combustible', type: 'costo', nature: 'D', group: 'Costo de producción' },
    { code: '5.1.09', name: 'Maquinaria (alquiler/uso)', type: 'costo', nature: 'D', group: 'Costo de producción' },
    { code: '5.1.10', name: 'Transporte y fletes', type: 'costo', nature: 'D', group: 'Costo de producción' },
    { code: '5.1.11', name: 'Depreciación de activos productivos', type: 'costo', nature: 'D', group: 'Costo de producción' },
    { code: '5.1.99', name: 'Otros costos de producción', type: 'costo', nature: 'D', group: 'Costo de producción' },
    { code: '6.1.01', name: 'Herramientas menores', type: 'gasto', nature: 'D', group: 'Gastos operativos' },
    { code: '6.1.02', name: 'Alimentación', type: 'gasto', nature: 'D', group: 'Gastos operativos' },
    { code: '6.1.03', name: 'Reparaciones y mantenimiento', type: 'gasto', nature: 'D', group: 'Gastos operativos' },
    { code: '6.1.04', name: 'Pérdidas e incidencias', type: 'gasto', nature: 'D', group: 'Gastos operativos' },
    { code: '6.1.05', name: 'Gastos administrativos', type: 'gasto', nature: 'D', group: 'Gastos operativos' },
    { code: '6.1.06', name: 'Gastos financieros', type: 'gasto', nature: 'D', group: 'Gastos operativos' },
    { code: '6.1.07', name: 'Depreciación (administración)', type: 'gasto', nature: 'D', group: 'Gastos operativos' },
    { code: '6.1.08', name: 'Pérdida en venta o baja de activos', type: 'gasto', nature: 'D', group: 'Gastos operativos' },
    { code: '6.1.09', name: 'Transporte y movilización', type: 'gasto', nature: 'D', group: 'Gastos operativos' },
    { code: '6.1.10', name: 'Combustible (administración)', type: 'gasto', nature: 'D', group: 'Gastos operativos' },
    { code: '6.1.99', name: 'Otros gastos', type: 'gasto', nature: 'D', group: 'Gastos operativos' }
  ];
  var ACC = {};
  ACCOUNTS.forEach(function (a) { ACC[a.code] = a; });

  var TYPE_LABEL = { activo: 'Activo', pasivo: 'Pasivo', patrimonio: 'Patrimonio', ingreso: 'Ingresos', costo: 'Costos de producción', gasto: 'Gastos operativos' };

  // Categoría de gasto → cuenta
  var EXPENSE_MAP = {
    TERRENO: '5.1.06', SEMILLA: '5.1.01', ABONO: '5.1.02', PRODUCTOS: '5.1.03', TRABAJADORES: '5.1.04',
    HERRAMIENTAS: '6.1.01', MAQUINARIA: '5.1.09', TRANSPORTE: '5.1.10', COMBUSTIBLE: '5.1.08', RIEGO: '5.1.07',
    ALIMENTACION: '6.1.02', REPARACION: '6.1.03', ADMINISTRACION: '6.1.05', FINANCIEROS: '6.1.06', OTROS: '6.1.99'
  };
  // Si el usuario clasifica el gasto al revés que su categoría
  var EXPENSE_AS_COST = { HERRAMIENTAS: '5.1.99', ALIMENTACION: '5.1.04', REPARACION: '5.1.09', ADMINISTRACION: '5.1.99', FINANCIEROS: '5.1.99', OTROS: '5.1.99' };
  var EXPENSE_AS_EXPENSE = { TRANSPORTE: '6.1.09', COMBUSTIBLE: '6.1.10', MAQUINARIA: '6.1.03', TERRENO: '6.1.99', SEMILLA: '6.1.99', ABONO: '6.1.99', PRODUCTOS: '6.1.99', TRABAJADORES: '6.1.05', RIEGO: '6.1.99' };
  function expenseAccount(g) {
    var cat = String(g.category || 'OTROS').toUpperCase(), acc = EXPENSE_MAP[cat] || '6.1.99';
    var t = String(g.costType || '').toUpperCase(), isCost = acc.charAt(0) === '5';
    if (t === 'COSTO' && !isCost) return EXPENSE_AS_COST[cat] || '5.1.99';
    if (t === 'GASTO' && isCost) return EXPENSE_AS_EXPENSE[cat] || '6.1.99';
    return acc;
  }
  function expenseClass(g) { return expenseAccount(g).charAt(0) === '5' ? 'COSTO' : 'GASTO'; }

  // Activos fijos
  var ASSET_ACC = { MAQUINARIA: '1.2.01', TERRENO: '1.2.02', CONSTRUCCION: '1.2.03', RIEGO: '1.2.04', VEHICULO: '1.2.05', HERRAMIENTAS: '1.2.06', OTRO: '1.2.09' };
  var ASSET_LIFE = { MAQUINARIA: 10, TERRENO: 0, CONSTRUCCION: 20, RIEGO: 10, VEHICULO: 5, HERRAMIENTAS: 3, OTRO: 5 };
  var SOURCE_ACC = { CAJA: '1.1.01', BANCO: '1.1.02', APORTE_SOCIO: '3.1.01', CREDITO: '2.1.02', PRESTAMO: '2.1.03', SALDO_INICIAL: '3.2.01' };
  function lastDay(y, m) { var d = new Date(Date.UTC(y, m + 1, 0)); return d.toISOString().slice(0, 10); }
  // Calendario de depreciación lineal mensual (desde el mes siguiente a la compra)
  function assetSchedule(a, until) {
    var cost = num(a.cost), resid = Math.min(num(a.residualValue), cost);
    var cat = String(a.category || 'OTRO').toUpperCase();
    var life = (a.usefulLifeYears !== undefined && a.usefulLifeYears !== '' && a.usefulLifeYears !== null) ? num(a.usefulLifeYears) : (ASSET_LIFE[cat] === undefined ? 5 : ASSET_LIFE[cat]);
    var start = toISO(a.acquisitionDate || a.date); if (!start || !cost || life <= 0 || cat === 'TERRENO') return { monthly: 0, rows: [], life: life, total: 0 };
    var months = Math.round(life * 12), monthly = (cost - resid) / months;
    var stop = until || window.todayISO && window.todayISO() || new Date().toISOString().slice(0, 10);
    var disposed = a.status === 'VENDIDO' || a.status === 'BAJA';
    if (disposed && a.disposalDate && toISO(a.disposalDate) < stop) stop = toISO(a.disposalDate);
    var y = Number(start.slice(0, 4)), m = Number(start.slice(5, 7)) - 1, rows = [], acc = 0;
    for (var i = 1; i <= months; i++) {
      var d = lastDay(y, m + i); if (d > stop) break;
      var v = i === months ? round2(cost - resid - acc) : round2(monthly); acc = round2(acc + v);
      rows.push({ date: d, amount: v, accumulated: acc });
    }
    return { monthly: round2(monthly), rows: rows, life: life, total: acc, months: months };
  }

  // Tipo de producto agrícola → cuenta
  var PRODUCT_MAP = { ABONO: '5.1.02', FERTILIZANTE: '5.1.02', HERBICIDA: '5.1.03', INSECTICIDA: '5.1.03', FUNGICIDA: '5.1.03', REMEDIO: '5.1.03', OTRO: '5.1.03' };

  // ---------------------------------------------------------------
  // UTILIDADES
  // ---------------------------------------------------------------
  function S() { return window.state || { data: {}, settings: {} }; }
  function settings() { var s = S(); return Object.assign({}, window.DEFAULT_SETTINGS || {}, s.data && s.data.appSettings || {}, s.settings || {}); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  function records(entity) {
    var d = (S().data || {})[entity] || {};
    return Object.keys(d).map(function (k) {
      var r = d[k];
      if (!r || typeof r !== 'object') return null;
      if (!r.id) r.id = k;
      return r;
    }).filter(function (r) { return r && !r.deleted; });
  }

  function toISO(v) {
    if (!v) return '';
    if (typeof v === 'number') { try { return new Date(v).toISOString().slice(0, 10); } catch (e) { return ''; } }
    return String(v).slice(0, 10);
  }
  function recDate(r) { return toISO(r.date) || toISO(r.createdAt); }
  function inRange(d, from, to) { if (!d) return !from && !to; if (from && d < from) return false; if (to && d > to) return false; return true; }

  function cashAccount(method) {
    var m = String(method || '').toUpperCase();
    return (m === 'TRANSFERENCIA' || m === 'TARJETA') ? '1.1.02' : '1.1.01';
  }

  // Conversión de unidades a kg
  function toKg(qty, unit) {
    var q = num(qty);
    var u = String(unit || 'kg').toLowerCase().trim();
    var kgPerSack = num(settings().kgPerSack) || 45.36;
    var f = {
      kg: 1, kilo: 1, kilos: 1, kilogramos: 1,
      libra: 0.45359237, libras: 0.45359237, lb: 0.45359237,
      quintal: 45.359237, quintales: 45.359237,
      arroba: 11.33980925, arrobas: 11.33980925,
      tonelada: 1000, toneladas: 1000, t: 1000,
      saco: kgPerSack, sacos: kgPerSack
    }[u];
    return f === undefined ? null : q * f;
  }

  function areaHa(land) {
    var a = num(land && land.area);
    var u = String(land && land.areaUnit || 'ha');
    if (u === 'm²' || u === 'm2') return a / 10000;
    if (u === 'acres') return a * 0.40468564;
    return a;
  }

  function saleTotal(s) { var t = num(s.total); if (!t) t = num(s.quantity) * num(s.price); return round2(t); }
  function salePaid(s) {
    var total = saleTotal(s);
    var st = String(s.paymentStatus || '').toUpperCase();
    if (st === 'COBRADO') return total;
    if (s.paidAmount !== undefined && s.paidAmount !== null && s.paidAmount !== '') return Math.min(total, num(s.paidAmount));
    return 0;
  }

  // Busca un registro enlazado por su clave o por sus alias (uid, userId, id).
  // La versión anterior guardaba en las aportaciones el uid del socio, no la clave.
  function findRef(entity, value) {
    if (!value) return null;
    var data = S().data || {}, d = data[entity] || {};
    if (d[value]) return { key: value, rec: d[value], src: entity };
    var keys = Object.keys(d);
    for (var i = 0; i < keys.length; i++) {
      var r = d[keys[i]];
      if (r && typeof r === 'object' && (r.uid === value || r.userId === value || r.id === value)) return { key: keys[i], rec: r, src: entity };
    }
    if (entity === 'partners') {
      var u = (data.users || {})[value];
      if (u) return { key: value, rec: u, src: 'users' };
      var uk = Object.keys(data.users || {});
      for (var j = 0; j < uk.length; j++) { var x = data.users[uk[j]]; if (x && x.uid === value) return { key: uk[j], rec: x, src: 'users' }; }
    }
    return null;
  }
  // Clave canónica de un socio: une el uid antiguo y la ficha de socio
  function partnerKey(value) {
    if (!value) return '';
    var f = findRef('partners', value);
    if (!f) return value;
    if (f.src === 'users') { // ¿existe ficha de socio vinculada a ese usuario?
      var g = records('partners').find(function (p) { return p.uid === f.key || p.userId === f.key || (f.rec.email && p.email && String(p.email).toLowerCase() === String(f.rec.email).toLowerCase()); });
      return g ? g.id : f.key;
    }
    return f.key;
  }
  function nameOf(entity, id) {
    if (!id) return '';
    var f = findRef(entity, id);
    return f ? (f.rec.name || f.rec.email || f.rec.title || f.rec.product || id) : id;
  }

  // ---------------------------------------------------------------
  // GENERACIÓN DEL LIBRO DIARIO
  // ---------------------------------------------------------------
  function line(account, debit, credit, extra) {
    var l = { account: account, debit: round2(debit || 0), credit: round2(credit || 0) };
    if (extra) Object.keys(extra).forEach(function (k) { l[k] = extra[k]; });
    return l;
  }

  function buildEntries(opts) {
    opts = opts || {};
    var cfg = settings();
    var includeActivities = cfg.includeActivityCosts !== false;
    var includeIncidents = cfg.includeIncidentCosts !== false;
    var out = [];

    function push(e) {
      e.date = e.date || '';
      if (!inRange(e.date, opts.from, opts.to)) return;
      if (opts.landId && e.landId !== opts.landId) return;
      e.lines = e.lines.filter(function (l) { return l.debit || l.credit; });
      if (!e.lines.length) return;
      out.push(e);
    }

    // Ventas
    records('sales').forEach(function (s) {
      var total = saleTotal(s); if (!total) return;
      var paid = salePaid(s), pending = round2(total - paid);
      push({ date: recDate(s), source: 'sales', sourceId: s.id, landId: s.landId || '', ref: 'VTA',
        description: 'Venta a ' + (s.customer || 'cliente') + (s.quantity ? ' · ' + s.quantity + ' ' + (s.unit || 'kg') : ''),
        lines: [line(cashAccount(s.paymentMethod), paid, 0), line('1.1.03', pending, 0), line('4.1.01', 0, total)] });
    });

    // Aportaciones de socios
    records('contributions').forEach(function (c) {
      var a = num(c.amount); if (!a) return;
      push({ date: recDate(c), source: 'contributions', sourceId: c.id, landId: c.landId || '', ref: 'APO', destination: c.destination || '',
        description: 'Aportación de ' + (c.partnerName || nameOf('partners', c.partnerId) || 'socio') + (c.concept ? ' – ' + c.concept : ''),
        lines: [line(cashAccount(c.paymentMethod), a, 0), line('3.1.01', 0, a, { partnerId: c.partnerId || '' })] });
    });

    // Gastos generales
    records('expenses').forEach(function (g) {
      var a = num(g.amount); if (!a) return;
      var acc = expenseAccount(g);
      var unpaid = String(g.paymentStatus || '').toUpperCase() === 'PENDIENTE';
      push({ date: recDate(g), source: 'expenses', sourceId: g.id, landId: g.landId || '', ref: 'GTO',
        description: (g.concept || 'Gasto') + (g.provider ? ' · ' + g.provider : ''),
        lines: [line(acc, a, 0), line(unpaid ? '2.1.02' : cashAccount(g.paymentMethod), 0, a)] });
    });

    // Semillas
    records('seeds').forEach(function (s) {
      var a = num(s.total) || num(s.quantity) * num(s.price); if (!a) return;
      push({ date: recDate(s), source: 'seeds', sourceId: s.id, landId: s.landId || '', ref: 'SEM',
        description: 'Semilla ' + (s.variety || '') + (s.quantity ? ' · ' + s.quantity + ' ' + (s.unit || '') : ''),
        lines: [line('5.1.01', a, 0), line(cashAccount(s.paymentMethod), 0, a)] });
    });

    // Abonos / productos
    records('agriculturalProducts').forEach(function (p) {
      var a = num(p.total) || num(p.quantity) * num(p.price); if (!a) return;
      var acc = PRODUCT_MAP[String(p.type || 'OTRO').toUpperCase()] || '5.1.03';
      push({ date: recDate(p), source: 'agriculturalProducts', sourceId: p.id, landId: p.landId || '', ref: 'PRD',
        description: (p.type ? p.type.charAt(0) + p.type.slice(1).toLowerCase() + ': ' : '') + (p.product || 'Producto'),
        lines: [line(acc, a, 0), line(cashAccount(p.paymentMethod), 0, a)] });
    });

    // Jornales
    records('workLogs').forEach(function (w) {
      var a = num(w.amount) || num(w.days) * num(w.rate); if (!a) return;
      push({ date: recDate(w), source: 'workLogs', sourceId: w.id, landId: w.landId || '', ref: 'JOR',
        description: 'Jornal ' + nameOf('workers', w.workerId) + (w.activity ? ' – ' + w.activity : ''),
        lines: [line('5.1.04', a, 0), line(w.paid ? '1.1.01' : '2.1.01', 0, a)] });
    });

    // Labores (coste directo)
    if (includeActivities) records('cropActivities').forEach(function (l) {
      var a = num(l.cost); if (!a) return;
      push({ date: recDate(l), source: 'cropActivities', sourceId: l.id, landId: l.landId || '', ref: 'LAB',
        description: 'Labor: ' + (l.activity || ''), lines: [line('5.1.05', a, 0), line('1.1.01', 0, a)] });
    });

    // Incidencias (coste)
    if (includeIncidents) records('incidents').forEach(function (i) {
      var a = num(i.cost); if (!a) return;
      push({ date: recDate(i), source: 'incidents', sourceId: i.id, landId: i.landId || '', ref: 'INC',
        description: 'Incidencia ' + (i.type || '') + ': ' + String(i.description || '').slice(0, 50),
        lines: [line('6.1.04', a, 0), line('1.1.01', 0, a)] });
    });

    // Activos fijos: compra, depreciación mensual y venta/baja
    records('fixedAssets').forEach(function (a) {
      var cost = num(a.cost); if (!cost) return;
      var cat = String(a.category || 'OTRO').toUpperCase(), accA = ASSET_ACC[cat] || '1.2.09';
      var src = String(a.source || 'CAJA').toUpperCase(), accS = SOURCE_ACC[src] || '1.1.01';
      var land = a.landId || '';
      push({ date: toISO(a.acquisitionDate) || recDate(a), source: 'fixedAssets', sourceId: a.id, landId: land, ref: 'ACT',
        description: 'Alta de activo: ' + (a.name || 'activo') + (src === 'APORTE_SOCIO' ? ' (aporte de ' + nameOf('partners', a.partnerId) + ')' : ''),
        lines: [line(accA, cost, 0), line(accS, 0, cost, src === 'APORTE_SOCIO' ? { partnerId: a.partnerId || '' } : null)] });
      var sch = assetSchedule(a, opts.to), depAcc = land ? '5.1.11' : '6.1.07';
      sch.rows.forEach(function (r) {
        push({ date: r.date, source: 'fixedAssets', sourceId: a.id, landId: land, ref: 'DEP', auto: true,
          description: 'Depreciación ' + r.date.slice(0, 7) + ': ' + (a.name || 'activo'), lines: [line(depAcc, r.amount, 0), line('1.2.99', 0, r.amount)] });
      });
      if ((a.status === 'VENDIDO' || a.status === 'BAJA') && a.disposalDate) {
        var full = assetSchedule(a, toISO(a.disposalDate)), dep = full.total, sale = a.status === 'VENDIDO' ? num(a.saleValue) : 0;
        var book = round2(cost - dep), diff = round2(sale - book);
        push({ date: toISO(a.disposalDate), source: 'fixedAssets', sourceId: a.id, landId: land, ref: 'BAJ',
          description: (a.status === 'VENDIDO' ? 'Venta' : 'Baja') + ' de activo: ' + (a.name || 'activo'),
          lines: [line('1.1.01', sale, 0), line('1.2.99', dep, 0), line('6.1.08', diff < 0 ? -diff : 0, 0), line(accA, 0, cost), line('4.2.02', 0, diff > 0 ? diff : 0)] });
      }
    });

    // Asientos manuales
    records('accountingEntries').forEach(function (m) {
      var ls = Array.isArray(m.lines) ? m.lines : Object.values(m.lines || {});
      push({ date: recDate(m), source: 'accountingEntries', sourceId: m.id, landId: m.landId || '', ref: 'MAN',
        description: m.description || 'Asiento manual', manual: true,
        lines: ls.map(function (l) { return line(l.account, num(l.debit), num(l.credit), l.partnerId ? { partnerId: l.partnerId } : null); }) });
    });

    out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ref < b.ref ? -1 : 1); });
    out.forEach(function (e, i) { e.number = i + 1; });
    return out;
  }

  // ---------------------------------------------------------------
  // SALDOS, ESTADOS FINANCIEROS
  // ---------------------------------------------------------------
  function balances(entries) {
    var b = {};
    ACCOUNTS.forEach(function (a) { b[a.code] = { account: a, debit: 0, credit: 0, balance: 0 }; });
    entries.forEach(function (e) {
      e.lines.forEach(function (l) {
        if (!b[l.account]) b[l.account] = { account: { code: l.account, name: 'Cuenta ' + l.account, type: guessType(l.account), nature: 'D', group: 'Otras' }, debit: 0, credit: 0, balance: 0 };
        b[l.account].debit += l.debit; b[l.account].credit += l.credit;
      });
    });
    Object.keys(b).forEach(function (k) {
      var x = b[k];
      x.debit = round2(x.debit); x.credit = round2(x.credit);
      x.balance = round2(x.account.nature === 'C' ? x.credit - x.debit : x.debit - x.credit);
    });
    return b;
  }
  function guessType(code) { var c = String(code).charAt(0); return { '1': 'activo', '2': 'pasivo', '3': 'patrimonio', '4': 'ingreso', '5': 'costo', '6': 'gasto' }[c] || 'gasto'; }

  // Saldo en el sentido normal del grupo (las cuentas correctoras, p. ej. retiros de socios, restan)
  var NORMAL = { activo: 'D', costo: 'D', gasto: 'D', pasivo: 'C', patrimonio: 'C', ingreso: 'C' };
  function signed(x) { return x.account.nature === NORMAL[x.account.type] ? x.balance : -x.balance; }
  function sumType(b, type) { return round2(Object.keys(b).reduce(function (s, k) { return s + (b[k].account.type === type ? signed(b[k]) : 0); }, 0)); }

  function incomeStatement(opts) {
    var b = balances(buildEntries(opts));
    var ingresos = sumType(b, 'ingreso'), costos = sumType(b, 'costo'), gastos = sumType(b, 'gasto');
    var bruto = round2(ingresos - costos), neto = round2(bruto - gastos);
    return { balances: b, ingresos: ingresos, costos: costos, gastos: gastos, margenBruto: bruto, resultado: neto,
      margenPct: ingresos ? neto / ingresos * 100 : 0 };
  }

  function balanceSheet(opts) {
    opts = opts || {};
    var b = balances(buildEntries({ to: opts.to }));
    var activo = sumType(b, 'activo'), pasivo = sumType(b, 'pasivo'), patrimonio = sumType(b, 'patrimonio');
    var resultado = round2(sumType(b, 'ingreso') - sumType(b, 'costo') - sumType(b, 'gasto'));
    return { balances: b, activo: activo, pasivo: pasivo, patrimonio: patrimonio, resultado: resultado,
      totalPP: round2(pasivo + patrimonio + resultado), cuadra: Math.abs(activo - (pasivo + patrimonio + resultado)) < 0.01 };
  }

  // Flujo de caja mensual (cuentas 1.1.01 + 1.1.02)
  function cashFlow(opts) {
    var entries = buildEntries(opts), months = {};
    entries.forEach(function (e) {
      var m = (e.date || '').slice(0, 7) || 'sin fecha';
      if (!months[m]) months[m] = { month: m, in: 0, out: 0, operativo: 0, inversion: 0, financiacion: 0 };
      var cash = 0;
      e.lines.forEach(function (l) { if (l.account === '1.1.01' || l.account === '1.1.02') cash += l.debit - l.credit; });
      if (!cash) return;
      if (cash > 0) months[m].in += cash; else months[m].out += -cash;
      if (e.source === 'fixedAssets' || e.lines.some(function (l) { return l.account.indexOf('1.2.') === 0; })) months[m].inversion += cash;
      else if (e.source === 'contributions' || e.lines.some(function (l) { return l.account.indexOf('3.') === 0 || l.account === '2.1.03'; })) months[m].financiacion += cash;
      else months[m].operativo += cash;
    });
    var list = Object.keys(months).sort().map(function (k) { return months[k]; });
    var acc = 0;
    list.forEach(function (m) { m.in = round2(m.in); m.out = round2(m.out); m.net = round2(m.in - m.out); acc += m.net; m.cumulative = round2(acc); });
    return list;
  }

  // Ingresos / costos por mes
  function monthlyPL(opts) {
    var entries = buildEntries(opts), months = {};
    entries.forEach(function (e) {
      var m = (e.date || '').slice(0, 7); if (!m) return;
      if (!months[m]) months[m] = { month: m, ingresos: 0, costos: 0 };
      e.lines.forEach(function (l) {
        var t = (ACC[l.account] || {}).type || guessType(l.account);
        if (t === 'ingreso') months[m].ingresos += l.credit - l.debit;
        if (t === 'costo' || t === 'gasto') months[m].costos += l.debit - l.credit;
      });
    });
    return Object.keys(months).sort().map(function (k) { var x = months[k]; x.ingresos = round2(x.ingresos); x.costos = round2(x.costos); x.resultado = round2(x.ingresos - x.costos); return x; });
  }

  // Libro mayor de una cuenta
  function ledgerFor(code, opts) {
    var acc = ACC[code] || { code: code, name: code, nature: 'D' };
    var entries = buildEntries(opts), rows = [], bal = 0;
    entries.forEach(function (e) {
      e.lines.forEach(function (l) {
        if (l.account !== code) return;
        bal += acc.nature === 'C' ? l.credit - l.debit : l.debit - l.credit;
        rows.push({ date: e.date, number: e.number, ref: e.ref, description: e.description, debit: l.debit, credit: l.credit, balance: round2(bal), source: e.source, sourceId: e.sourceId });
      });
    });
    return rows;
  }

  // ---------------------------------------------------------------
  // SOCIOS
  // ---------------------------------------------------------------
  function partnerAccounts(opts) {
    var partners = records('partners');
    var entries = buildEntries({ to: opts && opts.to });
    var map = {};
    partners.forEach(function (p) { map[p.id] = { id: p.id, name: p.name || p.email || 'Socio', status: p.status, initialBalance: num(p.initialBalance), aportes: 0, retiros: 0 }; });
    entries.forEach(function (e) {
      e.lines.forEach(function (l) {
        if (!l.partnerId) return;
        var pk = partnerKey(l.partnerId);
        if (!map[pk]) map[pk] = { id: pk, name: nameOf('partners', l.partnerId), initialBalance: 0, aportes: 0, retiros: 0 };
        if (l.account === '3.1.01') map[pk].aportes += l.credit - l.debit;
        if (l.account === '3.1.02') map[pk].retiros += l.debit - l.credit;
      });
    });
    var list = Object.keys(map).map(function (k) { return map[k]; });
    var totalAportes = list.reduce(function (s, p) { return s + p.aportes; }, 0);
    var bs = balanceSheet({ to: opts && opts.to });
    var equalShare = list.length ? 1 / list.length : 0;
    list.forEach(function (p) {
      p.aportes = round2(p.aportes); p.retiros = round2(p.retiros);
      p.participacion = totalAportes > 0 ? p.aportes / totalAportes : equalShare;
      p.resultadoAsignado = round2(bs.resultado * p.participacion);
      p.saldo = round2(p.aportes - p.retiros + p.resultadoAsignado);
    });
    list.sort(function (a, b) { return b.aportes - a.aportes; });
    return { list: list, totalAportes: round2(totalAportes), resultado: bs.resultado };
  }

  // ---------------------------------------------------------------
  // PRODUCCIÓN Y COSTOS
  // ---------------------------------------------------------------
  function production(opts) {
    opts = opts || {};
    var lands = records('lands');
    var harvests = records('harvests').filter(function (h) { return inRange(recDate(h), opts.from, opts.to); });
    var sales = records('sales').filter(function (s) { return inRange(recDate(s), opts.from, opts.to); });
    var entries = buildEntries({ from: opts.from, to: opts.to });

    function blank(id, name, land) { return { id: id, name: name, areaHa: land ? areaHa(land) : 0, status: land ? land.status : '', harvestKg: 0, soldKg: 0, salesTotal: 0, costs: 0, costByAccount: {}, harvests: 0, unconverted: 0 }; }
    var byLand = { '': blank('', 'Sin terreno asignado') };
    lands.forEach(function (l) { byLand[l.id] = blank(l.id, l.name || 'Terreno', l); });
    function bucket(id) { if (!byLand[id || '']) byLand[id] = blank(id, nameOf('lands', id)); return byLand[id || '']; }

    var totalHarvestKg = 0, unconverted = 0;
    harvests.forEach(function (h) {
      var kg = toKg(h.quantity, h.unit), b = bucket(h.landId);
      b.harvests++;
      if (kg === null) { b.unconverted += num(h.quantity); unconverted += num(h.quantity); return; }
      b.harvestKg += kg; totalHarvestKg += kg;
    });
    var soldKg = 0, salesTotal = 0;
    sales.forEach(function (s) {
      var kg = toKg(s.quantity, s.unit) || 0, b = bucket(s.landId);
      b.soldKg += kg; b.salesTotal += saleTotal(s); soldKg += kg; salesTotal += saleTotal(s);
    });
    var totalCosts = 0, costByAccount = {};
    entries.forEach(function (e) {
      e.lines.forEach(function (l) {
        var t = (ACC[l.account] || {}).type || guessType(l.account);
        if (t !== 'costo' && t !== 'gasto') return;
        var v = l.debit - l.credit, b = bucket(e.landId);
        b.costs += v; b.costByAccount[l.account] = (b.costByAccount[l.account] || 0) + v;
        totalCosts += v; costByAccount[l.account] = (costByAccount[l.account] || 0) + v;
      });
    });

    var avgPrice = soldKg > 0 ? salesTotal / soldKg : num(settings().referencePricePerKg);
    var list = Object.keys(byLand).map(function (k) {
      var b = byLand[k];
      b.harvestKg = round2(b.harvestKg); b.soldKg = round2(b.soldKg); b.costs = round2(b.costs); b.salesTotal = round2(b.salesTotal);
      b.costPerKg = b.harvestKg > 0 ? b.costs / b.harvestKg : 0;
      b.yieldKgHa = b.areaHa > 0 ? b.harvestKg / b.areaHa : 0;
      b.costPerHa = b.areaHa > 0 ? b.costs / b.areaHa : 0;
      b.margin = round2(b.salesTotal - b.costs);
      b.stockKg = round2(b.harvestKg - b.soldKg);
      b.breakEvenKg = avgPrice > 0 ? b.costs / avgPrice : 0;
      return b;
    }).filter(function (b) { return b.id || b.harvestKg || b.costs || b.salesTotal; });

    var totalArea = lands.reduce(function (s, l) { return s + (l.status === 'FINALIZADO' ? 0 : areaHa(l)); }, 0);
    return {
      lands: list, totalHarvestKg: round2(totalHarvestKg), soldKg: round2(soldKg), stockKg: round2(totalHarvestKg - soldKg),
      salesTotal: round2(salesTotal), totalCosts: round2(totalCosts), costByAccount: costByAccount,
      costPerKg: totalHarvestKg > 0 ? totalCosts / totalHarvestKg : 0, avgPrice: avgPrice,
      breakEvenKg: avgPrice > 0 ? totalCosts / avgPrice : 0,
      breakEvenPrice: totalHarvestKg > 0 ? totalCosts / totalHarvestKg : 0,
      totalAreaHa: totalArea, yieldKgHa: totalArea > 0 ? totalHarvestKg / totalArea : 0, unconverted: unconverted
    };
  }

  // Cuentas por cobrar (ventas no cobradas)
  function receivables() {
    return records('sales').map(function (s) {
      var t = saleTotal(s), p = salePaid(s);
      return { id: s.id, date: recDate(s), customer: s.customer || 'Cliente', total: t, paid: p, pending: round2(t - p), status: s.paymentStatus, days: s.date ? Math.floor((Date.now() - new Date(s.date).getTime()) / 86400000) : 0 };
    }).filter(function (r) { return r.pending > 0.004; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  }
  // Cuentas por pagar (jornales no pagados + gastos pendientes)
  function payables() {
    var out = [];
    records('workLogs').forEach(function (w) {
      if (w.paid) return; var a = num(w.amount) || num(w.days) * num(w.rate); if (!a) return;
      out.push({ entity: 'workLogs', id: w.id, date: recDate(w), who: nameOf('workers', w.workerId) || 'Trabajador', concept: w.activity || 'Jornal', amount: round2(a) });
    });
    records('expenses').forEach(function (g) {
      if (String(g.paymentStatus || '').toUpperCase() !== 'PENDIENTE') return;
      out.push({ entity: 'expenses', id: g.id, date: recDate(g), who: g.provider || 'Proveedor', concept: g.concept || 'Gasto', amount: round2(num(g.amount)) });
    });
    return out.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  }

  // ¿A dónde fue el dinero? Aportes recibidos vs. dinero invertido por terreno/proyecto
  function fundsByLand(opts) {
    opts = opts || {};
    var entries = buildEntries({ from: opts.from, to: opts.to }), map = {};
    function b(id) { id = id || ''; if (!map[id]) map[id] = { id: id, name: id ? nameOf('lands', id) : 'Fondo común (sin terreno)', aportes: 0, costos: 0, gastos: 0, activos: 0, ventas: 0, byPartner: {}, byDestination: {} }; return map[id]; }
    records('lands').forEach(function (l) { b(l.id); });
    entries.forEach(function (e) {
      var x = b(e.landId);
      e.lines.forEach(function (l) {
        var t = (ACC[l.account] || {}).type || guessType(l.account), v = l.debit - l.credit;
        if (e.source === 'contributions' && l.account === '3.1.01') { x.aportes += -v; var pk1 = partnerKey(l.partnerId); x.byPartner[pk1] = (x.byPartner[pk1] || 0) - v; var d = e.destination || 'CAPITAL_TRABAJO'; x.byDestination[d] = (x.byDestination[d] || 0) - v; }
        else if (e.source === 'fixedAssets' && l.account === '3.1.01') { x.aportes += -v; var pk2 = partnerKey(l.partnerId); x.byPartner[pk2] = (x.byPartner[pk2] || 0) - v; x.byDestination.ESPECIE = (x.byDestination.ESPECIE || 0) - v; }
        if (e.ref === 'DEP' || e.ref === 'BAJ') return; // la compra del activo ya cuenta como inversión
        if (t === 'costo') x.costos += v;
        if (t === 'gasto') x.gastos += v;
        if (l.account.indexOf('1.2.') === 0 && l.account !== '1.2.99' && e.ref === 'ACT') x.activos += v;
        if (l.account === '4.1.01') x.ventas += -v;
      });
    });
    return Object.keys(map).map(function (k) {
      var x = map[k];
      ['aportes', 'costos', 'gastos', 'activos', 'ventas'].forEach(function (f) { x[f] = round2(x[f]); });
      x.invertido = round2(x.costos + x.gastos + x.activos);
      x.saldo = round2(x.aportes + x.ventas - x.invertido);
      return x;
    }).filter(function (x) { return x.id || x.aportes || x.invertido || x.ventas; });
  }

  window.Ledger = {
    ACCOUNTS: ACCOUNTS, ACC: ACC, TYPE_LABEL: TYPE_LABEL, EXPENSE_MAP: EXPENSE_MAP,
    records: records, recDate: recDate, inRange: inRange, toKg: toKg, areaHa: areaHa, num: num, round2: round2,
    saleTotal: saleTotal, salePaid: salePaid, nameOf: nameOf, findRef: findRef, partnerKey: partnerKey, settings: settings,
    buildEntries: buildEntries, balances: balances, sumType: sumType, signed: signed, incomeStatement: incomeStatement,
    balanceSheet: balanceSheet, cashFlow: cashFlow, monthlyPL: monthlyPL, ledgerFor: ledgerFor,
    partnerAccounts: partnerAccounts, production: production, receivables: receivables, payables: payables,
    expenseAccount: expenseAccount, expenseClass: expenseClass, assetSchedule: assetSchedule, ASSET_ACC: ASSET_ACC, fundsByLand: fundsByLand
  };
})();
