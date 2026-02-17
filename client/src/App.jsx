import { Routes, Route, NavLink, useLocation } from 'react-router-dom';
import { useTheme } from './context/ThemeContext.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Mesas from './pages/pos/Mesas.jsx';
import CuentaDetalle from './pages/pos/CuentaDetalle.jsx';
import Productos from './pages/catalogos/Productos.jsx';
import Clientes from './pages/catalogos/Clientes.jsx';
import Proveedores from './pages/catalogos/Proveedores.jsx';
import Recetas from './pages/recetas/Recetas.jsx';
import Inventario from './pages/inventario/Inventario.jsx';
import Pedidos from './pages/pedidos/Pedidos.jsx';
import Facturacion from './pages/facturacion/Facturacion.jsx';
import Finanzas from './pages/finanzas/Finanzas.jsx';
import Personal from './pages/personal/Personal.jsx';
import Auditoria from './pages/auditoria/Auditoria.jsx';
import Reportes from './pages/reportes/Reportes.jsx';
import Tablas from './pages/tablas/Tablas.jsx';
import KDS from './pages/kds/KDS.jsx';
import Reservaciones from './pages/reservaciones/Reservaciones.jsx';
import DeliveryAdmin from './pages/delivery/DeliveryAdmin.jsx';
import ComprasAdmin from './pages/compras/ComprasAdmin.jsx';
import Costeo from './pages/costeo/Costeo.jsx';
import Comparativo from './pages/reportes/Comparativo.jsx';
import StockControl from './pages/StockControl.jsx';

const NAV = [
    {
        section: 'Principal', items: [
            { to: '/', icon: '📊', label: 'Dashboard' },
        ]
    },
    {
        section: 'Ventas', items: [
            { to: '/pos', icon: '🍽️', label: 'POS — Mesas' },
            { to: '/pedidos', icon: '📋', label: 'Pedidos' },
            { to: '/facturacion', icon: '🧾', label: 'Facturación' },
        ]
    },
    {
        section: 'Catálogos', items: [
            { to: '/productos', icon: '📦', label: 'Productos e Insumos' },
            { to: '/clientes', icon: '👥', label: 'Clientes' },
            { to: '/proveedores', icon: '🏭', label: 'Proveedores' },
            { to: '/recetas', icon: '📖', label: 'Recetas' },
        ]
    },
    {
        section: 'Operaciones', items: [
            { to: '/inventario', icon: '📊', label: 'Inventarios' },
            { to: '/compras', icon: '🛒', label: 'Compras' },
            { to: '/personal', icon: '👤', label: 'Personal' },
            { to: '/finanzas', icon: '💰', label: 'Finanzas' },
        ]
    },
    {
        section: 'Operación v2', items: [
            { to: '/kds', icon: '🍳', label: 'KDS — Cocina' },
            { to: '/reservaciones', icon: '📅', label: 'Reservaciones' },
            { to: '/delivery', icon: '🛵', label: 'Delivery' },
        ]
    },
    {
        section: 'Análisis', items: [
            { to: '/costeo', icon: '🧮', label: 'Costeo y Food Cost' },
            { to: '/comparativo', icon: '📊', label: 'Comparativo Ventas' },
        ]
    },
    {
        section: 'Inteligencia v5', items: [
            { to: '/stock-control', icon: '📦', label: 'Control de Stock' },
        ]
    },
    {
        section: 'Sistema', items: [
            { to: '/reportes', icon: '📈', label: 'Reportes' },
            { to: '/auditoria', icon: '🔍', label: 'Auditoría' },
            { to: '/tablas', icon: '⚙️', label: 'Tablas del Sistema' },
        ]
    },
];

export default function App() {
    const location = useLocation();
    const { theme, toggleTheme } = useTheme();

    return (
        <div className="app-layout">
            {/* Sidebar */}
            <aside className="sidebar">
                <div className="sidebar-header">
                    <div className="sidebar-logo">
                        <div className="sidebar-logo-icon">🍽️</div>
                        <div>
                            <h1>Compurest</h1>
                            <span>Sistema de Restaurante</span>
                        </div>
                    </div>
                </div>
                <nav className="sidebar-nav">
                    {NAV.map(section => (
                        <div className="nav-section" key={section.section}>
                            <div className="nav-section-title">{section.section}</div>
                            {section.items.map(item => (
                                <NavLink
                                    key={item.to}
                                    to={item.to}
                                    end={item.to === '/'}
                                    className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                                >
                                    <span className="nav-icon">{item.icon}</span>
                                    {item.label}
                                </NavLink>
                            ))}
                        </div>
                    ))}
                </nav>
                <div style={{ padding: '1rem 1.25rem', borderTop: '1px solid var(--border)', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <span>v5.0 Stocks</span>
                        <button
                            onClick={toggleTheme}
                            style={{
                                background: 'transparent',
                                border: '1px solid var(--border)',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                padding: '2px 6px',
                                color: 'var(--text-primary)'
                            }}
                            title={theme === 'light' ? 'Modo Oscuro' : 'Modo Claro'}
                        >
                            {theme === 'light' ? '🌙' : '☀️'}
                        </button>
                    </div>
                    Compurest Web — Stock Inteligente
                </div>
            </aside>

            {/* Main content */}
            <main className="main-content">
                <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/pos" element={<Mesas />} />
                    <Route path="/pos/cuenta/:id" element={<CuentaDetalle />} />
                    <Route path="/productos" element={<Productos />} />
                    <Route path="/clientes" element={<Clientes />} />
                    <Route path="/proveedores" element={<Proveedores />} />
                    <Route path="/recetas" element={<Recetas />} />
                    <Route path="/inventario" element={<Inventario />} />
                    <Route path="/pedidos" element={<Pedidos />} />
                    <Route path="/facturacion" element={<Facturacion />} />
                    <Route path="/finanzas" element={<Finanzas />} />
                    <Route path="/personal" element={<Personal />} />
                    <Route path="/auditoria" element={<Auditoria />} />
                    <Route path="/reportes" element={<Reportes />} />
                    <Route path="/tablas" element={<Tablas />} />
                    <Route path="/kds" element={<KDS />} />
                    <Route path="/reservaciones" element={<Reservaciones />} />
                    <Route path="/delivery" element={<DeliveryAdmin />} />
                    <Route path="/compras" element={<ComprasAdmin />} />
                    <Route path="/costeo" element={<Costeo />} />
                    <Route path="/comparativo" element={<Comparativo />} />
                    <Route path="/stock-control" element={<StockControl />} />
                </Routes>
            </main>
        </div>
    );
}
