import { useApi } from '../../hooks/useApi.js';

export default function Auditoria() {
    const { data: registros } = useApi('/auditoria');

    return (
        <>
            <div className="page-header"><h2>🔍 Auditoría</h2><p>Registro de actividades del sistema</p></div>
            <div className="data-table-wrapper">
                <table className="data-table">
                    <thead><tr><th>Fecha</th><th>Tipo</th><th>Entidad</th><th>ID</th><th>Descripción</th><th>Usuario</th></tr></thead>
                    <tbody>
                        {registros && registros.map(r => (
                            <tr key={r.id}>
                                <td className="text-muted font-mono" style={{ fontSize: '0.75rem' }}>{r.fecha}</td>
                                <td><span className="badge badge-info">{r.tipo}</span></td>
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
