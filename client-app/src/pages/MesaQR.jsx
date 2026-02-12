import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

export default function MesaQR() {
    const { token } = useParams();
    const nav = useNavigate();
    const [mesa, setMesa] = useState(null);
    const [menu, setMenu] = useState(null);
    const [filtroGrupo, setFiltroGrupo] = useState(null);
    const [cart, setCart] = useState([]);
    const [cuenta, setCuenta] = useState(null);
    const [view, setView] = useState('menu'); // menu, cart, cuenta, success
    const [detalle, setDetalle] = useState(null);
    const [ordenCreada, setOrdenCreada] = useState(null);
    const [formaPago, setFormaPago] = useState('efectivo');

    useEffect(() => {
        fetch(`/api/qr/${token}`).then(r => r.json()).then(setMesa).catch(() => { });
        fetch(`/api/qr/${token}/menu`).then(r => r.json()).then(setMenu).catch(() => { });
        fetch(`/api/qr/${token}/cuenta`).then(r => r.json()).then(setCuenta).catch(() => { });
    }, [token]);

    const addToCart = (prod, qty = 1, selectedMods = []) => {
        const key = `${prod.id}-${selectedMods.map(m => m.id).sort().join(',')}`;
        const existing = cart.find(c => c.key === key);
        if (existing) {
            setCart(cart.map(c => c.key === key ? { ...c, qty: c.qty + qty } : c));
        } else {
            const modCost = selectedMods.reduce((s, m) => s + (m.costo_extra || 0), 0);
            setCart([...cart, { key, ...prod, qty, mods: selectedMods, precio_final: prod.precio_venta + modCost }]);
        }
        setDetalle(null);
    };

    const removeFromCart = (key) => setCart(cart.filter(c => c.key !== key));
    const cartTotal = cart.reduce((s, c) => s + c.precio_final * c.qty, 0);
    const cartCount = cart.reduce((s, c) => s + c.qty, 0);

    const enviarOrden = async () => {
        const items = cart.map(c => ({ producto_id: c.id, cantidad: c.qty, modificadores: c.mods.map(m => m.id) }));
        const res = await fetch(`/api/qr/${token}/orden`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items })
        });
        const data = await res.json();
        setOrdenCreada(data);
        setCart([]);
        setView('success');
    };

    const handlePagar = async () => {
        if (!ordenCreada) return;
        await fetch(`/api/ordenes/${ordenCreada.id}/pagar`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ forma_pago: formaPago, propina: 0 })
        });
        alert('¡Pago registrado! Gracias por tu visita.');
    };

    if (!mesa) return <div className="empty-state"><div className="empty-icon">📱</div><h3>Verificando mesa...</h3></div>;
    if (!menu) return <div className="empty-state"><div className="empty-icon">📋</div><h3>Cargando menú...</h3></div>;

    const filtered = filtroGrupo ? menu.productos.filter(p => p.grupo_id === filtroGrupo) : menu.productos;

    if (view === 'success') {
        return (
            <>
                <div className="page-header"><h2>¡Pedido Enviado!</h2></div>
                <div className="card">
                    <div className="card-body" style={{ textAlign: 'center', padding: '30px 20px' }}>
                        <div style={{ fontSize: '4rem', marginBottom: 16 }}>🎉</div>
                        <h3 style={{ fontSize: '1.1rem', marginBottom: 8 }}>Tu pedido va a cocina</h3>
                        <p className="text-muted" style={{ fontSize: '0.82rem' }}>Mesa {mesa.numero} · {ordenCreada?.items_count} productos</p>
                        <div className="order-total mt-2">
                            <span>Total</span>
                            <span className="text-accent">${ordenCreada?.total?.toFixed(2)}</span>
                        </div>
                        <button className="btn btn-primary mt-2" onClick={() => { setView('menu'); setOrdenCreada(null); }}>
                            Pedir más
                        </button>
                        <button className="btn btn-outline mt-1" onClick={() => setView('pagar')}>
                            💳 Pagar cuenta
                        </button>
                        <button className="btn btn-outline mt-1" onClick={() => nav(`/tracking/${ordenCreada.id}`)}>
                            Seguir mi pedido
                        </button>
                    </div>
                </div>
            </>
        );
    }

    if (view === 'pagar') {
        return (
            <>
                <div className="page-header"><h2>Pagar Cuenta</h2><p>Mesa {mesa.numero}</p></div>
                <div className="card">
                    <div className="card-header"><h3>💳 Forma de pago</h3></div>
                    <div className="card-body">
                        <div className="payment-options">
                            {[['efectivo', '💵', 'Efectivo'], ['tarjeta', '💳', 'Tarjeta'], ['transferencia', '📱', 'Transferencia']].map(([val, icon, label]) => (
                                <div key={val} className={`payment-option ${formaPago === val ? 'selected' : ''}`} onClick={() => setFormaPago(val)}>
                                    <span className="pay-icon">{icon}</span>
                                    <span className="pay-label">{label}</span>
                                </div>
                            ))}
                        </div>
                        <button className="btn btn-success mt-2" onClick={handlePagar}>Confirmar pago</button>
                        <button className="btn btn-outline mt-1" onClick={() => setView('success')}>← Volver</button>
                    </div>
                </div>
            </>
        );
    }

    if (view === 'cart') {
        return (
            <>
                <div className="page-header"><h2>Tu Pedido</h2><p>Mesa {mesa.numero} · {mesa.zona_nombre}</p></div>
                <div className="card">
                    <div className="card-body">
                        {cart.length === 0 ? (
                            <div className="empty-state"><div className="empty-icon">🛒</div><h3>Tu carrito está vacío</h3></div>
                        ) : (
                            <>
                                {cart.map(c => (
                                    <div key={c.key} className="order-line">
                                        <div>
                                            <span className="item-qty">{c.qty}x</span>
                                            {c.descripcion}
                                            {c.mods?.length > 0 && <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{c.mods.map(m => m.nombre).join(', ')}</div>}
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <span className="item-price">${(c.precio_final * c.qty).toFixed(2)}</span>
                                            <button className="btn-icon" style={{ width: 28, height: 28, fontSize: '0.8rem' }} onClick={() => removeFromCart(c.key)}>✕</button>
                                        </div>
                                    </div>
                                ))}
                                <div className="order-total">
                                    <span>Total</span>
                                    <span>${cartTotal.toFixed(2)}</span>
                                </div>
                                <button className="btn btn-primary mt-2" onClick={enviarOrden}>🍽️ Enviar a cocina</button>
                            </>
                        )}
                        <button className="btn btn-outline mt-1" onClick={() => setView('menu')}>← Seguir pidiendo</button>
                    </div>
                </div>
            </>
        );
    }

    // Menu view
    return (
        <>
            <div className="app-header">
                <h1>Mesa {mesa.numero}</h1>
                <p>{mesa.zona_nombre} · Pide directo desde tu celular</p>
            </div>

            <div className="category-tabs">
                <div className={`category-tab ${!filtroGrupo ? 'active' : ''}`} onClick={() => setFiltroGrupo(null)}>Todos</div>
                {menu.grupos.map(g => (
                    <div key={g.id} className={`category-tab ${filtroGrupo === g.id ? 'active' : ''}`} onClick={() => setFiltroGrupo(g.id)}>
                        {g.nombre}
                    </div>
                ))}
            </div>

            <div className="px-container">
                {filtered.map(p => (
                    <div key={p.id} className="product-card" onClick={() => setDetalle(p)}>
                        <div className="product-image">🍽️</div>
                        <div className="product-info">
                            <h4>{p.descripcion}</h4>
                            <div className="product-desc">{p.clave}</div>
                            <div className="product-price">${p.precio_venta.toFixed(2)}</div>
                            {p.modificadores?.length > 0 && <div className="product-mods">Personalizable</div>}
                        </div>
                        <div className="product-actions">
                            <button className="btn-icon" onClick={(e) => { e.stopPropagation(); addToCart(p, 1, []); }}>+</button>
                        </div>
                    </div>
                ))}
            </div>

            {cartCount > 0 && (
                <div className="cart-bar" onClick={() => setView('cart')}>
                    <div className="cart-info">
                        <div className="cart-badge">{cartCount}</div>
                        <span className="cart-text">Ver pedido</span>
                    </div>
                    <div className="cart-total">${cartTotal.toFixed(2)}</div>
                </div>
            )}

            {detalle && (
                <div className="modal-overlay" onClick={() => setDetalle(null)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <div className="modal-handle" />
                        <ProductDetailModal product={detalle} onAdd={addToCart} onClose={() => setDetalle(null)} />
                    </div>
                </div>
            )}
        </>
    );
}

function ProductDetailModal({ product, onAdd, onClose }) {
    const [qty, setQty] = useState(1);
    const [selectedMods, setSelectedMods] = useState([]);
    const toggleMod = (m) => setSelectedMods(selectedMods.find(x => x.id === m.id) ? selectedMods.filter(x => x.id !== m.id) : [...selectedMods, m]);
    const modCost = selectedMods.reduce((s, m) => s + (m.costo_extra || 0), 0);
    const total = (product.precio_venta + modCost) * qty;

    return (
        <>
            <div className="modal-header">
                <h3>{product.descripcion}</h3>
                <button className="btn-icon" onClick={onClose}>✕</button>
            </div>
            <div className="modal-body">
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--accent)' }}>${product.precio_venta.toFixed(2)}</div>
                {product.modificadores?.length > 0 && (
                    <>
                        <div style={{ fontSize: '0.8rem', fontWeight: 600, margin: '14px 0 8px' }}>Personaliza</div>
                        <div className="mod-chips">
                            {product.modificadores.map(m => (
                                <span key={m.id} className={`mod-chip ${selectedMods.find(x => x.id === m.id) ? 'selected' : ''}`} onClick={() => toggleMod(m)}>
                                    {m.tipo === 'quitar' ? '❌' : '➕'} {m.nombre}
                                    {m.costo_extra > 0 && <span className="mod-price">+${m.costo_extra}</span>}
                                </span>
                            ))}
                        </div>
                    </>
                )}
                <div style={{ display: 'flex', justifyContent: 'center', margin: '16px 0' }}>
                    <div className="qty-stepper">
                        <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                        <span>{qty}</span>
                        <button onClick={() => setQty(qty + 1)}>+</button>
                    </div>
                </div>
            </div>
            <div className="modal-footer">
                <button className="btn btn-primary" onClick={() => onAdd(product, qty, selectedMods)}>
                    Agregar — ${total.toFixed(2)}
                </button>
            </div>
        </>
    );
}
