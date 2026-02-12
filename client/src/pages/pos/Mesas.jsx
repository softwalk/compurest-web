import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../../hooks/useApi.js';
import api from '../../api/client.js';

export default function Mesas() {
    const { data: mesas, reload } = useApi('/pos/mesas');
    const { data: zonas } = useApi('/pos/zonas');
    const { data: personal } = useApi('/personal?puesto=mesero');
    const [zonaActiva, setZonaActiva] = useState(null);
    const [modal, setModal] = useState(null);
    const [personas, setPersonas] = useState(2);
    const [meseroId, setMeseroId] = useState('');
    const navigate = useNavigate();

    const mesasFiltradas = mesas
        ? (zonaActiva ? mesas.filter(m => m.zona_id === zonaActiva) : mesas)
        : [];

    async function abrirMesa(mesa) {
        if (mesa.estado === 'ocupada') {
            // Ir a la cuenta
            const cuentas = await api.get(`/pos/cuentas?mesa_id=${mesa.id}&estado=abierta`);
            if (cuentas.length > 0) {
                navigate(`/pos/cuenta/${cuentas[0].id}`);
            }
            return;
        }
        setModal(mesa);
    }

    async function confirmarAbrir() {
        await api.post(`/pos/mesas/${modal.id}/abrir`, {
            personas: parseInt(personas),
            mesero_id: meseroId ? parseInt(meseroId) : null,
        });
        setModal(null);
        reload();
    }

    return (
        <>
            <div className="page-header">
                <h2>🍽️ Punto de Venta — Mesas</h2>
                <p>Seleccione una mesa para abrir o ver la cuenta</p>
            </div>

            {/* Zona tabs */}
            <div className="zone-tabs">
                <button
                    className={`zone-tab ${!zonaActiva ? 'active' : ''}`}
                    onClick={() => setZonaActiva(null)}
                >
                    Todas
                </button>
                {zonas && zonas.map(z => (
                    <button
                        key={z.id}
                        className={`zone-tab ${zonaActiva === z.id ? 'active' : ''}`}
                        onClick={() => setZonaActiva(z.id)}
                    >
                        {z.nombre}
                    </button>
                ))}
            </div>

            {/* Leyenda */}
            <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.5rem', fontSize: '0.8rem' }}>
                <span><span className="badge badge-success">●</span> Libre</span>
                <span><span className="badge badge-danger">●</span> Ocupada</span>
                <span><span className="badge badge-warning">●</span> Reservada</span>
            </div>

            {/* Grid de mesas */}
            <div className="mesas-grid">
                {mesasFiltradas.map(mesa => (
                    <div
                        key={mesa.id}
                        className={`mesa-card ${mesa.estado}`}
                        onClick={() => abrirMesa(mesa)}
                    >
                        <div className="mesa-numero">{mesa.numero}</div>
                        <div className="mesa-estado">{mesa.estado}</div>
                        {mesa.mesero_nombre && (
                            <div className="mesa-mesero">{mesa.mesero_nombre}</div>
                        )}
                        {mesa.personas > 0 && (
                            <div className="mesa-mesero">👤 {mesa.personas}</div>
                        )}
                    </div>
                ))}
            </div>

            {/* Modal abrir mesa */}
            {modal && (
                <div className="modal-overlay" onClick={() => setModal(null)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>Abrir Mesa {modal.numero}</h3>
                            <button className="modal-close" onClick={() => setModal(null)}>✕</button>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Número de personas</label>
                            <input
                                type="number"
                                className="form-input"
                                value={personas}
                                onChange={e => setPersonas(e.target.value)}
                                min="1"
                                max="20"
                            />
                        </div>

                        <div className="form-group">
                            <label className="form-label">Mesero</label>
                            <select
                                className="form-select"
                                value={meseroId}
                                onChange={e => setMeseroId(e.target.value)}
                            >
                                <option value="">— Sin asignar —</option>
                                {personal && personal.map(p => (
                                    <option key={p.id} value={p.id}>{p.nombre}</option>
                                ))}
                            </select>
                        </div>

                        <div className="modal-footer">
                            <button className="btn" onClick={() => setModal(null)}>Cancelar</button>
                            <button className="btn btn-success" onClick={confirmarAbrir}>
                                ✓ Abrir Mesa
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
