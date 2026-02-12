import { useState } from 'react';
import { Routes, Route, NavLink } from 'react-router-dom';
import Home from './pages/Home.jsx';
import Menu from './pages/Menu.jsx';
import Reservar from './pages/Reservar.jsx';
import Delivery from './pages/Delivery.jsx';
import MiCuenta from './pages/MiCuenta.jsx';
import Tracking from './pages/Tracking.jsx';
import MesaQR from './pages/MesaQR.jsx';

export default function App() {
    return (
        <>
            <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/menu" element={<Menu />} />
                <Route path="/menu/:grupoId" element={<Menu />} />
                <Route path="/reservar" element={<Reservar />} />
                <Route path="/delivery" element={<Delivery />} />
                <Route path="/mi-cuenta" element={<MiCuenta />} />
                <Route path="/tracking/:id" element={<Tracking />} />
                <Route path="/mesa/:token" element={<MesaQR />} />
            </Routes>

            <nav className="bottom-nav">
                <NavLink to="/" end className={({ isActive }) => isActive ? 'active' : ''}>
                    <span className="nav-icon">🏠</span>Inicio
                </NavLink>
                <NavLink to="/menu" className={({ isActive }) => isActive ? 'active' : ''}>
                    <span className="nav-icon">📋</span>Menú
                </NavLink>
                <NavLink to="/reservar" className={({ isActive }) => isActive ? 'active' : ''}>
                    <span className="nav-icon">📅</span>Reservar
                </NavLink>
                <NavLink to="/delivery" className={({ isActive }) => isActive ? 'active' : ''}>
                    <span className="nav-icon">🛵</span>Delivery
                </NavLink>
                <NavLink to="/mi-cuenta" className={({ isActive }) => isActive ? 'active' : ''}>
                    <span className="nav-icon">👤</span>Perfil
                </NavLink>
            </nav>
        </>
    );
}
