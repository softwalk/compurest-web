import { useState, useEffect } from 'react';
import api from '../../api/client.js';

export default function Reservaciones() {
    const [reservaciones, setReservaciones] = useState([]);
    const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
    const [disponibilidad, setDisponibilidad] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [editando, setEditando] = useState(null);
    const [form, setForm] = useState({ cliente_nombre: '', cliente_telefono: '', cliente_email: '', hora: '', personas: 2, notas: '' });

    const load = () => {
        api.get(`/reservaciones?fecha=${fecha}`).then(setReservaciones).catch(() => { });
        api.get(`/reservaciones/disponibilidad?fecha=${fecha}`).then(setDisponibilidad).catch(() => { });
    };

    useEffect(load, [fecha]);

    const handleSubmit = async () => {
        await api.post('/reservaciones', { ...form, fecha });
        setShowModal(false);
        setForm({ cliente_nombre: '', cliente_telefono: '', cliente_email: '', hora: '', personas: 2, notas: '' });
        load();
    };

    const updateEstado = async (id, estado) => {
        await api.put(`/reservaciones/${id}`, { estado });
        load();
    };

    const cancelar = async (id) => {
        if (!confirm('¿Cancelar esta reservación?')) return;
        await api.del(`/reservaciones/${id}`);
        load();
    };

    const estadoColors = { pendiente: 'warning', confirmada: 'success', sentada: 'info', cancelada: 'danger', no_show: 'danger' };
    const pendientes = reservaciones.filter(r => r.estado === 'pendiente');
    const confirmadas = reservaciones.filter(r => r.estado === 'confirmada');
    const sentadas = reservaciones.filter(r => r.estado === 'sentada');
    const canceladas = reservaciones.filter(r => ['cancelada', 'no_show'].includes(r.estado));

    return (
        <>
            <div className="page-header">
                <div className="flex items-center justify-between">
                    <div>
                        <h2>📅 Reservaciones</h2>
                        <p>Gestión de reservas del restaurante</p>
                    </div>
                    <div className="btn-group">
                        <input type="date" className="form-input" value={fecha} onChange={e => setFecha(e.target.value)}
                            style={{ width: 'auto', padding: '0.4rem 0.8rem', fontSize: '0.82rem' }} />
                        <button className="btn btn-success" onClick={() => setShowModal(true)}>+ Nueva Reservación</button>
                    </div>
                </div>
            </div>

            {/* Summary */}
            <div className="stats-grid" style={{ marginBottom: '1.5rem' }}>
                <div className="stat-card warning" style={{ padding: '0.6rem 1rem' }}>
                    <div className="stat-icon">⏳</div>
                    <div className="stat-value">{pendientes.length}</div>
                    <div className="stat-label">Pendientes</div>
                </div>
                <div className="stat-card success" style={{ padding: '0.6rem 1rem' }}>
                    <div className="stat-icon">✅</div>
                    <div className="stat-value">{confirmadas.length}</div>
                    <div className="stat-label">Confirmadas</div>
                </div>
                <div className="stat-card info" style={{ padding: '0.6rem 1rem' }}>
                    <div className="stat-icon">🍽️</div>
                    <div className="stat-value">{sentadas.length}</div>
                    <div className="stat-label">Sentadas</div>
                </div>
                <div className="stat-card accent" style={{ padding: '0.6rem 1rem' }}>
                    <div className="stat-icon">📊</div>
                    <div className="stat-value">{reservaciones.length}</div>
                    <div className="stat-label">Total del Día</div>
                </div>
            </div>

            {/* Reservations table */}
            {reservaciones.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-icon">📅</div>
                    <h3>Sin reservaciones</h3>
                    <p>No hay reservaciones para {fecha}</p>
                </div>
            ) : (
                <div className="card">
                    <div className="card-header">
                        <h3>📋 Reservaciones del {fecha}</h3>
                    </div>
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                            <thead>
                                <tr style={{ borderBottom: '2px solid var(--border)' }}>
                                    <th style={{ padding: '0.6rem', textAlign: 'left' }}>Hora</th>
                                    <th style={{ padding: '0.6rem', textAlign: 'left' }}>Cliente</th>
                                    <th style={{ padding: '0.6rem', textAlign: 'left' }}>Teléfono</th>
                                    <th style={{ padding: '0.6rem', textAlign: 'center' }}>Personas</th>
                                    <th style={{ padding: '0.6rem', textAlign: 'center' }}>Estado</th>
                                    <th style={{ padding: '0.6rem', textAlign: 'left' }}>Código</th>
                                    <th style={{ padding: '0.6rem', textAlign: 'center' }}>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {reservaciones.map(r => (
                                    <tr key={r.id} style={{ borderBottom: '1px solid var(--border)' }}>
                                        <td style={{ padding: '0.6rem', fontWeight: 700 }}>{r.hora}</td>
                                        <td style={{ padding: '0.6rem' }}>
                                            <div>{r.cliente_nombre}</div>
                                            {r.notas && <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>📝 {r.notas}</div>}
                                        </td>
                                        <td style={{ padding: '0.6rem' }}>{r.cliente_telefono}</td>
                                        <td style={{ padding: '0.6rem', textAlign: 'center' }}>👥 {r.personas}</td>
                                        <td style={{ padding: '0.6rem', textAlign: 'center' }}>
                                            <span className={`badge badge-${estadoColors[r.estado]}`}>{r.estado}</span>
                                        </td>
                                        <td style={{ padding: '0.6rem', fontFamily: 'monospace', fontSize: '0.7rem' }}>{r.codigo_confirmacion}</td>
                                        <td style={{ padding: '0.4rem', textAlign: 'center' }}>
                                            <div style={{ display: 'flex', gap: 4, justifyContent: 'center', flexWrap: 'wrap' }}>
                                                {r.estado === 'pendiente' && (
                                                    <button className="btn btn-sm btn-success" onClick={() => updateEstado(r.id, 'confirmada')}>✅ Confirmar</button>
                                                )}
                                                {r.estado === 'confirmada' && (
                                                    <button className="btn btn-sm btn-info" onClick={() => updateEstado(r.id, 'sentada')}>🍽️ Sentar</button>
                                                )}
                                                {!['cancelada', 'no_show'].includes(r.estado) && (
                                                    <button className="btn btn-sm btn-danger" onClick={() => cancelar(r.id)}>✕</button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* New reservation modal */}
            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>📅 Nueva Reservación — {fecha}</h3>
                            <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Nombre del cliente *</label>
                            <input className="form-input" value={form.cliente_nombre} onChange={e => setForm({ ...form, cliente_nombre: e.target.value })} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Teléfono *</label>
                            <input className="form-input" type="tel" value={form.cliente_telefono} onChange={e => setForm({ ...form, cliente_telefono: e.target.value })} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Email (opcional)</label>
                            <input className="form-input" type="email" value={form.cliente_email} onChange={e => setForm({ ...form, cliente_email: e.target.value })} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Hora *</label>
                            <select className="form-select" value={form.hora} onChange={e => setForm({ ...form, hora: e.target.value })}>
                                <option value="">— Seleccionar —</option>
                                {disponibilidad?.horarios?.filter(h => h.disponible).map(h => (
                                    <option key={h.hora} value={h.hora}>{h.hora} ({h.reservas} reservas)</option>
                                ))}
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Personas</label>
                            <input className="form-input" type="number" min="1" max="20" value={form.personas} onChange={e => setForm({ ...form, personas: parseInt(e.target.value) })} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Notas (opcional)</label>
                            <textarea className="form-input" rows="2" value={form.notas} onChange={e => setForm({ ...form, notas: e.target.value })} />
                        </div>

                        <div className="modal-footer">
                            <button className="btn" onClick={() => setShowModal(false)}>Cancelar</button>
                            <button className="btn btn-success" onClick={handleSubmit}
                                disabled={!form.cliente_nombre || !form.cliente_telefono || !form.hora}>
                                ✓ Crear Reservación
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
