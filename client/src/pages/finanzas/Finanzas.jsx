import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import api from '../../api/client.js';

export default function Finanzas() {
    const [tab, setTab] = useState('cxc');
    const { data: cxc, reload: reloadCxC } = useApi('/finanzas/cxc');
    const { data: cxp, reload: reloadCxP } = useApi('/finanzas/cxp');
    const { data: polizas, reload: reloadPol } = useApi('/finanzas/polizas');
    const { data: clientes } = useApi('/finanzas/clientes');
    const { data: proveedores } = useApi('/finanzas/proveedores');
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({});
    const [abonoId, setAbonoId] = useState(null);
    const [abonoMonto, setAbonoMonto] = useState('');
    const [abonoTipo, setAbonoTipo] = useState('');

    // Summary calculations
    const cxcPendiente = (cxc || []).filter(c => c.estado === 'pendiente').reduce((s, c) => s + (c.saldo || 0), 0);
    const cxpPendiente = (cxp || []).filter(c => c.estado === 'pendiente').reduce((s, c) => s + (c.saldo || 0), 0);

    function openAbono(id, tipo) {
        setAbonoId(id); setAbonoTipo(tipo); setAbonoMonto('');
        setModal('abono');
    }

    async function abonar() {
        const monto = parseFloat(abonoMonto);
        if (!monto || monto <= 0) return alert('Monto inválido');
        await api.put(`/finanzas/${abonoTipo}/${abonoId}/abonar`, { monto });
        setModal(null);
        if (abonoTipo === 'cxc') reloadCxC(); else reloadCxP();
    }

    async function guardarCxC() {
        await api.post('/finanzas/cxc', {
            cliente_id: parseInt(form.cliente_id),
            referencia: form.referencia || null,
            importe: parseFloat(form.importe) || 0,
            saldo: parseFloat(form.importe) || 0,
        });
        setModal(null); reloadCxC();
    }

    async function guardarCxP() {
        await api.post('/finanzas/cxp', {
            proveedor_id: parseInt(form.proveedor_id),
            num_documento: form.num_documento || null,
            importe: parseFloat(form.importe) || 0,
            saldo: parseFloat(form.importe) || 0,
        });
        setModal(null); reloadCxP();
    }

    async function guardarPoliza() {
        const subtotal = parseFloat(form.importe) || 0;
        const iva = parseFloat(form.iva) || 0;
        await api.post('/finanzas/polizas', {
            tipo: form.tipo,
            cuenta: form.cuenta || null,
            num_documento: form.num_documento || null,
            descripcion: form.descripcion || '',
            importe: subtotal,
            iva,
            total: subtotal + iva,
            forma_pago: form.forma_pago || null,
            referencia: form.referencia || null,
        });
        setModal(null); reloadPol();
    }

    return (
        <>
            <div className="page-header"><h2>💰 Finanzas</h2><p>Cuentas por Cobrar, Cuentas por Pagar y Pólizas</p></div>

            <div className="stats-grid">
                <div className="stat-card success"><div className="stat-value">${cxcPendiente.toFixed(0)}</div><div className="stat-label">CxC Pendiente</div></div>
                <div className="stat-card danger"><div className="stat-value">${cxpPendiente.toFixed(0)}</div><div className="stat-label">CxP Pendiente</div></div>
                <div className="stat-card accent"><div className="stat-value">{(polizas || []).length}</div><div className="stat-label">Pólizas</div></div>
            </div>

            <div className="zone-tabs">
                <button className={`zone-tab ${tab === 'cxc' ? 'active' : ''}`} onClick={() => setTab('cxc')}>💵 Cuentas x Cobrar</button>
                <button className={`zone-tab ${tab === 'cxp' ? 'active' : ''}`} onClick={() => setTab('cxp')}>📋 Cuentas x Pagar</button>
                <button className={`zone-tab ${tab === 'polizas' ? 'active' : ''}`} onClick={() => setTab('polizas')}>📄 Pólizas</button>
            </div>

            {/* === CxC === */}
            {tab === 'cxc' && (
                <>
                    <div className="search-bar"><button className="btn btn-primary" onClick={() => { setForm({ cliente_id: '', referencia: '', importe: '' }); setModal('newCxC'); }}>+ Nueva CxC</button></div>
                    <div className="data-table-wrapper">
                        <table className="data-table">
                            <thead><tr><th>Cliente</th><th>Referencia</th><th>Fecha</th><th className="text-right">Importe</th><th className="text-right">Saldo</th><th>Estado</th><th>Acciones</th></tr></thead>
                            <tbody>{cxc && cxc.map(c => (
                                <tr key={c.id}>
                                    <td><strong>{c.cliente_nombre || `#${c.cliente_id}`}</strong></td>
                                    <td>{c.referencia || '—'}</td>
                                    <td className="text-muted">{c.fecha}</td>
                                    <td className="text-right font-mono">${(c.importe || 0).toFixed(2)}</td>
                                    <td className="text-right font-mono"><strong>${(c.saldo || 0).toFixed(2)}</strong></td>
                                    <td><span className={`badge badge-${c.estado === 'pendiente' ? 'warning' : 'success'}`}>{c.estado}</span></td>
                                    <td>{c.estado === 'pendiente' && <button className="btn btn-sm btn-success" onClick={() => openAbono(c.id, 'cxc')}>💵 Abonar</button>}</td>
                                </tr>
                            ))}</tbody>
                        </table>
                    </div>
                    {!cxc?.length && <div className="empty-state"><div className="empty-icon">💵</div><h3>Sin CxC</h3></div>}
                </>
            )}

            {/* === CxP === */}
            {tab === 'cxp' && (
                <>
                    <div className="search-bar"><button className="btn btn-primary" onClick={() => { setForm({ proveedor_id: '', num_documento: '', importe: '' }); setModal('newCxP'); }}>+ Nueva CxP</button></div>
                    <div className="data-table-wrapper">
                        <table className="data-table">
                            <thead><tr><th>Proveedor</th><th>Documento</th><th>Fecha</th><th className="text-right">Importe</th><th className="text-right">Saldo</th><th>Estado</th><th>Acciones</th></tr></thead>
                            <tbody>{cxp && cxp.map(c => (
                                <tr key={c.id}>
                                    <td><strong>{c.proveedor_nombre || `#${c.proveedor_id}`}</strong></td>
                                    <td>{c.num_documento || '—'}</td>
                                    <td className="text-muted">{c.fecha}</td>
                                    <td className="text-right font-mono">${(c.importe || 0).toFixed(2)}</td>
                                    <td className="text-right font-mono"><strong>${(c.saldo || 0).toFixed(2)}</strong></td>
                                    <td><span className={`badge badge-${c.estado === 'pendiente' ? 'warning' : 'success'}`}>{c.estado}</span></td>
                                    <td>{c.estado === 'pendiente' && <button className="btn btn-sm btn-success" onClick={() => openAbono(c.id, 'cxp')}>💵 Abonar</button>}</td>
                                </tr>
                            ))}</tbody>
                        </table>
                    </div>
                    {!cxp?.length && <div className="empty-state"><div className="empty-icon">📋</div><h3>Sin CxP</h3></div>}
                </>
            )}

            {/* === Pólizas === */}
            {tab === 'polizas' && (
                <>
                    <div className="search-bar"><button className="btn btn-primary" onClick={() => { setForm({ tipo: 'ingreso', cuenta: '', num_documento: '', descripcion: '', importe: '', iva: '', forma_pago: '', referencia: '' }); setModal('newPol'); }}>+ Nueva Póliza</button></div>
                    <div className="data-table-wrapper">
                        <table className="data-table">
                            <thead><tr><th>Tipo</th><th>Documento</th><th>Fecha</th><th>Descripción</th><th className="text-right">Importe</th><th className="text-right">IVA</th><th className="text-right">Total</th></tr></thead>
                            <tbody>{polizas && polizas.map(p => (
                                <tr key={p.id}>
                                    <td><span className={`badge badge-${p.tipo === 'ingreso' ? 'success' : 'danger'}`}>{p.tipo}</span></td>
                                    <td className="font-mono">{p.num_documento || '—'}</td>
                                    <td className="text-muted">{p.fecha}</td>
                                    <td>{p.descripcion || '—'}</td>
                                    <td className="text-right font-mono">${(p.importe || 0).toFixed(2)}</td>
                                    <td className="text-right font-mono">${(p.iva || 0).toFixed(2)}</td>
                                    <td className="text-right font-mono"><strong>${(p.total || 0).toFixed(2)}</strong></td>
                                </tr>
                            ))}</tbody>
                        </table>
                    </div>
                    {!polizas?.length && <div className="empty-state"><div className="empty-icon">📄</div><h3>Sin pólizas</h3></div>}
                </>
            )}

            {/* Modal: Nueva CxC */}
            {modal === 'newCxC' && (
                <div className="modal-overlay" onClick={() => setModal(null)}><div className="modal" onClick={e => e.stopPropagation()}>
                    <div className="modal-header"><h3>➕ Nueva Cuenta por Cobrar</h3><button className="modal-close" onClick={() => setModal(null)}>✕</button></div>
                    <div className="form-group"><label className="form-label">Cliente</label>
                        <select className="form-select" value={form.cliente_id} onChange={e => setForm({ ...form, cliente_id: e.target.value })}>
                            <option value="">Seleccionar...</option>
                            {clientes && clientes.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                        </select>
                    </div>
                    <div className="form-row">
                        <div className="form-group"><label className="form-label">Referencia</label><input className="form-input" value={form.referencia} onChange={e => setForm({ ...form, referencia: e.target.value })} /></div>
                        <div className="form-group"><label className="form-label">Importe</label><input type="number" className="form-input" step="0.01" value={form.importe} onChange={e => setForm({ ...form, importe: e.target.value })} /></div>
                    </div>
                    <div className="modal-footer"><button className="btn" onClick={() => setModal(null)}>Cancelar</button><button className="btn btn-primary" onClick={guardarCxC}>💾 Crear</button></div>
                </div></div>
            )}

            {/* Modal: Nueva CxP */}
            {modal === 'newCxP' && (
                <div className="modal-overlay" onClick={() => setModal(null)}><div className="modal" onClick={e => e.stopPropagation()}>
                    <div className="modal-header"><h3>➕ Nueva Cuenta por Pagar</h3><button className="modal-close" onClick={() => setModal(null)}>✕</button></div>
                    <div className="form-group"><label className="form-label">Proveedor</label>
                        <select className="form-select" value={form.proveedor_id} onChange={e => setForm({ ...form, proveedor_id: e.target.value })}>
                            <option value="">Seleccionar...</option>
                            {proveedores && proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                        </select>
                    </div>
                    <div className="form-row">
                        <div className="form-group"><label className="form-label">Nº Documento</label><input className="form-input" value={form.num_documento} onChange={e => setForm({ ...form, num_documento: e.target.value })} /></div>
                        <div className="form-group"><label className="form-label">Importe</label><input type="number" className="form-input" step="0.01" value={form.importe} onChange={e => setForm({ ...form, importe: e.target.value })} /></div>
                    </div>
                    <div className="modal-footer"><button className="btn" onClick={() => setModal(null)}>Cancelar</button><button className="btn btn-primary" onClick={guardarCxP}>💾 Crear</button></div>
                </div></div>
            )}

            {/* Modal: Nueva Póliza */}
            {modal === 'newPol' && (
                <div className="modal-overlay" onClick={() => setModal(null)}><div className="modal" onClick={e => e.stopPropagation()}>
                    <div className="modal-header"><h3>➕ Nueva Póliza</h3><button className="modal-close" onClick={() => setModal(null)}>✕</button></div>
                    <div className="form-row">
                        <div className="form-group"><label className="form-label">Tipo</label>
                            <select className="form-select" value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}>
                                <option value="ingreso">Ingreso</option><option value="egreso">Egreso</option>
                            </select>
                        </div>
                        <div className="form-group"><label className="form-label">Nº Documento</label><input className="form-input" value={form.num_documento} onChange={e => setForm({ ...form, num_documento: e.target.value })} /></div>
                    </div>
                    <div className="form-group"><label className="form-label">Descripción</label><input className="form-input" value={form.descripcion} onChange={e => setForm({ ...form, descripcion: e.target.value })} /></div>
                    <div className="form-row">
                        <div className="form-group"><label className="form-label">Importe</label><input type="number" className="form-input" step="0.01" value={form.importe} onChange={e => setForm({ ...form, importe: e.target.value })} /></div>
                        <div className="form-group"><label className="form-label">IVA</label><input type="number" className="form-input" step="0.01" value={form.iva} onChange={e => setForm({ ...form, iva: e.target.value })} /></div>
                        <div className="form-group"><label className="form-label">Forma de Pago</label><input className="form-input" value={form.forma_pago} onChange={e => setForm({ ...form, forma_pago: e.target.value })} placeholder="Efectivo" /></div>
                    </div>
                    <div className="form-group"><label className="form-label">Referencia</label><input className="form-input" value={form.referencia} onChange={e => setForm({ ...form, referencia: e.target.value })} /></div>
                    <div className="modal-footer"><button className="btn" onClick={() => setModal(null)}>Cancelar</button><button className="btn btn-primary" onClick={guardarPoliza}>💾 Crear</button></div>
                </div></div>
            )}

            {/* Modal: Abonar */}
            {modal === 'abono' && (
                <div className="modal-overlay" onClick={() => setModal(null)}><div className="modal" onClick={e => e.stopPropagation()}>
                    <div className="modal-header"><h3>💵 Registrar Abono</h3><button className="modal-close" onClick={() => setModal(null)}>✕</button></div>
                    <div className="form-group"><label className="form-label">Monto a abonar</label><input type="number" className="form-input" step="0.01" value={abonoMonto} onChange={e => setAbonoMonto(e.target.value)} autoFocus /></div>
                    <div className="modal-footer"><button className="btn" onClick={() => setModal(null)}>Cancelar</button><button className="btn btn-success" onClick={abonar}>💵 Abonar</button></div>
                </div></div>
            )}
        </>
    );
}
