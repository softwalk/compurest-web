import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function MiCuenta() {
    const nav = useNavigate();
    const [view, setView] = useState('main');
    const [ordenes, setOrdenes] = useState([]);
    const [reservaciones, setReservaciones] = useState([]);

    useEffect(() => {
        fetch('/api/ordenes?tipo=delivery').then(r => r.json()).then(setOrdenes).catch(() => { });
        fetch('/api/reservaciones').then(r => r.json()).then(setReservaciones).catch(() => { });
    }, []);

    return (
        <>
            <div className="app-header">
                <h1>👤 Mi Cuenta</h1>
                <p>Historial y perfil</p>
            </div>

            <div className="card">
                <div className="section-list-item" onClick={() => setView(view === 'ordenes' ? 'main' : 'ordenes')}>
                    <div className="item-left">
                        <span className="item-icon">📦</span>
                        <div>
                            <div className="item-title">Mis Pedidos</div>
                            <div className="item-sub">{ordenes.length} pedidos</div>
                        </div>
                    </div>
                    <span className="item-arrow">›</span>
                </div>
                <div className="section-list-item" onClick={() => setView(view === 'reservaciones' ? 'main' : 'reservaciones')}>
                    <div className="item-left">
                        <span className="item-icon">📅</span>
                        <div>
                            <div className="item-title">Mis Reservaciones</div>
                            <div className="item-sub">{reservaciones.length} reservaciones</div>
                        </div>
                    </div>
                    <span className="item-arrow">›</span>
                </div>
                <div className="section-list-item" onClick={() => nav('/menu')}>
                    <div className="item-left">
                        <span className="item-icon">📋</span>
                        <div><div className="item-title">Ver Menú</div></div>
                    </div>
                    <span className="item-arrow">›</span>
                </div>
                <div className="section-list-item" onClick={() => nav('/reservar')}>
                    <div className="item-left">
                        <span className="item-icon">➕</span>
                        <div><div className="item-title">Nueva Reservación</div></div>
                    </div>
                    <span className="item-arrow">›</span>
                </div>
            </div>

            {view === 'ordenes' && (
                <div className="card">
                    <div className="card-header"><h3>📦 Historial de Pedidos</h3></div>
                    <div className="card-body">
                        {ordenes.length === 0 ? (
                            <div className="empty-state">
                                <div className="empty-icon">📦</div>
                                <h3>Sin pedidos aún</h3>
                                <p>Tus pedidos aparecerán aquí</p>
                            </div>
                        ) : ordenes.map(o => (
                            <div key={o.id} className="section-list-item" onClick={() => nav(`/tracking/${o.id}`)}>
                                <div className="item-left">
                                    <span className="item-icon">{o.tipo === 'delivery' ? '🛵' : '📱'}</span>
                                    <div>
                                        <div className="item-title">Orden #{o.id}</div>
                                        <div className="item-sub">{new Date(o.created_at).toLocaleDateString('es-MX')}</div>
                                    </div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontWeight: 700, color: 'var(--accent)', fontSize: '0.85rem' }}>${o.total?.toFixed(2)}</div>
                                    <span className={`badge ${o.estado === 'entregada' ? 'delivered' : 'pending'}`}>{o.estado}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {view === 'reservaciones' && (
                <div className="card">
                    <div className="card-header"><h3>📅 Mis Reservaciones</h3></div>
                    <div className="card-body">
                        {reservaciones.length === 0 ? (
                            <div className="empty-state">
                                <div className="empty-icon">📅</div>
                                <h3>Sin reservaciones</h3>
                            </div>
                        ) : reservaciones.map(r => (
                            <div key={r.id} className="section-list-item">
                                <div className="item-left">
                                    <span className="item-icon">📅</span>
                                    <div>
                                        <div className="item-title">{r.fecha} — {r.hora}</div>
                                        <div className="item-sub">{r.personas} personas · {r.cliente_nombre}</div>
                                    </div>
                                </div>
                                <span className={`badge ${r.estado === 'confirmada' ? 'confirmed' : 'pending'}`}>{r.estado}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </>
    );
}
