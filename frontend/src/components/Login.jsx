import { useState } from 'react';

export default function Login({ onEntrar }) {
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      const r = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clave }),
      });
      if (r.ok) {
        onEntrar();
        return;
      }
      const datos = await r.json().catch(() => ({}));
      setError(datos.detail || 'No se pudo entrar.');
    } catch {
      setError('No hay conexión con el servidor. ¿Está encendido el backend?');
    }
    setCargando(false);
  }

  return (
    <div className="login-fondo">
      <form className="login-card" onSubmit={enviar}>
        <img className="login-logo" src="/logosolo.png" alt="Logo" />
        <h1>Órdenes <span>externas</span></h1>
        <p>Escribe la contraseña para entrar.</p>
        <label className="campo">
          <span>Contraseña</span>
          <input
            type="password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            autoFocus
          />
        </label>
        {error && <div className="login-error">{error}</div>}
        <button className="button primary" type="submit" disabled={cargando || !clave}>
          {cargando ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}