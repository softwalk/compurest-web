import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function MisMesas({ user }) {
    const nav = useNavigate();
    const [mesas, setMesas] = useState([]);
    const [zonas, setZonas] = useState([]);
    const [filtroZona, setFiltroZona] = useState(null);
    const [now, setNow] = useState(Date.now());

    useEffect(() => {
        const load = () => {
            fetch('/api/pos/mesas').then(r => r.json()).then(setMesas);
            fetch('/api/pos/zonas').then(r => r.json()).then(setZonas);
        };
        load();
        const interval = setInterval(load, 10000);
        const timer = setInterval(() => setNow(Date.now()), 30000);
        return () => { clearInterval(interval); clearInterval(timer); };
    }, []);

    const getTimer = (abierta_en) => {
        if (!abierta_en) return null;
        const diff = Math.floor((now - new Date(abierta_en).getTime()) / 60000);
        if (diff < 0) return '0 min';
        if (diff > 60) return `${Math.floor(diff / 60)}h ${diff % 60}m`;
        return `${diff} min`;
    };

    const filtered = filtroZona ? mesas.filter(m => m.zona_id === filtroZona) : mesas;
    const ocupadas = mesas.filter(m => m.estado === 'ocupada').length;

    const handleMesaClick = async (mesa) => {
        if (mesa.estado === 'libre') {
            // Open table
            await fetch(`/api/pos/mesas/${mesa.id}/abrir`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ personas: 2, mesero_id: user.id })
            });
            // Refresh and go to order
            const res = await fetch('/api/pos/mesas').then(r => r.json());
            setMesas(res);
            nav(`/orden/${mesa.id}`);
        } else if (mesa.estado === 'ocupada') {
            nav(`/orden/${mesa.id}`);
        }
    };

    return (
        <>
            <div className="app-header">
                <div className="header-row">
                    <div>
                        <h1>Mis Mesas</h1>
                        <p>Hola, {user.nombre}</p>
                    </div>
                    <div className="stat-mini accent" style={{ padding: '8px 14px' }}>
                        <div className="stat-val">{ocupadas}/{mesas.length}</div>
                        <div className="stat-lbl">Ocupadas</div>
                    </div>
                </div>
            </div>

            <div style={{ display: 'flex', gap: 8, padding: '0 20px', overflow: 'auto' }}>
                <button className={`btn btn-sm ${!filtroZona ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFiltroZona(null)}>Todas</button>
                {zonas.map(z => (
                    <button key={z.id} className={`btn btn-sm ${filtroZona === z.id ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFiltroZona(z.id)}>
                        {z.nombre}
                    </button>
                ))}
            </div>

            <div className="mesa-grid">
                {filtered.map(m => (
                    <div key={m.id} className={`mesa-card-w ${m.estado}`} onClick={() => handleMesaClick(m)}>
                        <div>
                            <div className="mesa-num">Mesa {m.numero}</div>
                            <div className="mesa-status">{m.estado}</div>
                        </div>
                        {m.estado === 'ocupada' && (
                            <div>
                                <div className="mesa-info">👥 {m.personas || 0} personas</div>
                                {m.abierta_en && <div className="mesa-timer">⏱️ {getTimer(m.abierta_en)}</div>}
                            </div>
                        )}
                        {m.estado === 'libre' && (
                            <div className="mesa-info">Tap para abrir</div>
                        )}
                    </div>
                ))}
            </div>
        </>
    );
}
