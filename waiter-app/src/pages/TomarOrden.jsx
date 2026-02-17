import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useWebSocket } from '../context/WebSocketContext.jsx';

export default function TomarOrden({ user }) {
    const { mesaId } = useParams();
    const nav = useNavigate();
    const [mesas, setMesas] = useState([]);
    const [mesa, setMesa] = useState(null);
    const [productos, setProductos] = useState([]);
    const [stockInfo, setStockInfo] = useState({});
    const [search, setSearch] = useState('');
    const [orden, setOrden] = useState([]);
    const [cuenta, setCuenta] = useState(null);
    const [showCobrar, setShowCobrar] = useState(false);
    const [formaPago, setFormaPago] = useState(1);
    const [propinaPct, setPropinaPct] = useState(0);
    const [propinaCustom, setPropinaCustom] = useState('');
    const [propinaMode, setPropinaMode] = useState('pct');
    const [stockError, setStockError] = useState(null);
    const [gerenteClave, setGerenteClave] = useState('');

    const { lastMessage } = useWebSocket();
    const [notification, setNotification] = useState(null);

    // Initial load
    useEffect(() => {
        fetch('/api/productos').then(r => r.json()).then(setProductos);
        // Fetch stock availability for badges
        fetch('/api/stock-control/disponibilidad').then(r => r.json()).then(data => {
            const map = {};
            (data.productos || []).forEach(p => { map[p.id] = p; });
            setStockInfo(map);
        }).catch(() => { });
        fetch('/api/pos/mesas').then(r => r.json()).then(data => {
            setMesas(data.filter(m => m.estado === 'ocupada'));
            if (mesaId) {
                const m = data.find(m => m.id === parseInt(mesaId));
                if (m) loadMesa(m);
            }
        });
    }, [mesaId]);

    // WS Notifications
    useEffect(() => {
        if (!lastMessage) return;
        if (lastMessage.type === 'notificacion:mesero') {
            setNotification(lastMessage.data);
            // Hide after 5s
            setTimeout(() => setNotification(null), 5000);
        }
    }, [lastMessage]);

    // Auto-refresh cuenta every 8s
    useEffect(() => {
        if (!cuenta) return;
        const interval = setInterval(() => {
            fetch(`/api/pos/cuentas/${cuenta.id}`).then(r => r.json()).then(setCuenta).catch(() => { });
        }, 8000);
        return () => clearInterval(interval);
    }, [cuenta?.id]);

    const loadMesa = (m) => {
        setMesa(m);
        fetch(`/api/pos/cuentas?mesa_id=${m.id}&estado=abierta`).then(r => r.json()).then(data => {
            if (data.length > 0) setCuenta(data[0]);
        });
    };

    const addItem = async (prod, overrideClave) => {
        if (!cuenta) return;
        const si = stockInfo[prod.id];
        // Frontend-side block for 86'd items
        if (si?.suspendido_86) {
            setStockError({ producto: prod.descripcion, motivo: '86', mensaje: `🚫 ${prod.descripcion} está marcado como 86 (${si.suspendido_86_motivo || 'Agotado'})` });
            return;
        }
        const body = { cuenta_id: cuenta.id, producto_id: prod.id, cantidad: 1 };
        if (overrideClave) body.gerente_clave = overrideClave;
        const res = await fetch('/api/pos/consumos', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        if (res.status === 409) {
            const err = await res.json();
            setStockError({ producto: prod.descripcion, motivo: err.motivo, mensaje: err.error, requiere_autorizacion: err.requiere_autorizacion, producto_id: prod.id });
            return;
        }
        if (!res.ok) return;
        await fetch('/api/cocina', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                cuenta_id: cuenta.id, mesa_numero: mesa.numero,
                items: [{ producto: prod.descripcion, cantidad: 1 }],
                mesero_nombre: user.nombre
            })
        });
        const cuentaRes = await fetch(`/api/pos/cuentas/${cuenta.id}`).then(r => r.json());
        setCuenta(cuentaRes);
    };

    const calcPropina = () => {
        if (propinaMode === 'custom') return parseFloat(propinaCustom) || 0;
        return (cuenta?.total || 0) * (propinaPct / 100);
    };

    const handleCobrar = async () => {
        if (!cuenta) return;
        const propina = calcPropina();
        await fetch(`/api/pos/cuentas/${cuenta.id}/precuenta`, { method: 'POST' });
        await fetch(`/api/pos/cuentas/${cuenta.id}/cobrar`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ forma_pago_id: formaPago, propina })
        });
        setShowCobrar(false);
        setCuenta(null);
        setMesa(null);
        nav('/');
    };

    const filteredProds = search
        ? productos.filter(p => p.tipo === 'terminado' && (p.descripcion.toLowerCase().includes(search.toLowerCase()) || p.clave.toLowerCase().includes(search.toLowerCase())))
        : productos.filter(p => p.tipo === 'terminado').slice(0, 20);

    if (!mesa) {
        return (
            <>
                <div className="page-header"><h2>Selecciona una mesa</h2><p>Mesas ocupadas</p></div>
                {mesas.length === 0 ? (
                    <div className="empty-state"><div className="empty-icon">🍽️</div><h3>No hay mesas abiertas</h3><p>Abre una mesa primero</p></div>
                ) : (
                    <div className="mesa-grid">
                        {mesas.map(m => (
                            <div key={m.id} className="mesa-card-w ocupada" onClick={() => loadMesa(m)}>
                                <div className="mesa-num">Mesa {m.numero}</div>
                                <div className="mesa-info">👥 {m.personas} personas</div>
                            </div>
                        ))}
                    </div>
                )}
            </>
        );
    }

    return (
        <>
            <div className="app-header">
                <div className="header-row">
                    <div>
                        <h1>Mesa {mesa.numero}</h1>
                        <p>Tomar orden · {cuenta?.consumos?.length || 0} items</p>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn-icon" onClick={() => { setMesa(null); setCuenta(null); }}>←</button>
                        {cuenta && <button className="btn btn-sm btn-success" onClick={() => setShowCobrar(true)}>💰 Cobrar</button>}
                    </div>
                </div>
            </div>

            {notification && (
                <div style={{
                    position: 'fixed', top: 20, left: '50%', transform: 'translateX(-50%)',
                    background: 'var(--accent)', color: 'white', padding: '12px 24px', borderRadius: 50,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.3)', zIndex: 9999, display: 'flex', alignItems: 'center', gap: 10,
                    animation: 'slideDown 0.3s ease-out'
                }}>
                    <span style={{ fontSize: '1.2rem' }}>🔔</span>
                    <div>
                        <div style={{ fontWeight: 700 }}>{notification.titulo}</div>
                        <div style={{ fontSize: '0.8rem' }}>{notification.mensaje}</div>
                    </div>
                </div>
            )}

            {cuenta?.consumos?.length > 0 && (
                <div className="card">
                    <div className="card-header">
                        <h3>📋 Consumos actuales</h3>
                        <span className="text-accent" style={{ fontWeight: 800 }}>${cuenta.total?.toFixed(2)}</span>
                    </div>
                    <div className="card-body">
                        {cuenta.consumos.filter(c => c.estado === 'activo').map(c => (
                            <div key={c.id} className="order-line">
                                <span>{c.cantidad}x {c.producto_descripcion || c.producto_nombre || `Prod #${c.producto_id}`}</span>
                                <span style={{ fontWeight: 600 }}>${c.importe.toFixed(2)}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="search-bar">
                <input type="text" placeholder="🔍 Buscar producto..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>

            <div>
                {filteredProds.map(p => {
                    const si = stockInfo[p.id];
                    const es86 = si?.suspendido_86;
                    const esAgotado = si?.estado_stock === 'agotado';
                    const esCritico = si?.estado_stock === 'critico';
                    return (
                        <div key={p.id} className="product-list-item" onClick={() => !es86 && addItem(p)}
                            style={{ opacity: es86 ? 0.4 : 1, cursor: es86 ? 'not-allowed' : 'pointer' }}>
                            <div>
                                <div className="prod-name">
                                    {es86 && '⛔ '}{p.descripcion}
                                    {es86 && <span style={{ fontSize: '0.65rem', color: 'var(--danger)', marginLeft: 6, fontWeight: 700 }}>86</span>}
                                    {esAgotado && !es86 && <span style={{ fontSize: '0.65rem', color: 'var(--danger)', marginLeft: 6, fontWeight: 700 }}>AGOTADO</span>}
                                    {esCritico && <span style={{ fontSize: '0.65rem', color: 'var(--warning)', marginLeft: 6, fontWeight: 700 }}>⚠ BAJO</span>}
                                </div>
                                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                                    {p.clave}
                                    {si?.porciones_disponibles != null && !es86 && <span> · {si.porciones_disponibles} porciones</span>}
                                </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <span className="prod-price">${p.precio_venta.toFixed(2)}</span>
                                {!es86 && <span style={{ color: 'var(--success)', fontSize: '1.5rem', fontWeight: 700 }}>+</span>}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Cobrar modal with tip percentage options */}
            {showCobrar && cuenta && (
                <div className="modal-overlay" onClick={() => setShowCobrar(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <div className="modal-handle" />
                        <div className="modal-header">
                            <h3>💰 Cobrar Mesa {mesa.numero}</h3>
                            <button className="btn-icon" onClick={() => setShowCobrar(false)}>✕</button>
                        </div>
                        <div className="modal-body">
                            <div style={{ textAlign: 'center', marginBottom: 16 }}>
                                <div style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--accent)' }}>${cuenta.total?.toFixed(2)}</div>
                                <div className="text-muted" style={{ fontSize: '0.78rem' }}>Subtotal: ${cuenta.subtotal?.toFixed(2)} · IVA: ${cuenta.iva?.toFixed(2)}</div>
                            </div>

                            {/* Tip percentage options */}
                            <div className="form-group">
                                <label>💝 Propina</label>
                                <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                                    {[0, 10, 15, 20].map(pct => (
                                        <button key={pct} style={{
                                            flex: 1, padding: '10px 4px', borderRadius: 10, fontWeight: 700, fontSize: '0.85rem',
                                            border: `2px solid ${propinaMode === 'pct' && propinaPct === pct ? 'var(--accent)' : 'var(--glass-border)'}`,
                                            background: propinaMode === 'pct' && propinaPct === pct ? 'rgba(59,130,246,0.15)' : 'var(--glass)',
                                            color: propinaMode === 'pct' && propinaPct === pct ? 'var(--accent)' : 'var(--text-secondary)',
                                            cursor: 'pointer'
                                        }} onClick={() => { setPropinaMode('pct'); setPropinaPct(pct); }}>
                                            {pct}%
                                        </button>
                                    ))}
                                    <button style={{
                                        flex: 1, padding: '10px 4px', borderRadius: 10, fontWeight: 700, fontSize: '0.85rem',
                                        border: `2px solid ${propinaMode === 'custom' ? 'var(--accent)' : 'var(--glass-border)'}`,
                                        background: propinaMode === 'custom' ? 'rgba(59,130,246,0.15)' : 'var(--glass)',
                                        color: propinaMode === 'custom' ? 'var(--accent)' : 'var(--text-secondary)',
                                        cursor: 'pointer'
                                    }} onClick={() => setPropinaMode('custom')}>
                                        Otro
                                    </button>
                                </div>
                                {propinaMode === 'custom' && (
                                    <input type="number" placeholder="$ Monto propina" value={propinaCustom} onChange={e => setPropinaCustom(e.target.value)}
                                        style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '2px solid var(--glass-border)', background: 'var(--glass)', color: 'var(--text-primary)', fontSize: '0.9rem' }} />
                                )}
                                {calcPropina() > 0 && (
                                    <div style={{ textAlign: 'center', padding: '6px 0', fontSize: '0.82rem', color: 'var(--success)', fontWeight: 600 }}>
                                        Propina: ${calcPropina().toFixed(2)}
                                    </div>
                                )}
                            </div>

                            <div className="form-group">
                                <label>Forma de pago</label>
                                {[{ id: 1, name: '💵 Efectivo' }, { id: 2, name: '💳 Tarjeta' }, { id: 3, name: '📝 Cuenta (CxC)' }].map(fp => (
                                    <div key={fp.id} style={{
                                        padding: '12px 16px', borderRadius: 12, marginBottom: 8, cursor: 'pointer',
                                        background: formaPago === fp.id ? 'rgba(59,130,246,0.1)' : 'var(--glass)',
                                        border: `2px solid ${formaPago === fp.id ? 'var(--accent)' : 'var(--glass-border)'}`,
                                        fontWeight: 500, fontSize: '0.9rem'
                                    }} onClick={() => setFormaPago(fp.id)}>
                                        {fp.name}
                                    </div>
                                ))}
                            </div>

                            {/* Total with tip */}
                            <div style={{ textAlign: 'center', padding: '10px 0', borderTop: '1px solid var(--glass-border)', marginTop: 8 }}>
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Total con propina</div>
                                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--success)' }}>${((cuenta.total || 0) + calcPropina()).toFixed(2)}</div>
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-success" onClick={handleCobrar}>✅ Confirmar Cobro — ${((cuenta.total || 0) + calcPropina()).toFixed(2)}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Stock error / 86 modal */}
            {stockError && (
                <div className="modal-overlay" onClick={() => { setStockError(null); setGerenteClave(''); }}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <div className="modal-handle" />
                        <div className="modal-header">
                            <h3>⚠️ Stock</h3>
                            <button className="btn-icon" onClick={() => { setStockError(null); setGerenteClave(''); }}>✕</button>
                        </div>
                        <div className="modal-body" style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: '3rem', marginBottom: 12 }}>{stockError.motivo === '86' ? '⛔' : '📦'}</div>
                            <p style={{ fontWeight: 600, marginBottom: 8 }}>{stockError.producto}</p>
                            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{stockError.mensaje}</p>
                            {stockError.requiere_autorizacion && (
                                <div style={{ marginTop: 16 }}>
                                    <label style={{ fontSize: '0.8rem', fontWeight: 600, display: 'block', marginBottom: 6 }}>Clave de gerente para sobregiro</label>
                                    <input type="password" placeholder="Código de gerente" value={gerenteClave} onChange={e => setGerenteClave(e.target.value)}
                                        style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '2px solid var(--glass-border)', background: 'var(--glass)', color: 'var(--text-primary)', fontSize: '0.9rem', boxSizing: 'border-box' }} />
                                    <button className="btn btn-warning" style={{ marginTop: 10, width: '100%' }}
                                        disabled={!gerenteClave}
                                        onClick={() => { const pid = stockError.producto_id; setStockError(null); addItem({ id: pid, descripcion: stockError.producto }, gerenteClave); setGerenteClave(''); }}>
                                        🔓 Autorizar Sobregiro
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
