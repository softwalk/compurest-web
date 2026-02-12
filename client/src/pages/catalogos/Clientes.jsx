import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import api from '../../api/client.js';

export default function Clientes() {
    const [search, setSearch] = useState('');
    const { data: clientes, reload } = useApi(`/finanzas/clientes?q=${search}`);
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({});

    function openNew() { setForm({ nombre: '', rfc: '', direccion: '', telefono: '', email: '' }); setModal('new'); }
    function openEdit(c) { setForm({ ...c }); setModal('edit'); }

    async function guardar() {
        if (modal === 'new') await api.post('/finanzas/clientes', form);
        setModal(null); reload();
    }

    return (
        <>
            <div className="page-header">
                <h2>👥 Clientes</h2>
                <p>Catálogo de clientes para facturación y cuentas por cobrar</p>
            </div>
            <div className="search-bar">
                <input className="form-input" placeholder="Buscar cliente..." value={search} onChange={e => setSearch(e.target.value)} />
                <button className="btn btn-primary" onClick={openNew}>+ Nuevo Cliente</button>
            </div>
            <div className="data-table-wrapper">
                <table className="data-table">
                    <thead><tr><th>Código</th><th>Nombre</th><th>RFC</th><th>Teléfono</th><th>Email</th><th>Límite Crédito</th></tr></thead>
                    <tbody>
                        {clientes && clientes.map(c => (
                            <tr key={c.id} onClick={() => openEdit(c)} style={{ cursor: 'pointer' }}>
                                <td className="font-mono">{c.codigo || '—'}</td>
                                <td><strong>{c.nombre}</strong></td>
                                <td className="text-muted">{c.rfc || '—'}</td>
                                <td>{c.telefono || '—'}</td>
                                <td>{c.email || '—'}</td>
                                <td className="text-right font-mono">${(c.limite_credito || 0).toFixed(2)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {!clientes?.length && <div className="empty-state"><div className="empty-icon">👥</div><h3>Sin clientes</h3><p>Agregue un nuevo cliente</p></div>}

            {modal && (
                <div className="modal-overlay" onClick={() => setModal(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header"><h3>{modal === 'new' ? '➕ Nuevo Cliente' : '👤 Cliente'}</h3><button className="modal-close" onClick={() => setModal(null)}>✕</button></div>
                        <div className="form-group"><label className="form-label">Nombre</label><input className="form-input" value={form.nombre || ''} onChange={e => setForm({ ...form, nombre: e.target.value })} /></div>
                        <div className="form-row">
                            <div className="form-group"><label className="form-label">RFC</label><input className="form-input" value={form.rfc || ''} onChange={e => setForm({ ...form, rfc: e.target.value })} /></div>
                            <div className="form-group"><label className="form-label">Teléfono</label><input className="form-input" value={form.telefono || ''} onChange={e => setForm({ ...form, telefono: e.target.value })} /></div>
                        </div>
                        <div className="form-group"><label className="form-label">Email</label><input className="form-input" value={form.email || ''} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
                        <div className="form-group"><label className="form-label">Dirección</label><input className="form-input" value={form.direccion || ''} onChange={e => setForm({ ...form, direccion: e.target.value })} /></div>
                        <div className="modal-footer"><button className="btn" onClick={() => setModal(null)}>Cancelar</button><button className="btn btn-primary" onClick={guardar}>💾 Guardar</button></div>
                    </div>
                </div>
            )}
        </>
    );
}
