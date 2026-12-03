const CH = ['#061AB1', '#FFD100', '#FFC000', '#0A2EE0', '#1B3BEB', '#6B7699'];
const charts = {};
let GES = [], AGS = [], DIVS = [];
const F = { division: '', desde: '', hasta: '' };

document.addEventListener('DOMContentLoaded', async () => {
  const p = await initPage('reportes.html');
  if (!p) return;

  fillSelect('#fDivision', STATE.divisiones, { placeholder: 'Todas las divisiones' });
  const h = new Date();
  document.getElementById('fHasta').value = h.toISOString().slice(0, 10);
  document.getElementById('fDesde').value = new Date(h.getFullYear(), h.getMonth() - 5, 1).toISOString().slice(0, 10);

  document.getElementById('btnAplicar').addEventListener('click', () => {
    F.division = document.getElementById('fDivision').value;
    F.desde = document.getElementById('fDesde').value;
    F.hasta = document.getElementById('fHasta').value;
    draw();
  });
  document.getElementById('fDivision').addEventListener('change', () => {
    F.division = document.getElementById('fDivision').value;
    draw();
  });
  document.getElementById('btnExport').addEventListener('click', exportar);
  document.getElementById('btnPrint').addEventListener('click', () => window.print());

  F.desde = document.getElementById('fDesde').value;
  F.hasta = document.getElementById('fHasta').value;

  loading(true);
  try {
    [GES, AGS, DIVS] = await Promise.all([DB.gestiones(), DB.agencias(), DB.divisiones()]);
    draw();
  } catch (e) { toastErr(e); } finally { loading(false); }
});

function filtered() {
  return GES.filter(g => {
    const f = g.fecha || (g.created_at || '').slice(0, 10);
    return (!F.division || g.division_id === F.division)
      && (!F.desde || f >= F.desde)
      && (!F.hasta || f <= F.hasta);
  });
}

function paint(id, cfg) {
  const c = document.getElementById(id);
  if (!c) return;
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart(c, cfg);
}

function draw() {
  const list = filtered();
  const abiertas = list.filter(g => ['abierta', 'en_proceso', 'pendiente'].includes(g.estado)).length;
  const cerradas = list.filter(g => ['resuelta', 'cerrada'].includes(g.estado)).length;
  const importe = list.reduce((s, g) => s + Number(g.importe || 0), 0);

  document.getElementById('kpis').innerHTML = `
    <div class="kpi"><div class="k-ico k-blue"><i class="fa-solid fa-clipboard-list"></i></div><div class="k-val">${list.length}</div><div class="k-lab">Gestiones del periodo</div></div>
    <div class="kpi"><div class="k-ico k-orange"><i class="fa-solid fa-folder-open"></i></div><div class="k-val">${abiertas}</div><div class="k-lab">Abiertas</div></div>
    <div class="kpi"><div class="k-ico k-green"><i class="fa-solid fa-circle-check"></i></div><div class="k-val">${cerradas}</div><div class="k-lab">Cerradas</div></div>
    <div class="kpi"><div class="k-ico k-yellow"><i class="fa-solid fa-euro-sign"></i></div><div class="k-val" style="font-size:20px">${fmt.money(importe)}</div><div class="k-lab">Importe gestionado</div></div>
    <div class="kpi"><div class="k-ico k-blue2"><i class="fa-solid fa-percent"></i></div><div class="k-val">${list.length ? Math.round((cerradas / list.length) * 100) : 0}%</div><div class="k-lab">Tasa de cierre</div></div>`;

  const byDiv = DIVS.map(d => ({
    nombre: d.nombre,
    total: list.filter(g => g.division_id === d.id).length
  }));

  paint('chDiv', {
    type: 'bar',
    data: { labels: byDiv.map(x => x.nombre), datasets: [{ data: byDiv.map(x => x.total), backgroundColor: '#061AB1', borderRadius: 8, maxBarThickness: 40 }] },
    options: {
      responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
      scales: { x: { grid: { display: false }, ticks: { font: { size: 10.5 } } }, y: { beginAtZero: true, ticks: { precision: 0, font: { size: 10.5 } }, grid: { color: '#eef1fb' } } }
    }
  });

  const meses = [];
  const hoy = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    meses.push({ key: d.toISOString().slice(0, 7), label: d.toLocaleDateString('es-ES', { month: 'short', year: '2-digit' }) });
  }
  const serie = meses.map(m => list.filter(g => ((g.fecha || g.created_at || '') + '').slice(0, 7) === m.key).length);

  paint('chMes', {
    type: 'line',
    data: {
      labels: meses.map(m => m.label),
      datasets: [{
        data: serie, borderColor: '#061AB1', backgroundColor: 'rgba(6,26,177,.10)',
        fill: true, tension: .35, pointBackgroundColor: '#FFC000', pointBorderColor: '#061AB1', pointRadius: 4, borderWidth: 2.5
      }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#eef1fb' } } } }
  });

  const est = ESTADOS.map(e => ({ label: cap(e), total: list.filter(g => g.estado === e).length }));
  paint('chEst', {
    type: 'doughnut',
    data: { labels: est.map(e => e.label), datasets: [{ data: est.map(e => e.total), backgroundColor: CH, borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '60%', plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10.5 } } } } }
  });

  const tip = TIPOS.map(t => ({ label: cap(t), total: list.filter(g => g.tipo === t).length }));
  paint('chTip', {
    type: 'bar',
    data: { labels: tip.map(t => t.label), datasets: [{ data: tip.map(t => t.total), backgroundColor: CH, borderRadius: 6, maxBarThickness: 26 }] },
    options: {
      indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
      scales: { x: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#eef1fb' } }, y: { grid: { display: false } } }
    }
  });

  document.getElementById('tbody').innerHTML = DIVS.map(d => {
    const ges = list.filter(g => g.division_id === d.id);
    const cer = ges.filter(g => ['resuelta', 'cerrada'].includes(g.estado)).length;
    const ab = ges.length - cer;
    const imp = ges.reduce((s, g) => s + Number(g.importe || 0), 0);
    const pct = ges.length ? Math.round((cer / ges.length) * 100) : 0;
    return `<tr>
      <td><div class="t-title">${esc(d.nombre)}</div><div class="t-sub">${esc(d.codigo)}</div></td>
      <td>${AGS.filter(a => a.division_id === d.id).length}</td>
      <td><b>${ges.length}</b></td>
      <td>${ab}</td>
      <td>${cer}</td>
      <td>
        <div class="d-flex align-items-center gap-2">
          <div class="bar" style="width:70px;margin:0"><span style="width:${pct}%"></span></div>
          <small class="fw-bold">${pct}%</small>
        </div>
      </td>
      <td>${fmt.money(imp)}</td>
    </tr>`;
  }).join('') || emptyRow(7);

  window.__REPORT__ = { list, byDiv };
}

function exportar() {
  const list = filtered();
  const rows = [['Código', 'Título', 'División', 'Agencia', 'Tipo', 'Estado', 'Prioridad', 'Fecha', 'Límite', 'Importe', 'Responsable']];
  list.forEach(g => rows.push([g.codigo || '', g.titulo, g.division_nombre || '', g.agencia_nombre || '', g.tipo, g.estado, g.prioridad, g.fecha || '', g.fecha_limite || '', g.importe || 0, g.responsable_nombre || '']));
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `reporte_gestiones_${F.desde || 'inicio'}_${F.hasta || 'hoy'}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast('Reporte exportado');
}

