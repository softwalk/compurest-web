import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import api from '../../api/client.js';

export default function Productos() {
    const [search, setSearch] = useState('');
    const [tipo, setTipo] = useState('');
    const { data: productos, reload } = useApi(`/productos?q=${search}&${tipo ? `tipo=${tipo}` : ''}`);
    const { data: grupos } = useApi('/productos/grupos');
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({});

    function openNew() {
        setForm({ clave: '', descripcion: '', grupo_id: '', tipo: 'terminado', unidad: 'pza', precio_venta: '', costo_unitario: '' });
        setModal('new');
    }

    function openEdit(p) {
        setForm({ ...p, grupo_id: p.grupo_id || '' });
        setModal('edit');
    }

    async function guardar() {
        if (modal === 'new') {
            await api.post('/productos', { ...form, precio_venta: parseFloat(form.precio_venta) || 0, costo_unitario: parseFloat(form.costo_unitario) || 0, grupo_id: form.grupo_id ? parseInt(form.grupo_id) : null });
        } else {
            await api.put(`/productos/${form.id}`, { ...form, precio_venta: parseFloat(form.precio_venta) || 0, costo_unitario: parseFloat(form.costo_unitario) || 0, grupo_id: form.grupo_id ? parseInt(form.grupo_id) : null });
        }
        setModal(null);
        reload();
    }

    async function eliminar(id) {
        if (!confirm('¿Dar de baja este producto?')) return;
        await api.del(`/productos/${id}`);
        reload();
    }

    return (
        <>
            <div className="page-header">
                <h2>📦 Catálogo de Productos e Insumos</h2>
                <p>Gestión de productos terminados, subproductos e insumos base</p>
            </div>

            <div className="search-bar">
                <input className="form-input" placeholder="Buscar por clave o descripción..." value={search} onChange={e => setSearch(e.target.value)} />
                <select className="form-select" style={{ maxWidth: 200 }} value={tipo} onChange={e => setTipo(e.target.value)}>
                    <option value="">Todos los tipos</option>
                    <option value="terminado">Terminados</option>
                    <option value="subproducto">Subproductos</option>
                    <option value="insumo">Insumos</option>
                </select>
                <button className="btn btn-primary" onClick={openNew}>+ Nuevo Producto</button>
            </div>

            <div className="data-table-wrapper">
                <table className="data-table">
                    <thead>
                        <tr>
                            <th>Clave</th>
                            <th>Descripción</th>
                            <th>Tipo</th>
                            <th>Grupo</th>
                            <th>Unidad</th>
                            <th className="text-right">Precio Venta</th>
                            <th className="text-right">Costo</th>
                            <th>Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
                        {productos && productos.map(p => (
                            <tr key={p.id}>
                                <td><strong className="font-mono">{p.clave}</strong></td>
                                <td>{p.descripcion}</td>
                                <td><span className={`badge badge-${p.tipo === 'terminado' ? 'success' : p.tipo === 'subproducto' ? 'warning' : 'info'}`}>{p.tipo}</span></td>
                                <td className="text-muted">{p.grupo_nombre || '—'}</td>
                                <td>{p.unidad}</td>
                                <td className="text-right font-mono">${(p.precio_venta || 0).toFixed(2)}</td>
                                <td className="text-right font-mono">${(p.costo_unitario || 0).toFixed(2)}</td>
                                <td>
                                    <div className="btn-group">
                                        <button className="btn btn-sm" onClick={() => openEdit(p)}>✏️</button>
                                        <button className="btn btn-sm btn-danger" onClick={() => eliminar(p.id)}>🗑️</button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {modal && (
                <div className="modal-overlay" onClick={() => setModal(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>{modal === 'new' ? '➕ Nuevo Producto' : '✏️ Editar Producto'}</h3>
                            <button className="modal-close" onClick={() => setModal(null)}>✕</button>
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">Clave</label>
                                <input className="form-input" value={form.clave || ''} onChange={e => setForm({ ...form, clave: e.target.value })} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Tipo</label>
                                <select className="form-select" value={form.tipo || ''} onChange={e => setForm({ ...form, tipo: e.target.value })}>
                                    <option value="terminado">Terminado</option>
                                    <option value="subproducto">Subproducto</option>
                                    <option value="insumo">Insumo</option>
                                </select>
                            </div>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Descripción</label>
                            <input className="form-input" value={form.descripcion || ''} onChange={e => setForm({ ...form, descripcion: e.target.value })} />
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">Grupo</label>
                                <select className="form-select" value={form.grupo_id || ''} onChange={e => setForm({ ...form, grupo_id: e.target.value })}>
                                    <option value="">— Sin grupo —</option>
                                    {grupos && grupos.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Unidad</label>
                                <input className="form-input" value={form.unidad || ''} onChange={e => setForm({ ...form, unidad: e.target.value })} />
                            </div>
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">Precio de Venta</label>
                                <input type="number" className="form-input" value={form.precio_venta || ''} onChange={e => setForm({ ...form, precio_venta: e.target.value })} step="0.01" />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Costo Unitario</label>
                                <input type="number" className="form-input" value={form.costo_unitario || ''} onChange={e => setForm({ ...form, costo_unitario: e.target.value })} step="0.01" />
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button className="btn" onClick={() => setModal(null)}>Cancelar</button>
                            <button className="btn btn-primary" onClick={guardar}>💾 Guardar</button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
