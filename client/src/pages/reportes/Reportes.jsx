import { useState, useEffect, useCallback, useRef } from 'react';
import { useApi } from '../../hooks/useApi.js';

// Simple canvas bar chart
function BarChart({ data, labelKey, valueKey, color, title }) {
    const canvasRef = useRef(null);
    useEffect(() => {
        if (!canvasRef.current || !data?.length) return;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        const w = canvas.parentElement.clientWidth;
        const h = 220;
        canvas.width = w * dpr; canvas.height = h * dpr;
        canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, w, h);

        const max = Math.max(...data.map(d => d[valueKey] || 0), 1);
        const barW = Math.min(60, (w - 80) / data.length - 8);
        const startX = 60;
        const chartH = h - 50;

        // Y axis
        ctx.strokeStyle = '#444'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(startX, 10); ctx.lineTo(startX, chartH); ctx.lineTo(w - 10, chartH); ctx.stroke();

        // Grid lines
        ctx.strokeStyle = '#333'; ctx.setLineDash([3, 3]);
        for (let i = 0; i <= 4; i++) {
            const y = chartH - (chartH - 10) * (i / 4);
            ctx.beginPath(); ctx.moveTo(startX, y); ctx.lineTo(w - 10, y); ctx.stroke();
            ctx.fillStyle = '#888'; ctx.font = '10px Inter, sans-serif'; ctx.textAlign = 'right';
            ctx.fillText('$' + Math.round(max * i / 4).toLocaleString(), startX - 5, y + 3);
        }
        ctx.setLineDash([]);

        // Bars
        data.forEach((d, i) => {
            const val = d[valueKey] || 0;
            const barH = (val / max) * (chartH - 10);
            const x = startX + 10 + i * (barW + 8);
            const y = chartH - barH;

            // Gradient bar
            const grad = ctx.createLinearGradient(x, y, x, chartH);
            grad.addColorStop(0, color); grad.addColorStop(1, color + '44');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.roundRect(x, y, barW, barH, [4, 4, 0, 0]);
            ctx.fill();

            // Value on top
            ctx.fillStyle = '#eee'; ctx.font = 'bold 10px Inter, sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('$' + Math.round(val).toLocaleString(), x + barW / 2, y - 6);

            // Label
            ctx.fillStyle = '#aaa'; ctx.font = '9px Inter, sans-serif';
            const label = (d[labelKey] || '').substring(0, 10);
            ctx.fillText(label, x + barW / 2, chartH + 14);
        });
    }, [data, labelKey, valueKey, color]);

    return (
        <div className="card" style={{ padding: '1rem' }}>
            <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>{title}</h4>
            <canvas ref={canvasRef} style={{ width: '100%' }} />
            {(!data || !data.length) && <div style={{ textAlign: 'center', color: '#666', padding: '2rem' }}>Sin datos</div>}
        </div>
    );
}

// Donut chart
function DonutChart({ segments, title }) {
    const canvasRef = useRef(null);
    useEffect(() => {
        if (!canvasRef.current || !segments?.length) return;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        const size = 200;
        canvas.width = size * dpr; canvas.height = size * dpr;
        canvas.style.width = size + 'px'; canvas.style.height = size + 'px';
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, size, size);

        const total = segments.reduce((s, seg) => s + (seg.value || 0), 0);
        if (total <= 0) return;
        const cx = size / 2, cy = size / 2, r = 80, inner = 50;
        let angle = -Math.PI / 2;

        segments.forEach(seg => {
            const sliceAngle = (seg.value / total) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(cx, cy, r, angle, angle + sliceAngle);
            ctx.arc(cx, cy, inner, angle + sliceAngle, angle, true);
            ctx.closePath();
            ctx.fillStyle = seg.color;
            ctx.fill();
            angle += sliceAngle;
        });

        // Center text
        ctx.fillStyle = '#eee'; ctx.font = 'bold 16px Inter, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('$' + Math.round(total).toLocaleString(), cx, cy + 5);
    }, [segments]);

    return (
        <div className="card" style={{ padding: '1rem', textAlign: 'center' }}>
            <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>{title}</h4>
            <canvas ref={canvasRef} style={{ margin: '0 auto' }} />
            {segments && <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
                {segments.map((s, i) => (
                    <span key={i} style={{ fontSize: '0.75rem', color: '#ccc' }}>
                        <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: s.color, marginRight: 4 }} />
                        {s.label}: ${(s.value || 0).toFixed(0)}
                    </span>
                ))}
            </div>}
        </div>
    );
}

export default function Reportes() {
    const [tab, setTab] = useState('ventas-dia');
    const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10));
    const { data: ventasDia, reload: reloadDia } = useApi(`/reportes/ventas-dia?fecha=${fecha}`);
    const { data: ventasMesero, reload: reloadMesero } = useApi(`/reportes/ventas-mesero?fecha=${fecha}`);
    const { data: ventasProducto, reload: reloadProducto } = useApi('/reportes/ventas-producto');
    const { data: corteCaja, reload: reloadCorte } = useApi(`/reportes/corte-caja?fecha=${fecha}`);

    // Auto-refresh every 15 seconds
    useEffect(() => {
        const interval = setInterval(() => {
            reloadDia(); reloadMesero(); reloadProducto(); reloadCorte();
        }, 15000);
        return () => clearInterval(interval);
    }, [reloadDia, reloadMesero, reloadProducto, reloadCorte]);

    const handleRefresh = () => { reloadDia(); reloadMesero(); reloadProducto(); reloadCorte(); };

    const corteSegments = corteCaja ? [
        { label: 'Efectivo', value: corteCaja.efectivo || 0, color: '#22c55e' },
        { label: 'Tarjeta', value: corteCaja.tarjeta || 0, color: '#3b82f6' },
        { label: 'CxC', value: corteCaja.cxc || 0, color: '#f59e0b' },
    ] : [];

    return (
        <>
            <div className="page-header">
                <h2>📈 Reportes</h2>
                <p>Análisis de operaciones y estadísticas · <span style={{ color: 'var(--success)', fontSize: '0.75rem' }}>● Actualización en vivo</span></p>
            </div>

            <div className="search-bar" style={{ gap: '0.5rem' }}>
                <label className="form-label" style={{ margin: 0, whiteSpace: 'nowrap', alignSelf: 'center' }}>📅 Fecha:</label>
                <input type="date" className="form-input" style={{ maxWidth: 180 }} value={fecha} onChange={e => setFecha(e.target.value)} />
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
                <>
                    <BarChart data={ventasMesero} labelKey="mesero" valueKey="total_ventas" color="#8b5cf6" title="Ventas por Mesero" />
                    <div className="data-table-wrapper" style={{ marginTop: '1rem' }}>
                        <table className="data-table">
                            <thead><tr><th>Mesero</th><th className="text-right">Cuentas</th><th className="text-right">Personas</th><th className="text-right">Ventas</th><th className="text-right">Propinas</th></tr></thead>
                            <tbody>{ventasMesero && ventasMesero.map((v, i) => (
                                <tr key={i}><td><strong>{v.mesero}</strong></td><td className="text-right">{v.cuentas}</td><td className="text-right">{v.personas}</td><td className="text-right font-mono">${(v.total_ventas || 0).toFixed(2)}</td><td className="text-right font-mono text-info">${(v.total_propinas || 0).toFixed(2)}</td></tr>
                            ))}</tbody>
                        </table>
                    </div>
                </>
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
                <div className="grid-2">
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
                    <DonutChart segments={corteSegments} title="Desglose por Forma de Pago" />
                </div>
            )}

            {((tab === 'ventas-dia' && !ventasDia?.ventas?.length) || (tab === 'ventas-mesero' && !ventasMesero?.length) || (tab === 'ventas-producto' && !ventasProducto?.length)) && (
                <div className="empty-state mt-2"><div className="empty-icon">📈</div><h3>Sin datos para este reporte</h3><p>Las ventas cobradas aparecerán aquí</p></div>
            )}
        </>
    );
}
