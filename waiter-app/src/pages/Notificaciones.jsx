import { useState, useEffect } from 'react';

export default function Notificaciones() {
    const [notifs, setNotifs] = useState([]);

    const load = () => {
        fetch('/api/notificaciones?tipo=mesero').then(r => r.json()).then(setNotifs).catch(() => { });
    };

    useEffect(() => {
        load();
        const interval = setInterval(load, 5000);
        return () => clearInterval(interval);
    }, []);

    const marcarLeida = async (id) => {
        await fetch(`/api/notificaciones/${id}/leer`, { method: 'PUT' });
        load();
    };

    const sinLeer = notifs.filter(n => !n.leida).length;

    return (
        <>
            <div className="app-header">
                <div className="header-row">
                    <div>
                        <h1>🔔 Alertas</h1>
                        <p>{sinLeer} sin leer</p>
                    </div>
                    <button className="btn-icon" onClick={load}>🔄</button>
                </div>
            </div>

            {notifs.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-icon">🔔</div>
                    <h3>Sin notificaciones</h3>
                    <p>Las alertas de cocina y órdenes QR aparecerán aquí</p>
                </div>
            ) : (
                <div className="card" style={{ margin: '10px 20px' }}>
                    {notifs.map(n => (
                        <div key={n.id} className={`notif-item ${n.leida ? 'read' : 'unread'}`} onClick={() => !n.leida && marcarLeida(n.id)}>
                            <div className="notif-dot" />
                            <div style={{ flex: 1 }}>
                                <div className="notif-title">{n.titulo}</div>
                                {n.mensaje && <div className="notif-msg">{n.mensaje}</div>}
                                <div className="notif-time">
                                    {new Date(n.created_at).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}
                                </div>
                            </div>
                            {n.tipo === 'urgente' && <span style={{ color: 'var(--danger)', fontSize: '0.7rem', fontWeight: 700 }}>URGENTE</span>}
                            {n.tipo === 'alerta' && <span style={{ color: 'var(--warning)', fontSize: '0.7rem', fontWeight: 700 }}>ALERTA</span>}
                        </div>
                    ))}
                </div>
            )}
        </>
    );
}
