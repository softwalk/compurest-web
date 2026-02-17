import { useState, useEffect } from 'react';
import api from '../api/client.js';

export default function Dashboard() {
    const [stats, setStats] = useState(null);
    const [ventas, setVentas] = useState(null);
    const [foodCost, setFoodCost] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        Promise.all([
            api.get('/pos/mesas').catch(() => []),
            api.get('/productos?activo=1').catch(() => []),
            api.get('/cocina/queue').catch(() => []),
            api.get('/reservaciones?fecha=' + new Date().toISOString().slice(0, 10)).catch(() => []),
            api.get('/reportes/ventas-dia').catch(() => ({ totales: {} })),
            api.get('/costeo/food-cost').catch(() => ({ totales: {} })),
            api.get('/reportes/top-productos?limit=5').catch(() => []),
            api.get('/delivery/pedidos?estado=activo').catch(() => []),
        ]).then(([mesas, prods, kds, reservas, ventasDia, fc, top, delivery]) => {
            setStats({
                mesas_ocupadas: mesas.filter(m => m.estado === 'ocupada').length,
                total_mesas: mesas.length,
                productos_activos: prods.length || 0,
                kds_pendientes: Array.isArray(kds) ? kds.filter(k => k.estado === 'pendiente').length : 0,
                reservaciones: Array.isArray(reservas) ? reservas.length : 0,
                delivery_activos: Array.isArray(delivery) ? delivery.length : 0,
                top_productos: Array.isArray(top) ? top : [],
                mesas: mesas
            });
            setVentas(ventasDia.totales || {});
            setFoodCost(fc.totales || {});
        }).finally(() => setLoading(false));
    }, []);

    if (loading) return <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>⏳ Cargando dashboard...</div>;

    const formatMoney = (v) => `$${(v || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`;
    const occupancy = stats.total_mesas > 0 ? Math.round((stats.mesas_ocupadas / stats.total_mesas) * 100) : 0;

    return (
        <>
            <div className="page-header">
                <h2>🍽️ Dashboard — Compurest Web</h2>
                <p>{new Date().toLocaleDateString('es-MX', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
            </div>

            {/* KPIs de Ventas */}
            <div className="stats-grid">
                <div className="stat-card accent">
                    <div className="stat-icon">💰</div>
                    <div className="stat-value">{formatMoney(ventas?.total_ventas)}</div>
                    <div className="stat-label">Ventas del Día</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon">🧾</div>
                    <div className="stat-value">{ventas?.num_cuentas || 0}</div>
                    <div className="stat-label">Cuentas</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon">🎫</div>
                    <div className="stat-value">{formatMoney(ventas?.ticket_promedio)}</div>
                    <div className="stat-label">Ticket Promedio</div>
                </div>
                <div className="stat-card" style={{ borderLeft: `4px solid ${(foodCost?.food_cost_pct || 0) <= 30 ? 'var(--success)' : 'var(--danger)'}` }}>
                    <div className="stat-icon">📊</div>
                    <div className="stat-value" style={{ color: (foodCost?.food_cost_pct || 0) <= 30 ? 'var(--success)' : 'var(--danger)' }}>
                        {foodCost?.food_cost_pct || 0}%
                    </div>
                    <div className="stat-label">Food Cost Hoy</div>
                </div>
            </div>

            {/* Operación */}
            <div className="stats-grid" style={{ marginTop: '1rem' }}>
                <div className="stat-card">
                    <div className="stat-icon">🪑</div>
                    <div className="stat-value">{stats.mesas_ocupadas}/{stats.total_mesas}</div>
                    <div className="stat-label">Mesas ({occupancy}% ocupación)</div>
                    <div style={{ marginTop: 8, width: '100%', height: 6, background: 'var(--bg-secondary)', borderRadius: 3 }}>
                        <div style={{ width: `${occupancy}%`, height: '100%', background: occupancy > 80 ? 'var(--danger)' : 'var(--primary)', borderRadius: 3, transition: 'width 0.5s' }} />
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon">🍳</div>
                    <div className="stat-value">{stats.kds_pendientes}</div>
                    <div className="stat-label">KDS Pendientes</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon">📅</div>
                    <div className="stat-value">{stats.reservaciones}</div>
                    <div className="stat-label">Reservaciones Hoy</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon">🛵</div>
                    <div className="stat-value">{stats.delivery_activos}</div>
                    <div className="stat-label">Delivery Activos</div>
                </div>
            </div>

            <div className="grid-2" style={{ marginTop: '1.5rem' }}>
                {/* Top Productos */}
                <div className="card">
                    <div className="card-header"><h3>🏆 Top Productos del Día</h3></div>
                    {stats.top_productos.length > 0 ? stats.top_productos.map((p, i) => (
                        <div key={i} className="total-row">
                            <span>
                                <strong style={{ color: 'var(--primary)' }}>#{i + 1}</strong> {p.descripcion}
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}> ({p.cantidad_vendida} uds)</span>
                            </span>
                            <span style={{ fontWeight: 600 }}>{formatMoney(p.ingreso)}</span>
                        </div>
                    )) : <p style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-muted)' }}>Sin ventas aún</p>}
                </div>

                {/* Mapa de Mesas */}
                <div className="card">
                    <div className="card-header"><h3>🗺️ Mapa de Mesas</h3></div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))', gap: 8, padding: '0.5rem 0' }}>
                        {stats.mesas.map(m => (
                            <div key={m.id} style={{
                                padding: '12px 8px', borderRadius: 10, textAlign: 'center',
                                background: m.estado === 'libre' ? 'var(--bg-secondary)' : m.estado === 'ocupada' ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
                                border: `2px solid ${m.estado === 'libre' ? 'var(--border)' : m.estado === 'ocupada' ? 'var(--success)' : 'var(--danger)'}`,
                                fontSize: '0.75rem'
                            }}>
                                <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>M{m.numero}</div>
                                <div style={{ color: 'var(--text-muted)' }}>
                                    {m.estado === 'ocupada' ? `👥 ${m.personas || ''}` : m.estado}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Financial Summary */}
            {ventas && (
                <div className="card" style={{ marginTop: '1.5rem' }}>
                    <div className="card-header"><h3>📈 Resumen Financiero del Día</h3></div>
                    <div className="total-row"><span>Total Ventas</span><span style={{ fontWeight: 700 }}>{formatMoney(ventas.total_ventas)}</span></div>
                    <div className="total-row"><span>Total Propinas</span><span>{formatMoney(ventas.total_propinas)}</span></div>
                    <div className="total-row"><span>Costo Estimado ({foodCost?.food_cost_pct || 0}%)</span>
                        <span style={{ color: 'var(--danger)' }}>-{formatMoney((ventas.total_ventas || 0) * (foodCost?.food_cost_pct || 30) / 100)}</span>
                    </div>
                    <div className="total-row" style={{ fontWeight: 700, fontSize: '1.1rem', borderTop: '2px solid var(--border)', paddingTop: 12 }}>
                        <span>Margen Bruto Estimado</span>
                        <span style={{ color: 'var(--success)' }}>{formatMoney(foodCost?.margen || (ventas.total_ventas || 0) * 0.7)}</span>
                    </div>
                </div>
            )}

            <div style={{ marginTop: '1rem', padding: '1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                Compurest Web v4.0 — 🔒 Seguridad ✓ | 🧮 Costeo ✓ | 📊 Análisis ✓ | 🔌 WebSocket ✓
            </div>
        </>
    );
}
