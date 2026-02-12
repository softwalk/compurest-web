import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import api from '../../api/client.js';

export default function Personal() {
    const { data: personal, reload } = useApi('/personal');
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({});

    function openNew() { setForm({ codigo: '', nombre: '', puesto: 'mesero', nivel_acceso: 1 }); setModal('new'); }

    async function guardar() {
        if (modal === 'new') await api.post('/personal', form);
        else await api.put(`/personal/${form.id}`, form);
        setModal(null); reload();
    }

    return (
        <>
            <div className="page-header"><h2>👤 Personal</h2><p>Gestión de empleados y asistencia</p></div>
            <div className="search-bar"><button className="btn btn-primary" onClick={openNew}>+ Nuevo Empleado</button></div>
            <div className="data-table-wrapper">
                <table className="data-table">
                    <thead><tr><th>Código</th><th>Nombre</th><th>Puesto</th><th>Nivel</th><th>Estado</th><th>Acciones</th></tr></thead>
                    <tbody>
                        {personal && personal.map(p => (
                            <tr key={p.id}>
                                <td className="font-mono">{p.codigo}</td>
                                <td><strong>{p.nombre}</strong></td>
                                <td>{p.puesto}</td>
                                <td>{p.nivel_acceso}</td>
                                <td><span className={`badge badge-${p.activo ? 'success' : 'danger'}`}>{p.activo ? 'Activo' : 'Inactivo'}</span></td>
                                <td><button className="btn btn-sm" onClick={() => { setForm({ ...p }); setModal('edit'); }}>✏️</button></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {modal && (
                <div className="modal-overlay" onClick={() => setModal(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header"><h3>{modal === 'new' ? '➕ Nuevo Empleado' : '✏️ Editar'}</h3><button className="modal-close" onClick={() => setModal(null)}>✕</button></div>
                        <div className="form-row">
                            <div className="form-group"><label className="form-label">Código</label><input className="form-input" value={form.codigo || ''} onChange={e => setForm({ ...form, codigo: e.target.value })} /></div>
                            <div className="form-group"><label className="form-label">Puesto</label>
                                <select className="form-select" value={form.puesto || ''} onChange={e => setForm({ ...form, puesto: e.target.value })}>
                                    <option value="mesero">Mesero</option><option value="cajero">Cajero</option><option value="cocinero">Cocinero</option><option value="gerente">Gerente</option>
                                </select>
                            </div>
                        </div>
                        <div className="form-group"><label className="form-label">Nombre</label><input className="form-input" value={form.nombre || ''} onChange={e => setForm({ ...form, nombre: e.target.value })} /></div>
                        <div className="modal-footer"><button className="btn" onClick={() => setModal(null)}>Cancelar</button><button className="btn btn-primary" onClick={guardar}>💾 Guardar</button></div>
                    </div>
                </div>
            )}
        </>
    );
}
