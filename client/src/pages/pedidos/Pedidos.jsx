import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import api from '../../api/client.js';

export default function Pedidos() {
    const [estadoFilter, setEstadoFilter] = useState('');
    const qp = estadoFilter ? `?estado=${estadoFilter}` : '';
    const { data: pedidos, reload } = useApi(`/pedidos${qp}`);
    const { data: clientes } = useApi('/finanzas/clientes');
    const { data: personal } = useApi('/personal');
    const { data: productos } = useApi('/productos');
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({});
    const [lineas, setLineas] = useState([]);
    const [detalle, setDetalle] = useState(null);

    function openNew() {
        setForm({ cliente_id: '', vendedor_id: '', fecha_entrega: '' });
        setLineas([{ producto_id: '', cantidad: 1, precio_unitario: '' }]);
        setModal('new');
    }

    async function verDetalle(id) {
        const d = await api.get(`/pedidos/${id}`);
        setDetalle(d);
        setModal('detalle');
    }

    function addLinea() {
        setLineas([...lineas, { producto_id: '', cantidad: 1, precio_unitario: '' }]);
    }

    function removeLinea(i) {
        setLineas(lineas.filter((_, idx) => idx !== i));
    }

    function updateLinea(i, field, value) {
        const updated = [...lineas];
        updated[i] = { ...updated[i], [field]: value };
        // Auto-set price from product
        if (field === 'producto_id' && productos) {
            const prod = productos.find(p => p.id === parseInt(value));
            if (prod) updated[i].precio_unitario = prod.precio_venta;
        }
        setLineas(updated);
    }

    const totalLineas = lineas.reduce((s, l) => s + (l.cantidad || 1) * (parseFloat(l.precio_unitario) || 0), 0);

    async function guardar() {
        await api.post('/pedidos', {
            cliente_id: form.cliente_id ? parseInt(form.cliente_id) : null,
            vendedor_id: form.vendedor_id ? parseInt(form.vendedor_id) : null,
            fecha_entrega: form.fecha_entrega || null,
            lineas: lineas.filter(l => l.producto_id).map(l => ({
                producto_id: parseInt(l.producto_id),
                cantidad: parseFloat(l.cantidad) || 1,
                precio_unitario: parseFloat(l.precio_unitario) || 0,
            })),
        });
        setModal(null); reload();
    }

    async function liquidar(id) {
        if (!confirm('¿Liquidar este pedido?')) return;
        await api.put(`/pedidos/${id}/liquidar`);
        reload();
    }

    async function cancelar(id) {
        if (!confirm('¿Cancelar este pedido?')) return;
        await api.put(`/pedidos/${id}/cancelar`);
        reload();
    }

    const activos = pedidos?.filter(p => p.estado === 'activo') || [];
    const liquidados = pedidos?.filter(p => p.estado === 'liquidado') || [];
    const totalPedidos = activos.reduce((s, p) => s + (p.total || 0), 0);

    return (
        <>
            <div className="page-header"><h2>📋 Pedidos</h2><p>Gestión de pedidos de clientes</p></div>

            <div className="stats-grid">
                <div className="stat-card warning"><div className="stat-value">{activos.length}</div><div className="stat-label">Activos</div></div>
                <div className="stat-card success"><div className="stat-value">{liquidados.length}</div><div className="stat-label">Liquidados</div></div>
                <div className="stat-card accent"><div className="stat-value">${totalPedidos.toFixed(0)}</div><div className="stat-label">Total Pendiente</div></div>
            </div>

            <div className="search-bar" style={{ gap: '0.5rem' }}>
                <select className="form-select" style={{ maxWidth: 160 }} value={estadoFilter} onChange={e => setEstadoFilter(e.target.value)}>
                    <option value="">Todos</option>
                    <option value="activo">Activos</option>
                    <option value="liquidado">Liquidados</option>
                    <option value="cancelado">Cancelados</option>
                </select>
                <button className="btn btn-primary" onClick={openNew}>+ Nuevo Pedido</button>
            </div>

            <div className="data-table-wrapper">
                <table className="data-table">
                    <thead><tr><th>Folio</th><th>Cliente</th><th>Vendedor</th><th>Fecha</th><th>Entrega</th><th className="text-right">Total</th><th>Estado</th><th>Acciones</th></tr></thead>
                    <tbody>
                        {pedidos && pedidos.map(p => (
                            <tr key={p.id}>
                                <td className="font-mono"><strong>{p.folio}</strong></td>
                                <td>{p.cliente_nombre || '—'}</td>
                                <td>{p.vendedor_nombre || '—'}</td>
                                <td className="text-muted">{p.fecha_recibido}</td>
                                <td>{p.fecha_entrega || '—'}</td>
                                <td className="text-right font-mono">${(p.total || 0).toFixed(2)}</td>
                                <td><span className={`badge badge-${p.estado === 'activo' ? 'success' : p.estado === 'liquidado' ? 'info' : 'danger'}`}>{p.estado}</span></td>
                                <td>
                                    <div className="btn-group">
                                        <button className="btn btn-sm" onClick={() => verDetalle(p.id)} title="Ver detalle">🔍</button>
                                        {p.estado === 'activo' && <>
                                            <button className="btn btn-sm btn-success" onClick={() => liquidar(p.id)} title="Liquidar">✅</button>
                                            <button className="btn btn-sm btn-danger" onClick={() => cancelar(p.id)} title="Cancelar">✕</button>
                                        </>}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {(!pedidos || pedidos.length === 0) && <div className="empty-state"><div className="empty-icon">📋</div><h3>Sin pedidos</h3><p>Los pedidos aparecerán aquí</p></div>}

            {/* Modal crear pedido */}
            {modal === 'new' && (
                <div className="modal-overlay" onClick={() => setModal(null)}>
                    <div className="modal" style={{ maxWidth: 700 }} onClick={e => e.stopPropagation()}>
                        <div className="modal-header"><h3>➕ Nuevo Pedido</h3><button className="modal-close" onClick={() => setModal(null)}>✕</button></div>
                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">Cliente</label>
                                <select className="form-select" value={form.cliente_id} onChange={e => setForm({ ...form, cliente_id: e.target.value })}>
                                    <option value="">Seleccionar...</option>
                                    {clientes && clientes.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Vendedor</label>
                                <select className="form-select" value={form.vendedor_id} onChange={e => setForm({ ...form, vendedor_id: e.target.value })}>
                                    <option value="">Seleccionar...</option>
                                    {personal && personal.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Fecha Entrega</label>
                                <input type="date" className="form-input" value={form.fecha_entrega} onChange={e => setForm({ ...form, fecha_entrega: e.target.value })} />
                            </div>
                        </div>
                        <h4 style={{ margin: '0.75rem 0 0.5rem', fontSize: '0.9rem' }}>📦 Líneas del Pedido</h4>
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
                                    <input type="number" className="form-input" placeholder="Precio" step="0.01" value={l.precio_unitario} onChange={e => updateLinea(i, 'precio_unitario', e.target.value)} />
                                </div>
                                <button className="btn btn-sm btn-danger" onClick={() => removeLinea(i)} style={{ marginBottom: '0.75rem' }}>✕</button>
                            </div>
                        ))}
                        <button className="btn btn-sm" onClick={addLinea} style={{ marginBottom: '0.75rem' }}>+ Agregar línea</button>
                        <div className="total-row grand"><span>Total estimado</span><span>${totalLineas.toFixed(2)} + IVA</span></div>
                        <div className="modal-footer"><button className="btn" onClick={() => setModal(null)}>Cancelar</button><button className="btn btn-primary" onClick={guardar}>💾 Crear Pedido</button></div>
                    </div>
                </div>
            )}

            {/* Modal detalle pedido */}
            {modal === 'detalle' && detalle && (
                <div className="modal-overlay" onClick={() => setModal(null)}>
                    <div className="modal" style={{ maxWidth: 600 }} onClick={e => e.stopPropagation()}>
                        <div className="modal-header"><h3>📋 Pedido {detalle.folio}</h3><button className="modal-close" onClick={() => setModal(null)}>✕</button></div>
                        <div className="form-row" style={{ gap: '1rem', marginBottom: '0.75rem' }}>
                            <div><strong>Cliente:</strong> {detalle.cliente_nombre || '—'}</div>
                            <div><strong>Vendedor:</strong> {detalle.vendedor_nombre || '—'}</div>
                            <div><strong>Estado:</strong> <span className={`badge badge-${detalle.estado === 'activo' ? 'success' : detalle.estado === 'liquidado' ? 'info' : 'danger'}`}>{detalle.estado}</span></div>
                        </div>
                        <div className="data-table-wrapper">
                            <table className="data-table">
                                <thead><tr><th>Clave</th><th>Producto</th><th className="text-right">Cant</th><th className="text-right">P.U.</th><th className="text-right">Importe</th></tr></thead>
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
