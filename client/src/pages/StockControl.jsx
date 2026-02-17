import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const TABS = ['Disponibilidad', 'Platos 86', 'Ventas Perdidas', 'Alertas', 'Fidelización'];
const ESTADOS = { disponible: '🟢', critico: '🟡', agotado: '🔴', '86': '⛔' };

export default function StockControl() {
    const [tab, setTab] = useState(0);
    const [disponibilidad, setDisponibilidad] = useState({ productos: [], resumen: {} });
    const [platos86, setPlatos86] = useState([]);
    const [ventasPerdidas, setVentasPerdidas] = useState({ detalle: [], ranking: [], totales: {} });
    const [alertas, setAlertas] = useState([]);
    const [ranking, setRanking] = useState([]);
    const [fidelConfig, setFidelConfig] = useState({});
    const [loading, setLoading] = useState(false);
    const [modal86, setModal86] = useState(null);
    const [motivo86, setMotivo86] = useState('');

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            if (tab === 0) { const r = await api.get('/stock-control/disponibilidad'); setDisponibilidad(r.data); }
            if (tab === 1) { const r = await api.get('/stock-control/86'); setPlatos86(r.data); }
            if (tab === 2) { const r = await api.get('/stock-control/ventas-perdidas'); setVentasPerdidas(r.data); }
            if (tab === 3) { const r = await api.get('/stock-control/alertas?solo_pendientes=1'); setAlertas(r.data); }
            if (tab === 4) {
                const [c, rk] = await Promise.all([api.get('/fidelizacion/config'), api.get('/fidelizacion/ranking')]);
                setFidelConfig(c.data); setRanking(rk.data);
            }
        } catch (e) { console.error(e); }
        setLoading(false);
    }, [tab]);

    useEffect(() => { fetchData(); }, [fetchData]);

    const marcar86 = async (productoId) => {
        await api.post('/stock-control/86', { producto_id: productoId, motivo: motivo86 || 'Agotado', responsable: 'Admin' });
        setModal86(null); setMotivo86(''); fetchData();
    };

    const restaurar86 = async (productoId) => {
        await api.delete(`/stock-control/86/${productoId}`);
        fetchData();
    };

    const scanAlertas = async () => {
        const r = await api.post('/stock-control/scan-alertas');
        alert(`${r.data.alertas_generadas} alertas generadas`);
        fetchData();
    };

    const s = {
        page: { padding: 24, fontFamily: "'Inter', sans-serif", maxWidth: 1200, margin: '0 auto' },
        h1: { fontSize: 28, fontWeight: 700, margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: 10 },
        subtitle: { color: '#666', marginBottom: 24, fontSize: 14 },
        tabs: { display: 'flex', gap: 4, marginBottom: 24, borderBottom: '2px solid #e5e7eb', paddingBottom: 0 },
        tab: (active) => ({
            padding: '10px 20px', cursor: 'pointer', borderBottom: active ? '3px solid #2563eb' : '3px solid transparent',
            color: active ? '#2563eb' : '#666', fontWeight: active ? 600 : 400, fontSize: 14, transition: 'all .2s',
            background: 'none', border: 'none', marginBottom: -2
        }),
        card: { background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 1px 3px rgba(0,0,0,.1)', marginBottom: 16 },
        grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, marginBottom: 24 },
        stat: (color) => ({ background: `${color}12`, border: `1px solid ${color}30`, borderRadius: 12, padding: 16, textAlign: 'center' }),
        statNum: (color) => ({ fontSize: 32, fontWeight: 800, color, margin: 0 }),
        statLabel: { fontSize: 12, color: '#666', marginTop: 4 },
        table: { width: '100%', borderCollapse: 'collapse', fontSize: 14 },
        th: { textAlign: 'left', padding: '10px 12px', borderBottom: '2px solid #e5e7eb', color: '#374151', fontWeight: 600 },
        td: { padding: '10px 12px', borderBottom: '1px solid #f3f4f6' },
        btn: (color) => ({
            padding: '6px 14px', borderRadius: 8, border: 'none', background: color, color: '#fff',
            cursor: 'pointer', fontSize: 13, fontWeight: 500
        }),
        badge: (color) => ({
            display: 'inline-block', padding: '2px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600,
            background: `${color}18`, color, border: `1px solid ${color}40`
        }),
        modal: {
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
        },
        modalContent: { background: '#fff', borderRadius: 16, padding: 32, width: 400, maxWidth: '90vw' },
        input: { width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 14, marginBottom: 16, boxSizing: 'border-box' },
        nivelBadge: (nivel) => {
            const colors = { bronce: '#cd7f32', plata: '#c0c0c0', oro: '#ffd700', platino: '#e5e4e2' };
            return { ...{ display: 'inline-block', padding: '2px 10px', borderRadius: 12, fontSize: 12, fontWeight: 700 }, background: colors[nivel] || '#666', color: nivel === 'oro' || nivel === 'plata' ? '#333' : '#fff' };
        }
    };

    return (
        <div style={s.page}>
            <h1 style={s.h1}>📦 Control de Stock Inteligente</h1>
            <p style={s.subtitle}>Gestión de disponibilidad, platos 86, ventas perdidas, alertas y fidelización — v5.0</p>

            <div style={s.tabs}>
                {TABS.map((t, i) => <button key={i} style={s.tab(tab === i)} onClick={() => setTab(i)}>{t}</button>)}
            </div>

            {loading && <p style={{ textAlign: 'center', color: '#999' }}>Cargando...</p>}

            {/* ── TAB 0: DISPONIBILIDAD ── */}
            {tab === 0 && !loading && (
                <>
                    <div style={s.grid}>
                        <div style={s.stat('#22c55e')}><p style={s.statNum('#22c55e')}>{disponibilidad.resumen?.disponibles || 0}</p><p style={s.statLabel}>Disponibles</p></div>
                        <div style={s.stat('#eab308')}><p style={s.statNum('#eab308')}>{disponibilidad.resumen?.criticos || 0}</p><p style={s.statLabel}>Nivel Crítico</p></div>
                        <div style={s.stat('#ef4444')}><p style={s.statNum('#ef4444')}>{disponibilidad.resumen?.agotados || 0}</p><p style={s.statLabel}>Agotados</p></div>
                        <div style={s.stat('#6b7280')}><p style={s.statNum('#6b7280')}>{disponibilidad.resumen?.suspendidos_86 || 0}</p><p style={s.statLabel}>Platos 86</p></div>
                    </div>
                    <div style={s.card}>
                        <table style={s.table}>
                            <thead><tr>
                                <th style={s.th}>Estado</th><th style={s.th}>Producto</th><th style={s.th}>Grupo</th>
                                <th style={s.th}>Porciones</th><th style={s.th}>Limitante</th><th style={s.th}>Acción</th>
                            </tr></thead>
                            <tbody>
                                {(disponibilidad.productos || []).map(p => (
                                    <tr key={p.id} style={{ background: p.estado_stock === 'agotado' ? '#fef2f2' : p.estado_stock === 'critico' ? '#fefce8' : p.estado_stock === '86' ? '#f3f4f6' : 'transparent' }}>
                                        <td style={s.td}>{ESTADOS[p.estado_stock] || '?'} {p.estado_stock}</td>
                                        <td style={s.td}><strong>{p.descripcion}</strong><br /><span style={{ color: '#999', fontSize: 12 }}>{p.clave}</span></td>
                                        <td style={s.td}>{p.grupo_nombre || '-'}</td>
                                        <td style={s.td}><strong>{p.porciones_disponibles ?? (p.sin_receta ? 'Sin receta' : '∞')}</strong></td>
                                        <td style={s.td}>{p.ingrediente_limitante ? `${p.ingrediente_limitante.nombre} (${p.ingrediente_limitante.stock} ${p.ingrediente_limitante.unidad})` : '-'}</td>
                                        <td style={s.td}>
                                            {!p.suspendido_86 && <button style={s.btn('#ef4444')} onClick={() => setModal86(p)}>Marcar 86</button>}
                                            {p.suspendido_86 && <button style={s.btn('#22c55e')} onClick={() => restaurar86(p.id)}>Restaurar</button>}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {/* ── TAB 1: PLATOS 86 ── */}
            {tab === 1 && !loading && (
                <div style={s.card}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                        <h3 style={{ margin: 0 }}>🚫 Productos Suspendidos (86)</h3>
                        <span style={s.badge('#ef4444')}>{platos86.length} activos</span>
                    </div>
                    {platos86.length === 0 && <p style={{ color: '#999', textAlign: 'center', padding: 40 }}>No hay productos marcados como 86 ✅</p>}
                    <table style={s.table}>
                        <thead><tr>
                            <th style={s.th}>Producto</th><th style={s.th}>Motivo</th><th style={s.th}>Por</th><th style={s.th}>Desde</th><th style={s.th}>Acción</th>
                        </tr></thead>
                        <tbody>
                            {platos86.map(p => (
                                <tr key={p.id}>
                                    <td style={s.td}><strong>{p.descripcion}</strong> <span style={{ color: '#999' }}>({p.clave})</span></td>
                                    <td style={s.td}>{p.suspendido_86_motivo}</td>
                                    <td style={s.td}>{p.suspendido_86_por}</td>
                                    <td style={s.td}>{p.suspendido_86_en}</td>
                                    <td style={s.td}><button style={s.btn('#22c55e')} onClick={() => restaurar86(p.id)}>✅ Restaurar</button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* ── TAB 2: VENTAS PERDIDAS ── */}
            {tab === 2 && !loading && (
                <>
                    <div style={s.grid}>
                        <div style={s.stat('#ef4444')}><p style={s.statNum('#ef4444')}>{ventasPerdidas.totales?.total_intentos || 0}</p><p style={s.statLabel}>Intentos Rechazados</p></div>
                        <div style={s.stat('#f97316')}><p style={s.statNum('#f97316')}>${(ventasPerdidas.totales?.ingreso_total_perdido || 0).toLocaleString()}</p><p style={s.statLabel}>Ingreso Perdido</p></div>
                        <div style={s.stat('#6b7280')}><p style={s.statNum('#6b7280')}>{ventasPerdidas.totales?.productos_afectados || 0}</p><p style={s.statLabel}>Productos Afectados</p></div>
                    </div>
                    <div style={s.card}>
                        <h3 style={{ margin: '0 0 16px' }}>📊 Ranking de Pérdidas</h3>
                        <table style={s.table}>
                            <thead><tr><th style={s.th}>Producto</th><th style={s.th}>Intentos</th><th style={s.th}>Cant. Total</th><th style={s.th}>Ingreso Perdido</th></tr></thead>
                            <tbody>
                                {(ventasPerdidas.ranking || []).map((p, i) => (
                                    <tr key={i}>
                                        <td style={s.td}><strong>{p.producto}</strong> <span style={{ color: '#999' }}>({p.clave})</span></td>
                                        <td style={s.td}>{p.intentos}</td>
                                        <td style={s.td}>{p.cantidad_total}</td>
                                        <td style={{ ...s.td, color: '#ef4444', fontWeight: 700 }}>${p.ingreso_perdido.toLocaleString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {/* ── TAB 3: ALERTAS ── */}
            {tab === 3 && !loading && (
                <div style={s.card}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                        <h3 style={{ margin: 0 }}>⚠️ Alertas de Stock</h3>
                        <button style={s.btn('#2563eb')} onClick={scanAlertas}>🔍 Escanear Ahora</button>
                    </div>
                    {alertas.length === 0 && <p style={{ color: '#999', textAlign: 'center', padding: 40 }}>Sin alertas pendientes ✅</p>}
                    <table style={s.table}>
                        <thead><tr><th style={s.th}>Producto</th><th style={s.th}>Tipo</th><th style={s.th}>Stock</th><th style={s.th}>Nivel Crítico</th><th style={s.th}>Fecha</th></tr></thead>
                        <tbody>
                            {alertas.map(a => (
                                <tr key={a.id} style={{ background: a.tipo === 'agotado' ? '#fef2f2' : '#fefce8' }}>
                                    <td style={s.td}><strong>{a.producto_nombre}</strong> ({a.clave})</td>
                                    <td style={s.td}><span style={s.badge(a.tipo === 'agotado' ? '#ef4444' : '#eab308')}>{a.tipo}</span></td>
                                    <td style={s.td}>{a.stock_actual}</td>
                                    <td style={s.td}>{a.nivel_critico}</td>
                                    <td style={s.td}>{a.created_at}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* ── TAB 4: FIDELIZACIÓN ── */}
            {tab === 4 && !loading && (
                <>
                    <div style={s.grid}>
                        <div style={s.stat('#8b5cf6')}><p style={s.statNum('#8b5cf6')}>{fidelConfig.puntos_por_peso || 0}</p><p style={s.statLabel}>Puntos por $1</p></div>
                        <div style={s.stat('#ec4899')}><p style={s.statNum('#ec4899')}>${fidelConfig.valor_punto || 0}</p><p style={s.statLabel}>Valor por Punto</p></div>
                        <div style={s.stat('#06b6d4')}><p style={s.statNum('#06b6d4')}>{fidelConfig.puntos_canjeables_min || 0}</p><p style={s.statLabel}>Mínimo para Canjear</p></div>
                    </div>
                    <div style={s.card}>
                        <h3 style={{ margin: '0 0 16px' }}>🏆 Ranking de Clientes</h3>
                        <table style={s.table}>
                            <thead><tr><th style={s.th}>#</th><th style={s.th}>Cliente</th><th style={s.th}>Nivel</th><th style={s.th}>Puntos</th><th style={s.th}>Visitas</th><th style={s.th}>Gasto Total</th></tr></thead>
                            <tbody>
                                {ranking.map((c, i) => (
                                    <tr key={c.id}>
                                        <td style={s.td}>{i + 1}</td>
                                        <td style={s.td}><strong>{c.nombre}</strong><br /><span style={{ color: '#999', fontSize: 12 }}>{c.telefono}</span></td>
                                        <td style={s.td}><span style={s.nivelBadge(c.nivel)}>{c.nivel}</span></td>
                                        <td style={{ ...s.td, fontWeight: 700 }}>{c.puntos?.toLocaleString()}</td>
                                        <td style={s.td}>{c.total_visitas}</td>
                                        <td style={s.td}>${c.gasto_total?.toLocaleString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {/* ── MODAL: Marcar 86 ── */}
            {modal86 && (
                <div style={s.modal} onClick={() => setModal86(null)}>
                    <div style={s.modalContent} onClick={e => e.stopPropagation()}>
                        <h3 style={{ margin: '0 0 8px' }}>🚫 Marcar como 86</h3>
                        <p style={{ color: '#666', marginBottom: 16 }}>Producto: <strong>{modal86.descripcion}</strong></p>
                        <label style={{ fontSize: 14, fontWeight: 600, display: 'block', marginBottom: 6 }}>Motivo</label>
                        <input style={s.input} placeholder="Ej: Se terminó, en mal estado, se cayó..." value={motivo86} onChange={e => setMotivo86(e.target.value)} />
                        <div style={{ display: 'flex', gap: 8 }}>
                            <button style={{ ...s.btn('#ef4444'), flex: 1 }} onClick={() => marcar86(modal86.id)}>Confirmar 86</button>
                            <button style={{ ...s.btn('#6b7280'), flex: 1 }} onClick={() => setModal86(null)}>Cancelar</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
