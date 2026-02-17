import { useState, useEffect } from 'react';
import { useApi } from '../../hooks/useApi.js';

export default function Auditoria() {
    const [tipo, setTipo] = useState('');
    const [entidad, setEntidad] = useState('');
    const [desde, setDesde] = useState('');
    const [hasta, setHasta] = useState('');

    const qp = new URLSearchParams();
    if (tipo) qp.set('tipo', tipo);
    if (entidad) qp.set('entidad', entidad);
    if (desde) qp.set('desde', desde);
    if (hasta) qp.set('hasta', hasta);

    const { data: registros, reload } = useApi(`/auditoria?${qp.toString()}`);

    // Auto-refresh every 10s
    useEffect(() => {
        const iv = setInterval(reload, 10000);
        return () => clearInterval(iv);
    }, [reload]);

    const badgeColor = (t) => {
        if (!t) return 'info';
        if (t.includes('cancelacion')) return 'danger';
        if (t.includes('venta') || t.includes('cobro')) return 'success';
        if (t.includes('modificacion') || t.includes('ajuste')) return 'warning';
        if (t.includes('acceso') || t.includes('login')) return 'accent';
        return 'info';
    };

    return (
        <>
            <div className="page-header">
                <h2>🔍 Auditoría</h2>
                <p>Registro de actividades del sistema · <span style={{ color: 'var(--success)', fontSize: '0.75rem' }}>● Auto-refresh 10s</span></p>
            </div>

            <div className="search-bar" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <select className="form-select" style={{ maxWidth: 160 }} value={tipo} onChange={e => setTipo(e.target.value)}>
                    <option value="">Todos los tipos</option>
                    <option value="venta">Venta</option>
                    <option value="cancelacion">Cancelación</option>
                    <option value="modificacion">Modificación</option>
                    <option value="acceso">Acceso</option>
                    <option value="cobro">Cobro</option>
                    <option value="ajuste">Ajuste</option>
                </select>
                <select className="form-select" style={{ maxWidth: 160 }} value={entidad} onChange={e => setEntidad(e.target.value)}>
                    <option value="">Todas las entidades</option>
                    <option value="cuenta">Cuenta</option>
                    <option value="mesa">Mesa</option>
                    <option value="pedido">Pedido</option>
                    <option value="factura">Factura</option>
                    <option value="producto">Producto</option>
                    <option value="personal">Personal</option>
                    <option value="inventario">Inventario</option>
                </select>
                <input type="date" className="form-input" style={{ maxWidth: 160 }} value={desde} onChange={e => setDesde(e.target.value)} placeholder="Desde" />
                <input type="date" className="form-input" style={{ maxWidth: 160 }} value={hasta} onChange={e => setHasta(e.target.value)} placeholder="Hasta" />
                <button className="btn" onClick={() => { setTipo(''); setEntidad(''); setDesde(''); setHasta(''); }}>Limpiar</button>
                <button className="btn btn-primary" onClick={reload}>🔄 Actualizar</button>
            </div>

            <div className="data-table-wrapper">
                <table className="data-table">
                    <thead><tr><th>Fecha</th><th>Tipo</th><th>Entidad</th><th>ID</th><th>Descripción</th><th>Usuario</th></tr></thead>
                    <tbody>
                        {registros && registros.map(r => (
                            <tr key={r.id}>
                                <td className="text-muted font-mono" style={{ fontSize: '0.75rem', whiteSpace: 'nowrap' }}>{r.fecha}</td>
                                <td><span className={`badge badge-${badgeColor(r.tipo)}`}>{r.tipo}</span></td>
                                <td>{r.entidad || '—'}</td>
                                <td className="font-mono">{r.entidad_id || '—'}</td>
                                <td>{r.descripcion}</td>
                                <td className="text-muted">{r.usuario || '—'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {(!registros || registros.length === 0) && <div className="empty-state"><div className="empty-icon">🔍</div><h3>Sin registros de auditoría</h3><p>Las acciones del sistema se registran aquí automáticamente</p></div>}
        </>
    );
}
