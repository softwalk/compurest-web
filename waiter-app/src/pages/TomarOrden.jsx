import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

export default function TomarOrden({ user }) {
    const { mesaId } = useParams();
    const nav = useNavigate();
    const [mesas, setMesas] = useState([]);
    const [mesa, setMesa] = useState(null);
    const [productos, setProductos] = useState([]);
    const [search, setSearch] = useState('');
    const [orden, setOrden] = useState([]);
    const [cuenta, setCuenta] = useState(null);
    const [showCobrar, setShowCobrar] = useState(false);
    const [formaPago, setFormaPago] = useState(1);
    const [propinaPct, setPropinaPct] = useState(0);
    const [propinaCustom, setPropinaCustom] = useState('');
    const [propinaMode, setPropinaMode] = useState('pct'); // 'pct' or 'custom'

    useEffect(() => {
        fetch('/api/productos').then(r => r.json()).then(setProductos);
        fetch('/api/pos/mesas').then(r => r.json()).then(data => {
            setMesas(data.filter(m => m.estado === 'ocupada'));
            if (mesaId) {
                const m = data.find(m => m.id === parseInt(mesaId));
                if (m) loadMesa(m);
            }
        });
    }, [mesaId]);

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

    const addItem = async (prod) => {
        if (!cuenta) return;
        await fetch('/api/pos/consumos', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cuenta_id: cuenta.id, producto_id: prod.id, cantidad: 1 })
        });
        await fetch('/api/cocina', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                cuenta_id: cuenta.id, mesa_numero: mesa.numero,
                items: [{ producto: prod.descripcion, cantidad: 1 }],
                mesero_nombre: user.nombre
            })
        });
        const res = await fetch(`/api/pos/cuentas/${cuenta.id}`).then(r => r.json());
        setCuenta(res);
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
                {filteredProds.map(p => (
                    <div key={p.id} className="product-list-item" onClick={() => addItem(p)}>
                        <div>
                            <div className="prod-name">{p.descripcion}</div>
                            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{p.clave}</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <span className="prod-price">${p.precio_venta.toFixed(2)}</span>
                            <span style={{ color: 'var(--success)', fontSize: '1.5rem', fontWeight: 700 }}>+</span>
                        </div>
                    </div>
                ))}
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
        </>
    );
}
