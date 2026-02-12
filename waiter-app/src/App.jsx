import { useState, useEffect } from 'react';
import { Routes, Route, NavLink } from 'react-router-dom';
import MisMesas from './pages/MisMesas.jsx';
import TomarOrden from './pages/TomarOrden.jsx';
import Cocina from './pages/Cocina.jsx';
import Notificaciones from './pages/Notificaciones.jsx';
import Resumen from './pages/Resumen.jsx';

export default function App() {
    const [user, setUser] = useState(() => {
        const saved = localStorage.getItem('waiter_user');
        return saved ? JSON.parse(saved) : null;
    });
    const [notifCount, setNotifCount] = useState(0);

    useEffect(() => {
        const poll = setInterval(() => {
            fetch('/api/notificaciones?tipo=mesero&leidas=0')
                .then(r => r.json()).then(data => setNotifCount(data.length)).catch(() => { });
        }, 5000);
        return () => clearInterval(poll);
    }, []);

    const handleLogin = (personal) => {
        setUser(personal);
        localStorage.setItem('waiter_user', JSON.stringify(personal));
    };

    if (!user) return <Login onLogin={handleLogin} />;

    return (
        <>
            <Routes>
                <Route path="/" element={<MisMesas user={user} />} />
                <Route path="/orden" element={<TomarOrden user={user} />} />
                <Route path="/orden/:mesaId" element={<TomarOrden user={user} />} />
                <Route path="/cocina" element={<Cocina />} />
                <Route path="/notificaciones" element={<Notificaciones />} />
                <Route path="/resumen" element={<Resumen user={user} />} />
            </Routes>

            <nav className="bottom-nav">
                <NavLink to="/" end className={({ isActive }) => isActive ? 'active' : ''}>
                    <span className="nav-icon">🍽️</span>Mesas
                </NavLink>
                <NavLink to="/orden" className={({ isActive }) => isActive ? 'active' : ''}>
                    <span className="nav-icon">📝</span>Orden
                </NavLink>
                <NavLink to="/cocina" className={({ isActive }) => isActive ? 'active' : ''}>
                    <span className="nav-icon">👨‍🍳</span>Cocina
                </NavLink>
                <NavLink to="/notificaciones" className={({ isActive }) => isActive ? 'active' : ''}>
                    <span className="nav-icon">🔔</span>
                    {notifCount > 0 && <span className="notif-badge">{notifCount}</span>}
                    Alertas
                </NavLink>
                <NavLink to="/resumen" className={({ isActive }) => isActive ? 'active' : ''}>
                    <span className="nav-icon">📊</span>Mi Día
                </NavLink>
            </nav>
        </>
    );
}

function Login({ onLogin }) {
    const [personal, setPersonal] = useState([]);
    const [selected, setSelected] = useState(null);
    const [password, setPassword] = useState('');

    useEffect(() => {
        fetch('/api/personal').then(r => r.json()).then(data => setPersonal(data.filter(p => p.activo)));
    }, []);

    const handleLogin = () => {
        if (selected) onLogin(selected);
    };

    return (
        <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 20 }}>
            <div className="text-center" style={{ marginBottom: 32 }}>
                <div style={{ fontSize: '3rem', marginBottom: 12 }}>👨‍🍳</div>
                <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Compurest</h1>
                <p className="text-muted">App para Meseros</p>
            </div>

            <div className="card" style={{ margin: 0 }}>
                <div className="card-header"><h3>Selecciona tu perfil</h3></div>
                <div className="card-body">
                    {personal.map(p => (
                        <div key={p.id}
                            className="product-list-item"
                            style={{ padding: '14px 4px', borderRadius: 10, ...(selected?.id === p.id ? { background: 'rgba(59,130,246,0.1)', borderColor: 'var(--accent)' } : {}) }}
                            onClick={() => setSelected(p)}
                        >
                            <div>
                                <div className="prod-name">{p.nombre}</div>
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{p.puesto}</div>
                            </div>
                            {selected?.id === p.id && <span style={{ color: 'var(--accent)', fontSize: '1.3rem' }}>✓</span>}
                        </div>
                    ))}
                </div>
            </div>

            <button className="btn btn-primary mt-2" disabled={!selected} onClick={handleLogin} style={{ margin: '16px 0' }}>
                Iniciar Turno
            </button>
        </div>
    );
}
