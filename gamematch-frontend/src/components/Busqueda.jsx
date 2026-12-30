import React, { useState, useEffect } from 'react';
import { authApi } from '../api';
import PanelFiltros from './PanelFiltros';
import TarjetaJugador from './TarjetaJugador';
import { createPortal } from 'react-dom';
import { socket } from '../socket';
import { useLanguage } from '../context/LanguageContext';

export default function Busqueda({ token, usuario, onVerPerfil }) {
  const { idioma } = useLanguage();
  const [jugadores, setJugadores] = useState([]);
  const [premiumDestacados, setPremiumDestacados] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  const [reportandoId, setReportandoId] = useState(null);
  const [mensajeModal, setMensajeModal] = useState('');
  const [motivoSeleccionado, setMotivoSeleccionado] = useState('lenguaje_inapropiado');
  const [comentarioReporte, setComentarioReporte] = useState('');

  const [filtros, setFiltros] = useState({
    modo_juego: '',
    plataforma: '',
    rango_edad: '',
    rango_lol: '',
    winrate_min: '',
    sinergia_min: '',
    rol_preferido: '',
    solo_premium: '',
    solo_verificados: '',
  });

  const cargarDestacados = async () => {
    try {
      const data = await authApi.obtenerPremiumDestacados();
      setPremiumDestacados(data.usuarios || data || []);
    } catch (err) {
      console.error('Error al obtener premium destacados:', err);
    }
  };

  const handleBuscar = async () => {
    setCargando(true);
    setError('');
    try {
      const res = await authApi.buscar(token, filtros);
      const lista = Array.isArray(res) ? res : (res.usuarios || []);
      setJugadores(lista);
    } catch (err) {
      console.error('Error al buscar jugadores:', err);
      setError(err.message || (idioma === 'en' ? 'Error performing search' : 'Error al realizar la búsqueda'));
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    handleBuscar();
    cargarDestacados();
    const handleCambiarEstado = ({ usuario_id, estado }) => {
      setJugadores((prev) =>
        prev.map((j) => (Number(j.id) === Number(usuario_id) ? { ...j, estado } : j))
      );
    };

    socket.on('usuario_estado_cambiado', handleCambiarEstado);

    return () => {
      socket.off('usuario_estado_cambiado', handleCambiarEstado);
    };
  }, []);

  const handleBloquear = async (id, username) => {
    const confirmMsg = idioma === 'en'
      ? `Are you sure you want to block ${username}? You won't see them in your searches anymore.`
      : `¿Seguro que querés bloquear a ${username}? No volverás a verlo en tus búsquedas.`;
    if (!window.confirm(confirmMsg)) return;
    try {
      await authApi.bloquear(token, id);
      setJugadores((prev) => prev.filter((j) => j.id !== id));
      setPremiumDestacados((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      alert(err.message || (idioma === 'en' ? 'Error blocking user' : 'Error al bloquear usuario'));
    }
  };

  const handleEnviarReporte = async (e) => {
    e.preventDefault();
    if (!comentarioReporte.trim()) return;

    try {
      await authApi.reportar(token, {
        reportado_id: Number(reportandoId),
        motivo: motivoSeleccionado,
        comentario: comentarioReporte.trim()
      });

      setMensajeModal(idioma === 'en' ? 'Report submitted successfully.' : 'Reporte enviado correctamente.');
      setTimeout(() => {
        setReportandoId(null);
        setComentarioReporte('');
        setMotivoSeleccionado('lenguaje_inapropiado');
        setMensajeModal('');
      }, 1500);
    } catch (err) {
      alert(err.message || (idioma === 'en' ? 'Error submitting report' : 'Error al enviar reporte'));
    }
  };

  const jugadoresAMostrar = jugadores.filter((j) => {
    if (filtros.solo_premium === 'true') {
      const esPremium = Boolean(
        j.es_premium === true ||
          j.es_premium === 1 ||
          j.es_premium === '1' ||
          j.es_premium === 'true'
      );
      if (!esPremium) return false;
    }

    if (filtros.solo_verificados === 'true') {
      const esVerificado = Boolean(
        j.verificado === true ||
          j.verificado === 1 ||
          j.verificado === '1' ||
          j.verificado === 'true'
      );
      if (!esVerificado) return false;
    }

    return true;
  });

  return (
    <div className="w-full max-w-6xl mx-auto p-4 space-y-6 text-left">
      <h2 className="text-xl font-bold text-white">
        {idioma === 'en' ? 'Search players' : 'Buscar jugadores'}
      </h2>

      <PanelFiltros
        filtros={filtros}
        setFiltros={setFiltros}
        esPremium={Boolean(usuario?.es_premium)}
        onBuscar={handleBuscar}
      />

      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <h3 className="text-sm font-bold text-white/90">
            {idioma === 'en' ? 'Players found' : 'Jugadores encontrados'}
          </h3>
          <span className="text-xs text-white/40">
            {jugadoresAMostrar.length} {idioma === 'en' ? 'results' : 'resultados'}
          </span>
        </div>

        {cargando && (
          <p className="text-center text-xs text-white/50 py-8">
            {idioma === 'en' ? 'Searching for teammates...' : 'Buscando compañeros de juego...'}
          </p>
        )}

        {error && (
          <p className="text-center text-xs text-red-400 py-4">{error}</p>
        )}

        {!cargando && !error && jugadoresAMostrar.length === 0 && (
          <p className="text-center text-xs text-white/40 italic py-8">
            {idioma === 'en'
              ? 'No players found matching the filters.'
              : 'No se encontraron jugadores que coincidan con los filtros.'}
          </p>
        )}

        {!cargando && jugadoresAMostrar.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {jugadoresAMostrar.map((j) => (
              <TarjetaJugador
                key={j.id}
                jugador={j}
                onVerPerfil={onVerPerfil}
                onBloquear={() => handleBloquear(j.id, j.username)}
                onReportar={() => setReportandoId(j.id)}
              />
            ))}
          </div>
        )}
      </div>

      {reportandoId && createPortal(
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[9999] p-4">
          <div className="bg-card border border-white/10 rounded-2xl p-6 w-full max-w-md relative shadow-2xl space-y-4">
            <button
              onClick={() => {
                setReportandoId(null);
                setComentarioReporte('');
                setMensajeModal('');
              }}
              className="absolute top-4 right-4 text-white/50 hover:text-white text-lg transition cursor-pointer"
            >
              ✕
            </button>

            <h3 className="text-white font-bold text-lg flex items-center gap-2">
              <span>🚨</span> {idioma === 'en' ? 'Report Player' : 'Reportar Jugador'}
            </h3>

            {mensajeModal ? (
              <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-4 rounded-xl text-center text-sm font-medium">
                {mensajeModal}
              </div>
            ) : (
              <form onSubmit={handleEnviarReporte} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-white/70 mb-1.5">
                    {idioma === 'en' ? 'Main reason' : 'Motivo principal'}
                  </label>
                  <select
                    value={motivoSeleccionado}
                    onChange={(e) => setMotivoSeleccionado(e.target.value)}
                    className="w-full bg-surface border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-primary cursor-pointer"
                  >
                    <option value="lenguaje_inapropiado">{idioma === 'en' ? 'Inappropriate Language' : 'Lenguaje Inapropiado'}</option>
                    <option value="acoso">{idioma === 'en' ? 'Harassment' : 'Acoso'}</option>
                    <option value="spam">{idioma === 'en' ? 'Spam / Unwanted links' : 'Spam / Enlaces no deseados'}</option>
                    <option value="otro">{idioma === 'en' ? 'Other' : 'Otro'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-white/70 mb-1.5">
                    {idioma === 'en' ? 'Detail or comment' : 'Detalle o comentario'}
                  </label>
                  <textarea
                    value={comentarioReporte}
                    onChange={(e) => setComentarioReporte(e.target.value)}
                    placeholder={idioma === 'en' ? 'Briefly explain the situation...' : 'Explicá brevemente la situación...'}
                    rows={3}
                    className="w-full bg-surface border border-white/10 rounded-xl p-3 text-sm text-white placeholder-white/30 focus:outline-none focus:border-primary resize-none"
                    required
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setReportandoId(null)}
                    className="px-4 py-2 rounded-xl bg-surface hover:bg-white/10 text-xs font-medium text-white/70 transition cursor-pointer"
                  >
                    {idioma === 'en' ? 'Cancel' : 'Cancelar'}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-xs font-semibold text-white transition cursor-pointer"
                  >
                    {idioma === 'en' ? 'Submit Report' : 'Enviar Reporte'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}