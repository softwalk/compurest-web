import { useState, useEffect } from 'react';
import api from '../../api/client.js';

export default function DeliveryAdmin() {
    const [ordenes, setOrdenes] = useState([]);
    const [zonas, setZonas] = useState([]);
    const [filtro, setFiltro] = useState('activos'); // activos, todos

    const load = () => {
        if (filtro === 'activos') {
            api.get('/delivery/activos').then(setOrdenes).catch(() => { });
        } else {
            api.get('/ordenes?tipo=delivery').then(setOrdenes).catch(() => { });
        }
        api.get('/delivery/zonas').then(setZonas).catch(() => { });
    };

    useEffect(() => {
        load();
        const interval = setInterval(load, 8000);
        return () => clearInterval(interval);
    }, [filtro]);

    const cambiarEstado = async (id, estado) => {
        await api.put(`/ordenes/${id}/estado`, { estado });
        load();
    };

    const estadoColors = {
        pendiente: 'warning', confirmada: 'info', en_preparacion: 'accent',
        lista: 'success', en_camino: 'info', entregada: 'success', cancelada: 'danger'
    };

    const estadoIcons = {
        pendiente: '📋', confirmada: '✅', en_preparacion: '👨‍🍳',
        lista: '🍽️', en_camino: '🛵', entregada: '🎉', cancelada: '❌'
    };

    const activos = ordenes.filter(o => !['entregada', 'cancelada'].includes(o.estado));
    const nextEstado = { pendiente: 'confirmada', confirmada: 'en_preparacion', en_preparacion: 'lista', lista: 'en_camino', en_camino: 'entregada' };

    return (
        <>
            <div className="page-header">
                <div className="flex items-center justify-between">
                    <div>
                        <h2>🛵 Delivery</h2>
                        <p>Seguimiento de pedidos de entrega a domicilio</p>
                    </div>
                    <div className="btn-group">
                        <button className={`btn btn-sm ${filtro === 'activos' ? 'btn-success' : ''}`} onClick={() => setFiltro('activos')}>
                            Activos ({activos.length})
                        </button>
                        <button className={`btn btn-sm ${filtro === 'todos' ? 'btn-success' : ''}`} onClick={() => setFiltro('todos')}>
                            Todo el Historial
                        </button>
                    </div>
                </div>
            </div>

            {/* Active delivery zones */}
            {zonas.length > 0 && (
                <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                    {zonas.map(z => (
                        <div key={z.id} className="stat-card" style={{ padding: '0.5rem 1rem', flex: '1 1 150px' }}>
                            <div className="stat-value" style={{ fontSize: '0.95rem' }}>{z.nombre}</div>
                            <div className="stat-label" style={{ fontSize: '0.65rem' }}>
                                ${z.costo_envio} · ~{z.tiempo_estimado} min · {z.radio_km}km
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {ordenes.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-icon">🛵</div>
                    <h3>Sin pedidos delivery</h3>
                    <p>No hay pedidos {filtro === 'activos' ? 'activos' : ''} de delivery</p>
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '1rem' }}>
                    {ordenes.map(o => (
                        <div key={o.id} className="card">
                            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                    <h3 style={{ margin: 0 }}>
                                        {estadoIcons[o.estado] || '📦'} Orden #{o.id}
                                    </h3>
                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>
                                        {new Date(o.created_at).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}
                                        {o.zona_nombre && ` · ${o.zona_nombre}`}
                                    </div>
                                </div>
                                <span className={`badge badge-${estadoColors[o.estado] || 'info'}`}>{o.estado}</span>
                            </div>

                            <div style={{ padding: '0.6rem 1rem', fontSize: '0.82rem' }}>
                                {o.cliente_nombre && <div>👤 {o.cliente_nombre}</div>}
                                {o.cliente_telefono && <div>📞 {o.cliente_telefono}</div>}
                                {o.direccion_entrega && <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: 4 }}>📍 {o.direccion_entrega}</div>}

                                <div className="total-row" style={{ marginTop: 8, fontWeight: 700 }}>
                                    <span>Total</span>
                                    <span>${o.total?.toFixed(2)}</span>
                                </div>
                                {o.costo_envio > 0 && (
                                    <div className="total-row" style={{ fontSize: '0.75rem' }}>
                                        <span>Envío</span>
                                        <span>${o.costo_envio?.toFixed(2)}</span>
                                    </div>
                                )}
                                <div className="total-row" style={{ fontSize: '0.75rem' }}>
                                    <span>Tiempo estimado</span>
                                    <span>~{o.tiempo_estimado} min</span>
                                </div>
                            </div>

                            {/* Action buttons */}
                            {nextEstado[o.estado] && (
                                <div style={{ padding: '0.5rem 1rem 1rem', display: 'flex', gap: '0.5rem' }}>
                                    <button className="btn btn-success" style={{ flex: 1 }}
                                        onClick={() => cambiarEstado(o.id, nextEstado[o.estado])}>
                                        {estadoIcons[nextEstado[o.estado]]} → {nextEstado[o.estado]}
                                    </button>
                                    {o.estado === 'pendiente' && (
                                        <button className="btn btn-danger" style={{ flex: '0 0 auto' }}
                                            onClick={() => { if (confirm('¿Cancelar este pedido?')) cambiarEstado(o.id, 'cancelada'); }}>
                                            ✕
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </>
    );
}
