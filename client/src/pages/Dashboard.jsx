import { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi.js';
import api from '../api/client.js';

export default function Dashboard() {
    const { data: mesas } = useApi('/pos/mesas');
    const { data: productos } = useApi('/productos');
    const { data: personal } = useApi('/personal');
    const { data: config } = useApi('/tablas/configuracion');

    const [kdsQueue, setKdsQueue] = useState([]);
    const [reservasHoy, setReservasHoy] = useState([]);
    const [deliveryActivos, setDeliveryActivos] = useState([]);

    useEffect(() => {
        const hoy = new Date().toISOString().split('T')[0];
        api.get('/cocina/queue').then(setKdsQueue).catch(() => { });
        api.get(`/reservaciones?fecha=${hoy}`).then(setReservasHoy).catch(() => { });
        api.get('/delivery/activos').then(setDeliveryActivos).catch(() => { });

        const interval = setInterval(() => {
            api.get('/cocina/queue').then(setKdsQueue).catch(() => { });
            api.get('/delivery/activos').then(setDeliveryActivos).catch(() => { });
        }, 10000);
        return () => clearInterval(interval);
    }, []);

    const mesasOcupadas = mesas ? mesas.filter(m => m.estado === 'ocupada').length : 0;
    const mesasTotal = mesas ? mesas.length : 0;
    const empresa = config ? config.find(c => c.clave === 'nombre_empresa')?.valor : 'Cargando...';

    return (
        <>
            <div className="page-header">
                <h2>Dashboard</h2>
                <p>{empresa}</p>
            </div>

            {/* Primary stats */}
            <div className="stats-grid">
                <div className="stat-card accent">
                    <div className="stat-icon">🍽️</div>
                    <div className="stat-value">{mesasOcupadas}/{mesasTotal}</div>
                    <div className="stat-label">Mesas Ocupadas</div>
                </div>
                <div className="stat-card success">
                    <div className="stat-icon">📦</div>
                    <div className="stat-value">{productos ? productos.length : '—'}</div>
                    <div className="stat-label">Productos Activos</div>
                </div>
                <div className="stat-card warning">
                    <div className="stat-icon">🍳</div>
                    <div className="stat-value">{kdsQueue.length}</div>
                    <div className="stat-label">KDS Cola</div>
                </div>
                <div className="stat-card info">
                    <div className="stat-icon">📅</div>
                    <div className="stat-value">{reservasHoy.length}</div>
                    <div className="stat-label">Reservas Hoy</div>
                </div>
            </div>

            {/* v2 feature counters */}
            {(deliveryActivos.length > 0 || kdsQueue.filter(q => q.urgencia === 'critico').length > 0) && (
                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                    {deliveryActivos.length > 0 && (
                        <div className="stat-card" style={{ flex: 1, padding: '0.5rem 1rem', background: 'rgba(249,115,22,0.08)', border: '1px solid rgba(249,115,22,0.3)' }}>
                            <div style={{ fontSize: '1.4rem' }}>🛵</div>
                            <div className="stat-value" style={{ fontSize: '1.2rem' }}>{deliveryActivos.length}</div>
                            <div className="stat-label">Delivery Activos</div>
                        </div>
                    )}
                    {kdsQueue.filter(q => q.urgencia === 'critico').length > 0 && (
                        <div className="stat-card" style={{ flex: 1, padding: '0.5rem 1rem', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)' }}>
                            <div style={{ fontSize: '1.4rem' }}>🚨</div>
                            <div className="stat-value" style={{ fontSize: '1.2rem', color: 'var(--danger)' }}>
                                {kdsQueue.filter(q => q.urgencia === 'critico').length}
                            </div>
                            <div className="stat-label">KDS Críticos</div>
                        </div>
                    )}
                </div>
            )}

            <div className="grid-2">
                <div className="card">
                    <div className="card-header">
                        <h3>🍽️ Estado de Mesas</h3>
                    </div>
                    {mesas && (
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            {mesas.map(m => (
                                <div key={m.id} className={`mesa-card ${m.estado}`} style={{ width: 60, height: 60, fontSize: '0.8rem' }}>
                                    <div className="mesa-numero" style={{ fontSize: '1.1rem' }}>{m.numero}</div>
                                    <div className="mesa-estado" style={{ fontSize: '0.55rem' }}>{m.estado}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="card">
                    <div className="card-header">
                        <h3>ℹ️ Información del Sistema</h3>
                    </div>
                    {config && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            {config.map(c => (
                                <div key={c.clave} className="total-row">
                                    <span className="text-muted">{c.descripcion || c.clave}</span>
                                    <span>{c.valor}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
