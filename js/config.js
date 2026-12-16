// ================================================================
// MALANGA v3 – CONFIGURACIÓN Y DEFINICIÓN DE ENTIDADES
// Las rutas de Firebase y los nombres de campo son los mismos que en
// v2: los datos existentes se leen tal cual, nada se borra ni migra.
// ================================================================

window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyBI4O0d_Mec38FDiuhirujCnX99PFKiXW4",
  authDomain: "projekt-pc.firebaseapp.com",
  databaseURL: "https://projekt-pc-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "projekt-pc",
  storageBucket: "projekt-pc.appspot.com",
  messagingSenderId: "90098431634",
  appId: "1:90098431634:web:7cb61800d03533c2a6984b"
};

window.CLOUDINARY_CONFIG = {
  cloudName: "TU_CLOUD_NAME",
  uploadPreset: "logistica",
  folder: "malanga"
};

window.APP_CONFIG = {
  currency: "USD",
  currencySymbol: "$",
  defaultProjectId: "malanga-2026",
  appName: "Malanga - Gestión Agrícola",
  version: "3.1.0",
  superAdminEmail: "vinicio@geomira.se"
};

window.DEFAULT_SETTINGS = {
  currency: 'USD',
  currencySymbol: '$',
  companyName: 'Malanga Agrícola',
  companyEmail: 'info@malanga.com',
  companyPhone: '',
  taxRate: 0,
  defaultProject: 'malanga-2026',
  kgPerSack: 45.36,            // 1 saco = 100 lb por defecto
  referencePricePerKg: 0,      // precio de referencia si aún no hay ventas
  productionGoalKg: 0,         // meta de producción del ciclo
  includeActivityCosts: true,  // contabilizar el "coste total" de Labores
  includeIncidentCosts: true   // contabilizar el coste de Incidencias
};

var PAY_METHODS = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA', 'OTRO'];

// ----------------------------------------------------------------
// NAVEGACIÓN
// type: view (panel registrado) | list (entidad) | group (hijos)
// ----------------------------------------------------------------
window.NAV_SECTIONS = [
  { id: 'dashboard', label: 'Inicio', icon: '🏠', type: 'view', bottom: true },
  { id: 'ventas', label: 'Ventas', icon: '💰', type: 'group', bottom: true, children: [
    { id: 'panel-ventas', label: 'Panel de ventas', icon: '📈', type: 'view' },
    { id: 'sales', label: 'Registro de ventas', icon: '🧾', entity: 'sales' },
    { id: 'cxc', label: 'Cuentas por cobrar', icon: '💳', type: 'view' }
  ] },
  { id: 'gastos', label: 'Gastos', icon: '💸', type: 'group', bottom: true, children: [
    { id: 'panel-gastos', label: 'Costos vs. gastos', icon: '📉', type: 'view' },
    { id: 'expenses', label: 'Gastos generales', icon: '💸', entity: 'expenses' },
    { id: 'workLogs', label: 'Jornales', icon: '⏱️', entity: 'workLogs' },
    { id: 'seeds', label: 'Semillas', icon: '🌰', entity: 'seeds' },
    { id: 'agriculturalProducts', label: 'Abonos/Productos', icon: '🧪', entity: 'agriculturalProducts' },
    { id: 'cxp', label: 'Cuentas por pagar', icon: '📮', type: 'view' }
  ] },
  { id: 'produccion', label: 'Producción', icon: '🌾', type: 'group', bottom: true, children: [
    { id: 'panel-produccion', label: 'Costos y producción', icon: '🏭', type: 'view' },
    { id: 'harvests', label: 'Cosechas', icon: '🌾', entity: 'harvests' },
    { id: 'lands', label: 'Terrenos', icon: '🗺️', entity: 'lands' },
    { id: 'cropActivities', label: 'Labores', icon: '🚜', entity: 'cropActivities' },
    { id: 'incidents', label: 'Incidencias', icon: '⚠️', entity: 'incidents' },
    { id: 'workers', label: 'Trabajadores', icon: '👤', entity: 'workers' }
  ] },
  { id: 'contabilidad', label: 'Contabilidad', icon: '📒', type: 'group', bottom: true, children: [
    { id: 'conta-resumen', label: 'Resumen contable', icon: '📊', type: 'view' },
    { id: 'conta-resultados', label: 'Estado de resultados', icon: '📑', type: 'view' },
    { id: 'conta-balance', label: 'Balance general', icon: '⚖️', type: 'view' },
    { id: 'conta-flujo', label: 'Flujo de caja', icon: '🌊', type: 'view' },
    { id: 'conta-diario', label: 'Libro diario', icon: '📔', type: 'view' },
    { id: 'conta-mayor', label: 'Libro mayor', icon: '📚', type: 'view' },
    { id: 'conta-comprobacion', label: 'Balance de comprobación', icon: '✔️', type: 'view' },
    { id: 'accountingEntries', label: 'Asientos manuales', icon: '✍️', type: 'view' },
    { id: 'fixedAssets', label: 'Activos fijos', icon: '🏗️', entity: 'fixedAssets' },
    { id: 'conta-activos', label: 'Depreciación', icon: '📉', type: 'view' },
    { id: 'conta-plan', label: 'Plan de cuentas', icon: '🗂️', type: 'view' }
  ] },
  { id: 'socios', label: 'Socios', icon: '👥', type: 'group', children: [
    { id: 'conta-socios', label: 'Capital por socio', icon: '🤝', type: 'view' },
    { id: 'fondos', label: 'Destino de los aportes', icon: '🧭', type: 'view' },
    { id: 'partners', label: 'Socios', icon: '👥', entity: 'partners' },
    { id: 'contributions', label: 'Aportaciones', icon: '🏦', entity: 'contributions' }
  ] },
  { id: 'journal', label: 'Bitácora', icon: '📋', entity: 'journal' },
  { id: 'admin', label: 'Administración', icon: '⚙️', type: 'group', children: [
    { id: 'configuracion', label: 'Configuración', icon: '⚙️', type: 'view' },
    { id: 'integridad', label: 'Enlaces y datos', icon: '🔗', type: 'view' },
    { id: 'users', label: 'Usuarios', icon: '🔐', type: 'view' },
    { id: 'attachments', label: 'Archivos', icon: '📎', type: 'view' },
    { id: 'auditLogs', label: 'Auditoría', icon: '🧾', type: 'view' }
  ] }
];

// ----------------------------------------------------------------
// ENTIDADES
// ----------------------------------------------------------------
window.ENTITY_CONFIG = {};

window.ENTITY_CONFIG.partners = {
  label: 'Socios', singular: 'Socio', icon: '👥', dateField: 'joinDate',
  listFields: ['name', 'email', 'phone', 'status', 'joinDate'],
  fields: [
    { name: 'name', label: 'Nombre completo', type: 'text', required: true },
    { name: 'email', label: 'Correo electrónico', type: 'email', required: true },
    { name: 'phone', label: 'Teléfono', type: 'tel' },
    { name: 'documentType', label: 'Tipo de documento', type: 'select', options: ['CEDULA', 'PASAPORTE', 'RUC', 'NIT', 'OTRO'], defaultValue: 'CEDULA' },
    { name: 'documentNumber', label: 'Número de documento', type: 'text' },
    { name: 'address', label: 'Dirección', type: 'textarea' },
    { name: 'status', label: 'Estado', type: 'select', options: ['ACTIVO', 'INACTIVO', 'PENDIENTE'], defaultValue: 'ACTIVO' },
    { name: 'initialBalance', label: 'Saldo inicial (informativo)', type: 'number', step: '0.01', min: 0, defaultValue: 0, money: true },
    { name: 'joinDate', label: 'Fecha de ingreso', type: 'date', required: true },
    { name: 'notes', label: 'Notas', type: 'textarea' }
  ],
  fieldGroups: [
    { title: 'Información personal', fields: ['name', 'email', 'phone', 'documentType', 'documentNumber'] },
    { title: 'Dirección y estado', fields: ['address', 'status', 'joinDate', 'initialBalance'] },
    { title: 'Notas', fields: ['notes'] }
  ]
};

window.ENTITY_CONFIG.lands = {
  label: 'Terrenos', singular: 'Terreno', icon: '🗺️', dateField: 'rentalStart',
  listFields: ['name', 'location', 'area', 'areaUnit', 'status', 'rentalCost'],
  fields: [
    { name: 'name', label: 'Nombre del terreno', type: 'text', required: true },
    { name: 'location', label: 'Ubicación', type: 'text', required: true },
    { name: 'area', label: 'Área', type: 'number', step: '0.01', required: true, min: 0 },
    { name: 'areaUnit', label: 'Unidad de área', type: 'select', options: ['ha', 'm²', 'acres'], defaultValue: 'ha' },
    { name: 'owner', label: 'Propietario', type: 'text' },
    { name: 'rentalStart', label: 'Inicio de alquiler', type: 'date' },
    { name: 'rentalEnd', label: 'Fin de alquiler', type: 'date', noDefault: true },
    { name: 'rentalCost', label: 'Coste de alquiler (referencia)', type: 'number', step: '0.01', min: 0, money: true, hint: 'Para contabilizar el pago regístralo como gasto con categoría TERRENO.' },
    { name: 'status', label: 'Estado', type: 'select', options: ['PLANIFICADO', 'ACTIVO', 'FINALIZADO'], defaultValue: 'PLANIFICADO' },
    { name: 'notes', label: 'Notas', type: 'textarea' }
  ],
  fieldGroups: [
    { title: 'Datos básicos', fields: ['name', 'location', 'area', 'areaUnit'] },
    { title: 'Propiedad', fields: ['owner', 'rentalStart', 'rentalEnd', 'rentalCost'] },
    { title: 'Estado y notas', fields: ['status', 'notes'] }
  ]
};

window.ENTITY_CONFIG.expenses = {
  label: 'Gastos generales', singular: 'Gasto', icon: '💸', amountField: 'amount',
  listFields: ['date', 'costType', 'category', 'concept', 'landId', 'amount', 'paymentStatus'],
  filterField: 'costType',
  fields: [
    { name: 'date', label: 'Fecha del gasto', type: 'date', required: true },
    { name: 'costType', label: 'Clasificación', type: 'select', options: [{ value: 'COSTO', label: 'COSTO DE PRODUCCIÓN' }, { value: 'GASTO', label: 'GASTO OPERATIVO' }], hint: 'Costo: va directo al cultivo (insumos, alquiler, riego, mano de obra…). Gasto: administración, alimentación, reparaciones, bancos… Si lo dejas vacío se clasifica según la categoría.' },
    { name: 'category', label: 'Categoría', type: 'select', required: true, options: ['TERRENO', 'SEMILLA', 'ABONO', 'PRODUCTOS', 'TRABAJADORES', 'HERRAMIENTAS', 'MAQUINARIA', 'TRANSPORTE', 'COMBUSTIBLE', 'RIEGO', 'ALIMENTACION', 'REPARACION', 'ADMINISTRACION', 'FINANCIEROS', 'OTROS'] },
    { name: 'concept', label: 'Concepto', type: 'text', required: true },
    { name: 'provider', label: 'Proveedor', type: 'text', suggest: true },
    { name: 'amount', label: 'Importe', type: 'number', step: '0.01', required: true, min: 0, money: true, hint: 'Una compra de maquinaria o equipo que dura varios años regístrala en Activos fijos, no aquí.' },
    { name: 'paymentMethod', label: 'Método de pago', type: 'select', options: PAY_METHODS, defaultValue: 'EFECTIVO' },
    { name: 'paymentStatus', label: 'Estado de pago', type: 'select', options: ['PAGADO', 'PENDIENTE'], defaultValue: 'PAGADO' },
    { name: 'landId', label: 'Terreno', type: 'select', optionsFrom: 'lands' },
    { name: 'partnerId', label: 'Socio responsable', type: 'select', optionsFrom: 'partners' },
    { name: 'notes', label: 'Notas', type: 'textarea' }
  ],
  fieldGroups: [
    { title: 'Datos del gasto', fields: ['date', 'costType', 'category', 'concept', 'amount'] },
    { title: 'Pago y asignación', fields: ['provider', 'paymentMethod', 'paymentStatus', 'landId', 'partnerId'] },
    { title: 'Notas', fields: ['notes'] }
  ]
};

window.ENTITY_CONFIG.contributions = {
  label: 'Aportaciones', singular: 'Aportación', icon: '🏦', amountField: 'amount',
  listFields: ['date', 'partnerId', 'landId', 'destination', 'concept', 'amount'],
  fields: [
    { name: 'date', label: 'Fecha de aportación', type: 'date', required: true },
    { name: 'partnerId', label: 'Socio', type: 'select', optionsFrom: 'partners', required: true },
    { name: 'amount', label: 'Importe', type: 'number', step: '0.01', required: true, min: 0, money: true },
    { name: 'paymentMethod', label: 'Método de pago', type: 'select', options: PAY_METHODS, defaultValue: 'TRANSFERENCIA' },
    { name: 'landId', label: 'Terreno / proyecto destino', type: 'select', optionsFrom: 'lands', hint: 'Terreno o proyecto al que va el dinero. Déjalo vacío si es para el fondo común.' },
    { name: 'destination', label: 'Destino del dinero', type: 'select', defaultValue: 'CAPITAL_TRABAJO', options: [
      { value: 'CAPITAL_TRABAJO', label: 'Capital de trabajo (gastos del cultivo)' },
      { value: 'ALQUILER_TERRENO', label: 'Alquiler / compra de terreno' },
      { value: 'SIEMBRA_INSUMOS', label: 'Semillas e insumos' },
      { value: 'MANO_OBRA', label: 'Mano de obra' },
      { value: 'ACTIVO_FIJO', label: 'Compra de activo fijo (maquinaria, riego…)' },
      { value: 'DEUDAS', label: 'Pago de deudas' },
      { value: 'OTRO', label: 'Otro' }] },
    { name: 'concept', label: 'Concepto', type: 'text' },
    { name: 'notes', label: 'Notas', type: 'textarea' }
  ],
  fieldGroups: [
    { title: 'Datos de la aportación', fields: ['date', 'partnerId', 'amount', 'paymentMethod'] },
    { title: '¿A dónde va el dinero?', fields: ['landId', 'destination', 'concept'] },
    { title: 'Notas', fields: ['notes'] }
  ],
  formNote: 'Si el socio aporta un bien (tractor, bomba, terreno…) en lugar de dinero, regístralo en Activos fijos con origen "Aporte de socio en especie".'
};

window.ENTITY_CONFIG.workers = {
  label: 'Trabajadores', singular: 'Trabajador', icon: '👤',
  listFields: ['name', 'phone', 'type', 'rate', 'rateUnit'],
  fields: [
    { name: 'name', label: 'Nombre completo', type: 'text', required: true },
    { name: 'phone', label: 'Teléfono', type: 'tel' },
    { name: 'type', label: 'Tipo de trabajador', type: 'select', options: ['FIJO', 'TEMPORAL', 'CONTRATISTA'], defaultValue: 'TEMPORAL' },
    { name: 'rate', label: 'Tarifa', type: 'number', step: '0.01', min: 0, money: true },
    { name: 'rateUnit', label: 'Unidad de tarifa', type: 'select', options: ['día', 'hora', 'mes', 'tarea'], defaultValue: 'día' },
    { name: 'notes', label: 'Notas', type: 'textarea' }
  ],
  fieldGroups: [
    { title: 'Datos personales', fields: ['name', 'phone'] },
    { title: 'Información laboral', fields: ['type', 'rate', 'rateUnit'] },
    { title: 'Notas', fields: ['notes'] }
  ]
};

window.ENTITY_CONFIG.workLogs = {
  label: 'Jornales', singular: 'Jornal', icon: '⏱️', amountField: 'amount',
  listFields: ['date', 'workerId', 'landId', 'activity', 'days', 'amount', 'paid'],
  fields: [
    { name: 'date', label: 'Fecha', type: 'date', required: true },
    { name: 'workerId', label: 'Trabajador', type: 'select', optionsFrom: 'workers', required: true },
    { name: 'landId', label: 'Terreno', type: 'select', optionsFrom: 'lands' },
    { name: 'activity', label: 'Actividad realizada', type: 'text', required: true, suggest: true },
    { name: 'days', label: 'Días trabajados', type: 'number', step: '0.5', min: 0, required: true },
    { name: 'rate', label: 'Tarifa por día', type: 'number', step: '0.01', min: 0, required: true, money: true },
    { name: 'amount', label: 'Importe total', type: 'number', step: '0.01', required: true, min: 0, calculatedFrom: ['days', 'rate'], readOnly: true, money: true },
    { name: 'paid', label: 'Pagado', type: 'checkbox' }
  ],
  fieldGroups: [
    { title: 'Datos del jornal', fields: ['date', 'workerId', 'landId', 'activity'] },
    { title: 'Cálculo', fields: ['days', 'rate', 'amount'] },
    { title: 'Estado de pago', fields: ['paid'] }
  ]
};

window.ENTITY_CONFIG.seeds = {
  label: 'Semillas', singular: 'Semilla', icon: '🌰', amountField: 'total',
  listFields: ['date', 'variety', 'provider', 'quantity', 'unit', 'landId', 'total'],
  fields: [
    { name: 'date', label: 'Fecha', type: 'date', required: true },
    { name: 'provider', label: 'Proveedor', type: 'text', suggest: true },
    { name: 'variety', label: 'Variedad', type: 'text', required: true, suggest: true },
    { name: 'quantity', label: 'Cantidad', type: 'number', step: '0.01', required: true, min: 0 },
    { name: 'unit', label: 'Unidad de medida', type: 'select', options: ['kg', 'libras', 'sacos', 'quintales', 'toneladas', 'unidades'], defaultValue: 'kg' },
    { name: 'price', label: 'Precio unitario', type: 'number', step: '0.01', min: 0, money: true },
    { name: 'total', label: 'Total', type: 'number', step: '0.01', required: true, min: 0, calculatedFrom: ['quantity', 'price'], readOnly: true, money: true },
    { name: 'paymentMethod', label: 'Método de pago', type: 'select', options: PAY_METHODS, defaultValue: 'EFECTIVO' },
    { name: 'landId', label: 'Terreno', type: 'select', optionsFrom: 'lands' },
    { name: 'partnerId', label: 'Socio responsable', type: 'select', optionsFrom: 'partners' },
    { name: 'notes', label: 'Notas', type: 'textarea' }
  ],
  fieldGroups: [
    { title: 'Datos de la semilla', fields: ['date', 'provider', 'variety'] },
    { title: 'Cantidad y precio', fields: ['quantity', 'unit', 'price', 'total', 'paymentMethod'] },
    { title: 'Ubicación y responsable', fields: ['landId', 'partnerId'] },
    { title: 'Notas', fields: ['notes'] }
  ]
};

window.ENTITY_CONFIG.agriculturalProducts = {
  label: 'Abonos/Productos', singular: 'Producto', icon: '🧪', amountField: 'total',
  listFields: ['date', 'product', 'type', 'quantity', 'unit', 'landId', 'total'],
  fields: [
    { name: 'date', label: 'Fecha', type: 'date', required: true },
    { name: 'product', label: 'Nombre del producto', type: 'text', required: true, suggest: true },
    { name: 'type', label: 'Tipo de producto', type: 'select', options: ['ABONO', 'FERTILIZANTE', 'HERBICIDA', 'INSECTICIDA', 'FUNGICIDA', 'REMEDIO', 'OTRO'], required: true },
    { name: 'quantity', label: 'Cantidad', type: 'number', step: '0.01', required: true, min: 0 },
    { name: 'unit', label: 'Unidad de medida', type: 'select', options: ['kg', 'libras', 'quintal', 'litros', 'caneca', 'frasco', 'galón', 'bolsa', 'sobre', 'caja', 'unidad'], defaultValue: 'kg' },
    { name: 'price', label: 'Precio unitario', type: 'number', step: '0.01', min: 0, money: true },
    { name: 'total', label: 'Total', type: 'number', step: '0.01', required: true, min: 0, calculatedFrom: ['quantity', 'price'], readOnly: true, money: true },
    { name: 'paymentMethod', label: 'Método de pago', type: 'select', options: PAY_METHODS, defaultValue: 'EFECTIVO' },
    { name: 'provider', label: 'Proveedor', type: 'text', suggest: true },
    { name: 'landId', label: 'Terreno', type: 'select', optionsFrom: 'lands' },
    { name: 'partnerId', label: 'Socio responsable', type: 'select', optionsFrom: 'partners' },
    { name: 'applicationReason', label: 'Motivo de aplicación', type: 'text' },
    { name: 'dose', label: 'Dosis aplicada', type: 'text' },
    { name: 'notes', label: 'Notas', type: 'textarea' }
  ],
  fieldGroups: [
    { title: 'Datos del producto', fields: ['date', 'product', 'type'] },
    { title: 'Cantidad y precio', fields: ['quantity', 'unit', 'price', 'total', 'paymentMethod'] },
    { title: 'Aplicación', fields: ['provider', 'landId', 'partnerId', 'applicationReason', 'dose'] },
    { title: 'Notas', fields: ['notes'] }
  ]
};

window.ENTITY_CONFIG.cropActivities = {
  label: 'Labores', singular: 'Labor', icon: '🚜', amountField: 'cost',
  listFields: ['date', 'activity', 'landId', 'responsible', 'workersCount', 'cost'],
  fields: [
    { name: 'date', label: 'Fecha', type: 'date', required: true },
    { name: 'landId', label: 'Terreno', type: 'select', optionsFrom: 'lands', required: true },
    { name: 'activity', label: 'Tipo de labor', type: 'select', required: true, options: [
      'PREPARACIÓN DEL TERRENO', 'ROZA Y LIMPIEZA', 'ARADO', 'RASTRILLO', 'SURCADO', 'AHOYADO', 'SIEMBRA DE MALANGA',
      'RIEGO', 'FERTILIZACIÓN', 'APLICACIÓN DE ABONO', 'APLICACIÓN DE HERBICIDA', 'APLICACIÓN DE INSECTICIDA',
      'APLICACIÓN DE FUNGICIDA', 'CONTROL DE PLAGAS', 'CONTROL DE MALEZAS', 'DESHIERBE MANUAL', 'DESHIERBE QUÍMICO',
      'ACOLCHADO', 'TUTORADO', 'PODA', 'COSECHA DE MALANGA', 'CLASIFICACIÓN DE COSECHA', 'EMPAQUE', 'TRANSPORTE', 'OTRA LABOR'] },
    { name: 'activityDetail', label: 'Descripción detallada', type: 'textarea' },
    { name: 'responsible', label: 'Responsable', type: 'text', suggest: true },
    { name: 'workers', label: 'Trabajadores (nombres)', type: 'text' },
    { name: 'workersCount', label: 'Número de trabajadores', type: 'number', step: '1', min: 0 },
    { name: 'duration', label: 'Duración (horas)', type: 'number', step: '0.5', min: 0 },
    { name: 'materials', label: 'Materiales utilizados', type: 'textarea' },
    { name: 'cost', label: 'Coste total', type: 'number', step: '0.01', min: 0, money: true, hint: 'No repitas aquí jornales o productos ya registrados en sus módulos, para no contar dos veces el mismo coste.' },
    { name: 'notes', label: 'Notas', type: 'textarea' }
  ],
  fieldGroups: [
    { title: 'Datos de la labor', fields: ['date', 'landId', 'activity', 'activityDetail'] },
    { title: 'Recursos humanos', fields: ['responsible', 'workers', 'workersCount', 'duration'] },
    { title: 'Materiales y coste', fields: ['materials', 'cost'] },
    { title: 'Notas', fields: ['notes'] }
  ]
};

window.ENTITY_CONFIG.incidents = {
  label: 'Incidencias', singular: 'Incidencia', icon: '⚠️', amountField: 'cost',
  listFields: ['date', 'landId', 'type', 'severity', 'description', 'status', 'cost'],
  fields: [
    { name: 'date', label: 'Fecha', type: 'date', required: true },
    { name: 'landId', label: 'Terreno', type: 'select', optionsFrom: 'lands' },
    { name: 'type', label: 'Tipo de incidencia', type: 'select', options: ['PLAGA', 'ENFERMEDAD', 'CLIMA', 'RIEGO', 'MAQUINARIA', 'ROBO', 'OTRO'] },
    { name: 'severity', label: 'Severidad', type: 'select', options: ['BAJA', 'MEDIA', 'ALTA'] },
    { name: 'description', label: 'Descripción', type: 'textarea', required: true },
    { name: 'action', label: 'Acción tomada', type: 'textarea' },
    { name: 'cost', label: 'Coste', type: 'number', step: '0.01', min: 0, money: true },
    { name: 'responsible', label: 'Responsable', type: 'text' },
    { name: 'status', label: 'Estado', type: 'select', options: [{ value: 'OPEN', label: 'ABIERTA' }, { value: 'IN_PROGRESS', label: 'EN CURSO' }, { value: 'RESOLVED', label: 'RESUELTA' }], defaultValue: 'OPEN' },
    { name: 'notes', label: 'Notas', type: 'textarea' }
  ],
  fieldGroups: [
    { title: 'Datos de la incidencia', fields: ['date', 'landId', 'type', 'severity'] },
    { title: 'Descripción y acción', fields: ['description', 'action'] },
    { title: 'Gestión', fields: ['cost', 'responsible', 'status'] },
    { title: 'Notas', fields: ['notes'] }
  ]
};

window.ENTITY_CONFIG.harvests = {
  label: 'Cosechas', singular: 'Cosecha', icon: '🌾',
  listFields: ['date', 'landId', 'quantity', 'unit', 'quality', 'destination'],
  fields: [
    { name: 'date', label: 'Fecha de cosecha', type: 'date', required: true },
    { name: 'landId', label: 'Terreno', type: 'select', optionsFrom: 'lands', required: true },
    { name: 'quantity', label: 'Cantidad cosechada', type: 'number', step: '0.01', required: true, min: 0 },
    { name: 'unit', label: 'Unidad de medida', type: 'select', options: ['kg', 'libras', 'quintales', 'sacos', 'toneladas', 'arrobas', 'unidades'], defaultValue: 'kg' },
    { name: 'quality', label: 'Calidad', type: 'select', options: ['ALTA', 'MEDIA', 'BAJA'], required: true },
    { name: 'destination', label: 'Destino', type: 'text', suggest: true },
    { name: 'estimatedValue', label: 'Valor estimado', type: 'number', step: '0.01', min: 0, money: true, hint: 'Solo informativo: el ingreso contable nace en Ventas.' },
    { name: 'notes', label: 'Notas', type: 'textarea' }
  ],
  fieldGroups: [
    { title: 'Datos de la cosecha', fields: ['date', 'landId', 'quantity', 'unit'] },
    { title: 'Calidad y destino', fields: ['quality', 'destination', 'estimatedValue'] },
    { title: 'Notas', fields: ['notes'] }
  ]
};

window.ENTITY_CONFIG.sales = {
  label: 'Ventas', singular: 'Venta', icon: '💰', amountField: 'total',
  listFields: ['date', 'customer', 'quantity', 'unit', 'price', 'total', 'paymentStatus'],
  fields: [
    { name: 'date', label: 'Fecha de venta', type: 'date', required: true },
    { name: 'customer', label: 'Cliente', type: 'text', required: true, suggest: true },
    { name: 'quantity', label: 'Cantidad', type: 'number', step: '0.01', required: true, min: 0 },
    { name: 'unit', label: 'Unidad de medida', type: 'select', options: ['kg', 'libras', 'quintales', 'sacos', 'toneladas', 'arrobas'], defaultValue: 'kg' },
    { name: 'price', label: 'Precio por unidad', type: 'number', step: '0.01', min: 0, money: true },
    { name: 'total', label: 'Total', type: 'number', step: '0.01', required: true, min: 0, calculatedFrom: ['quantity', 'price'], readOnly: true, money: true },
    { name: 'paymentMethod', label: 'Método de pago', type: 'select', options: PAY_METHODS, defaultValue: 'EFECTIVO' },
    { name: 'paymentStatus', label: 'Estado de pago', type: 'select', options: ['COBRADO', 'PENDIENTE', 'PARCIAL'], defaultValue: 'PENDIENTE' },
    { name: 'paidAmount', label: 'Importe cobrado (si es parcial)', type: 'number', step: '0.01', min: 0, money: true },
    { name: 'invoiceNumber', label: 'N.º de factura / guía', type: 'text' },
    { name: 'landId', label: 'Terreno de origen', type: 'select', optionsFrom: 'lands' },
    { name: 'partnerId', label: 'Socio responsable', type: 'select', optionsFrom: 'partners' },
    { name: 'notes', label: 'Notas', type: 'textarea' }
  ],
  fieldGroups: [
    { title: 'Datos de la venta', fields: ['date', 'customer', 'quantity', 'unit', 'price', 'total'] },
    { title: 'Cobro', fields: ['paymentMethod', 'paymentStatus', 'paidAmount', 'invoiceNumber'] },
    { title: 'Origen y responsable', fields: ['landId', 'partnerId'] },
    { title: 'Notas', fields: ['notes'] }
  ]
};

window.ENTITY_CONFIG.fixedAssets = {
  label: 'Activos fijos', singular: 'Activo fijo', icon: '🏗️', amountField: 'cost', dateField: 'acquisitionDate',
  listFields: ['acquisitionDate', 'name', 'category', 'landId', 'source', 'cost', 'status'],
  fields: [
    { name: 'name', label: 'Nombre del activo', type: 'text', required: true, suggest: true },
    { name: 'category', label: 'Tipo de activo', type: 'select', required: true, options: [
      { value: 'MAQUINARIA', label: 'Maquinaria y equipos' }, { value: 'RIEGO', label: 'Sistema de riego / bombas' },
      { value: 'HERRAMIENTAS', label: 'Herramientas y equipos menores' }, { value: 'VEHICULO', label: 'Vehículo' },
      { value: 'CONSTRUCCION', label: 'Construcciones e instalaciones' }, { value: 'TERRENO', label: 'Terreno propio' }, { value: 'OTRO', label: 'Otro activo fijo' }] },
    { name: 'acquisitionDate', label: 'Fecha de adquisición', type: 'date', required: true },
    { name: 'cost', label: 'Costo de adquisición', type: 'number', step: '0.01', min: 0, required: true, money: true },
    { name: 'source', label: 'Origen / forma de pago', type: 'select', required: true, defaultValue: 'CAJA', options: [
      { value: 'CAJA', label: 'Pagado en efectivo (caja)' }, { value: 'BANCO', label: 'Pagado por banco / transferencia' },
      { value: 'APORTE_SOCIO', label: 'Aporte de socio en especie' }, { value: 'CREDITO', label: 'A crédito con el proveedor' },
      { value: 'PRESTAMO', label: 'Financiado con préstamo' }, { value: 'SALDO_INICIAL', label: 'Ya existía (saldo inicial, sin pago)' }] },
    { name: 'partnerId', label: 'Socio que lo aporta', type: 'select', optionsFrom: 'partners', hint: 'Solo si el origen es "Aporte de socio en especie".' },
    { name: 'landId', label: 'Terreno / proyecto donde se usa', type: 'select', optionsFrom: 'lands', hint: 'Con terreno, la depreciación cuenta como costo de producción de ese terreno.' },
    { name: 'provider', label: 'Proveedor', type: 'text', suggest: true },
    { name: 'usefulLifeYears', label: 'Vida útil (años)', type: 'number', step: '0.5', min: 0, allowEmpty: true, hint: 'Vacío = valor típico del tipo (maquinaria 10, riego 10, herramientas 3, vehículo 5, construcción 20). Terreno no se deprecia.' },
    { name: 'residualValue', label: 'Valor residual', type: 'number', step: '0.01', min: 0, money: true },
    { name: 'status', label: 'Estado', type: 'select', defaultValue: 'EN_USO', options: [{ value: 'EN_USO', label: 'EN USO' }, { value: 'VENDIDO', label: 'VENDIDO' }, { value: 'BAJA', label: 'DADO DE BAJA' }] },
    { name: 'disposalDate', label: 'Fecha de venta / baja', type: 'date', noDefault: true },
    { name: 'saleValue', label: 'Valor de venta', type: 'number', step: '0.01', min: 0, money: true },
    { name: 'serial', label: 'N.º de serie / placa', type: 'text' },
    { name: 'notes', label: 'Notas', type: 'textarea' }
  ],
  fieldGroups: [
    { title: 'Activo', fields: ['name', 'category', 'acquisitionDate', 'cost', 'serial'] },
    { title: 'Origen y ubicación', fields: ['source', 'partnerId', 'provider', 'landId'] },
    { title: 'Depreciación', fields: ['usefulLifeYears', 'residualValue'] },
    { title: 'Venta o baja', fields: ['status', 'disposalDate', 'saleValue'] },
    { title: 'Notas', fields: ['notes'] }
  ]
};

window.ENTITY_CONFIG.journal = {
  label: 'Bitácora', singular: 'Nota', icon: '📋',
  listFields: ['date', 'title', 'content'],
  fields: [
    { name: 'date', label: 'Fecha', type: 'date', required: true },
    { name: 'title', label: 'Título', type: 'text', required: true },
    { name: 'content', label: 'Contenido', type: 'textarea', required: true, rows: 5 },
    { name: 'notes', label: 'Notas adicionales', type: 'textarea' }
  ]
};

window.ENTITY_CONFIG.users = { label: 'Usuarios', singular: 'Usuario', icon: '🔐', listFields: [], fields: [] };
window.ENTITY_CONFIG.attachments = { label: 'Archivos', singular: 'Archivo', icon: '📎', listFields: [], fields: [] };
window.ENTITY_CONFIG.auditLogs = { label: 'Auditoría', singular: 'Registro', icon: '🧾', listFields: [], fields: [] };
window.ENTITY_CONFIG.accountingEntries = { label: 'Asientos manuales', singular: 'Asiento', icon: '✍️', listFields: [], fields: [] };
