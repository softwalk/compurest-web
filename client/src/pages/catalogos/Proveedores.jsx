import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import api from '../../api/client.js';

export default function Proveedores() {
    const { data: proveedores, reload } = useApi('/finanzas/proveedores');
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({});

    function openNew() { setForm({ nombre: '', rfc: '', direccion: '', telefono: '', contacto: '' }); setModal('new'); }

    async function guardar() {
        await api.post('/finanzas/proveedores', form);
        setModal(null); reload();
    }

    return (
        <>
            <div className="page-header"><h2>🏭 Proveedores</h2><p>Catálogo de proveedores para compras y cuentas por pagar</p></div>
            <div className="search-bar"><button className="btn btn-primary" onClick={openNew}>+ Nuevo Proveedor</button></div>
            <div className="data-table-wrapper">
                <table className="data-table">
                    <thead><tr><th>Código</th><th>Nombre</th><th>RFC</th><th>Contacto</th><th>Teléfono</th></tr></thead>
                    <tbody>
                        {proveedores && proveedores.map(p => (
                            <tr key={p.id}><td className="font-mono">{p.codigo || '—'}</td><td><strong>{p.nombre}</strong></td><td className="text-muted">{p.rfc || '—'}</td><td>{p.contacto || '—'}</td><td>{p.telefono || '—'}</td></tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {!proveedores?.length && <div className="empty-state"><div className="empty-icon">🏭</div><h3>Sin proveedores</h3></div>}

            {modal && (
                <div className="modal-overlay" onClick={() => setModal(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header"><h3>➕ Nuevo Proveedor</h3><button className="modal-close" onClick={() => setModal(null)}>✕</button></div>
                        <div className="form-group"><label className="form-label">Nombre</label><input className="form-input" value={form.nombre || ''} onChange={e => setForm({ ...form, nombre: e.target.value })} /></div>
                        <div className="form-row">
                            <div className="form-group"><label className="form-label">RFC</label><input className="form-input" value={form.rfc || ''} onChange={e => setForm({ ...form, rfc: e.target.value })} /></div>
                            <div className="form-group"><label className="form-label">Teléfono</label><input className="form-input" value={form.telefono || ''} onChange={e => setForm({ ...form, telefono: e.target.value })} /></div>
                        </div>
                        <div className="form-group"><label className="form-label">Contacto</label><input className="form-input" value={form.contacto || ''} onChange={e => setForm({ ...form, contacto: e.target.value })} /></div>
                        <div className="modal-footer"><button className="btn" onClick={() => setModal(null)}>Cancelar</button><button className="btn btn-primary" onClick={guardar}>💾 Guardar</button></div>
                    </div>
                </div>
            )}
        </>
    );
}
