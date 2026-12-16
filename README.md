# 🌱 Malanga – Gestión agrícola colaborativa (v3.1)

Aplicación web (PWA) para gestionar siembra, cultivo, cosecha, ventas, gastos, costos y contabilidad de un proyecto de malanga entre socios, con sincronización en tiempo real (Firebase).

## Módulos

| Módulo | Contenido |
|---|---|
| **Inicio** | KPIs (ventas, costos, resultado, caja, por cobrar/pagar, producción, costo por kg), ingresos vs. costos por mes, punto de equilibrio, composición del gasto, alertas |
| **Ventas** | Panel (cobrado/pendiente, precio medio por kg, ranking de clientes), registro de ventas con cobro parcial, cuentas por cobrar con antigüedad y botón *Registrar cobro* |
| **Gastos** | Panel unificado (gastos, jornales, semillas, abonos, labores, incidencias) por concepto, terreno, mes y proveedor; cuentas por pagar con *Marcar pagado* |
| **Producción** | Costos y producción: kg cosechados/vendidos/stock, rendimiento kg/ha, costo por kg y por ha, margen y punto de equilibrio **por terreno** (centros de costo), estructura del costo por kg |
| **Contabilidad** | Partida doble automática: estado de resultados, balance general, flujo de caja, libro diario, libro mayor, balance de comprobación, asientos manuales (con plantillas) y plan de cuentas |
| **Socios** | Capital por socio (aportes en dinero y en especie, retiros, % de participación, resultado asignado) y **destino de los aportes**: cuánto aportó cada socio a cada terreno/proyecto y en qué se usó |
| **Activos fijos** | Maquinaria, riego, vehículos, construcciones, terrenos propios; depreciación lineal mensual automática, venta o baja con ganancia/pérdida |
| **Enlaces y datos** | Detecta enlaces rotos (socio, terreno o trabajador inexistente o archivado) y los repara sin borrar registros; vincula aportes sin terreno; copia de seguridad JSON |
| **Reportes** | Reportes filtrables y exportables a CSV |

Todos los paneles tienen filtro de periodo (mes, trimestre, año, 12 meses o fechas libres) y exportación CSV.

## Cómo funciona la contabilidad

No hace falta registrar nada dos veces: cada registro operativo genera su asiento automáticamente (en memoria, sin modificar los datos):

- **Venta** → Debe Caja/Bancos (cobrado) + Cuentas por cobrar (pendiente) · Haber Ventas
- **Aportación** → Debe Caja/Bancos · Haber Capital del socio (las aportaciones son capital, **no ingresos**)
- **Gasto** → Debe cuenta según categoría · Haber Caja/Bancos o Proveedores por pagar
- **Semillas / abonos / agroquímicos** → Debe costo de producción · Haber Caja/Bancos
- **Jornal** → Debe Mano de obra · Haber Caja (pagado) o Jornales por pagar
- **Labor / incidencia con coste** → Debe Labores / Pérdidas · Haber Caja (se puede desactivar en Configuración)

Préstamos, retiros de socios, compras de equipos y ajustes se registran como **asientos manuales** (nodo `accountingEntries`).

Las cantidades se convierten a kg (libra, arroba, quintal, tonelada, saco configurable) para los indicadores de producción.

## Datos

Se conservan todas las rutas y campos de la v2 (`sales`, `expenses`, `harvests`, `workLogs`, …). Nuevos nodos/campos opcionales:

- `contributions.landId`, `contributions.destination` – a dónde va cada aporte
- `expenses.costType` – COSTO (producción) / GASTO (operativo); vacío = según la categoría
- `sales.paidAmount`, `sales.invoiceNumber` – cobros parciales
- `expenses.paymentStatus` – PAGADO / PENDIENTE (los registros antiguos cuentan como pagados)
- `seeds.paymentMethod`, `agriculturalProducts.paymentMethod`
- `appSettings.kgPerSack`, `referencePricePerKg`, `productionGoalKg`, `includeActivityCosts`, `includeIncidentCosts`

Eliminar un registro lo **archiva** (`deleted: true`); no se borra físicamente.

## Reglas de Firebase

La base de datos es compartida con otras apps, así que **las reglas no se modifican**. Los datos nuevos que no tienen nodo propio en las reglas se guardan dentro de `projects/malanga-app/` (escribible por administradores):

- `projects/malanga-app/partners` – fichas de socios
- `projects/malanga-app/fixedAssets` – activos fijos
- `projects/malanga-app/accountingEntries` – asientos manuales
- `projects/malanga-app/settings` – configuración (se lee también el antiguo `appSettings` si existe)

## Estructura

```
index.html            Interfaz
styles.css            Estilos
js/config.js          Firebase, navegación y definición de entidades
js/ledger.js          Motor contable y de costos
js/app.js             Núcleo: sesión, listas, formularios, administración
js/views.js           Paneles: inicio, ventas, gastos, producción, contabilidad, socios, activos
js/integrity.js       Reparación de enlaces rotos y copia de seguridad
js/report.js          Reportes
js/register.js        Registro de usuarios (rol SOCIO)
service-worker.js     Funcionamiento sin conexión
```

## Tecnologías

Firebase Authentication + Realtime Database (compat 10.x), Cloudinary (archivos), HTML/CSS/JavaScript sin dependencias adicionales (gráficos en SVG propio).
