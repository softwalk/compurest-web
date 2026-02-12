import { useState, useEffect } from 'react';

export default function Cocina() {
    const [queue, setQueue] = useState([]);

    const load = () => {
        fetch('/api/cocina/queue').then(r => r.json()).then(setQueue).catch(() => { });
    };

    useEffect(() => {
        load();
        const interval = setInterval(load, 5000);
        return () => clearInterval(interval);
    }, []);

    const cambiarEstado = async (id, estado) => {
        await fetch(`/api/cocina/${id}/estado`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado })
        });
        load();
    };

    const pendientes = queue.filter(q => q.estado === 'pendiente');
    const enPrep = queue.filter(q => q.estado === 'en_preparacion');
    const listos = queue.filter(q => q.estado === 'listo');

    return (
        <>
            <div className="app-header">
                <div className="header-row">
                    <div>
                        <h1>👨‍🍳 Cocina</h1>
                        <p>Estado de pedidos</p>
                    </div>
                    <button className="btn-icon" onClick={load}>🔄</button>
                </div>
            </div>

            <div className="stats-row">
                <div className="stat-mini warning">
                    <div className="stat-val">{pendientes.length}</div>
                    <div className="stat-lbl">Pendientes</div>
                </div>
                <div className="stat-mini accent">
                    <div className="stat-val">{enPrep.length}</div>
                    <div className="stat-lbl">Preparando</div>
                </div>
                <div className="stat-mini success">
                    <div className="stat-val">{listos.length}</div>
                    <div className="stat-lbl">Listos</div>
                </div>
            </div>

            {/* Ready to serve - most prominent */}
            {listos.length > 0 && (
                <>
                    <div className="page-header"><h2 className="text-success">🔔 Listos para servir</h2></div>
                    {listos.map(q => (
                        <KDSCard key={q.id} item={q} onAction={(e) => cambiarEstado(q.id, e)} />
                    ))}
                </>
            )}

            {/* In preparation */}
            {enPrep.length > 0 && (
                <>
                    <div className="page-header"><h2 className="text-accent">🔥 En preparación</h2></div>
                    {enPrep.map(q => (
                        <KDSCard key={q.id} item={q} onAction={(e) => cambiarEstado(q.id, e)} />
                    ))}
                </>
            )}

            {/* Pending */}
            {pendientes.length > 0 && (
                <>
                    <div className="page-header"><h2 className="text-warning">⏳ Pendientes</h2></div>
                    {pendientes.map(q => (
                        <KDSCard key={q.id} item={q} onAction={(e) => cambiarEstado(q.id, e)} />
                    ))}
                </>
            )}

            {queue.length === 0 && (
                <div className="empty-state">
                    <div className="empty-icon">👨‍🍳</div>
                    <h3>Sin pedidos en cola</h3>
                    <p>Los pedidos aparecerán aquí cuando se envíen a cocina</p>
                </div>
            )}
        </>
    );
}

function KDSCard({ item, onAction }) {
    let items = [];
    try { items = JSON.parse(item.items_json); } catch (e) { }

    return (
        <div className={`kds-card ${item.urgencia || 'normal'}`}>
            <div className="kds-header">
                <div className="kds-mesa">
                    {item.tipo_origen === 'pos' ? '🍽️' : '📱'}
                    {item.mesa_numero ? ` Mesa ${item.mesa_numero}` : ' Delivery'}
                    {item.mesero_nombre && <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginLeft: 6 }}>· {item.mesero_nombre}</span>}
                </div>
                <span className={`kds-time ${item.urgencia || 'normal'}`}>
                    {item.minutos_espera != null ? `${item.minutos_espera} min` : '—'}
                </span>
            </div>

            <div className="kds-items">
                {items.map((it, i) => (
                    <div key={i} className="kds-item">
                        <div>
                            <span style={{ fontWeight: 600 }}>{it.cantidad || 1}x</span> {it.producto || it.producto_id}
                            {it.modificadores?.length > 0 && (
                                <div className="item-mods">{it.modificadores.join(', ')}</div>
                            )}
                            {it.notas && <div className="item-mods" style={{ color: 'var(--text-secondary)' }}>📝 {it.notas}</div>}
                        </div>
                    </div>
                ))}
            </div>

            <div className="kds-actions">
                {item.estado === 'pendiente' && (
                    <button className="btn btn-warning btn-sm" style={{ flex: 1 }} onClick={() => onAction('en_preparacion')}>
                        🔥 Iniciar
                    </button>
                )}
                {item.estado === 'en_preparacion' && (
                    <button className="btn btn-success btn-sm" style={{ flex: 1 }} onClick={() => onAction('listo')}>
                        ✅ Listo
                    </button>
                )}
                {item.estado === 'listo' && (
                    <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => onAction('entregado')}>
                        🍽️ Entregado
                    </button>
                )}
            </div>
        </div>
    );
}
