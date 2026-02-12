import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';
import api from '../../api/client.js';

export default function Recetas() {
    const { data: productos } = useApi('/productos?tipo=terminado');
    const [seleccionado, setSeleccionado] = useState(null);
    const [receta, setReceta] = useState(null);
    const { data: insumos } = useApi('/productos');

    async function verReceta(prod) {
        setSeleccionado(prod);
        const r = await api.get(`/recetas/${prod.id}`);
        setReceta(r);
    }

    async function agregarIngrediente(insumo) {
        await api.post('/recetas', { producto_id: seleccionado.id, insumo_id: insumo.id, cantidad: 1 });
        verReceta(seleccionado);
    }

    async function eliminarIngrediente(recetaId) {
        await api.del(`/recetas/${recetaId}`);
        verReceta(seleccionado);
    }

    return (
        <>
            <div className="page-header"><h2>📖 Recetas y Elaboración</h2><p>Lista maestra de productos con sus ingredientes y costos</p></div>

            <div className="grid-2">
                <div className="card">
                    <div className="card-header"><h3>Productos Terminados</h3></div>
                    <div className="consumos-list">
                        {productos && productos.map(p => (
                            <div key={p.id} className={`consumo-item ${seleccionado?.id === p.id ? 'active' : ''}`}
                                onClick={() => verReceta(p)} style={{ cursor: 'pointer', background: seleccionado?.id === p.id ? 'var(--accent-glow)' : undefined }}>
                                <div className="consumo-info">
                                    <div className="consumo-nombre">{p.clave} — {p.descripcion}</div>
                                    <div className="consumo-detalle">Venta: ${(p.precio_venta || 0).toFixed(2)} · Costo: ${(p.costo_integrado || p.costo_unitario || 0).toFixed(2)}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="card">
                    {!seleccionado ? (
                        <div className="empty-state"><div className="empty-icon">📖</div><h3>Seleccione un producto</h3><p>Para ver o editar su receta</p></div>
                    ) : (
                        <>
                            <div className="card-header"><h3>Receta: {seleccionado.descripcion}</h3></div>
                            <div style={{ marginBottom: '1rem' }}>
                                <div className="total-row"><span>Precio de venta</span><span className="font-mono text-success">${(seleccionado.precio_venta || 0).toFixed(2)}</span></div>
                                <div className="total-row"><span>Costo integrado</span><span className="font-mono">${(receta?.producto?.costo_integrado || 0).toFixed(2)}</span></div>
                            </div>

                            <h4 style={{ fontSize: '0.85rem', marginBottom: '0.5rem', color: 'var(--text-secondary)' }}>Ingredientes</h4>
                            {receta?.ingredientes?.length === 0 && <p className="text-muted" style={{ fontSize: '0.8rem' }}>Sin ingredientes. Busque un insumo abajo para agregar.</p>}
                            <div className="consumos-list mb-2">
                                {receta?.ingredientes?.map(ing => (
                                    <div key={ing.id} className="consumo-item">
                                        <div className="consumo-info">
                                            <div className="consumo-nombre">{ing.insumo_clave} — {ing.insumo_nombre}</div>
                                            <div className="consumo-detalle">{ing.cantidad} {ing.insumo_unidad} × ${(ing.insumo_costo || 0).toFixed(2)}</div>
                                        </div>
                                        <div className="consumo-importe font-mono">${(ing.cantidad * (ing.insumo_costo || 0)).toFixed(2)}</div>
                                        <button className="btn btn-sm btn-danger" style={{ marginLeft: '0.5rem' }} onClick={() => eliminarIngrediente(ing.id)}>✕</button>
                                    </div>
                                ))}
                            </div>

                            <details>
                                <summary style={{ cursor: 'pointer', color: 'var(--accent)', fontSize: '0.85rem' }}>+ Agregar ingrediente</summary>
                                <div className="consumos-list mt-1" style={{ maxHeight: 200, overflowY: 'auto' }}>
                                    {insumos && insumos.filter(i => i.tipo === 'insumo').map(i => (
                                        <div key={i.id} className="consumo-item" onClick={() => agregarIngrediente(i)} style={{ cursor: 'pointer' }}>
                                            <div className="consumo-info"><div className="consumo-nombre">{i.clave} — {i.descripcion}</div></div>
                                        </div>
                                    ))}
                                </div>
                            </details>
                        </>
                    )}
                </div>
            </div>
        </>
    );
}
