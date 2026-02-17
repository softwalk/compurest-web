import { useState, useEffect, useCallback } from 'react';
import { useWebSocket } from '../../context/WebSocketContext.jsx';
import api from '../../api/client.js';

export default function KDS() {
    const [queue, setQueue] = useState([]);
    const [filtro, setFiltro] = useState('todos'); // todos, pendiente, en_preparacion, listo
    const [tiempos, setTiempos] = useState(null);

    const load = useCallback(() => {
        const params = filtro !== 'todos' ? `?estado=${filtro}` : '';
        api.get(`/cocina/queue${params}`).then(setQueue).catch(() => { });
        api.get('/cocina/tiempos').then(setTiempos).catch(() => { });
    }, [filtro]);

    const { lastMessage } = useWebSocket();

    useEffect(() => {
        load();
        // Fallback polling every 30s
        const interval = setInterval(load, 30000);
        return () => clearInterval(interval);
    }, [load]);

    // Listen for WS events
    useEffect(() => {
        if (!lastMessage) return;
        if (lastMessage.type === 'kds:new' || lastMessage.type === 'kds:update') {
            load();
        }
    }, [lastMessage, load]);

    const cambiarEstado = async (id, estado) => {
        await api.put(`/cocina/${id}/estado`, { estado });
        load();
    };

    const parseItems = (json) => {
        try { return JSON.parse(json); }
        catch { return []; }
    };

    const getUrgenciaClass = (urgencia) => {
        if (urgencia === 'critico') return 'badge-danger';
        if (urgencia === 'alerta') return 'badge-warning';
        return 'badge-success';
    };

    const pendientes = queue.filter(q => q.estado === 'pendiente');
    const preparando = queue.filter(q => q.estado === 'en_preparacion');
    const listos = queue.filter(q => q.estado === 'listo');

    return (
        <>
            <div className="page-header">
                <div className="flex items-center justify-between">
                    <div>
                        <h2>🍳 Kitchen Display System (KDS)</h2>
                        <p>Cola de cocina en tiempo real — actualización cada 5 seg</p>
                    </div>
                    {tiempos && tiempos.total_ordenes > 0 && (
                        <div style={{ display: 'flex', gap: '1.5rem' }}>
                            <div className="stat-card" style={{ padding: '0.5rem 1rem', minWidth: 0 }}>
                                <div className="stat-value" style={{ fontSize: '1.2rem' }}>{tiempos.promedio_total_min || 0}</div>
                                <div className="stat-label" style={{ fontSize: '0.6rem' }}>Min Promedio</div>
                            </div>
                            <div className="stat-card" style={{ padding: '0.5rem 1rem', minWidth: 0 }}>
                                <div className="stat-value" style={{ fontSize: '1.2rem' }}>{tiempos.total_ordenes}</div>
                                <div className="stat-label" style={{ fontSize: '0.6rem' }}>Completadas</div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Summary pills */}
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                <div className="stat-card accent" style={{ padding: '0.6rem 1.2rem', flex: 1, minWidth: 120 }}>
                    <div className="stat-icon">📋</div>
                    <div className="stat-value">{pendientes.length}</div>
                    <div className="stat-label">Pendientes</div>
                </div>
                <div className="stat-card warning" style={{ padding: '0.6rem 1.2rem', flex: 1, minWidth: 120 }}>
                    <div className="stat-icon">🔥</div>
                    <div className="stat-value">{preparando.length}</div>
                    <div className="stat-label">En Preparación</div>
                </div>
                <div className="stat-card success" style={{ padding: '0.6rem 1.2rem', flex: 1, minWidth: 120 }}>
                    <div className="stat-icon">✅</div>
                    <div className="stat-value">{listos.length}</div>
                    <div className="stat-label">Listos</div>
                </div>
            </div>

            {/* Filters */}
            <div className="zone-tabs">
                {[['todos', 'Todos'], ['pendiente', '📋 Pendientes'], ['en_preparacion', '🔥 Preparando'], ['listo', '✅ Listos']].map(([val, label]) => (
                    <button key={val} className={`zone-tab ${filtro === val ? 'active' : ''}`} onClick={() => setFiltro(val)}>
                        {label}
                    </button>
                ))}
            </div>

            {/* Queue cards */}
            {queue.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-icon">🍳</div>
                    <h3>Cola vacía</h3>
                    <p>No hay órdenes {filtro !== 'todos' ? `con estado "${filtro}"` : 'en la cola'}</p>
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
                    {queue.map(item => {
                        const items = parseItems(item.items_json);
                        return (
                            <div key={item.id} className="card" style={{
                                borderLeft: `4px solid var(--${item.urgencia === 'critico' ? 'danger' : item.urgencia === 'alerta' ? 'warning' : 'success'})`,
                            }}>
                                <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div>
                                        <h3 style={{ margin: 0 }}>
                                            {item.tipo_origen === 'digital' ? '📱' : '🍽️'}
                                            {item.mesa_numero ? ` Mesa ${item.mesa_numero}` : ' Delivery'}
                                        </h3>
                                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>
                                            #{item.id} · {item.mesero_nombre || 'Sin mesero'}
                                        </div>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <span className={`badge ${getUrgenciaClass(item.urgencia)}`}>
                                            {item.minutos_espera} min
                                        </span>
                                        <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: 2 }}>
                                            {item.estado}
                                        </div>
                                    </div>
                                </div>

                                {/* Items list */}
                                <div style={{ padding: '0.5rem 1rem' }}>
                                    {items.map((it, i) => (
                                        <div key={i} style={{ padding: '4px 0', borderBottom: i < items.length - 1 ? '1px solid var(--border)' : 'none', fontSize: '0.82rem' }}>
                                            <span style={{ fontWeight: 600 }}>{it.cantidad || 1}×</span>{' '}
                                            {it.producto_nombre || it.producto || `Producto #${it.producto_id}`}
                                            {it.modificadores?.length > 0 && (
                                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', paddingLeft: 16 }}>
                                                    {Array.isArray(it.modificadores) ? it.modificadores.join(', ') : ''}
                                                </div>
                                            )}
                                            {it.notas && <div style={{ fontSize: '0.7rem', color: 'var(--warning)', paddingLeft: 16 }}>📝 {it.notas}</div>}
                                        </div>
                                    ))}
                                </div>

                                {/* Action buttons */}
                                <div style={{ padding: '0.5rem 1rem 1rem', display: 'flex', gap: '0.5rem' }}>
                                    {item.estado === 'pendiente' && (
                                        <button className="btn btn-warning" style={{ flex: 1 }} onClick={() => cambiarEstado(item.id, 'en_preparacion')}>
                                            🔥 Preparar
                                        </button>
                                    )}
                                    {item.estado === 'en_preparacion' && (
                                        <button className="btn btn-success" style={{ flex: 1 }} onClick={() => cambiarEstado(item.id, 'listo')}>
                                            ✅ Listo
                                        </button>
                                    )}
                                    {item.estado === 'listo' && (
                                        <button className="btn btn-info" style={{ flex: 1 }} onClick={() => cambiarEstado(item.id, 'entregado')}>
                                            🍽️ Entregado
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </>
    );
}
