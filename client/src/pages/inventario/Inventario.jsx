import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import api from '../../api/client.js';

export default function Inventario() {
    const [almacenId, setAlmacenId] = useState('');
    const [search, setSearch] = useState('');
    const { data: almacenes } = useApi('/inventario/almacenes');
    const { data: existencias, reload } = useApi(`/inventario/existencias?${almacenId ? `almacen_id=${almacenId}` : ''}&q=${search}`);
    const { data: movimientos } = useApi('/inventario/movimientos?limit=20');
    const [modal, setModal] = useState(false);
    const [form, setForm] = useState({});
    const { data: productos } = useApi('/productos');

    async function registrarMovimiento() {
        await api.post('/inventario/movimientos', {
            ...form,
            producto_id: parseInt(form.producto_id),
            almacen_id: parseInt(form.almacen_id),
            cantidad: parseFloat(form.cantidad),
            costo_unitario: parseFloat(form.costo_unitario) || 0,
        });
        setModal(false);
        reload();
    }

    return (
        <>
            <div className="page-header"><h2>📊 Inventarios</h2><p>Control de existencias y movimientos en 8 almacenes</p></div>

            <div className="search-bar">
                <select className="form-select" style={{ maxWidth: 200 }} value={almacenId} onChange={e => setAlmacenId(e.target.value)}>
                    <option value="">Todos los almacenes</option>
                    {almacenes && almacenes.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </select>
                <input className="form-input" placeholder="Buscar producto..." value={search} onChange={e => setSearch(e.target.value)} />
                <button className="btn btn-primary" onClick={() => { setForm({ tipo: 'entrada_compra', almacen_id: almacenId || '1', producto_id: '', cantidad: '', costo_unitario: '' }); setModal(true); }}>
                    + Movimiento
                </button>
            </div>

            <div className="grid-2">
                <div className="card">
                    <div className="card-header"><h3>📦 Existencias</h3></div>
                    <div className="data-table-wrapper">
                        <table className="data-table">
                            <thead><tr><th>Clave</th><th>Producto</th><th>Almacén</th><th className="text-right">Cantidad</th><th className="text-right">Reorden</th></tr></thead>
                            <tbody>
                                {existencias && existencias.map(e => (
                                    <tr key={e.id}>
                                        <td className="font-mono">{e.clave}</td>
                                        <td>{e.descripcion}</td>
                                        <td className="text-muted">{e.almacen_nombre}</td>
                                        <td className={`text-right font-mono ${e.cantidad <= e.punto_reorden ? 'text-danger' : ''}`}>{e.cantidad}</td>
                                        <td className="text-right font-mono text-muted">{e.punto_reorden || '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header"><h3>📋 Últimos Movimientos</h3></div>
                    <div className="consumos-list">
                        {movimientos && movimientos.map(m => (
                            <div key={m.id} className="consumo-item">
                                <div className="consumo-info">
                                    <div className="consumo-nombre">{m.producto_nombre}</div>
                                    <div className="consumo-detalle">{m.almacen_nombre} · {m.tipo.replace(/_/g, ' ')}</div>
                                </div>
                                <div className={`consumo-importe ${m.tipo.startsWith('entrada') ? 'text-success' : 'text-danger'}`}>
                                    {m.tipo.startsWith('entrada') ? '+' : '-'}{m.cantidad}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {modal && (
                <div className="modal-overlay" onClick={() => setModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header"><h3>➕ Registrar Movimiento</h3><button className="modal-close" onClick={() => setModal(false)}>✕</button></div>
                        <div className="form-group">
                            <label className="form-label">Tipo</label>
                            <select className="form-select" value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}>
                                <option value="entrada_compra">Entrada por Compra</option>
                                <option value="entrada_traspaso">Entrada por Traspaso</option>
                                <option value="entrada_produccion">Entrada por Producción</option>
                                <option value="entrada_ajuste">Entrada por Ajuste</option>
                                <option value="salida_venta">Salida por Venta</option>
                                <option value="salida_traspaso">Salida por Traspaso</option>
                                <option value="salida_desperdicio">Salida por Desperdicio</option>
                                <option value="salida_ajuste">Salida por Ajuste</option>
                            </select>
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">Producto</label>
                                <select className="form-select" value={form.producto_id} onChange={e => setForm({ ...form, producto_id: e.target.value })}>
                                    <option value="">Seleccionar...</option>
                                    {productos && productos.map(p => <option key={p.id} value={p.id}>{p.clave} — {p.descripcion}</option>)}
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Almacén</label>
                                <select className="form-select" value={form.almacen_id} onChange={e => setForm({ ...form, almacen_id: e.target.value })}>
                                    {almacenes && almacenes.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                                </select>
                            </div>
                        </div>
                        <div className="form-row">
                            <div className="form-group"><label className="form-label">Cantidad</label><input type="number" className="form-input" value={form.cantidad} onChange={e => setForm({ ...form, cantidad: e.target.value })} /></div>
                            <div className="form-group"><label className="form-label">Costo Unitario</label><input type="number" className="form-input" value={form.costo_unitario} onChange={e => setForm({ ...form, costo_unitario: e.target.value })} step="0.01" /></div>
                        </div>
                        <div className="modal-footer"><button className="btn" onClick={() => setModal(false)}>Cancelar</button><button className="btn btn-primary" onClick={registrarMovimiento}>💾 Registrar</button></div>
                    </div>
                </div>
            )}
        </>
    );
}
