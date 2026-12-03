const CH = ['#061AB1', '#FFD100', '#FFC000', '#0A2EE0', '#1B3BEB', '#6B7699'];
const charts = {};

function paint(id, cfg) {
  const c = document.getElementById(id);
  if (!c) return;
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart(c, cfg);
}

const KPIS = [
  { k: 'agencias', label: 'Agencias', icon: 'fa-store', cls: 'k-blue' },
  { k: 'gestiones', label: 'Gestiones totales', icon: 'fa-clipboard-list', cls: 'k-blue2' },
  { k: 'abiertas', label: 'Gestiones abiertas', icon: 'fa-folder-open', cls: 'k-orange' },
  { k: 'cerradas', label: 'Cerradas', icon: 'fa-circle-check', cls: 'k-green' },
  { k: 'pendientes', label: 'Pendientes', icon: 'fa-list-check', cls: 'k-yellow' },
  { k: 'vencidas', label: 'Vencidas', icon: 'fa-triangle-exclamation', cls: 'k-red' }
];

document.addEventListener('DOMContentLoaded', async () => {
  const p = await initPage('dashboard.html');
  if (!p) return;
  document.getElementById('btnRefresh').addEventListener('click', load);
  load();
});

async function load() {
  loading(true);
  try {
    const d = await DB.dashboard();
    document.getElementById('kpis').innerHTML = KPIS.map(x => `
      <div class="kpi">
        <div class="k-ico ${x.cls}"><i class="fa-solid ${x.icon}"></i></div>
        <div class="k-val">${fmt.num(d[x.k] || 0)}</div>
        <div class="k-lab">${x.label}</div>
      </div>`).join('');

    const estados = d.por_estado || [];
    paint('chEstado', {
      type: 'doughnut',
      data: {
        labels: estados.map(e => cap(e.estado)),
        datasets: [{ data: estados.map(e => e.total), backgroundColor: CH, borderWidth: 0, hoverOffset: 6 }]
      },
      options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } } }
    });

    const divs = d.por_division || [];
    paint('chDivision', {
      type: 'bar',
      data: {
        labels: divs.map(x => x.nombre),
        datasets: [{ label: 'Gestiones', data: divs.map(x => x.total), backgroundColor: '#061AB1', borderRadius: 8, maxBarThickness: 44 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 10.5 } } },
          y: { beginAtZero: true, grid: { color: '#eef1fb' }, ticks: { precision: 0, font: { size: 10.5 } } }
        }
      }
    });

    const tipos = d.por_tipo || [];
    paint('chTipo', {
      type: 'polarArea',
      data: {
        labels: tipos.map(t => cap(t.tipo)),
        datasets: [{ data: tipos.map(t => t.total), backgroundColor: CH.map(c => c + 'cc'), borderWidth: 0 }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } }, scales: { r: { grid: { color: '#eef1fb' }, ticks: { display: false } } } }
    });

    const max = Math.max(1, ...divs.map(x => x.total));
    document.getElementById('barras').innerHTML = divs.length ? divs.map((x, i) => `
      <div class="mb-3">
        <div class="d-flex justify-content-between" style="font-size:12.5px;font-weight:700">
          <span>${esc(x.nombre)}</span><span style="color:#6B7699">${fmt.num(x.total)}</span>
        </div>
        <div class="bar"><span style="width:${Math.round((x.total / max) * 100)}%;background:linear-gradient(90deg,${CH[i % CH.length]},#1B3BEB)"></span></div>
      </div>`).join('') : '<p class="empty-sm">Sin datos</p>';

    const u = d.ultimas || [];
    document.getElementById('ultimas').innerHTML = u.length ? u.map(g => `
      <tr>
        <td class="mono">${esc(g.codigo || '—')}</td>
        <td><div class="t-title">${esc(g.titulo)}</div></td>
        <td>${esc(g.agencia || '—')}</td>
        <td>${badge(g.estado)}</td>
        <td>${prioBadge(g.prioridad)}</td>
        <td class="mono">${fmt.date(g.created_at)}</td>
      </tr>`).join('') : emptyRow(6);
  } catch (e) {
    toastErr(e);
  } finally {
    loading(false);
  }
}

