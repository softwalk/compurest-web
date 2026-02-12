import { useState, useEffect, useCallback } from 'react';
import { useApi } from '../../hooks/useApi.js';

export default function Reportes() {
    const [tab, setTab] = useState('ventas-dia');
    const hoy = new Date().toISOString().slice(0, 10);
    const { data: ventasDia, reload: reloadDia } = useApi(`/reportes/ventas-dia?fecha=${hoy}`);
    const { data: ventasMesero, reload: reloadMesero } = useApi(`/reportes/ventas-mesero?fecha=${hoy}`);
    const { data: ventasProducto, reload: reloadProducto } = useApi('/reportes/ventas-producto');
    const { data: corteCaja, reload: reloadCorte } = useApi(`/reportes/corte-caja?fecha=${hoy}`);

    // Auto-refresh every 15 seconds
    useEffect(() => {
        const interval = setInterval(() => {
            reloadDia(); reloadMesero(); reloadProducto(); reloadCorte();
        }, 15000);
        return () => clearInterval(interval);
    }, [reloadDia, reloadMesero, reloadProducto, reloadCorte]);

    const handleRefresh = () => { reloadDia(); reloadMesero(); reloadProducto(); reloadCorte(); };

    return (
        <>
            <div className="page-header">
                <h2>📈 Reportes</h2>
                <p>Análisis de operaciones y estadísticas · <span style={{ color: 'var(--success)', fontSize: '0.75rem' }}>● Actualización en vivo</span></p>
            </div>

            <div className="zone-tabs">
                {[
                    { id: 'ventas-dia', label: '📊 Ventas del Día' },
                    { id: 'ventas-mesero', label: '👤 Ventas x Mesero' },
                    { id: 'ventas-producto', label: '📦 Ventas x Producto' },
                    { id: 'corte-caja', label: '💵 Corte de Caja' },
                ].map(t => (
                    <button key={t.id} className={`zone-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
                ))}
                <button className="zone-tab" onClick={handleRefresh} title="Actualizar ahora">🔄</button>
            </div>

            {tab === 'ventas-dia' && ventasDia && (
                <>
                    <div className="stats-grid">
                        <div className="stat-card success"><div className="stat-value">{ventasDia.totales?.num_cuentas || 0}</div><div className="stat-label">Cuentas Cobradas</div></div>
                        <div className="stat-card accent"><div className="stat-value">${(ventasDia.totales?.total_ventas || 0).toFixed(0)}</div><div className="stat-label">Total Ventas</div></div>
                        <div className="stat-card warning"><div className="stat-value">${(ventasDia.totales?.total_propinas || 0).toFixed(0)}</div><div className="stat-label">Propinas</div></div>
                        <div className="stat-card info"><div className="stat-value">{ventasDia.totales?.total_personas || 0}</div><div className="stat-label">Personas Atendidas</div></div>
                    </div>
                    <div className="data-table-wrapper">
                        <table className="data-table">
                            <thead><tr><th>Mesa</th><th>Mesero</th><th>Personas</th><th>Forma Pago</th><th className="text-right">Total</th><th className="text-right">Propina</th><th>Hora</th></tr></thead>
                            <tbody>{ventasDia.ventas?.map(v => (
                                <tr key={v.id}><td>{v.mesa}</td><td>{v.mesero || '—'}</td><td>{v.personas}</td><td>{v.forma_pago || '—'}</td><td className="text-right font-mono">${(v.total || 0).toFixed(2)}</td><td className="text-right font-mono text-info">${(v.propina || 0).toFixed(2)}</td><td className="text-muted">{v.cerrada_en?.slice(11, 16)}</td></tr>
                            ))}</tbody>
                        </table>
                    </div>
                </>
            )}

            {tab === 'ventas-mesero' && (
                <div className="data-table-wrapper">
                    <table className="data-table">
                        <thead><tr><th>Mesero</th><th className="text-right">Cuentas</th><th className="text-right">Personas</th><th className="text-right">Ventas</th><th className="text-right">Propinas</th></tr></thead>
                        <tbody>{ventasMesero && ventasMesero.map((v, i) => (
                            <tr key={i}><td><strong>{v.mesero}</strong></td><td className="text-right">{v.cuentas}</td><td className="text-right">{v.personas}</td><td className="text-right font-mono">${(v.total_ventas || 0).toFixed(2)}</td><td className="text-right font-mono text-info">${(v.total_propinas || 0).toFixed(2)}</td></tr>
                        ))}</tbody>
                    </table>
                </div>
            )}

            {tab === 'ventas-producto' && (
                <div className="data-table-wrapper">
                    <table className="data-table">
                        <thead><tr><th>Clave</th><th>Producto</th><th className="text-right">Cantidad</th><th className="text-right">Importe</th><th className="text-right">En Cuentas</th></tr></thead>
                        <tbody>{ventasProducto && ventasProducto.map((v, i) => (
                            <tr key={i}><td className="font-mono">{v.clave}</td><td>{v.descripcion}</td><td className="text-right">{v.cantidad_vendida}</td><td className="text-right font-mono">${(v.importe_total || 0).toFixed(2)}</td><td className="text-right">{v.en_cuentas}</td></tr>
                        ))}</tbody>
                    </table>
                </div>
            )}

            {tab === 'corte-caja' && corteCaja && (
                <div className="card" style={{ maxWidth: 500 }}>
                    <div className="card-header"><h3>💵 Corte de Caja — {corteCaja.fecha}</h3></div>
                    <div className="total-row"><span>Cuentas cobradas</span><span>{corteCaja.num_cuentas}</span></div>
                    <div className="total-row"><span>Total Efectivo</span><span className="font-mono">${(corteCaja.efectivo || 0).toFixed(2)}</span></div>
                    <div className="total-row"><span>Total Tarjeta</span><span className="font-mono">${(corteCaja.tarjeta || 0).toFixed(2)}</span></div>
                    <div className="total-row"><span>Total CxC</span><span className="font-mono">${(corteCaja.cxc || 0).toFixed(2)}</span></div>
                    <div className="total-row"><span>Propinas</span><span className="font-mono text-info">${(corteCaja.propinas || 0).toFixed(2)}</span></div>
                    <div className="total-row"><span>Cancelaciones</span><span className="font-mono text-danger">${(corteCaja.cancelaciones?.total_cancelado || 0).toFixed(2)} ({corteCaja.cancelaciones?.num || 0})</span></div>
                    <div className="total-row grand"><span>TOTAL DEL DÍA</span><span>${(corteCaja.total || 0).toFixed(2)}</span></div>
                </div>
            )}

            {((tab === 'ventas-dia' && !ventasDia?.ventas?.length) || (tab === 'ventas-mesero' && !ventasMesero?.length) || (tab === 'ventas-producto' && !ventasProducto?.length)) && (
                <div className="empty-state mt-2"><div className="empty-icon">📈</div><h3>Sin datos para este reporte</h3><p>Las ventas cobradas aparecerán aquí</p></div>
            )}
        </>
    );
}
