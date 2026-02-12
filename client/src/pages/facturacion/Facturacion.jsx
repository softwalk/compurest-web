import { useApi } from '../../hooks/useApi.js';

export default function Facturacion() {
    const { data: facturas } = useApi('/facturacion');

    return (
        <>
            <div className="page-header"><h2>🧾 Facturación</h2><p>Emisión y control de facturas</p></div>
            <div className="data-table-wrapper">
                <table className="data-table">
                    <thead><tr><th>Folio</th><th>Cliente</th><th>Fecha</th><th className="text-right">Subtotal</th><th className="text-right">IVA</th><th className="text-right">Total</th><th>Estado</th></tr></thead>
                    <tbody>
                        {facturas && facturas.map(f => (
                            <tr key={f.id}>
                                <td className="font-mono"><strong>{f.folio}</strong></td>
                                <td>{f.cliente_nombre || '—'}</td>
                                <td className="text-muted">{f.fecha}</td>
                                <td className="text-right font-mono">${(f.subtotal || 0).toFixed(2)}</td>
                                <td className="text-right font-mono">${(f.iva || 0).toFixed(2)}</td>
                                <td className="text-right font-mono"><strong>${(f.total || 0).toFixed(2)}</strong></td>
                                <td><span className={`badge badge-${f.estado === 'activa' ? 'success' : 'danger'}`}>{f.estado}</span></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {(!facturas || facturas.length === 0) && <div className="empty-state"><div className="empty-icon">🧾</div><h3>Sin facturas</h3></div>}
        </>
    );
}
