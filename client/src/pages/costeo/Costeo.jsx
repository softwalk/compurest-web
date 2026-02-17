import { useState, useEffect } from 'react';
import api from '../../api/client.js';

export default function Costeo() {
    const [tab, setTab] = useState('costeo');
    const [productos, setProductos] = useState([]);
    const [resumen, setResumen] = useState(null);
    const [desviaciones, setDesviaciones] = useState(null);
    const [explosion, setExplosion] = useState(null);
    const [loading, setLoading] = useState(false);
    const [desde, setDesde] = useState(new Date().toISOString().slice(0, 10));
    const [hasta, setHasta] = useState(new Date().toISOString().slice(0, 10));
    const [exploItems, setExploItems] = useState([{ producto_id: '', cantidad: 1 }]);
    const [allProducts, setAllProducts] = useState([]);

    useEffect(() => {
        loadCosteo();
        api.get('/productos').then(setAllProducts).catch(() => { });
    }, []);

    const loadCosteo = () => {
        setLoading(true);
        api.get('/costeo/productos').then(data => {
            setProductos(data.productos);
            setResumen(data.resumen);
        }).catch(() => { }).finally(() => setLoading(false));
    };

    const loadDesviaciones = () => {
        setLoading(true);
        api.get(`/costeo/desviaciones?desde=${desde}&hasta=${hasta}`)
            .then(setDesviaciones)
            .catch(() => { })
            .finally(() => setLoading(false));
    };

    const recalcular = () => {
        api.post('/costeo/recalcular').then(() => loadCosteo());
    };

    const calcularExplosion = () => {
        const items = exploItems.filter(i => i.producto_id && i.cantidad > 0);
        if (!items.length) return;
        setLoading(true);
        api.post('/costeo/explosion', { items })
            .then(setExplosion)
            .catch(() => { })
            .finally(() => setLoading(false));
    };

    const getFcColor = (pct) => {
        if (pct <= 25) return 'var(--success)';
        if (pct <= 35) return 'var(--warning, #f59e0b)';
        return 'var(--danger)';
    };

    return (
        <>
            <div className="page-header">
                <h2>🧮 Costeo y Análisis</h2>
                <p>Control de costos, desviaciones y explosión de materia prima</p>
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 8, marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                {[
                    { key: 'costeo', icon: '💰', label: 'Food Cost' },
                    { key: 'desviaciones', icon: '📊', label: 'Desviaciones' },
                    { key: 'explosion', icon: '💥', label: 'Explosión MP' },
                ].map(t => (
                    <button key={t.key}
                        className={`btn ${tab === t.key ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setTab(t.key)}
                    >{t.icon} {t.label}</button>
                ))}
            </div>

            {/* RESUMEN GLOBAL */}
            {resumen && tab === 'costeo' && (
                <div className="stats-grid" style={{ marginBottom: '1.5rem' }}>
                    <div className="stat-card accent">
                        <div className="stat-icon">📦</div>
                        <div className="stat-value">{resumen.total_productos}</div>
                        <div className="stat-label">Productos</div>
                    </div>
                    <div className="stat-card" style={{ borderLeft: `4px solid ${getFcColor(resumen.food_cost_promedio || 0)}` }}>
                        <div className="stat-icon">📊</div>
                        <div className="stat-value" style={{ color: getFcColor(resumen.food_cost_promedio || 0) }}>
                            {resumen.food_cost_promedio || 0}%
                        </div>
                        <div className="stat-label">Food Cost Promedio</div>
                    </div>
                    <div className="stat-card warning">
                        <div className="stat-icon">⚠️</div>
                        <div className="stat-value">{resumen.sin_costeo}</div>
                        <div className="stat-label">Sin Costeo</div>
                    </div>
                </div>
            )}

            {/* TAB: COSTEO POR PRODUCTO */}
            {tab === 'costeo' && (
                <div className="card">
                    <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3>💰 Food Cost por Producto</h3>
                        <button className="btn btn-secondary" onClick={recalcular}>🔄 Recalcular Todo</button>
                    </div>
                    <div style={{ overflowX: 'auto' }}>
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Clave</th>
                                    <th>Producto</th>
                                    <th style={{ textAlign: 'right' }}>Costo</th>
                                    <th style={{ textAlign: 'right' }}>Precio</th>
                                    <th style={{ textAlign: 'right' }}>Margen</th>
                                    <th style={{ textAlign: 'center' }}>Food Cost %</th>
                                    <th style={{ textAlign: 'center' }}>Ing.</th>
                                </tr>
                            </thead>
                            <tbody>
                                {productos.map(p => (
                                    <tr key={p.id}>
                                        <td><code>{p.clave}</code></td>
                                        <td>{p.descripcion}</td>
                                        <td style={{ textAlign: 'right' }}>${p.costo_integrado.toFixed(2)}</td>
                                        <td style={{ textAlign: 'right' }}>${p.precio_venta.toFixed(2)}</td>
                                        <td style={{ textAlign: 'right', color: p.margen >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                                            ${p.margen?.toFixed(2)} ({p.margen_pct}%)
                                        </td>
                                        <td style={{ textAlign: 'center' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
                                                <div style={{
                                                    width: 60, height: 8, background: 'var(--bg-secondary)', borderRadius: 4, overflow: 'hidden'
                                                }}>
                                                    <div style={{
                                                        width: `${Math.min(p.food_cost_pct, 100)}%`,
                                                        height: '100%',
                                                        background: getFcColor(p.food_cost_pct),
                                                        borderRadius: 4
                                                    }} />
                                                </div>
                                                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: getFcColor(p.food_cost_pct) }}>
                                                    {p.food_cost_pct}%
                                                </span>
                                            </div>
                                        </td>
                                        <td style={{ textAlign: 'center' }}>{p.num_ingredientes}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB: DESVIACIONES */}
            {tab === 'desviaciones' && (
                <div className="card">
                    <div className="card-header">
                        <h3>📊 Desviaciones: Consumo Teórico vs Real</h3>
                        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                            <input type="date" value={desde} onChange={e => setDesde(e.target.value)} className="form-control" style={{ width: 'auto' }} />
                            <input type="date" value={hasta} onChange={e => setHasta(e.target.value)} className="form-control" style={{ width: 'auto' }} />
                            <button className="btn btn-primary" onClick={loadDesviaciones}>Analizar</button>
                        </div>
                    </div>
                    {desviaciones && (
                        <>
                            <div className="stats-grid" style={{ marginBottom: '1rem' }}>
                                <div className="stat-card">
                                    <div className="stat-value">${desviaciones.resumen.costo_teorico_total.toFixed(2)}</div>
                                    <div className="stat-label">Costo Teórico</div>
                                </div>
                                <div className="stat-card">
                                    <div className="stat-value">${desviaciones.resumen.costo_real_total.toFixed(2)}</div>
                                    <div className="stat-label">Costo Real</div>
                                </div>
                                <div className="stat-card" style={{ borderLeft: `4px solid ${desviaciones.resumen.desviacion_total > 0 ? 'var(--danger)' : 'var(--success)'}` }}>
                                    <div className="stat-value" style={{ color: desviaciones.resumen.desviacion_total > 0 ? 'var(--danger)' : 'var(--success)' }}>
                                        ${desviaciones.resumen.desviacion_total.toFixed(2)}
                                    </div>
                                    <div className="stat-label">Desviación Total</div>
                                </div>
                                <div className="stat-card warning">
                                    <div className="stat-value">{desviaciones.resumen.items_con_alerta}</div>
                                    <div className="stat-label">Con Alerta</div>
                                </div>
                            </div>
                            <div style={{ overflowX: 'auto' }}>
                                <table className="data-table">
                                    <thead>
                                        <tr>
                                            <th>Insumo</th>
                                            <th style={{ textAlign: 'right' }}>Teórico</th>
                                            <th style={{ textAlign: 'right' }}>Real</th>
                                            <th style={{ textAlign: 'right' }}>Desv. Qty</th>
                                            <th style={{ textAlign: 'right' }}>Desv. $</th>
                                            <th style={{ textAlign: 'center' }}>Desv. %</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {desviaciones.desviaciones.map(d => (
                                            <tr key={d.insumo_id}>
                                                <td><strong>{d.insumo_nombre}</strong> <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>({d.unidad})</span></td>
                                                <td style={{ textAlign: 'right' }}>{d.consumo_teorico.toFixed(3)}</td>
                                                <td style={{ textAlign: 'right' }}>{d.consumo_real.toFixed(3)}</td>
                                                <td style={{ textAlign: 'right', color: d.desviacion_qty > 0 ? 'var(--danger)' : 'var(--success)' }}>
                                                    {d.desviacion_qty > 0 ? '+' : ''}{d.desviacion_qty}
                                                </td>
                                                <td style={{ textAlign: 'right', fontWeight: 600 }}>
                                                    ${d.desviacion_costo.toFixed(2)}
                                                </td>
                                                <td style={{ textAlign: 'center', fontWeight: 600, color: Math.abs(d.desviacion_pct) > 10 ? 'var(--danger)' : 'var(--success)' }}>
                                                    {d.desviacion_pct > 0 ? '+' : ''}{d.desviacion_pct}%
                                                </td>
                                                <td>{d.alerta}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                    {!desviaciones && !loading && (
                        <p style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                            Selecciona un rango de fechas y presiona "Analizar"
                        </p>
                    )}
                </div>
            )}

            {/* TAB: EXPLOSIÓN DE MATERIA PRIMA */}
            {tab === 'explosion' && (
                <div className="card">
                    <div className="card-header">
                        <h3>💥 Explosión de Materia Prima</h3>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
                            Calcula los insumos necesarios para producir N unidades de cada producto
                        </p>
                    </div>
                    <div style={{ padding: '0 0 1rem' }}>
                        {exploItems.map((item, i) => (
                            <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'center' }}>
                                <select className="form-control" value={item.producto_id}
                                    onChange={e => {
                                        const copy = [...exploItems];
                                        copy[i].producto_id = e.target.value;
                                        setExploItems(copy);
                                    }}
                                    style={{ flex: 2 }}
                                >
                                    <option value="">Seleccionar producto...</option>
                                    {allProducts.filter(p => p.tipo !== 'insumo').map(p => (
                                        <option key={p.id} value={p.id}>{p.clave} — {p.descripcion}</option>
                                    ))}
                                </select>
                                <input type="number" className="form-control" value={item.cantidad} min="1"
                                    onChange={e => {
                                        const copy = [...exploItems];
                                        copy[i].cantidad = parseInt(e.target.value) || 1;
                                        setExploItems(copy);
                                    }}
                                    style={{ flex: 0, width: 80 }} placeholder="Qty"
                                />
                                <button className="btn btn-secondary" onClick={() => setExploItems(exploItems.filter((_, j) => j !== i))}
                                    style={{ padding: '6px 10px' }}>✕</button>
                            </div>
                        ))}
                        <div style={{ display: 'flex', gap: 8 }}>
                            <button className="btn btn-secondary" onClick={() => setExploItems([...exploItems, { producto_id: '', cantidad: 1 }])}>
                                ➕ Agregar producto
                            </button>
                            <button className="btn btn-primary" onClick={calcularExplosion}>🔍 Calcular</button>
                        </div>
                    </div>

                    {explosion && (
                        <>
                            <div className="stats-grid" style={{ marginBottom: '1rem' }}>
                                <div className="stat-card accent">
                                    <div className="stat-value">{explosion.resumen.total_insumos}</div>
                                    <div className="stat-label">Insumos</div>
                                </div>
                                <div className="stat-card">
                                    <div className="stat-value">${explosion.resumen.costo_total.toFixed(2)}</div>
                                    <div className="stat-label">Costo Total</div>
                                </div>
                                <div className="stat-card warning">
                                    <div className="stat-value">{explosion.resumen.items_a_comprar}</div>
                                    <div className="stat-label">A Comprar</div>
                                </div>
                                <div className="stat-card" style={{ borderLeft: '4px solid var(--danger)' }}>
                                    <div className="stat-value">${explosion.resumen.costo_compras.toFixed(2)}</div>
                                    <div className="stat-label">Inversión Compras</div>
                                </div>
                            </div>
                            <div style={{ overflowX: 'auto' }}>
                                <table className="data-table">
                                    <thead>
                                        <tr>
                                            <th>Clave</th>
                                            <th>Insumo</th>
                                            <th style={{ textAlign: 'right' }}>Necesario</th>
                                            <th style={{ textAlign: 'right' }}>En Stock</th>
                                            <th style={{ textAlign: 'right' }}>Faltante</th>
                                            <th style={{ textAlign: 'right' }}>Costo</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {explosion.explosion.map(e => (
                                            <tr key={e.insumo_id} style={e.comprar ? { background: 'rgba(239,68,68,0.06)' } : {}}>
                                                <td><code>{e.clave}</code></td>
                                                <td>{e.nombre} <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>({e.unidad})</span></td>
                                                <td style={{ textAlign: 'right' }}>{e.cantidad_necesaria}</td>
                                                <td style={{ textAlign: 'right' }}>{e.stock_actual}</td>
                                                <td style={{ textAlign: 'right', fontWeight: 600, color: e.comprar ? 'var(--danger)' : 'var(--success)' }}>
                                                    {e.faltante || '—'}
                                                </td>
                                                <td style={{ textAlign: 'right' }}>${e.costo_total.toFixed(2)}</td>
                                                <td>{e.comprar ? '🔴 Comprar' : '🟢 OK'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </div>
            )}

            {loading && (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                    ⏳ Calculando...
                </div>
            )}
        </>
    );
}
