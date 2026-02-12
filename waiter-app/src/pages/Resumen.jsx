import { useState, useEffect } from 'react';

export default function Resumen({ user }) {
    const [cuentas, setCuentas] = useState([]);
    const [reporteHoy, setReporteHoy] = useState(null);

    const loadData = () => {
        const hoy = new Date().toISOString().split('T')[0];
        fetch(`/api/pos/cuentas?estado=todas`).then(r => r.json()).then(data => {
            const mias = data.filter(c => c.mesero_id === user.id);
            setCuentas(mias);
        }).catch(() => { });
        fetch(`/api/reportes/ventas-dia?fecha=${hoy}`).then(r => r.json()).then(setReporteHoy).catch(() => { });
    };

    useEffect(() => {
        loadData();
        const interval = setInterval(loadData, 10000);
        return () => clearInterval(interval);
    }, [user.id]);

    const cobradas = cuentas.filter(c => c.estado === 'cobrada');
    const totalVentas = cobradas.reduce((s, c) => s + (c.total || 0), 0);
    const totalPropinas = cobradas.reduce((s, c) => s + (c.propina || 0), 0);
    const abiertas = cuentas.filter(c => c.estado === 'abierta');

    return (
        <>
            <div className="app-header">
                <h1>📊 Mi Día</h1>
                <p>{user.nombre} · {new Date().toLocaleDateString('es-MX', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
            </div>

            <div className="stats-row">
                <div className="stat-mini accent">
                    <div className="stat-val">${totalVentas.toFixed(0)}</div>
                    <div className="stat-lbl">Vendido</div>
                </div>
                <div className="stat-mini success">
                    <div className="stat-val">{cobradas.length}</div>
                    <div className="stat-lbl">Cuentas</div>
                </div>
                <div className="stat-mini warning">
                    <div className="stat-val">${totalPropinas.toFixed(0)}</div>
                    <div className="stat-lbl">Propinas</div>
                </div>
            </div>

            {abiertas.length > 0 && (
                <div className="card">
                    <div className="card-header">
                        <h3>🔓 Cuentas Abiertas ({abiertas.length})</h3>
                    </div>
                    <div className="card-body">
                        {abiertas.map(c => (
                            <div key={c.id} className="order-line">
                                <span>Mesa {c.mesa_numero || c.mesa_id} · {c.personas} pers.</span>
                                <span style={{ fontWeight: 700, color: 'var(--accent)' }}>${(c.total || 0).toFixed(2)}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="card">
                <div className="card-header"><h3>✅ Cuentas Cobradas</h3></div>
                <div className="card-body">
                    {cobradas.length === 0 ? (
                        <div className="empty-state" style={{ padding: '20px 0' }}>
                            <div className="empty-icon">💰</div>
                            <p className="text-muted" style={{ fontSize: '0.8rem' }}>Sin cuentas cobradas aún hoy</p>
                        </div>
                    ) : cobradas.map(c => (
                        <div key={c.id} className="order-line">
                            <div>
                                <div style={{ fontSize: '0.82rem' }}>Mesa {c.mesa_numero || c.mesa_id}</div>
                                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                                    {c.cerrada_en ? new Date(c.cerrada_en).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : '—'}
                                </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <div style={{ fontWeight: 700 }}>${(c.total || 0).toFixed(2)}</div>
                                {c.propina > 0 && <div style={{ fontSize: '0.68rem', color: 'var(--success)' }}>+${c.propina.toFixed(2)} propina</div>}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {reporteHoy && (
                <div className="card">
                    <div className="card-header"><h3>📊 Resumen General del Día</h3></div>
                    <div className="card-body">
                        <div className="order-line"><span className="text-muted">Ventas totales</span><span style={{ fontWeight: 700 }}>${reporteHoy.total_ventas?.toFixed(2) || '0.00'}</span></div>
                        <div className="order-line"><span className="text-muted">Cuentas cobradas</span><span>{reporteHoy.cuentas_cobradas || 0}</span></div>
                        <div className="order-line"><span className="text-muted">Consumos vendidos</span><span>{reporteHoy.total_consumos || 0}</span></div>
                    </div>
                </div>
            )}

            <div className="px-container mt-2" style={{ paddingBottom: 20 }}>
                <button className="btn btn-outline" onClick={() => { localStorage.removeItem('waiter_user'); window.location.reload(); }}>
                    🚪 Cerrar Turno
                </button>
            </div>
        </>
    );
}
