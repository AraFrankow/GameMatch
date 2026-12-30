import React, { useState } from 'react';
import { authApi } from '../api';
import Modal from './Modal';
import { useLanguage } from '../context/LanguageContext';

export default function ModalCalificarJugador({ token, jugador, onClose, onCalificado }) {
  const { idioma, t } = useLanguage();
  const [tipo, setTipo] = useState('positiva');
  const [etiqueta, setEtiqueta] = useState('');
  const [comentario, setComentario] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  if (!jugador) return null;

  const ETIQUETAS_POSITIVAS = idioma === 'en'
    ? ['Good teammate', 'Team player', 'Good vibes']
    : ['Buen compañero', 'Juega en equipo', 'Buena onda'];

  const ETIQUETAS_NEGATIVAS = idioma === 'en'
    ? ['Toxic', 'AFK', 'Selfish player', 'Troll']
    : ['Tóxico', 'AFK', 'Jugador Individualista', 'Troll'];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setCargando(true);
    setError('');

    try {
      const res = await authApi.calificarJugador(token, jugador.id, {
        tipo,
        etiqueta,
        comentario,
      });

      if (res.exito) {
        if (onCalificado) onCalificado(res.reputacion_porcentaje);
        onClose();
      }
    } catch (err) {
      setError(err.message || (idioma === 'en' ? 'Error submitting rating' : 'Error al enviar la calificación'));
    } finally {
      setCargando(false);
    }
  };

  const listaEtiquetas = tipo === 'positiva' ? ETIQUETAS_POSITIVAS : ETIQUETAS_NEGATIVAS;

  return (
    <Modal isOpen={Boolean(jugador)} onClose={onClose}>
      <div className="space-y-4 text-left">
        <div className="text-center space-y-1">
          <h3 className="text-lg font-bold text-white">{t('calificar_titulo')} {jugador.username}</h3>
          <p className="text-xs text-white/50">
            {idioma === 'en' ? 'Rate your recent gaming experience.' : 'Evaluá tu experiencia de juego reciente.'}
          </p>
        </div>

        {error && <p className="bg-repRojo/10 text-repRojo text-xs p-2.5 rounded-xl text-center">{error}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setTipo('positiva');
                setEtiqueta('');
              }}
              className={`py-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                tipo === 'positiva'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.2)]'
                  : 'bg-surface/50 text-white/40 border-white/5 hover:text-white'
              }`}
            >
              <span>👍</span> {t('calificar_positivo')}
            </button>

            <button
              type="button"
              onClick={() => {
                setTipo('negativa');
                setEtiqueta('');
              }}
              className={`py-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                tipo === 'negativa'
                  ? 'bg-red-500/20 text-red-300 border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.2)]'
                  : 'bg-surface/50 text-white/40 border-white/5 hover:text-white'
              }`}
            >
              <span>👎</span> {t('calificar_negativo')}
            </button>
          </div>

          <div>
            <label className="block text-xs text-white/50 mb-2 font-medium">{t('calificar_etiqueta')}</label>
            <div className="flex flex-wrap gap-1.5">
              {listaEtiquetas.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setEtiqueta(etiqueta === item ? '' : item)}
                  className={`text-[11px] px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                    etiqueta === item
                      ? tipo === 'positiva'
                        ? 'bg-emerald-500 text-black border-emerald-400 font-bold'
                        : 'bg-red-500 text-white border-red-400 font-bold'
                      : 'bg-surface border-white/10 text-white/70 hover:border-white/30'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-white/50 mb-1 font-medium">{t('calificar_comentario')}</label>
            <textarea
              rows="2"
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              placeholder={idioma === 'en' ? 'Write details about your experience...' : 'Escribí detalles sobre tu experiencia...'}
              className="w-full bg-surface border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-primary transition resize-none"
              maxLength={255}
            />
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-surface hover:bg-white/10 text-white/70 text-xs py-2.5 rounded-xl transition cursor-pointer"
            >
              {t('cancelar')}
            </button>
            <button
              type="submit"
              disabled={cargando}
              className="flex-1 bg-primary hover:bg-primary/90 text-white font-medium text-xs py-2.5 rounded-xl transition shadow-lg disabled:opacity-50 cursor-pointer"
            >
              {cargando ? (idioma === 'en' ? 'Sending...' : 'Enviando...') : t('calificar_guardar')}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}