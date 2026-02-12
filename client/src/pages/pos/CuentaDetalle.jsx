import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/client.js';

export default function CuentaDetalle() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [cuenta, setCuenta] = useState(null);
    const [productos, setProductos] = useState([]);
    const [formasPago, setFormasPago] = useState([]);
    const [search, setSearch] = useState('');
    const [filtrados, setFiltrados] = useState([]);
    const [formaPagoId, setFormaPagoId] = useState('');
    const [propina, setPropina] = useState('');
    const [cobroModal, setCobroModal] = useState(false);

    useEffect(() => { cargar(); }, [id]);

    async function cargar() {
        const c = await api.get(`/pos/cuentas/${id}`);
        setCuenta(c);
        const prods = await api.get('/productos');
        setProductos(prods);
        const fp = await api.get('/tablas/formas-pago');
        setFormasPago(fp);
    }

    useEffect(() => {
        if (search.length >= 1) {
            setFiltrados(productos.filter(p =>
                p.descripcion.toLowerCase().includes(search.toLowerCase()) ||
                p.clave.toLowerCase().includes(search.toLowerCase())
            ).slice(0, 10));
        } else {
            setFiltrados([]);
        }
    }, [search, productos]);

    async function agregarConsumo(prod) {
        await api.post('/pos/consumos', {
            cuenta_id: parseInt(id),
            producto_id: prod.id,
            cantidad: 1,
        });
        setSearch('');
        setFiltrados([]);
        cargar();
    }

    async function cancelarConsumo(consumoId) {
        if (!confirm('¿Cancelar este consumo?')) return;
        await api.del(`/pos/consumos/${consumoId}`);
        cargar();
    }

    async function cobrar() {
        await api.post(`/pos/cuentas/${id}/cobrar`, {
            forma_pago_id: formaPagoId ? parseInt(formaPagoId) : null,
            propina: propina ? parseFloat(propina) : 0,
        });
        navigate('/pos');
    }

    async function precuenta() {
        await api.post(`/pos/cuentas/${id}/precuenta`);
        cargar();
    }

    if (!cuenta) return <div className="loading">Cargando cuenta...</div>;

    return (
        <>
            <div className="page-header">
                <div className="flex items-center justify-between">
                    <div>
                        <h2>Mesa {cuenta.mesa_numero} — Cuenta #{cuenta.id}</h2>
                        <p>Mesero: {cuenta.mesero_nombre || 'Sin asignar'} · {cuenta.personas} personas · <span className={`badge badge-${cuenta.estado === 'abierta' ? 'success' : cuenta.estado === 'precuenta' ? 'warning' : 'info'}`}>{cuenta.estado}</span></p>
                    </div>
                    <div className="btn-group">
                        <button className="btn" onClick={() => navigate('/pos')}>← Regresar</button>
                        <button className="btn btn-warning" onClick={precuenta}>📄 Precuenta</button>
                        <button className="btn btn-success" onClick={() => setCobroModal(true)}>💲 Cobrar</button>
                    </div>
                </div>
            </div>

            <div className="cuenta-layout">
                {/* Left: consumos */}
                <div>
                    {/* Search/add */}
                    <div className="card mb-2">
                        <div className="card-header">
                            <h3>➕ Agregar Consumo</h3>
                        </div>
                        <input
                            type="text"
                            className="form-input"
                            placeholder="Buscar producto por clave o descripción..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            autoFocus
                        />
                        {filtrados.length > 0 && (
                            <div className="consumos-list mt-1">
                                {filtrados.map(p => (
                                    <div key={p.id} className="consumo-item" onClick={() => agregarConsumo(p)} style={{ cursor: 'pointer' }}>
                                        <div className="consumo-info">
                                            <div className="consumo-nombre">{p.clave} — {p.descripcion}</div>
                                            <div className="consumo-detalle">{p.grupo_nombre}</div>
                                        </div>
                                        <div className="consumo-importe text-success">${p.precio_venta.toFixed(2)}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Consumos list */}
                    <div className="card">
                        <div className="card-header">
                            <h3>🍽️ Consumos ({cuenta.consumos?.length || 0})</h3>
                        </div>
                        {cuenta.consumos?.length === 0 ? (
                            <div className="empty-state">
                                <div className="empty-icon">🍽️</div>
                                <h3>Sin consumos aún</h3>
                                <p>Busque un producto arriba para agregarlo</p>
                            </div>
                        ) : (
                            <div className="consumos-list">
                                {cuenta.consumos?.map(c => (
                                    <div key={c.id} className="consumo-item">
                                        <div className="consumo-info">
                                            <div className="consumo-nombre">{c.producto_clave} — {c.producto_nombre}</div>
                                            <div className="consumo-detalle">
                                                {c.cantidad} × ${c.precio_unitario.toFixed(2)}
                                                {c.estado !== 'activo' && <span className="badge badge-danger ml-1">{c.estado}</span>}
                                            </div>
                                        </div>
                                        <div className="consumo-importe">${c.importe.toFixed(2)}</div>
                                        {c.estado === 'activo' && (
                                            <button
                                                className="btn btn-sm btn-danger"
                                                style={{ marginLeft: '0.5rem' }}
                                                onClick={() => cancelarConsumo(c.id)}
                                                title="Cancelar consumo"
                                            >✕</button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right: totals */}
                <div className="card totals-card">
                    <div className="card-header">
                        <h3>💰 Resumen</h3>
                    </div>
                    <div className="total-row">
                        <span>Subtotal</span>
                        <span className="font-mono">${(cuenta.subtotal || 0).toFixed(2)}</span>
                    </div>
                    <div className="total-row">
                        <span>IVA (16%)</span>
                        <span className="font-mono">${(cuenta.iva || 0).toFixed(2)}</span>
                    </div>
                    <div className="total-row grand">
                        <span>TOTAL</span>
                        <span className="font-mono">${(cuenta.total || 0).toFixed(2)}</span>
                    </div>
                    {cuenta.propina > 0 && (
                        <div className="total-row">
                            <span>Propina</span>
                            <span className="font-mono text-info">${cuenta.propina.toFixed(2)}</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Cobro modal */}
            {cobroModal && (
                <div className="modal-overlay" onClick={() => setCobroModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>💲 Cobrar Cuenta — Mesa {cuenta.mesa_numero}</h3>
                            <button className="modal-close" onClick={() => setCobroModal(false)}>✕</button>
                        </div>

                        <div className="total-row grand" style={{ marginBottom: '1rem' }}>
                            <span>Total a cobrar</span>
                            <span>${(cuenta.total || 0).toFixed(2)}</span>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Forma de pago</label>
                            <select className="form-select" value={formaPagoId} onChange={e => setFormaPagoId(e.target.value)}>
                                <option value="">— Seleccionar —</option>
                                {formasPago.map(fp => (
                                    <option key={fp.id} value={fp.id}>{fp.nombre}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Propina</label>
                            <input type="number" className="form-input" value={propina} onChange={e => setPropina(e.target.value)} placeholder="0.00" step="0.01" />
                        </div>

                        <div className="modal-footer">
                            <button className="btn" onClick={() => setCobroModal(false)}>Cancelar</button>
                            <button className="btn btn-success" onClick={cobrar}>✓ Confirmar Cobro</button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
