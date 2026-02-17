import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

export default function Delivery() {
    const nav = useNavigate();
    const location = useLocation();
    const [cart, setCart] = useState(location.state?.cart || []);
    const [zonas, setZonas] = useState([]);
    const [zonaSeleccionada, setZonaSeleccionada] = useState(null);
    const [direccion, setDireccion] = useState('');
    const [nombre, setNombre] = useState('');
    const [telefono, setTelefono] = useState('');
    const [notas, setNotas] = useState('');
    const [formaPago, setFormaPago] = useState('efectivo');
    const [step, setStep] = useState(cart.length > 0 ? 'address' : 'menu');
    const [productos, setProductos] = useState([]);
    const [ordenCreada, setOrdenCreada] = useState(null);
    const [propinaPct, setPropinaPct] = useState(0);

    useEffect(() => {
        fetch('/api/delivery/zonas').then(r => r.json()).then(setZonas);
        if (cart.length === 0) {
            // Use stock-aware menu so customers can't order unavailable items
            fetch('/api/stock-control/menu-disponible').then(r => r.json()).then(data => {
                const allProds = [];
                Object.entries(data.menu || {}).forEach(([grupo, items]) => {
                    items.forEach(item => allProds.push({ ...item, descripcion: item.nombre, tipo: 'terminado' }));
                });
                setProductos(allProds);
            }).catch(() => {
                fetch('/api/productos').then(r => r.json()).then(d => setProductos(d.filter(p => p.tipo === 'terminado')));
            });
        }
    }, []);

    const cartTotal = cart.reduce((s, c) => s + (c.precio_final || c.precio_venta) * c.qty, 0);
    const envio = zonaSeleccionada ? zonas.find(z => z.id === zonaSeleccionada)?.costo_envio || 0 : 0;
    const cartCount = cart.reduce((s, c) => s + c.qty, 0);

    const addToCart = (prod) => {
        const existing = cart.find(c => c.id === prod.id);
        if (existing) { setCart(cart.map(c => c.id === prod.id ? { ...c, qty: c.qty + 1 } : c)); }
        else { setCart([...cart, { ...prod, qty: 1, precio_final: prod.precio_venta, mods: [] }]); }
    };

    const handlePedir = async () => {
        const items = cart.map(c => ({ producto_id: c.id, cantidad: c.qty, modificadores: c.mods?.map(m => m.nombre) || [] }));
        const res = await fetch('/api/ordenes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                tipo: 'delivery', items, cliente_nombre: nombre, cliente_telefono: telefono,
                direccion_entrega: direccion, zona_entrega_id: zonaSeleccionada, notas, forma_pago: formaPago
            })
        });
        const data = await res.json();
        setOrdenCreada(data);
    };

    if (ordenCreada) {
        return (
            <>
                <div className="page-header"><h2>¡Pedido Enviado!</h2></div>
                <div className="card">
                    <div className="card-body" style={{ textAlign: 'center', padding: '30px 20px' }}>
                        <div style={{ fontSize: '4rem', marginBottom: 16 }}>🛵</div>
                        <h3 style={{ fontSize: '1.1rem', marginBottom: 8 }}>Tu pedido está en camino</h3>
                        <p className="text-muted" style={{ fontSize: '0.82rem' }}>
                            Orden #{ordenCreada.id} · Tiempo estimado: ~{ordenCreada.tiempo_estimado} min
                        </p>
                        <div className="order-total mt-2">
                            <span>Total</span>
                            <span className="text-accent">${ordenCreada.total?.toFixed(2)}</span>
                        </div>
                        <button className="btn btn-primary mt-2" onClick={() => nav(`/tracking/${ordenCreada.id}`)}>
                            Seguir mi pedido →
                        </button>
                        <button className="btn btn-outline mt-1" onClick={() => { setOrdenCreada(null); setCart([]); setStep('menu'); }}>
                            Nuevo pedido
                        </button>
                    </div>
                </div>
            </>
        );
    }

    if (step === 'menu') {
        return (
            <>
                <div className="page-header">
                    <h2>Pedir a Domicilio</h2>
                    <p>Elige tus productos</p>
                </div>
                <div className="px-container">
                    {productos.map(p => (
                        <div key={p.id} className="product-card">
                            <div className="product-image">🍽️</div>
                            <div className="product-info">
                                <h4>{p.descripcion || p.nombre}</h4>
                                <div className="product-price">${(p.precio_venta || p.precio || 0).toFixed(2)}</div>
                            </div>
                            <div className="product-actions">
                                <button className="btn-icon" onClick={() => addToCart(p)}>+</button>
                            </div>
                        </div>
                    ))}
                </div>
                {cartCount > 0 && (
                    <div className="cart-bar" onClick={() => setStep('address')}>
                        <div className="cart-info">
                            <div className="cart-badge">{cartCount}</div>
                            <span className="cart-text">Continuar</span>
                        </div>
                        <div className="cart-total">${cartTotal.toFixed(2)}</div>
                    </div>
                )}
            </>
        );
    }

    if (step === 'address') {
        return (
            <>
                <div className="page-header">
                    <h2>Datos de Entrega</h2>
                    <p>{cartCount} productos · ${cartTotal.toFixed(2)}</p>
                </div>
                <div className="card">
                    <div className="card-body">
                        <div className="form-group">
                            <label>📍 Dirección de entrega</label>
                            <textarea rows="2" placeholder="Calle, número, colonia, CP" value={direccion} onChange={e => setDireccion(e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label>🗺️ Zona de entrega</label>
                            {zonas.map(z => (
                                <div key={z.id} className={`payment-option ${zonaSeleccionada === z.id ? 'selected' : ''}`} onClick={() => setZonaSeleccionada(z.id)}>
                                    <span className="pay-icon">📍</span>
                                    <div style={{ flex: 1 }}>
                                        <div className="pay-label">{z.nombre}</div>
                                        <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>~{z.tiempo_estimado} min</div>
                                    </div>
                                    <span style={{ fontWeight: 700, color: 'var(--accent)' }}>+${z.costo_envio.toFixed(2)}</span>
                                </div>
                            ))}
                        </div>
                        <div className="form-group">
                            <label>👤 Nombre</label>
                            <input type="text" placeholder="Tu nombre" value={nombre} onChange={e => setNombre(e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label>📞 Teléfono</label>
                            <input type="tel" placeholder="55 1234 5678" value={telefono} onChange={e => setTelefono(e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label>📝 Notas (opcional)</label>
                            <input type="text" placeholder="Departamento, referencia, etc." value={notas} onChange={e => setNotas(e.target.value)} />
                        </div>
                        <button className="btn btn-primary mt-1" disabled={!direccion || !zonaSeleccionada || !nombre || !telefono} onClick={() => setStep('checkout')}>
                            Ir al pago →
                        </button>
                    </div>
                </div>
            </>
        );
    }

    // Checkout step
    const propina = cartTotal * (propinaPct / 100);
    const grandTotal = cartTotal * 1.16 + envio + propina;

    return (
        <>
            <div className="page-header">
                <h2>Confirmar Pedido</h2>
            </div>
            <div className="card">
                <div className="card-header"><h3>🛒 Tu pedido</h3></div>
                <div className="card-body">
                    {cart.map((c, i) => (
                        <div key={i} className="order-line">
                            <div>
                                <span className="item-qty">{c.qty}x</span>
                                {c.descripcion}
                                {c.mods?.length > 0 && <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{c.mods.map(m => m.nombre).join(', ')}</div>}
                            </div>
                            <span className="item-price">${((c.precio_final || c.precio_venta) * c.qty).toFixed(2)}</span>
                        </div>
                    ))}

                    <div className="divider" />
                    <div className="order-line"><span>Subtotal</span><span>${cartTotal.toFixed(2)}</span></div>
                    <div className="order-line"><span>IVA (16%)</span><span>${(cartTotal * 0.16).toFixed(2)}</span></div>
                    <div className="order-line"><span>Envío</span><span>${envio.toFixed(2)}</span></div>
                </div>
            </div>

            {/* Tip percentage options */}
            <div className="card">
                <div className="card-header"><h3>💝 Propina</h3></div>
                <div className="card-body">
                    <div style={{ display: 'flex', gap: 8 }}>
                        {[0, 10, 15, 20].map(pct => (
                            <button key={pct} style={{
                                flex: 1, padding: '12px 4px', borderRadius: 12, fontWeight: 700, fontSize: '0.85rem',
                                border: `2px solid ${propinaPct === pct ? 'var(--accent)' : 'var(--glass-border)'}`,
                                background: propinaPct === pct ? 'rgba(59,130,246,0.15)' : 'var(--glass)',
                                color: propinaPct === pct ? 'var(--accent)' : 'var(--text-secondary)',
                                cursor: 'pointer'
                            }} onClick={() => setPropinaPct(pct)}>
                                {pct === 0 ? 'Sin' : `${pct}%`}
                            </button>
                        ))}
                    </div>
                    {propina > 0 && (
                        <div style={{ textAlign: 'center', padding: '8px 0', fontSize: '0.82rem', color: 'var(--success)', fontWeight: 600 }}>
                            Propina: ${propina.toFixed(2)}
                        </div>
                    )}
                </div>
            </div>

            <div className="card">
                <div className="card-header"><h3>💳 Forma de pago</h3></div>
                <div className="card-body">
                    <div className="payment-options">
                        {[['efectivo', '💵', 'Efectivo'], ['tarjeta', '💳', 'Tarjeta al entregar'], ['transferencia', '📱', 'Transferencia']].map(([val, icon, label]) => (
                            <div key={val} className={`payment-option ${formaPago === val ? 'selected' : ''}`} onClick={() => setFormaPago(val)}>
                                <span className="pay-icon">{icon}</span>
                                <span className="pay-label">{label}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Grand total */}
            <div className="card">
                <div className="card-body" style={{ textAlign: 'center' }}>
                    <div className="order-total">
                        <span>Total</span>
                        <span>${grandTotal.toFixed(2)}</span>
                    </div>
                </div>
            </div>

            <div className="px-container mb-2">
                <button className="btn btn-primary" onClick={handlePedir}>
                    🛵 Confirmar Pedido — ${grandTotal.toFixed(2)}
                </button>
                <button className="btn btn-outline mt-1" onClick={() => setStep('address')}>← Volver</button>
            </div>
        </>
    );
}
