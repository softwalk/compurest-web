import { useApi } from '../../hooks/useApi.js';

export default function Tablas() {
    const { data: config } = useApi('/tablas/configuracion');
    const { data: zonas } = useApi('/tablas/zonas');
    const { data: formasPago } = useApi('/tablas/formas-pago');
    const { data: turnos } = useApi('/tablas/turnos');
    const { data: grupos } = useApi('/tablas/grupos');

    return (
        <>
            <div className="page-header"><h2>⚙️ Tablas del Sistema</h2><p>Configuración general, zonas, formas de pago, turnos y grupos</p></div>

            <div className="grid-2">
                <div className="card">
                    <div className="card-header"><h3>🏠 Configuración</h3></div>
                    {config && config.map(c => (
                        <div key={c.clave} className="total-row">
                            <span className="text-muted">{c.descripcion || c.clave}</span>
                            <span className="font-mono">{c.valor}</span>
                        </div>
                    ))}
                </div>

                <div className="card">
                    <div className="card-header"><h3>🗺️ Zonas</h3></div>
                    <div className="data-table-wrapper">
                        <table className="data-table">
                            <thead><tr><th>Código</th><th>Nombre</th><th>Mesas</th></tr></thead>
                            <tbody>
                                {zonas && zonas.map(z => (
                                    <tr key={z.id}><td className="font-mono">{z.codigo}</td><td>{z.nombre}</td><td className="text-muted">{z.mesas_json}</td></tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header"><h3>💳 Formas de Pago</h3></div>
                    <div className="data-table-wrapper">
                        <table className="data-table">
                            <thead><tr><th>Código</th><th>Nombre</th><th>Comisión %</th></tr></thead>
                            <tbody>
                                {formasPago && formasPago.map(fp => (
                                    <tr key={fp.id}><td className="font-mono">{fp.codigo}</td><td>{fp.nombre}</td><td className="text-right">{fp.porcentaje_comision}%</td></tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header"><h3>🕐 Turnos</h3></div>
                    <div className="data-table-wrapper">
                        <table className="data-table">
                            <thead><tr><th>Nombre</th><th>Inicio</th><th>Fin</th></tr></thead>
                            <tbody>
                                {turnos && turnos.map(t => (
                                    <tr key={t.id}><td>{t.nombre}</td><td>{t.hora_inicio}</td><td>{t.hora_fin}</td></tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header"><h3>📁 Grupos de Productos</h3></div>
                    <div className="data-table-wrapper">
                        <table className="data-table">
                            <thead><tr><th>Código</th><th>Nombre</th></tr></thead>
                            <tbody>
                                {grupos && grupos.map(g => (
                                    <tr key={g.id}><td className="font-mono">{g.codigo}</td><td>{g.nombre}</td></tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </>
    );
}
