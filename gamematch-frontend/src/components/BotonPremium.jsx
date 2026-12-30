import { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export default function BotonPremium({ token, esPremium }) {
  const { idioma } = useLanguage();
  const [cargando, setCargando] = useState(false);

  const handleComprar = async () => {
    setCargando(true);
    try {
      const res = await fetch(`${API_URL}/api/stripe/crear-checkout-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(idioma === 'en' ? 'Could not start payment.' : 'No se pudo iniciar el pago.');
      }
    } catch (err) {
      alert(idioma === 'en' ? 'Error connecting to server.' : 'Error al conectar con el servidor.');
    } finally {
      setCargando(false);
    }
  };

  if (esPremium) {
    return (
      <div className="bg-gradient-to-r from-amber-500/20 to-yellow-500/20 border border-yellow-500/30 rounded-xl p-3 flex items-center gap-2 text-yellow-300 text-xs font-semibold">
        <span>⭐</span>
        <span>{idioma === 'en' ? "You're a GameMatch Premium user!" : '¡Sos usuario GameMatch Premium!'}</span>
      </div>
    );
  }

  return (
    <button
      onClick={handleComprar}
      disabled={cargando}
      className="w-full bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-600 hover:to-yellow-500 text-black font-bold py-2.5 px-4 rounded-xl text-sm transition shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
    >
      <span>⭐</span>
      <span>
        {cargando
          ? (idioma === 'en' ? 'Redirecting to Stripe...' : 'Redirigiendo a Stripe...')
          : (idioma === 'en' ? 'Get Premium ($4.99/mo)' : 'Obtener Premium ($4.99/mes)')}
      </span>
    </button>
  );
}