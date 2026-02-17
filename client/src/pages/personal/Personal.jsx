import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import api from '../../api/client.js';

export default function Personal() {
    const [tab, setTab] = useState('personal');
    const [puestoFilter, setPuestoFilter] = useState('');
    const { data: personal, reload } = useApi(`/personal${puestoFilter ? `?puesto=${puestoFilter}` : ''}`);
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({});

    // Asistencia
    const hoy = new Date().toISOString().slice(0, 10);
    const [fechaAsist, setFechaAsist] = useState(hoy);
    const { data: asistencia, reload: reloadAsist } = useApi(`/personal/asistencia?fecha=${fechaAsist}`);
    const [asistForm, setAsistForm] = useState({});
    const [asistModal, setAsistModal] = useState(false);

    function openNew() { setForm({ codigo: '', nombre: '', puesto: 'mesero', nivel_acceso: 1 }); setModal('new'); }

    async function guardar() {
        if (modal === 'new') await api.post('/personal', form);
        else await api.put(`/personal/${form.id}`, form);
        setModal(null); reload();
    }

    async function toggleActivo(p) {
        await api.put(`/personal/${p.id}`, { activo: p.activo ? 0 : 1 });
        reload();
    }

    async function guardarAsistencia() {
        await api.post('/personal/asistencia', {
            personal_id: parseInt(asistForm.personal_id),
            fecha: fechaAsist,
            hora_entrada: asistForm.hora_entrada || null,
            hora_salida: asistForm.hora_salida || null,
            turno: asistForm.turno || null,
        });
        setAsistModal(false); reloadAsist();
    }

    return (
        <>
            <div className="page-header"><h2>👤 Personal</h2><p>Gestión de empleados y asistencia</p></div>

            <div className="zone-tabs">
                <button className={`zone-tab ${tab === 'personal' ? 'active' : ''}`} onClick={() => setTab('personal')}>👤 Empleados</button>
                <button className={`zone-tab ${tab === 'asistencia' ? 'active' : ''}`} onClick={() => setTab('asistencia')}>📅 Asistencia</button>
            </div>

            {tab === 'personal' && (
                <>
                    <div className="search-bar" style={{ gap: '0.5rem' }}>
                        <select className="form-select" style={{ maxWidth: 160 }} value={puestoFilter} onChange={e => setPuestoFilter(e.target.value)}>
                            <option value="">Todos los puestos</option>
                            <option value="mesero">Mesero</option>
                            <option value="cajero">Cajero</option>
                            <option value="cocinero">Cocinero</option>
                            <option value="gerente">Gerente</option>
                        </select>
                        <button className="btn btn-primary" onClick={openNew}>+ Nuevo Empleado</button>
                    </div>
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
                                        <td>
                                            <button
                                                className={`badge badge-${p.activo ? 'success' : 'danger'}`}
                                                onClick={() => toggleActivo(p)}
                                                style={{ cursor: 'pointer', border: 'none' }}
                                                title="Click para cambiar estado"
                                            >
                                                {p.activo ? '✅ Activo' : '❌ Inactivo'}
                                            </button>
                                        </td>
                                        <td><button className="btn btn-sm" onClick={() => { setForm({ ...p }); setModal('edit'); }}>✏️</button></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {tab === 'asistencia' && (
                <>
                    <div className="search-bar" style={{ gap: '0.5rem' }}>
                        <label className="form-label" style={{ margin: 0, alignSelf: 'center' }}>📅 Fecha:</label>
                        <input type="date" className="form-input" style={{ maxWidth: 180 }} value={fechaAsist} onChange={e => setFechaAsist(e.target.value)} />
                        <button className="btn btn-primary" onClick={() => { setAsistForm({ personal_id: '', hora_entrada: '', hora_salida: '', turno: '' }); setAsistModal(true); }}>+ Registrar Asistencia</button>
                    </div>
                    <div className="data-table-wrapper">
                        <table className="data-table">
                            <thead><tr><th>Empleado</th><th>Fecha</th><th>Entrada</th><th>Salida</th><th>Turno</th></tr></thead>
                            <tbody>
                                {asistencia && asistencia.map(a => (
                                    <tr key={a.id}>
                                        <td><strong>{a.personal_nombre}</strong></td>
                                        <td>{a.fecha}</td>
                                        <td className="font-mono">{a.hora_entrada || '—'}</td>
                                        <td className="font-mono">{a.hora_salida || '—'}</td>
                                        <td>{a.turno || '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {!asistencia?.length && <div className="empty-state"><div className="empty-icon">📅</div><h3>Sin registros</h3><p>No hay asistencia para esta fecha</p></div>}

                    {asistModal && (
                        <div className="modal-overlay" onClick={() => setAsistModal(false)}>
                            <div className="modal" onClick={e => e.stopPropagation()}>
                                <div className="modal-header"><h3>📅 Registrar Asistencia — {fechaAsist}</h3><button className="modal-close" onClick={() => setAsistModal(false)}>✕</button></div>
                                <div className="form-group">
                                    <label className="form-label">Empleado</label>
                                    <select className="form-select" value={asistForm.personal_id} onChange={e => setAsistForm({ ...asistForm, personal_id: e.target.value })}>
                                        <option value="">Seleccionar...</option>
                                        {personal && personal.map(p => <option key={p.id} value={p.id}>{p.codigo} — {p.nombre}</option>)}
                                    </select>
                                </div>
                                <div className="form-row">
                                    <div className="form-group"><label className="form-label">Hora Entrada</label><input type="time" className="form-input" value={asistForm.hora_entrada} onChange={e => setAsistForm({ ...asistForm, hora_entrada: e.target.value })} /></div>
                                    <div className="form-group"><label className="form-label">Hora Salida</label><input type="time" className="form-input" value={asistForm.hora_salida} onChange={e => setAsistForm({ ...asistForm, hora_salida: e.target.value })} /></div>
                                    <div className="form-group"><label className="form-label">Turno</label><input className="form-input" value={asistForm.turno} onChange={e => setAsistForm({ ...asistForm, turno: e.target.value })} placeholder="matutino" /></div>
                                </div>
                                <div className="modal-footer"><button className="btn" onClick={() => setAsistModal(false)}>Cancelar</button><button className="btn btn-primary" onClick={guardarAsistencia}>💾 Registrar</button></div>
                            </div>
                        </div>
                    )}
                </>
            )}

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
                        <div className="form-group"><label className="form-label">Nivel de Acceso</label><input type="number" className="form-input" min="1" max="9" value={form.nivel_acceso || 1} onChange={e => setForm({ ...form, nivel_acceso: parseInt(e.target.value) || 1 })} /></div>
                        <div className="modal-footer"><button className="btn" onClick={() => setModal(null)}>Cancelar</button><button className="btn btn-primary" onClick={guardar}>💾 Guardar</button></div>
                    </div>
                </div>
            )}
        </>
    );
}
