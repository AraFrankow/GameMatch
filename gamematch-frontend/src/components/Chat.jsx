import { useState, useEffect, useRef, useCallback } from 'react';
import AgoraRTC from 'agora-rtc-sdk-ng';
import { authApi } from '../api';
import { socket } from '../socket';
import ModalPerfilUsuario from './ModalPerfilUsuario';
import BadgeVerificado from './BadgeVerificado';
import { useLanguage } from '../context/LanguageContext';

export default function Chat({
  token,
  usuario,
  onVolver,
  onIrAVerificacion,
  mensajesNoLeidos = {},
  setMensajesNoLeidos,
  setSalaActivaId
}) {
  const { idioma } = useLanguage();
  const [salas, setSalas] = useState([]);
  const [salaActiva, setSalaActiva] = useState(null);
  const [mostrarSalas, setMostrarSalas] = useState(true);
  const [mensajes, setMensajes] = useState([]);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const [avisoBloqueo, setAvisoBloqueo] = useState('');

  const [nuevoUsername, setNuevoUsername] = useState('');
  const [sugerencias, setSugerencias] = useState([]);
  const [buscandoSugerencias, setBuscandoSugerencias] = useState(false);
  const dropdownRef = useRef(null);

  const [modalPerfilId, setModalPerfilId] = useState(null);
  const [modalMiembros, setModalMiembros] = useState(false);

  const mensajesRef = useRef(null);
  const salaActivaRef = useRef(null);

  // Voz (Agora + Socket)
  const [enVoz, setEnVoz] = useState(false);
  const [micActivo, setMicActivo] = useState(true);
  const [errorVoz, setErrorVoz] = useState('');
  const [participantesVoz, setParticipantesVoz] = useState([]);
  const [usuariosEnVozSala, setUsuariosEnVozSala] = useState([]);
  const clienteAgoraRef = useRef(null);
  const trackLocalRef = useRef(null);

  const estaVerificado = Boolean(usuario?.verificado);

  useEffect(() => {
    salaActivaRef.current = salaActiva;
    if (setSalaActivaId) {
      setSalaActivaId(salaActiva ? salaActiva.id : null);
    }
  }, [salaActiva, setSalaActivaId]);

  useEffect(() => {
    return () => {
      if (setSalaActivaId) setSalaActivaId(null);
    };
  }, [setSalaActivaId]);

  useEffect(() => {
    const handleClickAfuera = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setSugerencias([]);
      }
    };
    document.addEventListener('mousedown', handleClickAfuera);
    return () => document.removeEventListener('mousedown', handleClickAfuera);
  }, []);

  const cargarSalas = useCallback(async () => {
    try {
      const data = await authApi.misSalas(token);
      const nuevasSalas = data.salas || [];
      setSalas(nuevasSalas);

      if (salaActivaRef.current) {
        const salaActualizada = nuevasSalas.find(s => Number(s.id) === Number(salaActivaRef.current.id));
        if (salaActualizada) {
          setSalaActiva(salaActualizada);
        }
      }
    } catch (err) {
      setError(err.message);
    }
  }, [token]);

  useEffect(() => {
    cargarSalas();
  }, [cargarSalas]);

  useEffect(() => {
    const handleMensajeNuevo = (msg) => {
      const msgSalaId = Number(msg.sala_id);
      const salaActivaId = salaActivaRef.current ? Number(salaActivaRef.current.id) : null;

      if (salaActivaId && msgSalaId === salaActivaId) {
        setMensajes((prev) => {
          if (prev.some((m) => Number(m.id) === Number(msg.id))) return prev;
          return [...prev, msg];
        });
      }
    };

    const handleEstadoVoz = ({ sala_id, usuariosVoz }) => {
      if (salaActivaRef.current && Number(sala_id) === Number(salaActivaRef.current.id)) {
        setUsuariosEnVozSala(usuariosVoz || []);
      }
    };

    const handleMensajeBloqueado = (info) => {
      setAvisoBloqueo(
        idioma === 'en'
          ? `Your message was blocked (${info.categoria || 'inappropriate content'})`
          : `Tu mensaje fue bloqueado (${info.categoria || 'contenido inapropiado'})`
      );
      setTimeout(() => setAvisoBloqueo(''), 4000);
    };

    const handleErrorChat = (info) => setError(info.error || (idioma === 'en' ? 'Chat error' : 'Error en el chat'));

    const handleSalaActualizada = () => {
      cargarSalas();
    };

    socket.on('mensaje_nuevo', handleMensajeNuevo);
    socket.on('estado_voz_actualizado', handleEstadoVoz);
    socket.on('mensaje_bloqueado', handleMensajeBloqueado);
    socket.on('error_chat', handleErrorChat);
    socket.on('sala_actualizada', handleSalaActualizada);

    return () => {
      socket.off('mensaje_nuevo', handleMensajeNuevo);
      socket.off('estado_voz_actualizado', handleEstadoVoz);
      socket.off('mensaje_bloqueado', handleMensajeBloqueado);
      socket.off('error_chat', handleErrorChat);
      socket.off('sala_actualizada', handleSalaActualizada);
    };
  }, [cargarSalas, idioma]);

  const handleInputChange = async (val) => {
    setNuevoUsername(val);

    if (!val.trim()) {
      setSugerencias([]);
      return;
    }

    setBuscandoSugerencias(true);
    try {
      const res = await authApi.buscarUsuarios(token, val.trim());
      const lista = res.usuarios || [];
      setSugerencias(lista.filter((u) => Number(u.id) !== Number(usuario.id)));
    } catch (err) {
      console.error('Error al buscar sugerencias:', err);
    } finally {
      setBuscandoSugerencias(false);
    }
  };

  const entrarASala = async (sala) => {
    setError('');
    setErrorVoz('');
    setMensajes([]);
    setUsuariosEnVozSala([]);
    setSalaActiva(sala);

    if (window.innerWidth < 768) {
      setMostrarSalas(false);
    }

    if (setMensajesNoLeidos) {
      setMensajesNoLeidos((prev) => ({ ...prev, [sala.id]: 0 }));
    }

    try {
      const data = await authApi.historialMensajes(token, sala.id);
      const listaMensajes = Array.isArray(data) ? data : (data?.mensajes || []);
      setMensajes(listaMensajes);
      socket.emit('unirse_sala', { sala_id: sala.id });
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (mensajesRef.current) {
      mensajesRef.current.scrollTop = mensajesRef.current.scrollHeight;
    }
  }, [mensajes]);

  const enviarMensaje = (e) => {
    e.preventDefault();
    if (!texto.trim() || !salaActiva) return;
    socket.emit('enviar_mensaje', { sala_id: salaActiva.id, contenido: texto });
    setTexto('');
  };

  const crearSalaGrupal = async () => {
    setError('');
    try {
      const nombre = prompt(idioma === 'en' ? 'Group room name:' : 'Nombre de la sala grupal:');
      if (!nombre) return;
      await authApi.crearSala(token, { tipo: 'grupal', nombre });
      cargarSalas();
    } catch (err) {
      setError(err.message);
    }
  };

  const invitar = async (targetUsername = nuevoUsername) => {
    if (!targetUsername.trim() || !salaActiva) return;
    setError('');
    try {
      await authApi.invitarASala(token, salaActiva.id, { username: targetUsername.trim() });
      setNuevoUsername('');
      setSugerencias([]);
      alert(
        idioma === 'en'
          ? `Invitation sent to @${targetUsername.trim()}!`
          : `¡Invitación enviada correctamente a @${targetUsername.trim()}!`
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const otroUsuario = salaActiva?.tipo === 'privada'
    ? salaActiva.participantes?.find((p) => Number(p.usuario_id || p.id) !== Number(usuario.id)) ||
      salaActiva.Usuarios?.find((u) => Number(u.id) !== Number(usuario.id))
    : null;

  const otroVerificado = Boolean(otroUsuario?.verificado);

  const listaMiembros = salaActiva?.tipo === 'grupal'
    ? (salaActiva.participantes || salaActiva.Usuarios || []).map((p) => ({
        id: Number(p.usuario_id || p.id || p.Usuario?.id),
        username: p.username || p.Usuario?.username || (idioma === 'en' ? 'User' : 'Usuario'),
        foto_perfil: p.foto_perfil || p.Usuario?.foto_perfil,
        verificado: Boolean(p.verificado || p.Usuario?.verificado),
        edad_estimada: p.edad_estimada || p.Usuario?.edad_estimada
      }))
    : [];

  const unirseAVoz = async () => {
    setErrorVoz('');

    if (estaVerificado) {
      let haySinVerificar = false;

      if (salaActiva?.tipo === 'privada') {
        haySinVerificar = !otroVerificado;
      } else if (salaActiva?.tipo === 'grupal') {
        haySinVerificar = listaMiembros.some((m) => Number(m.id) !== Number(usuario.id) && !m.verificado);
      }

      if (haySinVerificar) {
        const msg = idioma === 'en'
          ? '⚠️ Safety warning:\n\nThere is an unverified user in this call. Are you sure you want to join?'
          : '⚠️ Advertencia de seguridad:\n\nHay un usuario sin verificar en esta llamada. ¿Estás seguro de que querés unirte?';
        if (!window.confirm(msg)) return;
      }
    }

    try {
      const { appId, channel, token: rtcToken, uid } = await authApi.tokenVoz(token, salaActiva.id);
      const cliente = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
      clienteAgoraRef.current = cliente;

      cliente.on('user-joined', (u) => setParticipantesVoz((prev) => [...new Set([...prev, u.uid])]));
      cliente.on('user-left', (u) => setParticipantesVoz((prev) => prev.filter((id) => id !== u.uid)));
      cliente.on('user-published', async (remoteUser, mediaType) => {
        await cliente.subscribe(remoteUser, mediaType);
        if (mediaType === 'audio') remoteUser.audioTrack?.play();
        setParticipantesVoz((prev) => [...new Set([...prev, remoteUser.uid])]);
      });

      await cliente.join(appId, channel, rtcToken, uid);
      const usuariosPrevios = cliente.remoteUsers.map((u) => u.uid);
      setParticipantesVoz(usuariosPrevios);

      try {
        const trackLocal = await AgoraRTC.createMicrophoneAudioTrack();
        trackLocalRef.current = trackLocal;
        await cliente.publish([trackLocal]);
      } catch (mErr) {
        setErrorVoz(
          idioma === 'en'
            ? 'You joined the call but the microphone could not be enabled.'
            : 'Te uniste a la llamada pero no se pudo habilitar el micrófono.'
        );
      }

      setEnVoz(true);
      setMicActivo(true);
      socket.emit('unirse_voz_socket', { sala_id: salaActiva.id });
    } catch (err) {
      setErrorVoz(err.message || (idioma === 'en' ? 'Could not connect to voice channel' : 'No se pudo conectar al canal de voz'));
    }
  };

  const salirDeVoz = async () => {
    try {
      trackLocalRef.current?.close();
      await clienteAgoraRef.current?.leave();
    } catch (err) { /* noop */ }
    setEnVoz(false);
    setParticipantesVoz([]);

    if (salaActiva) {
      socket.emit('salir_voz_socket', { sala_id: salaActiva.id });
    }
  };

  const toggleMic = async () => {
    if (!trackLocalRef.current) return;
    const nuevoEstado = !micActivo;
    await trackLocalRef.current.setEnabled(nuevoEstado);
    setMicActivo(nuevoEstado);
  };

  const salirDeGrupo = async () => {
    if (!salaActiva) return;
    const confirmMsg = idioma === 'en'
      ? `Are you sure you want to leave "${salaActiva.nombre || 'this room'}"?`
      : `¿Seguro que querés salir de "${salaActiva.nombre || 'esta sala'}"?`;
    if (!confirm(confirmMsg)) return;

    try {
      if (enVoz) await salirDeVoz();
      await authApi.salirDeSala(token, salaActiva.id);
      socket.emit('notificar_salida_sala', { sala_id: salaActiva.id });
      setSalaActiva(null);
      setMensajes([]);
      setMostrarSalas(true);
      cargarSalas();
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => () => { salirDeVoz(); }, []);

  return (
    <div className="flex-1 h-full min-h-0 w-full max-w-full bg-gm-gradient flex overflow-hidden">
      {/* Lista de chats */}
      {mostrarSalas && (
        <div className="w-56 md:w-64 bg-surface border-r border-white/10 p-3 flex flex-col h-full shrink-0 min-h-0">
          <div className="flex items-center justify-between mb-3 shrink-0">
            <button onClick={onVolver} className="text-white/50 text-sm hover:text-white text-left cursor-pointer">
              {idioma === 'en' ? '← Back' : '← Volver'}
            </button>
            <button
              onClick={() => setMostrarSalas(false)}
              className="text-white/50 hover:text-white text-xs bg-white/5 hover:bg-white/10 px-2 py-1 rounded-lg transition cursor-pointer"
              title={idioma === 'en' ? 'Hide chats' : 'Ocultar chats'}
            >
              {idioma === 'en' ? 'Hide ✕' : 'Ocultar ✕'}
            </button>
          </div>
          <button onClick={crearSalaGrupal} className="bg-primary hover:bg-primary/90 text-white text-sm rounded-lg py-2 mb-3 shrink-0 font-medium cursor-pointer">
            {idioma === 'en' ? '+ Group room' : '+ Sala grupal'}
          </button>
          <div className="flex-1 overflow-y-auto space-y-1 min-h-0">
            {salas.map((s) => {
              const otro = s.tipo === 'privada'
                ? s.participantes?.find((p) => Number(p.usuario_id || p.id) !== Number(usuario.id)) || s.Usuarios?.find((u) => Number(u.id) !== Number(usuario.id))
                : null;
              const cantidadNoLeidos = mensajesNoLeidos[s.id] || 0;
              const esOtroVerificado = Boolean(otro?.verificado);

              return (
                <button
                  key={s.id}
                  onClick={() => entrarASala(s)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition flex items-center justify-between cursor-pointer ${
                    Number(salaActiva?.id) === Number(s.id) ? 'bg-primary text-white' : 'text-white/70 hover:bg-white/5'
                  }`}
                >
                  <span className="truncate flex items-center gap-1.5 min-w-0">
                    {s.tipo === 'grupal' ? `${s.nombre || (idioma === 'en' ? 'Group room' : 'Sala grupal')}` : `${otro?.username || 'Chat'}`}
                    {esOtroVerificado && <span className="text-emerald-400 text-xs shrink-0">✓</span>}
                  </span>

                  {cantidadNoLeidos > 0 && Number(salaActiva?.id) !== Number(s.id) && (
                    <span className="bg-repRojo text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full ml-2 shrink-0 animate-pulse">
                      {cantidadNoLeidos}
                    </span>
                  )}
                </button>
              );
            })}
            {salas.length === 0 && (
              <p className="text-white/30 text-xs px-2">
                {idioma === 'en' ? "You don't have any rooms yet." : 'No tenés salas todavía.'}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Ventana de Chat */}
      <div className="flex-1 flex flex-col h-full min-w-0 min-h-0 overflow-hidden relative">
        {!salaActiva ? (
          <div className="flex-1 flex flex-col items-center justify-center text-white/30 text-sm p-4 text-center gap-3">
            {!mostrarSalas && (
              <button
                onClick={() => setMostrarSalas(true)}
                className="bg-surface hover:bg-white/10 border border-white/10 text-white text-xs px-3 py-2 rounded-xl transition cursor-pointer"
              >
                {idioma === 'en' ? '☰ Show chats' : '☰ Mostrar chats'}
              </button>
            )}
            <span>
              {idioma === 'en' ? 'Choose a room from the list' : 'Elegí una sala de la lista'}
            </span>
          </div>
        ) : (
          <>
            {/* Encabezado de la sala */}
            <div className="bg-card border-b border-white/10 p-3 flex flex-wrap items-center justify-between gap-2 shrink-0 min-w-0">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button
                  onClick={() => setMostrarSalas((prev) => !prev)}
                  className="p-1.5 bg-surface hover:bg-white/10 border border-white/10 rounded-lg text-white/80 hover:text-white text-xs transition cursor-pointer shrink-0"
                  title={
                    mostrarSalas
                      ? (idioma === 'en' ? 'Hide chat list' : 'Ocultar lista de chats')
                      : (idioma === 'en' ? 'Show chat list' : 'Mostrar lista de chats')
                  }
                >
                  {mostrarSalas ? '◀' : '☰'}
                </button>

                {salaActiva.tipo === 'grupal' ? (
                  <>
                    <button
                      onClick={() => setModalMiembros(true)}
                      className="flex items-center gap-2 hover:opacity-80 transition text-left group min-w-0 cursor-pointer"
                      title={idioma === 'en' ? 'View group members' : 'Ver miembros del grupo'}
                    >
                      <span className="text-white font-medium flex items-center gap-1.5 truncate">
                        <span className="truncate">{salaActiva.nombre || (idioma === 'en' ? 'Group room' : 'Sala grupal')}</span>
                        <span className="text-[11px] text-white/40 font-normal shrink-0">
                          ({listaMiembros.length} {idioma === 'en' ? 'members' : 'miembros'})
                        </span>
                      </span>
                    </button>
                    <button
                      onClick={salirDeGrupo}
                      className="text-repRojo hover:bg-repRojo/10 border border-repRojo/30 text-xs rounded px-2 py-1 transition cursor-pointer shrink-0"
                      title={idioma === 'en' ? 'Leave room' : 'Salir de la sala'}
                    >
                      {idioma === 'en' ? 'Leave' : 'Salir'}
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => otroUsuario?.id && setModalPerfilId(otroUsuario.id)}
                    className="flex items-center gap-2 hover:opacity-80 transition text-left group min-w-0 cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-full bg-surface border border-white/10 flex items-center justify-center text-xs font-bold text-white overflow-hidden shrink-0">
                      {otroUsuario?.foto_perfil ? (
                        <img src={otroUsuario.foto_perfil} alt="" className="w-full h-full object-cover" />
                      ) : (
                        (otroUsuario?.username?.[0] || 'U').toUpperCase()
                      )}
                    </div>
                    <span className="text-white font-medium flex items-center gap-2 truncate">
                      <span className="truncate">{otroUsuario?.username || (idioma === 'en' ? 'User' : 'Usuario')}</span>
                      <BadgeVerificado
                        verificado={otroVerificado}
                        edadEstimada={otroUsuario?.edad_estimada}
                      />
                    </span>
                  </button>
                )}
              </div>

              {salaActiva.tipo === 'grupal' && (
                <div className="relative flex gap-2 shrink-0" ref={dropdownRef}>
                  <div className="relative">
                    <input
                      type="text"
                      value={nuevoUsername}
                      onChange={(e) => handleInputChange(e.target.value)}
                      placeholder={idioma === 'en' ? 'Search user...' : 'Buscar usuario...'}
                      className="bg-surface border border-white/10 rounded px-2 py-1 text-white text-xs w-32 sm:w-40 min-w-0 outline-none focus:border-primary"
                    />

                    {sugerencias.length > 0 && (
                      <div className="absolute top-full left-0 mt-1 w-52 bg-card border border-white/10 rounded-xl shadow-2xl max-h-48 overflow-y-auto z-50 p-1">
                        {sugerencias.map((u) => (
                          <div
                            key={u.id}
                            onClick={() => {
                              setNuevoUsername(u.username);
                              setSugerencias([]);
                              invitar(u.username);
                            }}
                            className="flex items-center gap-2 p-2 hover:bg-white/10 rounded-lg cursor-pointer transition"
                          >
                            <div className="w-6 h-6 rounded-full bg-surface flex items-center justify-center text-[10px] font-bold text-white overflow-hidden shrink-0">
                              {u.foto_perfil ? (
                                <img src={u.foto_perfil} alt="" className="w-full h-full object-cover" />
                              ) : (
                                (u.username?.[0] || 'U').toUpperCase()
                              )}
                            </div>
                            <span className="text-xs text-white truncate font-medium">@{u.username}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => invitar()}
                    className="bg-surface hover:bg-white/10 text-white/80 text-xs rounded px-2 py-1 transition cursor-pointer shrink-0"
                  >
                    {idioma === 'en' ? 'Invite' : 'Invitar'}
                  </button>
                </div>
              )}

              {/* Controles de Llamada de Voz */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {usuariosEnVozSala.length > 0 && (
                  <span className="text-repVerde text-xs flex items-center gap-1 font-medium bg-repVerde/10 px-2.5 py-1 rounded-md border border-repVerde/20">
                    <span className="w-2 h-2 rounded-full bg-repVerde animate-pulse" />
                    {usuariosEnVozSala.length} {idioma === 'en' ? 'in call' : 'en llamada'}
                  </span>
                )}

                {!enVoz ? (
                  <button
                    onClick={unirseAVoz}
                    className="text-xs rounded-lg px-3 py-1.5 transition font-medium flex items-center gap-1.5 bg-repVerde/80 hover:bg-repVerde text-white cursor-pointer"
                  >
                    <span>
                      {idioma === 'en' ? 'Join call' : 'Unirse a la llamada'}{' '}
                      {usuariosEnVozSala.length > 0 ? `(${usuariosEnVozSala.length})` : ''}
                    </span>
                  </button>
                ) : (
                  <>
                    <span className="text-white/50 text-xs">
                      {participantesVoz.length + 1} {idioma === 'en' ? 'in voice' : 'en voz'}
                    </span>
                    <button onClick={toggleMic} className="bg-surface hover:bg-white/10 text-white text-xs rounded-lg px-3 py-1.5 transition cursor-pointer">
                      {micActivo ? 'Mic ON' : 'Mic OFF'}
                    </button>
                    <button onClick={salirDeVoz} className="bg-repRojo/80 hover:bg-repRojo text-white text-xs rounded-lg px-3 py-1.5 transition cursor-pointer">
                      {idioma === 'en' ? 'Leave call' : 'Salir de la llamada'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Banner de aviso al conversar con no verificado */}
            {salaActiva.tipo === 'privada' && otroUsuario && !otroVerificado && (
              <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 flex items-center gap-2 text-amber-300 text-xs shrink-0">
                <span className="text-sm shrink-0">⚠️</span>
                <p>
                  {idioma === 'en' ? (
                    <><b>Safety notice:</b> <span className="font-semibold">{otroUsuario.username}</span> has not verified their age with a webcam yet. Be careful.</>
                  ) : (
                    <><b>Aviso de seguridad:</b> <span className="font-semibold">{otroUsuario.username}</span> aún no ha verificado su edad con la webcam. Tené cuidado.</>
                  )}
                </p>
              </div>
            )}

            {/* Banner de sugerencia si el propio usuario no está verificado */}
            {!estaVerificado && (
              <div className="bg-primary/10 border-b border-primary/20 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-white text-xs shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm shrink-0">💡</span>
                  <p className="text-white/80">
                    {idioma === 'en'
                      ? 'Verify your age with your camera to earn your trust badge with other players.'
                      : 'Verificá tu edad con la cámara para obtener tu insignia de confianza frente a otros jugadores.'}
                  </p>
                </div>
                {onIrAVerificacion && (
                  <button
                    onClick={onIrAVerificacion}
                    className="bg-primary hover:bg-primary/90 text-white font-semibold px-3 py-1 rounded-lg text-[11px] shrink-0 transition cursor-pointer"
                  >
                    {idioma === 'en' ? 'Verify now' : 'Verificar ahora'}
                  </button>
                )}
              </div>
            )}

            {errorVoz && <p className="bg-repRojo/10 text-repRojo text-xs px-3 py-2 shrink-0">{errorVoz}</p>}

            {/* Historial de Mensajes */}
            <div ref={mensajesRef} className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-2 min-h-0">
              {mensajes.map((m, index) => {
                const emisorId = m.emisor?.id || m.emisor_id;
                const esMio = Number(emisorId) === Number(usuario.id);
                const esEmisorVerificado = Boolean(m.emisor?.verificado);

                return (
                  <div key={m.id || `msg-${index}`} className={`flex ${esMio ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] sm:max-w-md min-w-0 rounded-xl px-3 py-2 text-sm ${esMio ? 'bg-primary text-white' : 'bg-card text-white/90 border border-white/5'}`}>
                      {!esMio && (
                        <p className="text-xs text-primary/80 font-semibold mb-0.5 flex items-center gap-1">
                          {m.emisor?.username || (idioma === 'en' ? 'User' : 'Usuario')}
                          {esEmisorVerificado && <span className="text-emerald-400 text-[10px]">✓</span>}
                        </p>
                      )}
                      <p className="break-words">{m.contenido}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {avisoBloqueo && <p className="bg-repRojo/10 text-repRojo text-xs px-3 py-1.5 text-center shrink-0">{avisoBloqueo}</p>}

            {/* Mensajes de texto */}
            <form onSubmit={enviarMensaje} className="p-3 bg-card border-t border-white/10 flex gap-2 shrink-0 min-w-0">
              <input
                type="text"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder={idioma === 'en' ? 'Write a message...' : 'Escribe un mensaje...'}
                className="flex-1 min-w-0 bg-surface border border-white/10 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-primary"
              />
              <button
                type="submit"
                className="bg-primary hover:bg-primary/90 text-white text-sm px-4 py-2 rounded-lg font-medium transition cursor-pointer shrink-0"
              >
                {idioma === 'en' ? 'Send' : 'Enviar'}
              </button>
            </form>
          </>
        )}
      </div>

      {/* Modal Miembros */}
      {modalMiembros && salaActiva && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-card border border-white/10 rounded-2xl w-full max-w-sm p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
              <h3 className="text-white font-semibold text-sm">
                {idioma === 'en' ? 'Room members' : 'Miembros de la sala'}
              </h3>
              <button onClick={() => setModalMiembros(false)} className="text-white/50 hover:text-white text-xs cursor-pointer">✕</button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {listaMiembros.map((m) => (
                <div key={m.id} className="flex items-center justify-between bg-surface p-2 rounded-xl">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-white overflow-hidden shrink-0">
                      {m.foto_perfil ? (
                        <img src={m.foto_perfil} alt="" className="w-full h-full object-cover" />
                      ) : (
                        (m.username?.[0] || 'U').toUpperCase()
                      )}
                    </div>
                    <span className="text-white text-xs font-medium flex items-center gap-1.5">
                      {m.username} {Number(m.id) === Number(usuario.id) ? (idioma === 'en' ? '(You)' : '(Tú)') : ''}
                      <BadgeVerificado verificado={m.verificado} edadEstimada={m.edad_estimada} />
                    </span>
                  </div>
                  {Number(m.id) !== Number(usuario.id) && (
                    <button
                      onClick={() => {
                        setModalMiembros(false);
                        setModalPerfilId(m.id);
                      }}
                      className="text-[11px] bg-primary/20 hover:bg-primary text-primary hover:text-white px-2 py-1 rounded-lg transition cursor-pointer"
                    >
                      {idioma === 'en' ? 'View profile' : 'Ver perfil'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Perfil */}
      {modalPerfilId && (
        <ModalPerfilUsuario
          usuarioId={modalPerfilId}
          usuarioActual={usuario}
          token={token}
          onClose={() => setModalPerfilId(null)}
        />
      )}
    </div>
  );
}