import { useApi } from '../../hooks/useApi.js';

export default function Pedidos() {
    const { data: pedidos } = useApi('/pedidos');

    return (
        <>
            <div className="page-header"><h2>📋 Pedidos</h2><p>Gestión de pedidos de clientes</p></div>
            <div className="data-table-wrapper">
                <table className="data-table">
                    <thead><tr><th>Folio</th><th>Cliente</th><th>Vendedor</th><th>Fecha</th><th>Entrega</th><th className="text-right">Total</th><th>Estado</th></tr></thead>
                    <tbody>
                        {pedidos && pedidos.map(p => (
                            <tr key={p.id}>
                                <td className="font-mono"><strong>{p.folio}</strong></td>
                                <td>{p.cliente_nombre || '—'}</td>
                                <td>{p.vendedor_nombre || '—'}</td>
                                <td className="text-muted">{p.fecha_recibido}</td>
                                <td>{p.fecha_entrega || '—'}</td>
                                <td className="text-right font-mono">${(p.total || 0).toFixed(2)}</td>
                                <td><span className={`badge badge-${p.estado === 'activo' ? 'success' : p.estado === 'liquidado' ? 'info' : 'danger'}`}>{p.estado}</span></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {(!pedidos || pedidos.length === 0) && <div className="empty-state"><div className="empty-icon">📋</div><h3>Sin pedidos</h3><p>Los pedidos aparecerán aquí</p></div>}
        </>
    );
}
