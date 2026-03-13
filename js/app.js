/**
 * app.js — SPA de Finanzas Personales
 *
 * Arquitectura: JavaScript vanilla con ES modules, sin framework.
 * Routing: hash-based (#/, #/movimientos, #/bancos, #/categorias)
 * Estado: local por vista (cargado desde IndexedDB en cada render)
 *
 * Secciones:
 *   1. Importaciones y constantes
 *   2. Utilidades (formato, helpers)
 *   3. Toast notifications
 *   4. Modal genérico
 *   5. Router
 *   6. Vista: Dashboard (resumen)
 *   7. Vista: Movimientos
 *   8. Vista: Bancos
 *   9. Vista: Categorías
 *  10. Inicialización
 */

import Chart from 'chart.js/auto';
import { db, seedInitialData, exportData, importData } from './db.js';

// ── 1. CONSTANTES ─────────────────────────────────────────────────────────────

const TYPES = {
  ingreso:   { label: 'Ingreso',   color: '#10b981' },
  gasto:     { label: 'Gasto',     color: '#ef4444' },
  ahorro:    { label: 'Ahorro',    color: '#3b82f6' },
  inversion: { label: 'Inversión', color: '#8b5cf6' },
};

const PERIODICITIES = {
  unico:   'Único',
  diario:  'Diario',
  semanal: 'Semanal',
  mensual: 'Mensual',
  anual:   'Anual',
};

const MONTHS = [
  'Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre',
];

// Registro de instancias Chart.js activas (se destruyen al cambiar de vista)
let activeCharts = {};

// ── 2. UTILIDADES ─────────────────────────────────────────────────────────────

const fmt = {
  currency: (n) =>
    new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n ?? 0),
  date: (d) =>
    d ? new Intl.DateTimeFormat('es-ES').format(new Date(d)) : '—',
};

function destroyCharts() {
  Object.values(activeCharts).forEach((c) => c.destroy());
  activeCharts = {};
}

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── 3. TOAST NOTIFICATIONS ────────────────────────────────────────────────────

const toast = {
  show(msg, type = 'info') {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = msg;
    container.appendChild(el);
    // Fade in
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('show')));
    // Auto-remove
    setTimeout(() => {
      el.classList.remove('show');
      el.addEventListener('transitionend', () => el.remove(), { once: true });
    }, 3000);
  },
  success: (msg) => toast.show(msg, 'success'),
  error:   (msg) => toast.show(msg, 'error'),
  info:    (msg) => toast.show(msg, 'info'),
};

// ── 4. MODAL GENÉRICO ─────────────────────────────────────────────────────────

const modal = {
  open(title, bodyHTML) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = bodyHTML;
    document.getElementById('modalOverlay').classList.add('active');
  },
  close() {
    document.getElementById('modalOverlay').classList.remove('active');
    document.getElementById('modalBody').innerHTML = '';
  },
};

// ── 5. ROUTER ─────────────────────────────────────────────────────────────────

const routes = {
  '/':           renderDashboard,
  '/movimientos': renderTransactions,
  '/bancos':     renderBanks,
  '/categorias': renderCategories,
};

function getRoutePath() {
  // hash: "#/movimientos?foo=bar" → "/movimientos"
  const raw = window.location.hash.slice(1) || '/';
  return raw.split('?')[0];
}

function router() {
  destroyCharts();

  const path   = getRoutePath();
  const render = routes[path] || renderDashboard;

  // Resaltar enlace activo en el sidebar
  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.route === path);
  });

  render();
}

// ── 6. VISTA: DASHBOARD ───────────────────────────────────────────────────────

async function renderDashboard() {
  const app = document.getElementById('app');
  app.innerHTML = '<div class="loading">Cargando resumen…</div>';

  // Leer período seleccionado desde la URL (o mes/año actual por defecto)
  const now    = new Date();
  const params = new URLSearchParams(
    (window.location.hash.split('?')[1]) || ''
  );
  const selYear  = parseInt(params.get('year')  || now.getFullYear(), 10);
  const selMonth = parseInt(params.get('month') || now.getMonth() + 1, 10);

  const [allTx, banks, categories] = await Promise.all([
    db.transactions.toArray(),
    db.banks.toArray(),
    db.categories.toArray(),
  ]);

  const catsMap = Object.fromEntries(categories.map((c) => [c.id, c]));

  // Filtrar transacciones del mes seleccionado
  const monthTx = allTx.filter((tx) => {
    const d = new Date(tx.date);
    return d.getFullYear() === selYear && d.getMonth() + 1 === selMonth;
  });

  // KPIs del mes
  const totals = { ingreso: 0, gasto: 0, ahorro: 0, inversion: 0 };
  monthTx.forEach((tx) => {
    totals[tx.type] = (totals[tx.type] || 0) + (tx.amount || 0);
  });

  const balance = totals.ingreso - totals.gasto;

  // Gastos por categoría (para doughnut)
  const gastosByCat = {};
  monthTx
    .filter((tx) => tx.type === 'gasto')
    .forEach((tx) => {
      const name = catsMap[tx.categoryId]?.name || 'Sin categoría';
      gastosByCat[name] = (gastosByCat[name] || 0) + tx.amount;
    });

  // Ingresos y gastos mensuales del año completo (para barras)
  const yearMonthly = Array.from({ length: 12 }, (_, i) => {
    const m   = i + 1;
    const txs = allTx.filter((tx) => {
      const d = new Date(tx.date);
      return d.getFullYear() === selYear && d.getMonth() + 1 === m;
    });
    return {
      ingreso: txs.filter((t) => t.type === 'ingreso').reduce((s, t) => s + t.amount, 0),
      gasto:   txs.filter((t) => t.type === 'gasto').reduce((s, t) => s + t.amount, 0),
    };
  });

  // Últimas 5 transacciones del mes
  const recent = [...monthTx]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  // Opciones de año: anterior, actual, siguiente
  const yearOptions = [selYear - 1, selYear, selYear + 1]
    .map((y) => `<option value="${y}" ${y === selYear ? 'selected' : ''}>${y}</option>`)
    .join('');

  // ── Render HTML ─────────────────────────────────────────────────────────────
  app.innerHTML = `
    <div class="page-header">
      <h1>Resumen</h1>
      <div class="period-selector">
        <select id="monthSel" class="input input-sm">
          ${MONTHS.map((m, i) =>
            `<option value="${i + 1}" ${i + 1 === selMonth ? 'selected' : ''}>${m}</option>`
          ).join('')}
        </select>
        <select id="yearSel" class="input input-sm">${yearOptions}</select>
      </div>
    </div>

    <!-- KPI cards -->
    <div class="kpi-grid">
      <div class="kpi-card kpi-income">
        <div class="kpi-label">Ingresos</div>
        <div class="kpi-value">${fmt.currency(totals.ingreso)}</div>
      </div>
      <div class="kpi-card kpi-expense">
        <div class="kpi-label">Gastos</div>
        <div class="kpi-value">${fmt.currency(totals.gasto)}</div>
      </div>
      <div class="kpi-card ${balance >= 0 ? 'kpi-positive' : 'kpi-negative'}">
        <div class="kpi-label">Balance</div>
        <div class="kpi-value">${fmt.currency(balance)}</div>
      </div>
      <div class="kpi-card kpi-savings">
        <div class="kpi-label">Ahorro + Inversión</div>
        <div class="kpi-value">${fmt.currency(totals.ahorro + totals.inversion)}</div>
      </div>
    </div>

    <!-- Gráficas -->
    <div class="charts-grid">
      <div class="card chart-card">
        <h3>Ingresos vs Gastos — ${selYear}</h3>
        <canvas id="barChart"></canvas>
      </div>
      <div class="card chart-card">
        <h3>Gastos por Categoría — ${MONTHS[selMonth - 1]}</h3>
        ${Object.keys(gastosByCat).length > 0
          ? '<canvas id="doughnutChart"></canvas>'
          : '<p class="empty-msg">Sin gastos registrados este mes</p>'
        }
      </div>
    </div>

    <!-- Últimos movimientos -->
    <div class="card">
      <div class="card-header">
        <span>Últimos movimientos del mes</span>
        <a href="#/movimientos" class="btn btn-sm btn-primary">Ver todos</a>
      </div>
      ${recent.length === 0
        ? '<p class="empty-msg">Sin movimientos este mes. <a href="#/movimientos">Añadir uno</a>.</p>'
        : `<table class="table">
            <thead><tr>
              <th>Fecha</th><th>Tipo</th><th>Concepto</th><th>Importe</th>
            </tr></thead>
            <tbody>
              ${recent.map((tx) => `
                <tr>
                  <td>${fmt.date(tx.date)}</td>
                  <td><span class="badge" style="background:${TYPES[tx.type]?.color}">${TYPES[tx.type]?.label}</span></td>
                  <td>${escHtml(tx.concept)}</td>
                  <td class="${tx.type === 'ingreso' ? 'text-success' : 'text-danger'} fw-bold">
                    ${fmt.currency(tx.amount)}
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>`
      }
    </div>
  `;

  // Cambio de período → actualiza hash y recarga la vista
  const updatePeriod = () => {
    const m = document.getElementById('monthSel').value;
    const y = document.getElementById('yearSel').value;
    window.location.hash = `/?month=${m}&year=${y}`;
  };
  document.getElementById('monthSel').addEventListener('change', updatePeriod);
  document.getElementById('yearSel').addEventListener('change', updatePeriod);

  // ── Gráfica de barras ────────────────────────────────────────────────────────
  const barCtx = document.getElementById('barChart')?.getContext('2d');
  if (barCtx) {
    activeCharts.bar = new Chart(barCtx, {
      type: 'bar',
      data: {
        labels: MONTHS.map((m) => m.slice(0, 3)),
        datasets: [
          {
            label: 'Ingresos',
            data: yearMonthly.map((d) => d.ingreso),
            backgroundColor: '#10b98126',
            borderColor: '#10b981',
            borderWidth: 2,
            borderRadius: 4,
          },
          {
            label: 'Gastos',
            data: yearMonthly.map((d) => d.gasto),
            backgroundColor: '#ef444426',
            borderColor: '#ef4444',
            borderWidth: 2,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: 'top' },
          tooltip: { callbacks: { label: (ctx) => fmt.currency(ctx.raw) } },
        },
        scales: {
          y: { ticks: { callback: (v) => fmt.currency(v) } },
        },
      },
    });
  }

  // ── Gráfica doughnut de gastos por categoría ─────────────────────────────────
  const dCtx = document.getElementById('doughnutChart')?.getContext('2d');
  if (dCtx) {
    const palette = ['#ef4444','#f97316','#eab308','#22c55e','#06b6d4','#6366f1','#ec4899','#8b5cf6','#14b8a6'];
    activeCharts.doughnut = new Chart(dCtx, {
      type: 'doughnut',
      data: {
        labels: Object.keys(gastosByCat),
        datasets: [{
          data: Object.values(gastosByCat),
          backgroundColor: palette.slice(0, Object.keys(gastosByCat).length),
          borderWidth: 2,
        }],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: 'right' },
          tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${fmt.currency(ctx.raw)}` } },
        },
      },
    });
  }
}

// ── 7. VISTA: MOVIMIENTOS ─────────────────────────────────────────────────────

async function renderTransactions() {
  const app = document.getElementById('app');
  app.innerHTML = '<div class="loading">Cargando movimientos…</div>';

  const [transactions, banks, categories] = await Promise.all([
    db.transactions.orderBy('date').reverse().toArray(),
    db.banks.toArray(),
    db.categories.toArray(),
  ]);

  const banksMap = Object.fromEntries(banks.map((b) => [b.id, b]));
  const catsMap  = Object.fromEntries(categories.map((c) => [c.id, c]));

  // Estado de filtros (local, se pierde al cambiar de vista)
  const filters = { text: '', type: '', categoryId: '', bankId: '', periodicity: '' };
  let sortField = 'date';
  let sortDir   = -1; // -1 = descendente

  // ── Filtrado y ordenación ──────────────────────────────────────────────────
  function applyFilters(txs) {
    return txs
      .filter((tx) => {
        if (filters.type && tx.type !== filters.type) return false;
        if (filters.categoryId && tx.categoryId !== parseInt(filters.categoryId, 10)) return false;
        if (filters.bankId && tx.bankId !== parseInt(filters.bankId, 10)) return false;
        if (filters.periodicity && tx.periodicity !== filters.periodicity) return false;
        if (filters.text) {
          const q = filters.text.toLowerCase();
          if (!tx.concept?.toLowerCase().includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let va = a[sortField];
        let vb = b[sortField];
        if (sortField === 'date') { va = new Date(va); vb = new Date(vb); }
        if (sortField === 'amount') { va = Number(va); vb = Number(vb); }
        if (va < vb) return -sortDir;
        if (va > vb) return sortDir;
        return 0;
      });
  }

  function sortIndicator(field) {
    if (sortField !== field) return '';
    return sortDir > 0 ? ' ↑' : ' ↓';
  }

  // ── Renderiza solo la tabla (filtros ya pintados) ──────────────────────────
  function renderTable(txs) {
    document.getElementById('txCount').textContent =
      `${txs.length} movimiento${txs.length !== 1 ? 's' : ''}`;

    if (txs.length === 0) {
      document.getElementById('txTableWrapper').innerHTML =
        '<p class="empty-msg">No hay movimientos que coincidan con los filtros.</p>';
      return;
    }

    document.getElementById('txTableWrapper').innerHTML = `
      <table class="table" id="txTable">
        <thead><tr>
          <th class="sortable" data-field="date">Fecha${sortIndicator('date')}</th>
          <th>Tipo</th>
          <th>Categoría</th>
          <th class="sortable" data-field="concept">Concepto${sortIndicator('concept')}</th>
          <th class="sortable" data-field="amount">Importe${sortIndicator('amount')}</th>
          <th>Periodicidad</th>
          <th>Banco</th>
          <th>Acciones</th>
        </tr></thead>
        <tbody>
          ${txs.map((tx) => {
            const bank = tx.bankId ? banksMap[tx.bankId] : null;
            return `
              <tr>
                <td>${fmt.date(tx.date)}</td>
                <td><span class="badge" style="background:${TYPES[tx.type]?.color}">${TYPES[tx.type]?.label || tx.type}</span></td>
                <td>${escHtml(catsMap[tx.categoryId]?.name || '—')}</td>
                <td>${escHtml(tx.concept)}</td>
                <td class="${tx.type === 'ingreso' ? 'text-success' : 'text-danger'} fw-bold">
                  ${fmt.currency(tx.amount)}
                </td>
                <td><span class="tag">${PERIODICITIES[tx.periodicity] || tx.periodicity}</span></td>
                <td>
                  ${bank
                    ? `<span class="bank-dot" style="background:${bank.color}"></span> ${escHtml(bank.name)}`
                    : '—'}
                </td>
                <td class="actions">
                  <button class="btn btn-sm btn-secondary edit-tx" data-id="${tx.id}" title="Editar">✏️</button>
                  <button class="btn btn-sm btn-danger delete-tx" data-id="${tx.id}" title="Eliminar">🗑️</button>
                </td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>
    `;

    bindTableEvents();
  }

  function refresh() {
    renderTable(applyFilters(transactions));
  }

  // ── Layout principal de la vista ─────────────────────────────────────────
  app.innerHTML = `
    <div class="page-header">
      <h1>Movimientos</h1>
      <button class="btn btn-primary" id="addTxBtn">+ Añadir</button>
    </div>

    <!-- Barra de filtros -->
    <div class="card filters-card">
      <div class="filters-grid">
        <input type="search" id="filterText" placeholder="Buscar por concepto…" class="input" autocomplete="off">
        <select id="filterType" class="input">
          <option value="">Todos los tipos</option>
          ${Object.entries(TYPES).map(([k, v]) =>
            `<option value="${k}">${v.label}</option>`).join('')}
        </select>
        <select id="filterCat" class="input">
          <option value="">Todas las categorías</option>
          ${categories.map((c) =>
            `<option value="${c.id}">${escHtml(c.name)}</option>`).join('')}
        </select>
        <select id="filterBank" class="input">
          <option value="">Todos los bancos</option>
          ${banks.map((b) =>
            `<option value="${b.id}">${escHtml(b.name)}</option>`).join('')}
        </select>
        <select id="filterPeriodicity" class="input">
          <option value="">Todas las periodicidades</option>
          ${Object.entries(PERIODICITIES).map(([k, v]) =>
            `<option value="${k}">${v}</option>`).join('')}
        </select>
      </div>
    </div>

    <!-- Tabla -->
    <div class="card">
      <div class="card-header">
        <span id="txCount"></span>
      </div>
      <div id="txTableWrapper"></div>
    </div>
  `;

  refresh();

  // ── Event listeners de filtros ────────────────────────────────────────────
  const filterMap = {
    filterText:        'text',
    filterType:        'type',
    filterCat:         'categoryId',
    filterBank:        'bankId',
    filterPeriodicity: 'periodicity',
  };

  Object.entries(filterMap).forEach(([id, key]) => {
    document.getElementById(id).addEventListener('input', (e) => {
      filters[key] = e.target.value;
      refresh();
    });
  });

  // Botón añadir
  document.getElementById('addTxBtn').addEventListener('click', () =>
    openTxModal(null, banks, categories, transactions, refresh)
  );

  // ── Acciones de la tabla (delegadas en el wrapper) ─────────────────────────
  function bindTableEvents() {
    // Ordenar columnas
    document.querySelectorAll('.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const field = th.dataset.field;
        if (sortField === field) sortDir *= -1;
        else { sortField = field; sortDir = -1; }
        refresh();
      });
    });

    // Editar
    document.querySelectorAll('.edit-tx').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const tx = await db.transactions.get(parseInt(btn.dataset.id, 10));
        openTxModal(tx, banks, categories, transactions, refresh);
      });
    });

    // Eliminar
    document.querySelectorAll('.delete-tx').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('¿Eliminar este movimiento?')) return;
        const id = parseInt(btn.dataset.id, 10);
        await db.transactions.delete(id);
        const idx = transactions.findIndex((t) => t.id === id);
        if (idx >= 0) transactions.splice(idx, 1);
        refresh();
        toast.success('Movimiento eliminado');
      });
    });
  }
}

// ── MODAL: FORMULARIO DE TRANSACCIÓN ──────────────────────────────────────────

function openTxModal(tx, banks, categories, transactions, onSaved) {
  const isEdit = !!tx;

  const typeOptions = Object.entries(TYPES)
    .map(([k, v]) =>
      `<option value="${k}" ${tx?.type === k ? 'selected' : ''}>${v.label}</option>`)
    .join('');

  const bankOptions = banks
    .map((b) =>
      `<option value="${b.id}" ${tx?.bankId === b.id ? 'selected' : ''}>${escHtml(b.name)}</option>`)
    .join('');

  const periodicityOptions = Object.entries(PERIODICITIES)
    .map(([k, v]) =>
      `<option value="${k}" ${tx?.periodicity === k ? 'selected' : ''}>${v}</option>`)
    .join('');

  // Categorías filtradas por el tipo inicial
  function catOptions(type) {
    return categories
      .filter((c) => c.type === type)
      .map((c) =>
        `<option value="${c.id}" ${tx?.categoryId === c.id ? 'selected' : ''}>${escHtml(c.name)}</option>`)
      .join('');
  }

  const initType = tx?.type || 'gasto';

  modal.open(isEdit ? 'Editar movimiento' : 'Nuevo movimiento', `
    <form id="txForm" class="form">
      <div class="form-row">
        <div class="form-group">
          <label for="fType">Tipo *</label>
          <select name="type" id="fType" class="input" required>${typeOptions}</select>
        </div>
        <div class="form-group">
          <label for="fCat">Categoría *</label>
          <select name="categoryId" id="fCat" class="input" required>
            <option value="">— Seleccionar —</option>
            ${catOptions(initType)}
          </select>
        </div>
      </div>

      <div class="form-group">
        <label for="fConcept">Concepto *</label>
        <input type="text" name="concept" id="fConcept" class="input" required
               placeholder="Ej: Hipoteca, Sueldo enero…"
               value="${escHtml(tx?.concept || '')}">
      </div>

      <div class="form-row">
        <div class="form-group">
          <label for="fAmount">Importe (€) *</label>
          <input type="number" name="amount" id="fAmount" class="input" required
                 min="0.01" step="0.01" value="${tx?.amount || ''}">
        </div>
        <div class="form-group">
          <label for="fPeriodicity">Periodicidad *</label>
          <select name="periodicity" id="fPeriodicity" class="input" required>
            ${periodicityOptions}
          </select>
        </div>
      </div>

      <div class="form-row">
        <div class="form-group">
          <label for="fDate">Fecha *</label>
          <input type="date" name="date" id="fDate" class="input" required
                 value="${tx?.date || todayISO()}">
        </div>
        <div class="form-group">
          <label for="fBank">Banco (opcional)</label>
          <select name="bankId" id="fBank" class="input">
            <option value="">— Sin banco —</option>
            ${bankOptions}
          </select>
        </div>
      </div>

      <div class="form-group">
        <label for="fNotes">Notas (opcional)</label>
        <textarea name="notes" id="fNotes" class="input" rows="2"
                  placeholder="Cualquier anotación adicional…">${escHtml(tx?.notes || '')}</textarea>
      </div>

      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="cancelTx">Cancelar</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar cambios' : 'Añadir movimiento'}</button>
      </div>
    </form>
  `);

  // Al cambiar tipo → actualizar opciones de categoría
  document.getElementById('fType').addEventListener('change', function () {
    const catSel = document.getElementById('fCat');
    catSel.innerHTML =
      '<option value="">— Seleccionar —</option>' + catOptions(this.value);
  });

  document.getElementById('cancelTx').addEventListener('click', modal.close);

  document.getElementById('txForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);

    const data = {
      type:        fd.get('type'),
      categoryId:  parseInt(fd.get('categoryId'), 10) || null,
      concept:     fd.get('concept').trim(),
      amount:      parseFloat(fd.get('amount')),
      periodicity: fd.get('periodicity'),
      date:        fd.get('date'),
      bankId:      parseInt(fd.get('bankId'), 10) || null,
      notes:       fd.get('notes').trim(),
    };

    if (!data.concept || isNaN(data.amount) || !data.date) {
      toast.error('Rellena todos los campos obligatorios.');
      return;
    }

    if (isEdit) {
      await db.transactions.update(tx.id, data);
      // Actualizar en el array local también
      const idx = transactions.findIndex((t) => t.id === tx.id);
      if (idx >= 0) transactions[idx] = { ...transactions[idx], ...data };
      toast.success('Movimiento actualizado');
    } else {
      const newId = await db.transactions.add(data);
      transactions.unshift({ id: newId, ...data });
      toast.success('Movimiento añadido');
    }

    modal.close();
    onSaved();
  });
}

// ── 8. VISTA: BANCOS ──────────────────────────────────────────────────────────

async function renderBanks() {
  const app = document.getElementById('app');

  async function refresh() {
    const [banks, transactions] = await Promise.all([
      db.banks.toArray(),
      db.transactions.toArray(),
    ]);

    // Contar movimientos por banco
    const txByBank = {};
    transactions.forEach((tx) => {
      if (tx.bankId) txByBank[tx.bankId] = (txByBank[tx.bankId] || 0) + 1;
    });

    app.innerHTML = `
      <div class="page-header">
        <h1>Bancos</h1>
        <button class="btn btn-primary" id="addBankBtn">+ Añadir banco</button>
      </div>

      ${banks.length === 0
        ? '<p class="empty-msg">No hay bancos configurados. Añade el primero.</p>'
        : `<div class="card-grid">
            ${banks.map((bank) => `
              <div class="bank-card">
                <div class="bank-avatar" style="background:${bank.color}">
                  ${escHtml(bank.name.slice(0, 2).toUpperCase())}
                </div>
                <div class="bank-card-body">
                  <h3>${escHtml(bank.name)}</h3>
                  <p>${txByBank[bank.id] || 0} movimiento${txByBank[bank.id] !== 1 ? 's' : ''}</p>
                </div>
                <div class="bank-card-actions">
                  <button class="btn btn-sm btn-secondary edit-bank" data-id="${bank.id}" title="Editar">✏️</button>
                  <button class="btn btn-sm btn-danger delete-bank" data-id="${bank.id}"
                    ${txByBank[bank.id] ? 'disabled title="Tiene movimientos asociados"' : 'title="Eliminar"'}>🗑️</button>
                </div>
              </div>
            `).join('')}
          </div>`
      }
    `;

    document.getElementById('addBankBtn').addEventListener('click', () =>
      openBankModal(null, refresh)
    );

    document.querySelectorAll('.edit-bank').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const bank = await db.banks.get(parseInt(btn.dataset.id, 10));
        openBankModal(bank, refresh);
      });
    });

    document.querySelectorAll('.delete-bank').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = parseInt(btn.dataset.id, 10);
        if (!confirm('¿Eliminar este banco?')) return;
        await db.banks.delete(id);
        toast.success('Banco eliminado');
        refresh();
      });
    });
  }

  refresh();
}

function openBankModal(bank, onSaved) {
  const isEdit = !!bank;
  modal.open(isEdit ? 'Editar banco' : 'Nuevo banco', `
    <form id="bankForm" class="form">
      <div class="form-group">
        <label for="bName">Nombre *</label>
        <input type="text" name="name" id="bName" class="input" required
               value="${escHtml(bank?.name || '')}" placeholder="Ej: Santander, N26…">
      </div>
      <div class="form-group">
        <label for="bColor">Color identificativo</label>
        <div style="display:flex;gap:.75rem;align-items:center">
          <input type="color" name="color" id="bColor" class="input input-color"
                 value="${bank?.color || '#6366f1'}">
          <small class="text-muted">Se usa para identificar el banco en los movimientos</small>
        </div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="cancelBank">Cancelar</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar cambios' : 'Añadir banco'}</button>
      </div>
    </form>
  `);

  document.getElementById('cancelBank').addEventListener('click', modal.close);

  document.getElementById('bankForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd   = new FormData(e.target);
    const data = { name: fd.get('name').trim(), color: fd.get('color') };
    if (!data.name) { toast.error('El nombre es obligatorio.'); return; }

    if (isEdit) await db.banks.update(bank.id, data);
    else        await db.banks.add(data);

    toast.success(isEdit ? 'Banco actualizado' : 'Banco añadido');
    modal.close();
    onSaved();
  });
}

// ── 9. VISTA: CATEGORÍAS ──────────────────────────────────────────────────────

async function renderCategories() {
  const app = document.getElementById('app');

  async function refresh() {
    const [categories, transactions] = await Promise.all([
      db.categories.toArray(),
      db.transactions.toArray(),
    ]);

    const txByCat = {};
    transactions.forEach((tx) => {
      if (tx.categoryId) txByCat[tx.categoryId] = (txByCat[tx.categoryId] || 0) + 1;
    });

    // Agrupar por tipo
    const byType = Object.fromEntries(Object.keys(TYPES).map((t) => [t, []]));
    categories.forEach((c) => { if (byType[c.type]) byType[c.type].push(c); });

    app.innerHTML = `
      <div class="page-header">
        <h1>Categorías</h1>
        <button class="btn btn-primary" id="addCatBtn">+ Añadir categoría</button>
      </div>

      ${Object.entries(byType).map(([type, cats]) => `
        <div class="card" style="margin-bottom:1rem">
          <div class="card-header">
            <span class="badge" style="background:${TYPES[type].color}">${TYPES[type].label}</span>
            <span class="text-muted" style="font-size:.8rem">${cats.length} categoría${cats.length !== 1 ? 's' : ''}</span>
          </div>
          ${cats.length === 0
            ? '<p class="empty-msg">Sin categorías de este tipo.</p>'
            : `<div class="cat-list">
                ${cats.map((cat) => `
                  <div class="cat-item">
                    <span class="cat-name">${escHtml(cat.name)}</span>
                    <span class="cat-count">${txByCat[cat.id] || 0} mov.</span>
                    <div class="cat-actions">
                      <button class="btn btn-sm btn-secondary edit-cat" data-id="${cat.id}" title="Editar">✏️</button>
                      <button class="btn btn-sm btn-danger delete-cat" data-id="${cat.id}"
                        ${txByCat[cat.id] ? 'disabled title="Tiene movimientos asociados"' : 'title="Eliminar"'}>🗑️</button>
                    </div>
                  </div>`).join('')}
              </div>`
          }
        </div>
      `).join('')}
    `;

    document.getElementById('addCatBtn').addEventListener('click', () =>
      openCatModal(null, refresh)
    );

    document.querySelectorAll('.edit-cat').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const cat = await db.categories.get(parseInt(btn.dataset.id, 10));
        openCatModal(cat, refresh);
      });
    });

    document.querySelectorAll('.delete-cat').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = parseInt(btn.dataset.id, 10);
        if (!confirm('¿Eliminar esta categoría?')) return;
        await db.categories.delete(id);
        toast.success('Categoría eliminada');
        refresh();
      });
    });
  }

  refresh();
}

function openCatModal(cat, onSaved) {
  const isEdit = !!cat;
  modal.open(isEdit ? 'Editar categoría' : 'Nueva categoría', `
    <form id="catForm" class="form">
      <div class="form-group">
        <label for="cName">Nombre *</label>
        <input type="text" name="name" id="cName" class="input" required
               value="${escHtml(cat?.name || '')}" placeholder="Ej: Alimentación, Seguros…">
      </div>
      <div class="form-group">
        <label for="cType">Tipo *</label>
        <select name="type" id="cType" class="input" required>
          ${Object.entries(TYPES).map(([k, v]) =>
            `<option value="${k}" ${cat?.type === k ? 'selected' : ''}>${v.label}</option>`).join('')}
        </select>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="cancelCat">Cancelar</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar cambios' : 'Añadir categoría'}</button>
      </div>
    </form>
  `);

  document.getElementById('cancelCat').addEventListener('click', modal.close);

  document.getElementById('catForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd   = new FormData(e.target);
    const data = { name: fd.get('name').trim(), type: fd.get('type') };
    if (!data.name) { toast.error('El nombre es obligatorio.'); return; }

    if (isEdit) await db.categories.update(cat.id, data);
    else        await db.categories.add(data);

    toast.success(isEdit ? 'Categoría actualizada' : 'Categoría añadida');
    modal.close();
    onSaved();
  });
}

// ── 10. INICIALIZACIÓN ────────────────────────────────────────────────────────

async function init() {
  // Inicializar BD con datos semilla del Excel
  try {
    await seedInitialData();
  } catch (err) {
    console.error('Error al inicializar la base de datos:', err);
  }

  // Arrancar el router
  window.addEventListener('hashchange', router);
  router();

  // ── Sidebar móvil ──────────────────────────────────────────────────────────
  const hamburger = document.getElementById('hamburger');
  const sidebar   = document.getElementById('sidebar');
  const overlay   = document.getElementById('overlay');

  hamburger.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('active');
  });
  overlay.addEventListener('click', () => {
    sidebar.classList.remove('open');
    overlay.classList.remove('active');
  });

  // Cerrar sidebar al navegar (móvil)
  document.querySelectorAll('.nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      sidebar.classList.remove('open');
      overlay.classList.remove('active');
    });
  });

  // ── Cerrar modal ───────────────────────────────────────────────────────────
  document.getElementById('modalClose').addEventListener('click', modal.close);
  document.getElementById('modalOverlay').addEventListener('click', (e) => {
    if (e.target === document.getElementById('modalOverlay')) modal.close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') modal.close();
  });

  // ── Exportar JSON ──────────────────────────────────────────────────────────
  document.getElementById('exportBtn').addEventListener('click', async () => {
    const data = await exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = Object.assign(document.createElement('a'), {
      href: url,
      download: `finanzas-backup-${new Date().toISOString().split('T')[0]}.json`,
    });
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success('Backup exportado correctamente');
  });

  // ── Importar JSON ──────────────────────────────────────────────────────────
  document.getElementById('importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!confirm('⚠️ Esto reemplazará TODOS los datos actuales. ¿Continuar?')) return;
      await importData(data);
      toast.success('Datos importados correctamente');
      router(); // Refrescar vista actual
    } catch (err) {
      toast.error('Error al importar: ' + err.message);
    } finally {
      e.target.value = '';
    }
  });
}

init();
