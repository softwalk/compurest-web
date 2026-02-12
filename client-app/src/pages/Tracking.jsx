import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

export default function Tracking() {
    const { id } = useParams();
    const nav = useNavigate();
    const [orden, setOrden] = useState(null);
    const [error, setError] = useState(false);
    const [polling, setPolling] = useState(true);

    const loadOrden = () => {
        fetch(`/api/ordenes/${id}`)
            .then(r => { if (!r.ok) throw new Error('not found'); return r.json(); })
            .then(setOrden)
            .catch(() => setError(true));
    };

    useEffect(() => {
        loadOrden();
        const interval = setInterval(() => { if (polling) loadOrden(); }, 5000);
        return () => clearInterval(interval);
    }, [id, polling]);

    useEffect(() => {
        if (orden && ['entregada', 'cancelada'].includes(orden.estado)) setPolling(false);
    }, [orden?.estado]);

    if (error) return (
        <div style={{ padding: 40, textAlign: 'center' }}>
            <div style={{ fontSize: '4rem', marginBottom: 16 }}>🔍</div>
            <h3 style={{ marginBottom: 8 }}>Orden no encontrada</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 20 }}>
                La orden #{id} no existe o ya fue eliminada
            </p>
            <button className="btn btn-primary" onClick={() => nav('/')}>← Volver al inicio</button>
        </div>
    );

    if (!orden) return <div className="empty-state"><div className="empty-icon">⏳</div><h3>Cargando...</h3></div>;

    const steps = [
        { key: 'pendiente', icon: '📋', title: 'Pedido recibido', desc: 'Tu pedido fue registrado' },
        { key: 'confirmada', icon: '✅', title: 'Confirmado', desc: 'El restaurante aceptó tu pedido' },
        { key: 'en_preparacion', icon: '👨‍🍳', title: 'En preparación', desc: 'Tu comida se está preparando' },
        { key: 'lista', icon: '🍽️', title: 'Listo', desc: orden.tipo === 'delivery' ? 'Tu pedido está listo para envío' : 'Tu pedido está listo' },
        ...(orden.tipo === 'delivery' ? [{ key: 'en_camino', icon: '🛵', title: 'En camino', desc: 'Tu pedido va en camino' }] : []),
        { key: 'entregada', icon: '🎉', title: 'Entregado', desc: '¡Buen provecho!' }
    ];

    const estadoIdx = steps.findIndex(s => s.key === orden.estado);

    return (
        <>
            <div className="page-header">
                <h2>Seguimiento</h2>
                <p>Orden #{orden.id} · {orden.tipo === 'delivery' ? '🛵 Delivery' : '📱 Mesa'}</p>
            </div>

            <div className="card">
                <div className="card-body">
                    <div className="tracking-steps">
                        {steps.map((step, i) => (
                            <div key={step.key} className={`tracking-step ${i < estadoIdx ? 'completed' : i === estadoIdx ? 'active' : ''}`}>
                                <div className="tracking-dot">{step.icon}</div>
                                <div className="tracking-info">
                                    <h4>{step.title}</h4>
                                    <p>{step.desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="card">
                <div className="card-header"><h3>📦 Detalle del pedido</h3></div>
                <div className="card-body">
                    {orden.items?.map(item => (
                        <div key={item.id} className="order-line">
                            <div>
                                <span className="item-qty">{item.cantidad}x</span>
                                {item.producto_nombre}
                                {item.modificadores_json && JSON.parse(item.modificadores_json).length > 0 && (
                                    <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{JSON.parse(item.modificadores_json).join(', ')}</div>
                                )}
                            </div>
                            <span className="item-price">${(item.importe || 0).toFixed(2)}</span>
                        </div>
                    ))}
                    <div className="divider" />
                    {(orden.costo_envio || 0) > 0 && (
                        <div className="order-line"><span>Envío</span><span>${(orden.costo_envio || 0).toFixed(2)}</span></div>
                    )}
                    <div className="order-total">
                        <span>Total</span>
                        <span>${(orden.total || 0).toFixed(2)}</span>
                    </div>
                </div>
            </div>

            {orden.tiempo_estimado && orden.estado !== 'entregada' && (
                <div className="card">
                    <div className="card-body text-center">
                        <div style={{ fontSize: '2rem' }}>⏱️</div>
                        <div style={{ fontSize: '1.2rem', fontWeight: 800, marginTop: 8 }}>~{orden.tiempo_estimado} min</div>
                        <div className="text-muted" style={{ fontSize: '0.78rem' }}>Tiempo estimado de entrega</div>
                    </div>
                </div>
            )}
        </>
    );
}
