import { useNavigate } from 'react-router-dom';

export default function Home() {
    const nav = useNavigate();

    return (
        <>
            <div className="app-header">
                <h1>🍽️ Compurest</h1>
                <p>Ordena, reserva y paga desde tu celular</p>
            </div>

            <div className="hero-actions">
                <div className="action-card" onClick={() => nav('/menu')}>
                    <span className="action-icon">📋</span>
                    <div className="action-title">Ver Menú</div>
                    <div className="action-desc">Explora nuestros platillos y bebidas</div>
                </div>

                <div className="action-card" onClick={() => nav('/reservar')}>
                    <span className="action-icon">📅</span>
                    <div className="action-title">Reservar Mesa</div>
                    <div className="action-desc">Reserva tu lugar en segundos</div>
                </div>

                <div className="action-card" onClick={() => nav('/delivery')}>
                    <span className="action-icon">🛵</span>
                    <div className="action-title">Pedir a Domicilio</div>
                    <div className="action-desc">Te lo llevamos a tu puerta</div>
                </div>

                <div className="action-card" onClick={() => nav('/mesa/QR-M01-A7X9')}>
                    <span className="action-icon">📱</span>
                    <div className="action-title">Pedir en Mesa</div>
                    <div className="action-desc">Escanea el QR de tu mesa</div>
                </div>
            </div>

            <div className="card">
                <div className="card-header">
                    <h3>⭐ Populares</h3>
                    <span className="text-accent" style={{ cursor: 'pointer', fontSize: '0.8rem' }} onClick={() => nav('/menu')}>Ver todo →</span>
                </div>
                <div className="card-body">
                    <PopularItem emoji="🥩" name="Campechano" price="95.00" desc="Nuestro clásico campechano con carne selecta" onClick={() => nav('/menu')} />
                    <PopularItem emoji="🍹" name="Michelada" price="75.00" desc="Cerveza preparada con Clamato y especias" onClick={() => nav('/menu')} />
                    <PopularItem emoji="🥃" name="Collins" price="65.00" desc="Coctel refrescante con gin y limón" onClick={() => nav('/menu')} />
                </div>
            </div>

            <div className="card">
                <div className="card-header"><h3>📍 Información</h3></div>
                <div className="card-body" style={{ fontSize: '0.82rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
                        <span className="text-muted">📞 Teléfono</span>
                        <span>(01 55) 5012-1425</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
                        <span className="text-muted">📧 Email</span>
                        <span>compures@gmail.com</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
                        <span className="text-muted">🕐 Horario</span>
                        <span>11:00 AM — 11:00 PM</span>
                    </div>
                </div>
            </div>
        </>
    );
}

function PopularItem({ emoji, name, price, desc, onClick }) {
    return (
        <div className="product-card" onClick={onClick}>
            <div className="product-image">{emoji}</div>
            <div className="product-info">
                <h4>{name}</h4>
                <div className="product-desc">{desc}</div>
                <div className="product-price">${price}</div>
            </div>
            <div className="product-actions">
                <span style={{ color: 'var(--accent)', fontSize: '1.3rem' }}>+</span>
            </div>
        </div>
    );
}
