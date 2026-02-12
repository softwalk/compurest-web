import { useState, useEffect } from 'react';

export default function Reservar() {
    const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
    const [horarios, setHorarios] = useState([]);
    const [horaSeleccionada, setHoraSeleccionada] = useState(null);
    const [personas, setPersonas] = useState(2);
    const [nombre, setNombre] = useState('');
    const [telefono, setTelefono] = useState('');
    const [notas, setNotas] = useState('');
    const [confirmacion, setConfirmacion] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetch(`/api/reservaciones/disponibilidad?fecha=${fecha}&personas=${personas}`)
            .then(r => r.json()).then(data => setHorarios(data.horarios || []));
    }, [fecha, personas]);

    const handleReservar = async () => {
        if (!nombre || !telefono || !horaSeleccionada) return;
        setLoading(true);
        try {
            const res = await fetch('/api/reservaciones', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cliente_nombre: nombre, cliente_telefono: telefono, fecha, hora: horaSeleccionada, personas, notas })
            });
            const data = await res.json();
            setConfirmacion(data);
        } catch (e) { alert('Error al reservar'); }
        setLoading(false);
    };

    if (confirmacion) {
        return (
            <>
                <div className="page-header"><h2>¡Reservación Confirmada!</h2></div>
                <div className="card">
                    <div className="card-body" style={{ textAlign: 'center', padding: '30px 20px' }}>
                        <div style={{ fontSize: '4rem', marginBottom: 16 }}>✅</div>
                        <h3 style={{ fontSize: '1.2rem', marginBottom: 12 }}>Te esperamos</h3>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.8 }}>
                            <div>📅 <strong>{fecha}</strong> a las <strong>{horaSeleccionada}</strong></div>
                            <div>👥 <strong>{personas}</strong> personas</div>
                            <div style={{ marginTop: 12, background: 'var(--glass)', padding: '10px 16px', borderRadius: 10, display: 'inline-block' }}>
                                Código: <strong className="text-accent">{confirmacion.codigo_confirmacion}</strong>
                            </div>
                        </div>
                        <button className="btn btn-outline mt-2" onClick={() => { setConfirmacion(null); setHoraSeleccionada(null); }}>
                            Hacer otra reservación
                        </button>
                    </div>
                </div>
            </>
        );
    }

    return (
        <>
            <div className="page-header">
                <h2>Reservar Mesa</h2>
                <p>Selecciona fecha, hora y personas</p>
            </div>

            <div className="card">
                <div className="card-body">
                    <div className="form-group">
                        <label>📅 Fecha</label>
                        <input type="date" value={fecha} min={new Date().toISOString().split('T')[0]} onChange={e => setFecha(e.target.value)} />
                    </div>

                    <div className="form-group">
                        <label>👥 Personas</label>
                        <div className="qty-stepper" style={{ justifyContent: 'center' }}>
                            <button onClick={() => setPersonas(Math.max(1, personas - 1))}>−</button>
                            <span>{personas}</span>
                            <button onClick={() => setPersonas(Math.min(20, personas + 1))}>+</button>
                        </div>
                    </div>

                    <div className="form-group">
                        <label>🕐 Hora disponible</label>
                        <div className="time-slots">
                            {horarios.map(h => (
                                <div
                                    key={h.hora}
                                    className={`time-slot ${h.disponible ? 'available' : 'unavailable'} ${horaSeleccionada === h.hora ? 'selected' : ''}`}
                                    onClick={() => h.disponible && setHoraSeleccionada(h.hora)}
                                >
                                    {h.hora}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {horaSeleccionada && (
                <div className="card">
                    <div className="card-header"><h3>📝 Tus datos</h3></div>
                    <div className="card-body">
                        <div className="form-group">
                            <label>Nombre</label>
                            <input type="text" placeholder="Tu nombre completo" value={nombre} onChange={e => setNombre(e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label>Teléfono</label>
                            <input type="tel" placeholder="55 1234 5678" value={telefono} onChange={e => setTelefono(e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label>Notas especiales (opcional)</label>
                            <textarea rows="2" placeholder="Cumpleaños, alergias, etc." value={notas} onChange={e => setNotas(e.target.value)} />
                        </div>
                        <button className="btn btn-primary mt-1" onClick={handleReservar} disabled={loading || !nombre || !telefono}>
                            {loading ? 'Reservando...' : `Reservar — ${fecha} a las ${horaSeleccionada}`}
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}
