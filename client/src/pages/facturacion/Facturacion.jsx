import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import api from '../../api/client.js';

export default function Facturacion() {
    const [estado, setEstado] = useState('');
    const [desde, setDesde] = useState('');
    const [hasta, setHasta] = useState('');

    const qp = new URLSearchParams();
    if (estado) qp.set('estado', estado);
    if (desde) qp.set('desde', desde);
    if (hasta) qp.set('hasta', hasta);

    const { data: facturas, reload } = useApi(`/facturacion?${qp.toString()}`);
    const { data: clientes } = useApi('/finanzas/clientes');
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({});

    function openNew() {
        setForm({ cliente_id: '', subtotal: '', iva: '', total: '' });
        setModal('new');
    }

    function calcIva(sub) {
        const s = parseFloat(sub) || 0;
        const i = Math.round(s * 0.16 * 100) / 100;
        return { iva: i, total: s + i };
    }

    async function guardar() {
        await api.post('/facturacion', {
            cliente_id: form.cliente_id ? parseInt(form.cliente_id) : null,
            subtotal: parseFloat(form.subtotal) || 0,
            iva: parseFloat(form.iva) || 0,
            total: parseFloat(form.total) || 0,
        });
        setModal(null); reload();
    }

    async function cancelar(id) {
        if (!confirm('¿Cancelar esta factura? Esta acción no se puede deshacer.')) return;
        await api.put(`/facturacion/${id}/cancelar`);
        reload();
    }

    const activas = facturas?.filter(f => f.estado === 'activa') || [];
    const canceladas = facturas?.filter(f => f.estado === 'cancelada') || [];
    const totalFacturado = activas.reduce((s, f) => s + (f.total || 0), 0);

    return (
        <>
            <div className="page-header"><h2>🧾 Facturación</h2><p>Emisión y control de facturas</p></div>

            <div className="stats-grid">
                <div className="stat-card success"><div className="stat-value">{activas.length}</div><div className="stat-label">Activas</div></div>
                <div className="stat-card accent"><div className="stat-value">${totalFacturado.toFixed(0)}</div><div className="stat-label">Total Facturado</div></div>
                <div className="stat-card danger"><div className="stat-value">{canceladas.length}</div><div className="stat-label">Canceladas</div></div>
            </div>

            <div className="search-bar" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                <select className="form-select" style={{ maxWidth: 150 }} value={estado} onChange={e => setEstado(e.target.value)}>
                    <option value="">Todos</option>
                    <option value="activa">Activas</option>
                    <option value="cancelada">Canceladas</option>
                </select>
                <input type="date" className="form-input" style={{ maxWidth: 150 }} value={desde} onChange={e => setDesde(e.target.value)} />
                <input type="date" className="form-input" style={{ maxWidth: 150 }} value={hasta} onChange={e => setHasta(e.target.value)} />
                <button className="btn btn-primary" onClick={openNew}>+ Nueva Factura</button>
            </div>

            <div className="data-table-wrapper">
                <table className="data-table">
                    <thead><tr><th>Folio</th><th>Cliente</th><th>Fecha</th><th className="text-right">Subtotal</th><th className="text-right">IVA</th><th className="text-right">Total</th><th>Estado</th><th>Acciones</th></tr></thead>
                    <tbody>
                        {facturas && facturas.map(f => (
                            <tr key={f.id}>
                                <td className="font-mono"><strong>{f.folio}</strong></td>
                                <td>{f.cliente_nombre || '—'}</td>
                                <td className="text-muted">{f.fecha}</td>
                                <td className="text-right font-mono">${(f.subtotal || 0).toFixed(2)}</td>
                                <td className="text-right font-mono">${(f.iva || 0).toFixed(2)}</td>
                                <td className="text-right font-mono"><strong>${(f.total || 0).toFixed(2)}</strong></td>
                                <td><span className={`badge badge-${f.estado === 'activa' ? 'success' : 'danger'}`}>{f.estado}</span></td>
                                <td>
                                    {f.estado === 'activa' && (
                                        <button className="btn btn-sm btn-danger" onClick={() => cancelar(f.id)}>✕ Cancelar</button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {(!facturas || facturas.length === 0) && <div className="empty-state"><div className="empty-icon">🧾</div><h3>Sin facturas</h3></div>}

            {modal && (
                <div className="modal-overlay" onClick={() => setModal(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header"><h3>➕ Nueva Factura</h3><button className="modal-close" onClick={() => setModal(null)}>✕</button></div>
                        <div className="form-group">
                            <label className="form-label">Cliente</label>
                            <select className="form-select" value={form.cliente_id || ''} onChange={e => setForm({ ...form, cliente_id: e.target.value })}>
                                <option value="">— Público en general —</option>
                                {clientes && clientes.map(c => <option key={c.id} value={c.id}>{c.nombre} ({c.rfc || 'Sin RFC'})</option>)}
                            </select>
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">Subtotal</label>
                                <input type="number" className="form-input" step="0.01" value={form.subtotal || ''} onChange={e => {
                                    const { iva, total } = calcIva(e.target.value);
                                    setForm({ ...form, subtotal: e.target.value, iva: iva.toFixed(2), total: total.toFixed(2) });
                                }} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">IVA (16%)</label>
                                <input type="number" className="form-input" step="0.01" value={form.iva || ''} readOnly style={{ opacity: 0.7 }} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Total</label>
                                <input type="number" className="form-input" step="0.01" value={form.total || ''} readOnly style={{ opacity: 0.7 }} />
                            </div>
                        </div>
                        <div className="modal-footer"><button className="btn" onClick={() => setModal(null)}>Cancelar</button><button className="btn btn-primary" onClick={guardar}>💾 Crear Factura</button></div>
                    </div>
                </div>
            )}
        </>
    );
}
