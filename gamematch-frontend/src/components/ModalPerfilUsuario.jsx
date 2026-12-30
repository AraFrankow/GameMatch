import { useState, useEffect } from 'react';
import { authApi } from '../api';
import Modal from './Modal';
import TarjetaRiot from './TarjetaRiot';
import TarjetaSteam from './TarjetaSteam';
import BadgeSinergia from './BadgeSinergia';
import ModalCalificarJugador from './ModalCalificarJugador';
import EtiquetasDestacadas from './EtiquetasDestacadas';
import { useLanguage } from '../context/LanguageContext';

const ESTADO_COLOR = {
  conectado: 'bg-emerald-500',
  ausente: 'bg-amber-500',
  desconectado: 'bg-slate-500',
};

function InsigniasUsuario({ usuario }) {
  const { idioma, t } = useLanguage();
  if (!usuario) return null;

  const MODOS_LABEL = {
    casual: 'Casual',
    competitivo: idioma === 'en' ? 'Competitive' : 'Competitivo',
    ambos: idioma === 'en' ? 'Casual & Competitive' : 'Casual & Competitivo',
  };

  const IDIOMAS_LABEL = {
    es: idioma === 'en' ? 'Spanish' : 'Español',
    en: idioma === 'en' ? 'English' : 'Inglés',
    ambos: idioma === 'en' ? 'Spanish / English' : 'Español / Inglés',
  };

  const esMenor = usuario.rango_edad === 'menor_18';
  const labelEdad = esMenor ? t('menor') : t('adulto');
  const esPremium = Boolean(usuario.es_premium || usuario.esPremium || Number(usuario.es_premium) === 1);
  const estaVerificado = Boolean(usuario.verificado || usuario.estaVerificado);

  return (
    <div className="flex items-center justify-center gap-1.5 flex-wrap my-2">
      <span
        className={`text-[10px] px-2 py-0.5 rounded-md font-medium border ${
          esMenor
            ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
        }`}
      >
        {labelEdad}
      </span>

      {usuario.modo_juego && (
        <span
          className="text-[10px] px-2 py-0.5 rounded-md font-medium bg-indigo-500/10 text-indigo-300 border border-indigo-500/30 flex items-center gap-1"
          title={idioma === 'en' ? 'Preferred game mode' : 'Modo de juego preferido'}
        >
          {MODOS_LABEL[usuario.modo_juego] || usuario.modo_juego}
        </span>
      )}

      {usuario.idioma_juego && (
        <span
          className="text-[10px] px-2 py-0.5 rounded-md font-medium bg-sky-500/10 text-sky-300 border border-sky-500/30 flex items-center gap-1"
          title={idioma === 'en' ? 'Spoken language' : 'Idioma que habla'}
        >
          {IDIOMAS_LABEL[usuario.idioma_juego] || usuario.idioma_juego}
        </span>
      )}

      {estaVerificado && (
        <span
          className="text-[10px] px-2 py-0.5 rounded-md font-medium bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 flex items-center gap-1"
          title={idioma === 'en' ? 'Face-verified account' : 'Cuenta verificada por rostro'}
        >
          ✓ {t('verificado')}
        </span>
      )}

      {esPremium && (
        <span
          className="text-[10px] px-2 py-0.5 rounded-md font-medium bg-amber-500/10 text-amber-300 border border-amber-500/30 flex items-center gap-1"
          title={idioma === 'en' ? 'Active Premium subscription' : 'Suscripción Premium activa'}
        >
          ⭐ {idioma === 'en' ? 'Subscribed' : 'Suscripto'}
        </span>
      )}
    </div>
  );
}

export default function ModalPerfilUsuario({ token, usuarioId, usuarioActual, onClose, onIrAlChat }) {
  const { idioma, t } = useLanguage();
  const [perfil, setPerfil] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [pestana, setPestana] = useState('riot');
  const [mostrarModalCalificar, setMostrarModalCalificar] = useState(false);

  const ESTADO_LABEL = {
    conectado: t('estado_conectado'),
    ausente: t('estado_ausente'),
    desconectado: idioma === 'en' ? 'Offline' : 'Desconectado',
  };

  const esUsuarioActualPremium = Boolean(
    usuarioActual?.es_premium === true ||
      usuarioActual?.es_premium === 1 ||
      usuarioActual?.es_premium === '1' ||
      usuarioActual?.es_premium === 'true'
  );

  useEffect(() => {
    if (!usuarioId) return;
    setCargando(true);
    authApi
      .perfilPublico(token, usuarioId)
      .then((data) => {
        const u = data.usuario || data.perfil || data;
        const riot = data.riot || u.riot || u.IntegracionRiot || null;
        const steam = data.steam || u.steam || u.IntegracionSteam || null;

        const sinergiaGlobal =
          typeof u.sinergia_porcentaje === 'object' && u.sinergia_porcentaje !== null
            ? u.sinergia_porcentaje.global
            : typeof u.sinergia === 'object' && u.sinergia !== null
            ? u.sinergia.global
            : typeof data.sinergia === 'object' && data.sinergia !== null
            ? data.sinergia.global
            : (u.sinergia_porcentaje ?? u.sinergia ?? 50);

        const puedeCalificarBackend = Boolean(
          data.puede_calificar || u.puede_calificar || u.interactuado
        );

        setPerfil({
          ...u,
          sinergia_porcentaje: sinergiaGlobal,
          riot,
          steam,
          puede_calificar: puedeCalificarBackend,
          desglose_etiquetas: data.desglose_etiquetas || u.desglose_etiquetas || []
        });

        if (!riot && steam) setPestana('steam');
        else setPestana('riot');
      })
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, [usuarioId, token]);

  const iniciarChatPrivado = async () => {
    try {
      const res = await authApi.crearSala(token, {
        tipo: 'privada',
        participante_id: usuarioId,
      });
      onClose();
      if (onIrAlChat) {
        onIrAlChat(res.sala || res);
      }
    } catch (err) {
      alert(err.message || (idioma === 'en' ? 'Could not start private chat' : 'No se pudo iniciar el chat privado'));
    }
  };

  if (!usuarioId) return null;

  const esPerfilMio = Boolean(usuarioActual?.id && perfil?.id && usuarioActual.id === perfil.id);
  const esPremiumPerfil = perfil ? Boolean(perfil.es_premium || perfil.esPremium || Number(perfil.es_premium) === 1) : false;
  const puedeCalificar = Boolean(perfil?.puede_calificar || perfil?.interactuado);

  const esMenorMio = usuarioActual?.rango_edad === 'menor_18';
  const esMenorPerfil = perfil?.rango_edad === 'menor_18';
  const esEntornoDiferente = Boolean(usuarioActual?.rango_edad && perfil?.rango_edad && esMenorMio !== esMenorPerfil);

  return (
    <Modal isOpen={Boolean(usuarioId)} onClose={onClose}>
      <div>
        {cargando && <p className="text-white/50 text-center py-8">{idioma === 'en' ? 'Loading profile...' : 'Cargando perfil...'}</p>}
        {error && <p className="text-repRojo text-center py-8">{error}</p>}

        {perfil && !cargando && (
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="relative">
              <div
                className={`w-20 h-20 rounded-full bg-surface overflow-hidden flex items-center justify-center text-2xl font-bold text-white border-2 ${
                  esPremiumPerfil ? 'border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.3)]' : 'border-primary'
                }`}
              >
                {perfil.foto_perfil ? (
                  <img src={perfil.foto_perfil} alt={perfil.username} className="w-full h-full object-cover" />
                ) : (
                  perfil.username?.[0]?.toUpperCase()
                )}
              </div>
              <span
                className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-card ${
                  ESTADO_COLOR[perfil.estado] || 'bg-slate-500'
                }`}
              />
            </div>

            <div className="w-full">
              <h2 className="text-white font-bold text-lg truncate">{perfil.username}</h2>

              <InsigniasUsuario usuario={perfil} />

              <div className="flex items-center justify-center gap-1.5 text-xs text-white/50 mb-3">
                <span className={`w-2.5 h-2.5 rounded-full ${ESTADO_COLOR[perfil.estado] || 'bg-slate-500'}`} />
                <span>{ESTADO_LABEL[perfil.estado] || (idioma === 'en' ? 'Offline' : 'Desconectado')}</span>
                {perfil.reputacion_porcentaje !== null && perfil.reputacion_porcentaje !== undefined && (
                  <span className="font-semibold text-emerald-400">· {perfil.reputacion_porcentaje}% rep</span>
                )}
              </div>

              {esUsuarioActualPremium && perfil && perfil.sinergia_porcentaje !== undefined && (
                <BadgeSinergia porcentaje={perfil.sinergia_porcentaje} />
              )}

              <EtiquetasDestacadas
                porcentajeReputacion={perfil.reputacion_porcentaje}
                etiquetas={perfil.desglose_etiquetas}
                esUsuarioPremium={esUsuarioActualPremium}
              />

              <div className="w-full space-y-3 pt-2">
                {(perfil.riot || perfil.steam) && (
                  <div className="flex gap-2 w-full bg-surface/50 p-1 rounded-xl border border-white/5">
                    {perfil.riot && (
                      <button
                        onClick={() => setPestana('riot')}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                          pestana === 'riot'
                            ? 'bg-primary text-white shadow-md'
                            : 'text-white/50 hover:text-white'
                        }`}
                      >
                        <span>⚔️</span> League of Legends
                      </button>
                    )}

                    {perfil.steam && (
                      <button
                        onClick={() => setPestana('steam')}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                          pestana === 'steam'
                            ? 'bg-[#66c0f4]/20 border border-[#66c0f4]/40 text-[#66c0f4] shadow-md'
                            : 'text-white/50 hover:text-white'
                        }`}
                      >
                        <span>🎮</span> Steam
                      </button>
                    )}
                  </div>
                )}

                {pestana === 'riot' && perfil.riot && (
                  <TarjetaRiot
                    riot={perfil.riot}
                    token={token}
                    esMiPerfil={esPerfilMio}
                    esUsuarioPremium={esUsuarioActualPremium}
                    usuarioLogueado={usuarioActual}
                  />
                )}
                {pestana === 'steam' && perfil.steam && (
                  <TarjetaSteam steam={perfil.steam} juegosEnComun={perfil.juegos_en_comun || []} />
                )}

                {!perfil.riot && !perfil.steam && (
                  <div className="bg-black/20 border border-white/5 p-3 rounded-xl text-center text-xs text-white/40">
                    {idioma === 'en' ? 'No linked game accounts' : 'Sin cuentas de juego vinculadas'}
                  </div>
                )}
              </div>
            </div>

            {!esPerfilMio && (
              <div className="flex flex-col w-full gap-2 pt-3 border-t border-white/5 mt-3">
                {esEntornoDiferente ? (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-300 text-xs p-2.5 rounded-xl text-center">
                    {idioma === 'en'
                      ? '🚫 Chats between users in different age environments (Minors / Adults) are not allowed.'
                      : '🚫 No se permiten chats entre usuarios de distintos entornos de edad (Menores / Adultos).'}
                  </div>
                ) : (
                  <div className="space-y-2 w-full">
                    {!perfil.verificado && (
                      <div className="bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] p-2 rounded-xl text-center">
                        {idioma === 'en'
                          ? '⚠️ User not face-verified. Be careful when sharing personal data.'
                          : '⚠️ Usuario no verificado por rostro. Tené precaución al compartir datos personales.'}
                      </div>
                    )}

                    <div className="flex gap-2 w-full">
                      <button
                        onClick={iniciarChatPrivado}
                        className="flex-1 bg-primary hover:bg-primary/90 text-white font-medium py-2.5 rounded-xl transition text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                      >
                        {idioma === 'en' ? 'Message privately' : 'Hablar por privado'}
                      </button>

                      {puedeCalificar && (
                        <button
                          onClick={() => setMostrarModalCalificar(true)}
                          className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold px-3 py-2.5 rounded-xl transition text-xs flex items-center gap-1 shrink-0 cursor-pointer"
                          title={idioma === 'en' ? 'Rate this player' : 'Calificar a este jugador'}
                        >
                          ⭐ {idioma === 'en' ? 'Rate' : 'Calificar'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {mostrarModalCalificar && perfil && (
          <ModalCalificarJugador
            token={token}
            jugador={perfil}
            onClose={() => setMostrarModalCalificar(false)}
            onCalificado={(nuevaRep) => {
              setPerfil((prev) => (prev ? { ...prev, reputacion_porcentaje: nuevaRep } : prev));
            }}
          />
        )}
      </div>
    </Modal>
  );
}