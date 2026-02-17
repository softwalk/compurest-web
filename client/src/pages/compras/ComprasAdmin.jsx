import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import api from '../../api/client.js';

export default function ComprasAdmin() {
    const [estadoFilter, setEstadoFilter] = useState('');
    const qp = estadoFilter ? `?estado=${estadoFilter}` : '';
    const { data: ordenes, reload } = useApi(`/compras${qp}`);
    const { data: proveedores } = useApi('/finanzas/proveedores');
    const { data: productos } = useApi('/productos');
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({});
    const [lineas, setLineas] = useState([]);
    const [detalle, setDetalle] = useState(null);

    function openNew() {
        setForm({ proveedor_id: '', fecha_entrega: '', notas: '' });
        setLineas([{ producto_id: '', cantidad: 1, precio_unitario: '' }]);
        setModal('new');
    }

    async function verDetalle(id) {
        const d = await api.get(`/compras/${id}`);
        setDetalle(d);
        setModal('detalle');
    }

    function addLinea() { setLineas([...lineas, { producto_id: '', cantidad: 1, precio_unitario: '' }]); }
    function removeLinea(i) { setLineas(lineas.filter((_, idx) => idx !== i)); }
    function updateLinea(i, field, value) {
        const updated = [...lineas];
        updated[i] = { ...updated[i], [field]: value };
        if (field === 'producto_id' && productos) {
            const prod = productos.find(p => p.id === parseInt(value));
            if (prod) updated[i].precio_unitario = prod.costo_unitario || prod.precio_venta;
        }
        setLineas(updated);
    }

    const totalLineas = lineas.reduce((s, l) => s + (l.cantidad || 1) * (parseFloat(l.precio_unitario) || 0), 0);

    async function guardar() {
        await api.post('/compras', {
            proveedor_id: parseInt(form.proveedor_id),
            fecha_entrega: form.fecha_entrega || null,
            notas: form.notas || null,
            lineas: lineas.filter(l => l.producto_id).map(l => ({
                producto_id: parseInt(l.producto_id),
                cantidad: parseFloat(l.cantidad) || 1,
                precio_unitario: parseFloat(l.precio_unitario) || 0,
            })),
        });
        setModal(null); reload();
    }

    async function recibir(id) {
        if (!confirm('¿Recibir esta orden? Se registrará la entrada de mercancía al inventario y se creará una CxP.')) return;
        await api.put(`/compras/${id}/recibir`, {});
        reload();
    }

    async function cancelar(id) {
        if (!confirm('¿Cancelar esta orden de compra?')) return;
        await api.put(`/compras/${id}/cancelar`);
        reload();
    }

    const pendientes = (ordenes || []).filter(o => o.estado === 'pendiente').length;
    const recibidas = (ordenes || []).filter(o => o.estado === 'recibida').length;
    const totalPendiente = (ordenes || []).filter(o => o.estado === 'pendiente').reduce((s, o) => s + (o.total || 0), 0);

    return (
        <>
            <div className="page-header"><h2>🛒 Compras</h2><p>Órdenes de compra a proveedores</p></div>

            <div className="stats-grid">
                <div className="stat-card warning"><div className="stat-value">{pendientes}</div><div className="stat-label">Pendientes</div></div>
                <div className="stat-card success"><div className="stat-value">{recibidas}</div><div className="stat-label">Recibidas</div></div>
                <div className="stat-card accent"><div className="stat-value">${totalPendiente.toFixed(0)}</div><div className="stat-label">Total Pendiente</div></div>
            </div>

            <div className="search-bar" style={{ gap: '0.5rem' }}>
                <select className="form-select" style={{ maxWidth: 160 }} value={estadoFilter} onChange={e => setEstadoFilter(e.target.value)}>
                    <option value="">Todos</option>
                    <option value="pendiente">Pendientes</option>
                    <option value="recibida">Recibidas</option>
                    <option value="cancelada">Canceladas</option>
                </select>
                <button className="btn btn-primary" onClick={openNew}>+ Nueva Orden de Compra</button>
            </div>

            <div className="data-table-wrapper">
                <table className="data-table">
                    <thead><tr><th>Folio</th><th>Proveedor</th><th>Fecha</th><th>Entrega</th><th className="text-right">Total</th><th>Estado</th><th>Acciones</th></tr></thead>
                    <tbody>
                        {ordenes && ordenes.map(o => (
                            <tr key={o.id}>
                                <td className="font-mono"><strong>{o.folio}</strong></td>
                                <td>{o.proveedor_nombre}</td>
                                <td className="text-muted">{o.fecha}</td>
                                <td>{o.fecha_entrega || '—'}</td>
                                <td className="text-right font-mono">${(o.total || 0).toFixed(2)}</td>
                                <td><span className={`badge badge-${o.estado === 'pendiente' ? 'warning' : o.estado === 'recibida' ? 'success' : o.estado === 'aprobada' ? 'info' : 'danger'}`}>{o.estado}</span></td>
                                <td>
                                    <div className="btn-group">
                                        <button className="btn btn-sm" onClick={() => verDetalle(o.id)} title="Ver detalle">🔍</button>
                                        {(o.estado === 'pendiente' || o.estado === 'aprobada') && <>
                                            <button className="btn btn-sm btn-success" onClick={() => recibir(o.id)} title="Recibir mercancía">📦 Recibir</button>
                                            <button className="btn btn-sm btn-danger" onClick={() => cancelar(o.id)} title="Cancelar">✕</button>
                                        </>}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {(!ordenes || ordenes.length === 0) && <div className="empty-state"><div className="empty-icon">🛒</div><h3>Sin órdenes de compra</h3><p>Crea una orden de compra para empezar</p></div>}

            {/* Modal: Nueva Orden de Compra */}
            {modal === 'new' && (
                <div className="modal-overlay" onClick={() => setModal(null)}>
                    <div className="modal" style={{ maxWidth: 700 }} onClick={e => e.stopPropagation()}>
                        <div className="modal-header"><h3>🛒 Nueva Orden de Compra</h3><button className="modal-close" onClick={() => setModal(null)}>✕</button></div>
                        <div className="form-row">
                            <div className="form-group" style={{ flex: 2 }}>
                                <label className="form-label">Proveedor</label>
                                <select className="form-select" value={form.proveedor_id} onChange={e => setForm({ ...form, proveedor_id: e.target.value })}>
                                    <option value="">Seleccionar...</option>
                                    {proveedores && proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Fecha Entrega</label>
                                <input type="date" className="form-input" value={form.fecha_entrega} onChange={e => setForm({ ...form, fecha_entrega: e.target.value })} />
                            </div>
                        </div>
                        <div className="form-group"><label className="form-label">Notas</label><input className="form-input" value={form.notas} onChange={e => setForm({ ...form, notas: e.target.value })} /></div>
                        <h4 style={{ margin: '0.75rem 0 0.5rem', fontSize: '0.9rem' }}>📦 Productos a Comprar</h4>
                        {lineas.map((l, i) => (
                            <div className="form-row" key={i} style={{ alignItems: 'flex-end' }}>
                                <div className="form-group" style={{ flex: 3 }}>
                                    <select className="form-select" value={l.producto_id} onChange={e => updateLinea(i, 'producto_id', e.target.value)}>
                                        <option value="">Producto...</option>
                                        {productos && productos.map(p => <option key={p.id} value={p.id}>{p.clave} — {p.descripcion}</option>)}
                                    </select>
                                </div>
                                <div className="form-group" style={{ flex: 1 }}>
                                    <input type="number" className="form-input" placeholder="Cant" value={l.cantidad} onChange={e => updateLinea(i, 'cantidad', e.target.value)} />
                                </div>
                                <div className="form-group" style={{ flex: 1 }}>
                                    <input type="number" className="form-input" placeholder="Costo" step="0.01" value={l.precio_unitario} onChange={e => updateLinea(i, 'precio_unitario', e.target.value)} />
                                </div>
                                <button className="btn btn-sm btn-danger" onClick={() => removeLinea(i)} style={{ marginBottom: '0.75rem' }}>✕</button>
                            </div>
                        ))}
                        <button className="btn btn-sm" onClick={addLinea} style={{ marginBottom: '0.75rem' }}>+ Agregar producto</button>
                        <div className="total-row"><span>Subtotal</span><span className="font-mono">${totalLineas.toFixed(2)}</span></div>
                        <div className="total-row"><span>IVA (16%)</span><span className="font-mono">${(totalLineas * 0.16).toFixed(2)}</span></div>
                        <div className="total-row grand"><span>Total</span><span>${(totalLineas * 1.16).toFixed(2)}</span></div>
                        <div className="modal-footer"><button className="btn" onClick={() => setModal(null)}>Cancelar</button><button className="btn btn-primary" onClick={guardar}>💾 Crear Orden</button></div>
                    </div>
                </div>
            )}

            {/* Modal: Detalle */}
            {modal === 'detalle' && detalle && (
                <div className="modal-overlay" onClick={() => setModal(null)}>
                    <div className="modal" style={{ maxWidth: 600 }} onClick={e => e.stopPropagation()}>
                        <div className="modal-header"><h3>🛒 Orden {detalle.folio}</h3><button className="modal-close" onClick={() => setModal(null)}>✕</button></div>
                        <div className="form-row" style={{ gap: '1rem', marginBottom: '0.75rem' }}>
                            <div><strong>Proveedor:</strong> {detalle.proveedor_nombre}</div>
                            <div><strong>Estado:</strong> <span className={`badge badge-${detalle.estado === 'pendiente' ? 'warning' : detalle.estado === 'recibida' ? 'success' : 'danger'}`}>{detalle.estado}</span></div>
                        </div>
                        {detalle.notas && <p className="text-muted" style={{ margin: '0 0 0.75rem', fontSize: '0.85rem' }}>📝 {detalle.notas}</p>}
                        <div className="data-table-wrapper">
                            <table className="data-table">
                                <thead><tr><th>Clave</th><th>Producto</th><th className="text-right">Cant</th><th className="text-right">Costo</th><th className="text-right">Importe</th></tr></thead>
                                <tbody>
                                    {detalle.lineas?.map(l => (
                                        <tr key={l.id}><td className="font-mono">{l.producto_clave}</td><td>{l.producto_nombre}</td><td className="text-right">{l.cantidad}</td><td className="text-right font-mono">${(l.precio_unitario || 0).toFixed(2)}</td><td className="text-right font-mono">${(l.importe || 0).toFixed(2)}</td></tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="total-row"><span>Subtotal</span><span className="font-mono">${(detalle.subtotal || 0).toFixed(2)}</span></div>
                        <div className="total-row"><span>IVA</span><span className="font-mono">${(detalle.iva || 0).toFixed(2)}</span></div>
                        <div className="total-row grand"><span>Total</span><span>${(detalle.total || 0).toFixed(2)}</span></div>
                        <div className="modal-footer"><button className="btn" onClick={() => setModal(null)}>Cerrar</button></div>
                    </div>
                </div>
            )}
        </>
    );
}
