import { useState } from 'react';
import { useApi } from '../../hooks/useApi.js';

export default function Finanzas() {
    const [tab, setTab] = useState('cxc');
    const { data: cxc } = useApi('/finanzas/cxc');
    const { data: cxp } = useApi('/finanzas/cxp');
    const { data: polizas } = useApi('/finanzas/polizas');

    const tabs = [
        { id: 'cxc', label: '💳 Cuentas x Cobrar', data: cxc },
        { id: 'cxp', label: '📄 Cuentas x Pagar', data: cxp },
        { id: 'polizas', label: '📝 Pólizas', data: polizas },
    ];

    return (
        <>
            <div className="page-header"><h2>💰 Finanzas</h2><p>Cuentas por cobrar, por pagar y pólizas de ingresos/egresos</p></div>

            <div className="zone-tabs">
                {tabs.map(t => (
                    <button key={t.id} className={`zone-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
                ))}
            </div>

            {tab === 'cxc' && (
                <div className="data-table-wrapper">
                    <table className="data-table">
                        <thead><tr><th>Cliente</th><th>Referencia</th><th className="text-right">Importe</th><th className="text-right">Saldo</th><th>Estado</th><th>Fecha</th></tr></thead>
                        <tbody>{cxc && cxc.map(r => (
                            <tr key={r.id}><td><strong>{r.cliente_nombre}</strong></td><td>{r.referencia || '—'}</td><td className="text-right font-mono">${(r.importe || 0).toFixed(2)}</td><td className="text-right font-mono text-warning">${(r.saldo || 0).toFixed(2)}</td><td><span className={`badge badge-${r.estado === 'pendiente' ? 'warning' : 'success'}`}>{r.estado}</span></td><td className="text-muted">{r.fecha}</td></tr>
                        ))}</tbody>
                    </table>
                </div>
            )}

            {tab === 'cxp' && (
                <div className="data-table-wrapper">
                    <table className="data-table">
                        <thead><tr><th>Proveedor</th><th>Documento</th><th className="text-right">Importe</th><th className="text-right">Saldo</th><th>Estado</th><th>Fecha</th></tr></thead>
                        <tbody>{cxp && cxp.map(r => (
                            <tr key={r.id}><td><strong>{r.proveedor_nombre}</strong></td><td>{r.num_documento || '—'}</td><td className="text-right font-mono">${(r.importe || 0).toFixed(2)}</td><td className="text-right font-mono text-danger">${(r.saldo || 0).toFixed(2)}</td><td><span className={`badge badge-${r.estado === 'pendiente' ? 'danger' : 'success'}`}>{r.estado}</span></td><td className="text-muted">{r.fecha}</td></tr>
                        ))}</tbody>
                    </table>
                </div>
            )}

            {tab === 'polizas' && (
                <div className="data-table-wrapper">
                    <table className="data-table">
                        <thead><tr><th>Tipo</th><th>Descripción</th><th>Documento</th><th className="text-right">Importe</th><th className="text-right">Total</th><th>Fecha</th></tr></thead>
                        <tbody>{polizas && polizas.map(p => (
                            <tr key={p.id}><td><span className={`badge badge-${p.tipo === 'ingreso' ? 'success' : 'danger'}`}>{p.tipo}</span></td><td>{p.descripcion || '—'}</td><td className="font-mono">{p.num_documento || '—'}</td><td className="text-right font-mono">${(p.importe || 0).toFixed(2)}</td><td className="text-right font-mono"><strong>${(p.total || 0).toFixed(2)}</strong></td><td className="text-muted">{p.fecha}</td></tr>
                        ))}</tbody>
                    </table>
                </div>
            )}

            {((tab === 'cxc' && !cxc?.length) || (tab === 'cxp' && !cxp?.length) || (tab === 'polizas' && !polizas?.length)) && (
                <div className="empty-state"><div className="empty-icon">💰</div><h3>Sin registros</h3></div>
            )}
        </>
    );
}
