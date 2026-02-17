import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const API = '/api';

export default function Menu() {
    const nav = useNavigate();
    const [productos, setProductos] = useState([]);
    const [grupos, setGrupos] = useState([]);
    const [filtro, setFiltro] = useState(null);
    const [cart, setCart] = useState([]);
    const [detalle, setDetalle] = useState(null);

    useEffect(() => {
        // Use stock-aware menu endpoint that auto-filters 86'd and out-of-stock items
        fetch(`${API}/stock-control/menu-disponible`).then(r => r.json()).then(data => {
            // Flatten grouped menu into product list
            const allProds = [];
            Object.entries(data.menu || {}).forEach(([grupo, items]) => {
                items.forEach(item => allProds.push({ ...item, grupo_nombre: grupo, descripcion: item.nombre }));
            });
            setProductos(allProds);
            // Build pseudo-grupos from menu keys
            const glist = Object.keys(data.menu || {}).map((name, i) => ({ id: name, nombre: name }));
            setGrupos(glist);
        }).catch(() => {
            // Fallback to raw API
            fetch(`${API}/productos`).then(r => r.json()).then(data => setProductos(data.filter(p => p.tipo === 'terminado')));
            fetch(`${API}/tablas/grupos`).then(r => r.json()).then(setGrupos);
        });
    }, []);

    const addToCart = (prod, qty = 1, mods = []) => {
        const existing = cart.find(c => c.id === prod.id && JSON.stringify(c.mods) === JSON.stringify(mods));
        if (existing) {
            setCart(cart.map(c => c === existing ? { ...c, qty: c.qty + qty } : c));
        } else {
            const modCost = mods.reduce((s, m) => s + (m.costo_extra || 0), 0);
            setCart([...cart, { ...prod, qty, mods, precio_final: prod.precio_venta + modCost }]);
        }
        setDetalle(null);
    };

    const removeFromCart = (idx) => setCart(cart.filter((_, i) => i !== idx));
    const cartTotal = cart.reduce((s, c) => s + c.precio_final * c.qty, 0);
    const cartCount = cart.reduce((s, c) => s + c.qty, 0);

    const filtered = filtro ? productos.filter(p => p.grupo_nombre === filtro || p.grupo_id === filtro) : productos;

    const emojis = { 'BEBIDAS': '🍹', 'PLATILLOS': '🍽️', 'POSTRES': '🍰', 'ENTRADAS': '🥗' };
    const getEmoji = (g) => emojis[g?.toUpperCase()] || '🍴';

    return (
        <>
            <div className="page-header">
                <h2>Nuestro Menú</h2>
                <p>{productos.length} productos disponibles</p>
            </div>

            <div className="category-tabs">
                <div className={`category-tab ${!filtro ? 'active' : ''}`} onClick={() => setFiltro(null)}>Todos</div>
                {grupos.map(g => (
                    <div key={g.id} className={`category-tab ${filtro === g.id ? 'active' : ''}`} onClick={() => setFiltro(g.id)}>
                        {g.nombre}
                    </div>
                ))}
            </div>

            <div className="px-container">
                {filtered.map(p => (
                    <div key={p.id} className="product-card" onClick={() => setDetalle(p)}>
                        <div className="product-image">{getEmoji(grupos.find(g => g.id === p.grupo_id)?.nombre)}</div>
                        <div className="product-info">
                            <h4>{p.descripcion || p.nombre}</h4>
                            <div className="product-desc">{p.clave} {p.unidad ? `· ${p.unidad}` : ''}</div>
                            <div className="product-price">${(p.precio_venta || p.precio || 0).toFixed(2)}</div>
                        </div>
                        <div className="product-actions">
                            <button className="btn-icon" onClick={(e) => { e.stopPropagation(); addToCart(p); }}>+</button>
                        </div>
                    </div>
                ))}
                {filtered.length === 0 && (
                    <div className="empty-state">
                        <div className="empty-icon">🍽️</div>
                        <h3>Sin productos</h3>
                        <p>No hay productos en esta categoría</p>
                    </div>
                )}
            </div>

            {cartCount > 0 && (
                <div className="cart-bar" onClick={() => nav('/delivery', { state: { cart } })}>
                    <div className="cart-info">
                        <div className="cart-badge">{cartCount}</div>
                        <span className="cart-text">Ver carrito</span>
                    </div>
                    <div className="cart-total">${cartTotal.toFixed(2)}</div>
                </div>
            )}

            {/* Product Detail Modal */}
            {detalle && <ProductDetail product={detalle} onAdd={addToCart} onClose={() => setDetalle(null)} />}
        </>
    );
}

function ProductDetail({ product, onAdd, onClose }) {
    const [qty, setQty] = useState(1);
    const [mods, setMods] = useState([]);
    const [availMods, setAvailMods] = useState([]);

    useEffect(() => {
        // Graceful: try to load modifiers but don't break if endpoint unavailable
        if (product.modificadores) {
            setAvailMods(product.modificadores);
        }
    }, [product.id]);

    const toggleMod = (mod) => {
        setMods(mods.find(m => m.id === mod.id) ? mods.filter(m => m.id !== mod.id) : [...mods, mod]);
    };

    const modCost = mods.reduce((s, m) => s + (m.costo_extra || 0), 0);
    const total = (product.precio_venta + modCost) * qty;

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
                <div className="modal-handle" />
                <div className="modal-header">
                    <h3>{product.descripcion}</h3>
                    <button className="btn-icon" onClick={onClose}>✕</button>
                </div>
                <div className="modal-body">
                    <div style={{ textAlign: 'center', fontSize: '3rem', padding: '16px 0' }}>🍽️</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 16 }}>
                        {product.clave} · {product.unidad}
                    </div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--accent)', marginBottom: 16 }}>
                        ${product.precio_venta.toFixed(2)}
                    </div>

                    {availMods.length > 0 && (
                        <>
                            <div style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: 8 }}>Personaliza tu pedido</div>
                            <div className="mod-chips">
                                {availMods.map(m => (
                                    <span key={m.id} className={`mod-chip ${mods.find(x => x.id === m.id) ? 'selected' : ''}`} onClick={() => toggleMod(m)}>
                                        {m.tipo === 'quitar' ? '❌ ' : '➕ '}{m.nombre}
                                        {m.costo_extra > 0 && <span className="mod-price">+${m.costo_extra}</span>}
                                    </span>
                                ))}
                            </div>
                        </>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, margin: '20px 0' }}>
                        <div className="qty-stepper">
                            <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                            <span>{qty}</span>
                            <button onClick={() => setQty(qty + 1)}>+</button>
                        </div>
                    </div>
                </div>
                <div className="modal-footer">
                    <button className="btn btn-primary" onClick={() => onAdd(product, qty, mods)}>
                        Agregar — ${total.toFixed(2)}
                    </button>
                </div>
            </div>
        </div>
    );
}
