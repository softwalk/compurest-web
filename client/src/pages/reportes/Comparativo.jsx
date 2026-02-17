import { useState } from 'react';
import api from '../../api/client.js';

export default function Comparativo() {
    const [p1Desde, setP1Desde] = useState('');
    const [p1Hasta, setP1Hasta] = useState('');
    const [p2Desde, setP2Desde] = useState('');
    const [p2Hasta, setP2Hasta] = useState('');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);

    const cargar = () => {
        if (!p1Desde || !p1Hasta || !p2Desde || !p2Hasta) return;
        setLoading(true);
        api.get(`/reportes/comparativo?periodo1_desde=${p1Desde}&periodo1_hasta=${p1Hasta}&periodo2_desde=${p2Desde}&periodo2_hasta=${p2Hasta}`)
            .then(setData)
            .catch(() => { })
            .finally(() => setLoading(false));
    };

    // Quick presets
    const setPreset = (type) => {
        const hoy = new Date();
        const fmt = d => d.toISOString().slice(0, 10);
        if (type === 'semana') {
            const fin1 = new Date(hoy); fin1.setDate(hoy.getDate() - 7);
            const ini1 = new Date(fin1); ini1.setDate(fin1.getDate() - 6);
            setP1Desde(fmt(ini1)); setP1Hasta(fmt(fin1));
            const ini2 = new Date(hoy); ini2.setDate(hoy.getDate() - 6);
            setP2Desde(fmt(ini2)); setP2Hasta(fmt(hoy));
        } else if (type === 'mes') {
            const mesAnt = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
            const finMesAnt = new Date(hoy.getFullYear(), hoy.getMonth(), 0);
            const iniMesAct = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
            setP1Desde(fmt(mesAnt)); setP1Hasta(fmt(finMesAnt));
            setP2Desde(fmt(iniMesAct)); setP2Hasta(fmt(hoy));
        }
    };

    const formatMoney = (v) => `$${(v || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`;
    const diffColor = (v) => v > 0 ? 'var(--success)' : v < 0 ? 'var(--danger)' : 'var(--text-muted)';
    const diffSign = (v) => v > 0 ? `+${v}` : `${v}`;

    return (
        <>
            <div className="page-header">
                <h2>📊 Comparativo de Ventas</h2>
                <p>Compara el rendimiento entre dos períodos</p>
            </div>

            <div className="card" style={{ marginBottom: '1.5rem' }}>
                <div className="card-header">
                    <h3>Seleccionar Períodos</h3>
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                        <button className="btn btn-secondary" onClick={() => setPreset('semana')}>Esta vs semana pasada</button>
                        <button className="btn btn-secondary" onClick={() => setPreset('mes')}>Este vs mes pasado</button>
                    </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                        <label style={{ fontWeight: 600, fontSize: '0.85rem', display: 'block', marginBottom: 6 }}>📅 Período 1</label>
                        <div style={{ display: 'flex', gap: 8 }}>
                            <input type="date" className="form-control" value={p1Desde} onChange={e => setP1Desde(e.target.value)} />
                            <input type="date" className="form-control" value={p1Hasta} onChange={e => setP1Hasta(e.target.value)} />
                        </div>
                    </div>
                    <div>
                        <label style={{ fontWeight: 600, fontSize: '0.85rem', display: 'block', marginBottom: 6 }}>📅 Período 2</label>
                        <div style={{ display: 'flex', gap: 8 }}>
                            <input type="date" className="form-control" value={p2Desde} onChange={e => setP2Desde(e.target.value)} />
                            <input type="date" className="form-control" value={p2Hasta} onChange={e => setP2Hasta(e.target.value)} />
                        </div>
                    </div>
                </div>
                <div style={{ marginTop: '1rem' }}>
                    <button className="btn btn-primary" onClick={cargar} disabled={loading}>
                        {loading ? '⏳ Cargando...' : '🔍 Comparar'}
                    </button>
                </div>
            </div>

            {data && (
                <>
                    {/* KPI Difference Cards */}
                    <div className="stats-grid" style={{ marginBottom: '1.5rem' }}>
                        <div className="stat-card" style={{ borderLeft: `4px solid ${diffColor(data.diferencia.ventas)}` }}>
                            <div className="stat-icon">💰</div>
                            <div className="stat-value" style={{ color: diffColor(data.diferencia.ventas) }}>
                                {data.diferencia.ventas_pct > 0 ? '+' : ''}{data.diferencia.ventas_pct}%
                            </div>
                            <div className="stat-label">Δ Ventas ({formatMoney(data.diferencia.ventas)})</div>
                        </div>
                        <div className="stat-card" style={{ borderLeft: `4px solid ${diffColor(data.diferencia.cuentas)}` }}>
                            <div className="stat-icon">🧾</div>
                            <div className="stat-value" style={{ color: diffColor(data.diferencia.cuentas) }}>
                                {diffSign(data.diferencia.cuentas)}
                            </div>
                            <div className="stat-label">Δ Cuentas</div>
                        </div>
                        <div className="stat-card" style={{ borderLeft: `4px solid ${diffColor(data.diferencia.ticket_promedio)}` }}>
                            <div className="stat-icon">🎫</div>
                            <div className="stat-value" style={{ color: diffColor(data.diferencia.ticket_promedio) }}>
                                {formatMoney(data.diferencia.ticket_promedio)}
                            </div>
                            <div className="stat-label">Δ Ticket Promedio</div>
                        </div>
                        <div className="stat-card" style={{ borderLeft: `4px solid ${diffColor(data.diferencia.personas)}` }}>
                            <div className="stat-icon">👥</div>
                            <div className="stat-value" style={{ color: diffColor(data.diferencia.personas) }}>
                                {diffSign(data.diferencia.personas)}
                            </div>
                            <div className="stat-label">Δ Personas</div>
                        </div>
                    </div>

                    <div className="grid-2">
                        {/* Period 1 Summary */}
                        <div className="card">
                            <div className="card-header"><h3>📅 Período 1: {data.periodo1.desde} → {data.periodo1.hasta}</h3></div>
                            <div className="total-row"><span>Ventas</span><span>{formatMoney(data.periodo1.totales.ventas)}</span></div>
                            <div className="total-row"><span>Cuentas</span><span>{data.periodo1.totales.cuentas}</span></div>
                            <div className="total-row"><span>Ticket Promedio</span><span>{formatMoney(data.periodo1.totales.ticket_promedio)}</span></div>
                            <div className="total-row"><span>Personas</span><span>{data.periodo1.totales.personas}</span></div>
                            <div className="total-row"><span>Propinas</span><span>{formatMoney(data.periodo1.totales.propinas)}</span></div>
                        </div>

                        {/* Period 2 Summary */}
                        <div className="card">
                            <div className="card-header"><h3>📅 Período 2: {data.periodo2.desde} → {data.periodo2.hasta}</h3></div>
                            <div className="total-row"><span>Ventas</span><span>{formatMoney(data.periodo2.totales.ventas)}</span></div>
                            <div className="total-row"><span>Cuentas</span><span>{data.periodo2.totales.cuentas}</span></div>
                            <div className="total-row"><span>Ticket Promedio</span><span>{formatMoney(data.periodo2.totales.ticket_promedio)}</span></div>
                            <div className="total-row"><span>Personas</span><span>{data.periodo2.totales.personas}</span></div>
                            <div className="total-row"><span>Propinas</span><span>{formatMoney(data.periodo2.totales.propinas)}</span></div>
                        </div>
                    </div>

                    {/* Top Products Comparison */}
                    <div className="grid-2" style={{ marginTop: '1.5rem' }}>
                        <div className="card">
                            <div className="card-header"><h3>🏆 Top Productos — Período 1</h3></div>
                            {data.periodo1.porProducto.slice(0, 10).map((p, i) => (
                                <div key={i} className="total-row">
                                    <span>{p.clave} — {p.descripcion}</span>
                                    <span>{formatMoney(p.importe)} ({p.cantidad} uds)</span>
                                </div>
                            ))}
                        </div>
                        <div className="card">
                            <div className="card-header"><h3>🏆 Top Productos — Período 2</h3></div>
                            {data.periodo2.porProducto.slice(0, 10).map((p, i) => (
                                <div key={i} className="total-row">
                                    <span>{p.clave} — {p.descripcion}</span>
                                    <span>{formatMoney(p.importe)} ({p.cantidad} uds)</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </>
            )}
        </>
    );
}
