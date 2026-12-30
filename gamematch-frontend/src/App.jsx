import { useState, useEffect, useRef } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { authApi } from './api';
import Busqueda from './components/Busqueda';
import Chat from './components/Chat';
import MiPerfil from './components/MiPerfil';
import Landing from './components/Landing';
import ModalPerfilUsuario from './components/ModalPerfilUsuario';
import { socket } from './socket';
import ModalBloqueados from './components/ModalBloqueados';
import AdminPanel from './components/admin/AdminPanel';
import Footer from './components/Footer';
import PoliticaPrivacidad from './components/PoliticaPrivacidad';
import TerminosServicio from './components/TerminosServicio';
import ModalPadres from './components/ModalPadres';
import { createPortal } from 'react-dom';
import { useLanguage } from './context/LanguageContext';

const FORM_INICIAL = {
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  rango_edad: '18_25',
  modo_juego: 'casual',
  aceptaTerminos: false,
  aceptaSupervisionParental: false,
};

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Campo({ label, ...props }) {
  return (
    <label className="block mb-3">
      <span className="block text-sm text-white/60 mb-1">{label}</span>
      <input
        {...props}
        className="w-full bg-surface border border-white/10 rounded-lg px-3 py-2 text-white outline-none focus:border-primary focus:ring-1 focus:ring-primary transition"
      />
    </label>
  );
}

export default function App() {
  const { idioma, setIdioma, t } = useLanguage();

  const RANGOS_EDAD = [
    { value: 'menor_18', label: idioma === 'en' ? 'Under 18' : 'Menor de 18' },
    { value: '18_25', label: idioma === 'en' ? '18 to 25' : '18 a 25' },
    { value: '26_35', label: idioma === 'en' ? '26 to 35' : '26 a 35' },
    { value: '36_mas', label: idioma === 'en' ? '36 or older' : '36 o más' },
  ];

  const MODOS_JUEGO = [
    { value: 'casual', label: 'Casual' },
    { value: 'competitivo', label: idioma === 'en' ? 'Competitive' : 'Competitivo' },
    { value: 'ambos', label: idioma === 'en' ? 'Both' : 'Ambos' },
  ];

  const [refrescoKey, setRefrescoKey] = useState(0);
  const incrementarRefresco = () => setRefrescoKey((prev) => prev + 1);
  const [modo, setModo] = useState('login');
  const [form, setForm] = useState(FORM_INICIAL);
  const [mostrarPadres, setMostrarPadres] = useState(false);

  const [sesion, setSesion] = useState(() => {
    const token = localStorage.getItem('gm_token');
    const usuario = localStorage.getItem('gm_usuario');
    const expira = localStorage.getItem('gm_expira');

    if (token && usuario && expira && Date.now() < Number(expira)) {
      try {
        return { token, usuario: JSON.parse(usuario) };
      } catch (e) {}
    }

    localStorage.removeItem('gm_token');
    localStorage.removeItem('gm_usuario');
    localStorage.removeItem('gm_expira');
    return null;
  });

  const [vista, setVista] = useState(sesion ? 'busqueda' : 'landing');
  const [salaActivaId, setSalaActivaId] = useState(null);
  const [perfilVerId, setPerfilVerId] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [googlePendiente, setGooglePendiente] = useState(null);
  const [rangoGoogle, setRangoGoogle] = useState('18_25');
  const [modoJuegoGoogle, setModoJuegoGoogle] = useState('casual');
  const [notificaciones, setNotificaciones] = useState([]);
  const [mostrarBloqueados, setMostrarBloqueados] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [menuPerfilAbierto, setMenuPerfilAbierto] = useState(false);
  const [mensajesNoLeidos, setMensajesNoLeidos] = useState({});
  const [aceptaParentalGoogle, setAceptaParentalGoogle] = useState(false);

  const pagoProcesadoRef = useRef(false);
  const vistaRef = useRef(vista);
  const salaActivaIdRef = useRef(salaActivaId);
  const sesionRef = useRef(sesion);
  const estadoActualRef = useRef(sesion?.usuario?.estado || 'conectado');
  const menuPerfilRef = useRef(null);

  useEffect(() => { vistaRef.current = vista; }, [vista]);
  useEffect(() => { salaActivaIdRef.current = salaActivaId; }, [salaActivaId]);
  useEffect(() => { sesionRef.current = sesion; }, [sesion]);
  useEffect(() => { estadoActualRef.current = sesion?.usuario?.estado || 'conectado'; }, [sesion?.usuario?.estado]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuPerfilRef.current && !menuPerfilRef.current.contains(e.target)) {
        setMenuPerfilAbierto(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const totalMensajesNoLeidos = Object.values(mensajesNoLeidos).reduce((acc, curr) => acc + curr, 0);

  const resetearFormulario = () => {
    setForm(FORM_INICIAL);
    setAceptaParentalGoogle(false);
    setError('');
  };

  const guardarSesion = (token, usuario) => {
    const DIAS_EXPIRACION = 7;
    const tiempoExpiracion = Date.now() + DIAS_EXPIRACION * 24 * 60 * 60 * 1000;
    const usuarioConectado = { ...usuario, estado: 'conectado' };

    localStorage.setItem('gm_token', token);
    localStorage.setItem('gm_usuario', JSON.stringify(usuarioConectado));
    localStorage.setItem('gm_expira', tiempoExpiracion.toString());

    setSesion({ token, usuario: usuarioConectado });
    setVista('busqueda');
    resetearFormulario();
  };

  const handleActualizarUsuario = (nuevoUsuario) => {
    setSesion((prev) => {
      if (!prev) return null;
      const actualizada = { ...prev, usuario: { ...prev.usuario, ...nuevoUsuario } };
      localStorage.setItem('gm_usuario', JSON.stringify(actualizada.usuario));
      return actualizada;
    });
  };

  const handleCambiarEstado = (nuevoEstado) => {
    if (socket && socket.connected) {
      socket.emit('cambiar_estado_manual', { estado: nuevoEstado });
      handleActualizarUsuario({ estado: nuevoEstado });
    }
  };

  const handleVerPerfil = (idUsuario) => {
    setPerfilVerId(idUsuario);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');

    if (code) {
      window.history.replaceState({}, document.title, window.location.pathname);
      setVista('auth');
      setCargando(true);

      authApi.google({ code })
        .then((data) => {
          guardarSesion(data.token, data.usuario);
        })
        .catch((err) => {
          console.error('Error procesando el login de Google:', err);
          setError(err.response?.data?.error || err.message || (idioma === 'en' ? 'Error authenticating with Google' : 'Error al autenticar con Google'));
        })
        .finally(() => {
          setCargando(false);
        });
    }
  }, []);

  useEffect(() => {
    if (!sesion?.token) return;

    const params = new URLSearchParams(window.location.search);
    const pagoStatus = params.get('pago');
    const sessionId = params.get('session_id');

    if (pagoStatus === 'exito' && sessionId && !pagoProcesadoRef.current) {
      pagoProcesadoRef.current = true;
      window.history.replaceState({}, document.title, window.location.pathname);

      const URL_BACK = import.meta.env.VITE_API_URL || 'http://localhost:3000';
      fetch(`${URL_BACK}/api/stripe/confirmar-pago`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sesion.token}`,
        },
        body: JSON.stringify({ session_id: sessionId }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.exito) {
            alert(
              idioma === 'en'
                ? '🎉 Congratulations! Your payment was processed successfully. You are now a GameMatch Premium user.'
                : '🎉 ¡Felicitaciones! Tu pago fue procesado correctamente. Ahora sos usuario GameMatch Premium.'
            );
            handleActualizarUsuario({ es_premium: 1 });
          } else {
            alert(data.error || (idioma === 'en' ? 'Could not verify payment transaction.' : 'No se pudo verificar la transacción de pago.'));
          }
        })
        .catch((err) => console.error('Error al confirmar pago:', err));
    } else if (pagoStatus === 'cancelado') {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [sesion?.token]);

  useEffect(() => {
    if (sesion?.token) {
      authApi.obtenerMiPerfil(sesion.token)
        .then((data) => {
          const p = data.perfil || data.usuario || data;
          if (
            p && (
              p.verificado !== sesion.usuario?.verificado ||
              p.rango_edad !== sesion.usuario?.rango_edad ||
              p.modo_juego !== sesion.usuario?.modo_juego ||
              p.es_premium !== sesion.usuario?.es_premium
            )
          ) {
            setSesion((prev) => {
              if (!prev) return null;
              const actualizada = { ...prev, usuario: { ...prev.usuario, ...p } };
              localStorage.setItem('gm_usuario', JSON.stringify(actualizada.usuario));
              return actualizada;
            });
          }
        })
        .catch(() => {});

      authApi.misInvitaciones(sesion.token)
        .then((data) => setNotificaciones(data.invitaciones || []))
        .catch(() => {});

      socket.disconnect();
      socket.auth = { token: sesion.token };
      socket.connect();

      const handleConnect = () => {
        socket.emit('cambiar_estado_manual', { estado: 'conectado' });
        handleActualizarUsuario({ estado: 'conectado' });
      };

      const handleInvitacion = (invitacion) => {
        setNotificaciones((prev) => [invitacion, ...prev]);
      };

      const handleMensajeNuevo = (data) => {
        if (data.sala_id !== salaActivaIdRef.current || vistaRef.current !== 'chat') {
          setMensajesNoLeidos((prev) => ({
            ...prev,
            [data.sala_id]: (prev[data.sala_id] || 0) + 1,
          }));
        }
      };

      socket.on('connect', handleConnect);
      socket.on('notificacion:invitacion', handleInvitacion);
      socket.on('mensaje_nuevo', handleMensajeNuevo);

      let recargandoPagina = false;
      let timerVisibilidad = null;

      const handleBeforeUnload = () => {
        recargandoPagina = true;
      };

      const handleVisibilityChange = () => {
        if (recargandoPagina) return;
        if (estadoActualRef.current === 'desconectado') return;

        if (document.hidden) {
          timerVisibilidad = setTimeout(() => {
            if (socket.connected && document.hidden && estadoActualRef.current !== 'desconectado') {
              socket.emit('cambiar_estado_manual', { estado: 'ausente' });
              handleActualizarUsuario({ estado: 'ausente' });
            }
          }, 300);
        } else {
          if (timerVisibilidad) clearTimeout(timerVisibilidad);
          if (socket.connected && estadoActualRef.current !== 'desconectado') {
            socket.emit('cambiar_estado_manual', { estado: 'conectado' });
            handleActualizarUsuario({ estado: 'conectado' });
          }
        }
      };

      window.addEventListener('beforeunload', handleBeforeUnload);
      document.addEventListener('visibilitychange', handleVisibilityChange);

      return () => {
        if (timerVisibilidad) clearTimeout(timerVisibilidad);
        window.removeEventListener('beforeunload', handleBeforeUnload);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        socket.off('connect', handleConnect);
        socket.off('notificacion:invitacion', handleInvitacion);
        socket.off('mensaje_nuevo', handleMensajeNuevo);
        socket.disconnect();
      };
    }
  }, [sesion?.token]);

  useEffect(() => {
    if (!socket || !sesion?.usuario?.id) return;

    socket.emit('unirse_usuario', sesion.usuario.id);

    const handleSuspension = (data) => {
      localStorage.removeItem('gm_token');
      localStorage.removeItem('gm_usuario');
      localStorage.removeItem('gm_expira');

      setForm(FORM_INICIAL);
      setSesion(null);
      setVista('auth');

      setError(
        data?.mensaje ||
          (idioma === 'en'
            ? '🚫 Your account has been suspended by an administrator.'
            : '🚫 Tu cuenta ha sido suspendida por un administrador.')
      );
    };

    socket.on('cuenta_suspendida', handleSuspension);

    return () => {
      socket.off('cuenta_suspendida', handleSuspension);
    };
  }, [socket, sesion?.usuario?.id, idioma]);

  const aceptarInvitacion = async (notificacion) => {
    if (!sesion?.token || !sesion?.usuario) return;
    try {
      await authApi.unirseASala(sesion.token, notificacion.sala_id);
      socket.emit('notificar_union_sala', {
        sala_id: notificacion.sala_id,
        usuario_id: sesion.usuario.id
      });
      setNotificaciones((prev) => prev.filter((n) => n.id !== notificacion.id));
      setVista('chat');
      setMenuAbierto(false);
    } catch (err) {
      console.error('Error al aceptar invitación:', err);
      alert(err.message || (idioma === 'en' ? 'Could not join room' : 'No pudiste unirte a la sala'));
    }
  };

  const rechazarInvitacion = async (notif) => {
    try {
      if (authApi.rechazarInvitacion && sesion?.token) {
        await authApi.rechazarInvitacion(sesion.token, notif.id);
      }
      setNotificaciones((prev) => prev.filter((n) => n.id !== notif.id));
    } catch (err) {
      setNotificaciones((prev) => prev.filter((n) => n.id !== notif.id));
    }
  };

  const actualizarCampo = (e) => {
    const valor = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => ({
      ...prev,
      [e.target.name]: valor,
      ...(e.target.name === 'rango_edad' && valor !== 'menor_18'
        ? { aceptaSupervisionParental: false }
        : {}),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const emailLimpio = form.email.trim();
    if (!EMAIL_REGEX.test(emailLimpio)) {
      return setError(
        idioma === 'en'
          ? 'Enter a valid email address with a domain (e.g., user@gmail.com).'
          : 'Ingresá un correo electrónico válido con dominio (ej: usuario@gmail.com).'
      );
    }

    if (modo === 'registro') {
      if (form.password.length < 8) {
        return setError(
          idioma === 'en'
            ? 'Password must be at least 8 characters long.'
            : 'La contraseña debe tener al menos 8 caracteres.'
        );
      }
      if (form.password !== form.confirmPassword) {
        return setError(idioma === 'en' ? 'Passwords do not match.' : 'Las contraseñas no coinciden.');
      }
      if (!form.aceptaTerminos) {
        return setError(
          idioma === 'en'
            ? 'You must accept the Terms of Service and Privacy Policy.'
            : 'Debés aceptar los Términos de Servicio y la Política de Privacidad.'
        );
      }
      if (form.rango_edad === 'menor_18' && !form.aceptaSupervisionParental) {
        return setError(
          idioma === 'en'
            ? 'By registering as under 18, you must confirm you have parental supervision.'
            : 'Al registrarte como menor de 18 años, debés confirmar que contás con supervisión parental.'
        );
      }
    }

    setCargando(true);
    try {
      const data = modo === 'registro'
        ? await authApi.registro({ ...form, email: emailLimpio })
        : await authApi.login({ email: emailLimpio, password: form.password });
      guardarSesion(data.token, data.usuario);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  };

  const handleGoogleRedirect = () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    const redirectUri = `${window.location.origin}/google-callback`;
    const scope = 'openid email profile';

    const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${clientId}&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `response_type=code&` +
      `scope=${encodeURIComponent(scope)}&` +
      `prompt=select_account`;

    window.location.href = googleAuthUrl;
  };

  const completarGoogleConDatos = async () => {
    setError('');
    if (rangoGoogle === 'menor_18' && !aceptaParentalGoogle) {
      return setError(
        idioma === 'en'
          ? 'By registering as under 18, you must confirm you have parental supervision.'
          : 'Al registrarte como menor de 18 años, debés confirmar que contás con supervisión parental.'
      );
    }

    setCargando(true);
    try {
      const data = await authApi.google({
        id_token: googlePendiente,
        rango_edad: rangoGoogle,
        modo_juego: modoJuegoGoogle,
        aceptaSupervisionParental: rangoGoogle === 'menor_18' ? aceptaParentalGoogle : false,
      });
      guardarSesion(data.token, data.usuario);
      setGooglePendiente(null);
      setAceptaParentalGoogle(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  };

  const cerrarSesion = () => {
    if (socket && socket.connected) {
      socket.emit('cambiar_estado_manual', { estado: 'desconectado' });
    }
    socket.disconnect();

    setSesion(null);
    setVista('landing');
    setSalaActivaId(null);
    setPerfilVerId(null);
    setNotificaciones([]);
    setMensajesNoLeidos({});
    setMenuAbierto(false);
    setMenuPerfilAbierto(false);
    resetearFormulario();
    localStorage.removeItem('gm_token');
    localStorage.removeItem('gm_usuario');
    localStorage.removeItem('gm_expira');
  };

  if (!sesion) {
    if (vista === 'landing' && !cargando) {
      return (
        <>
          <Landing
            onNavigateToLogin={() => { setModo('login'); resetearFormulario(); setVista('auth'); }}
            onNavigateToRegister={() => { setModo('registro'); resetearFormulario(); setVista('auth'); }}
          />
          {mostrarPadres && createPortal(
            <ModalPadres onClose={() => setMostrarPadres(false)} />,
            document.body
          )}
        </>
      );
    }

    if (vista === 'privacidad') {
      return (
        <>
          <PoliticaPrivacidad onVolver={() => setVista('auth')} />
          {mostrarPadres && createPortal(
            <ModalPadres onClose={() => setMostrarPadres(false)} />,
            document.body
          )}
        </>
      );
    }

    if (vista === 'terminos') {
      return (
        <>
          <TerminosServicio onVolver={() => setVista('auth')} />
          {mostrarPadres && createPortal(
            <ModalPadres onClose={() => setMostrarPadres(false)} />,
            document.body
          )}
        </>
      );
    }

    return (
      <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
        <div className="min-h-screen bg-gm-gradient flex flex-col justify-between">
          <div className="w-full max-w-sm mx-auto my-auto py-8 px-4">
            <div className="flex items-center justify-between mb-4">
              <button
                onClick={() => setVista('landing')}
                className="text-white/60 hover:text-white text-xs flex items-center gap-1 transition cursor-pointer"
              >
                {t('auth_volver_inicio')}
              </button>
              <select
                value={idioma}
                onChange={(e) => setIdioma(e.target.value)}
                className="bg-surface border border-white/15 text-white text-xs rounded-lg px-2 py-1 outline-none cursor-pointer"
              >
                <option value="es">ES</option>
                <option value="en">EN</option>
              </select>
            </div>
            <h1 className="text-2xl font-bold text-white text-center mb-1">GameMatch</h1>
            <p className="text-white/50 text-center text-sm mb-6">{t('auth_subtitulo')}</p>

            <div className="bg-card border border-white/10 rounded-2xl p-6 shadow-xl">
              {googlePendiente ? (
                <div>
                  <p className="text-white text-sm mb-4">{t('auth_google_primera_vez')}</p>

                  <label className="block mb-3">
                    <span className="block text-sm text-white/60 mb-1">{t('auth_rango_edad')}</span>
                    <select
                      value={rangoGoogle}
                      onChange={(e) => {
                        setRangoGoogle(e.target.value);
                        if (e.target.value !== 'menor_18') setAceptaParentalGoogle(false);
                      }}
                      className="w-full bg-surface border border-white/10 rounded-lg px-3 py-2 text-white"
                    >
                      {RANGOS_EDAD.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                    </select>
                  </label>

                  <label className="block mb-4">
                    <span className="block text-sm text-white/60 mb-1">{t('auth_modo_juego')}</span>
                    <select value={modoJuegoGoogle} onChange={(e) => setModoJuegoGoogle(e.target.value)} className="w-full bg-surface border border-white/10 rounded-lg px-3 py-2 text-white">
                      {MODOS_JUEGO.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                    </select>
                  </label>

                  {rangoGoogle === 'menor_18' && (
                    <div className="flex items-start gap-2 mb-4 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 select-none">
                      <input
                        type="checkbox"
                        id="aceptaParentalGoogle"
                        checked={aceptaParentalGoogle}
                        onChange={(e) => setAceptaParentalGoogle(e.target.checked)}
                        className="mt-0.5 rounded bg-surface border-amber-400/40 text-amber-400 focus:ring-0 cursor-pointer"
                      />
                      <label htmlFor="aceptaParentalGoogle" className="text-xs text-amber-200/90 leading-tight cursor-pointer">
                        {idioma === 'en' ? (
                          <>I declare that I have the consent and supervision of a parent or legal guardian (</>
                        ) : (
                          <>Declaro que cuento con consentimiento y supervisión de madre, padre o tutor legal (</>
                        )}
                        <button
                          type="button"
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMostrarPadres(true); }}
                          className="text-amber-400 underline font-medium"
                        >
                          {idioma === 'en' ? 'see info for parents' : 'ver información para padres'}
                        </button>
                        ).
                      </label>
                    </div>
                  )}

                  {error && (
                    <div className="text-xs rounded-xl p-3 mb-4 border bg-red-500/10 border-red-500/20 text-red-400">
                      {error}
                    </div>
                  )}

                  <button onClick={completarGoogleConDatos} disabled={cargando} className="w-full bg-primary hover:bg-primary/90 text-white font-medium rounded-lg py-2 transition disabled:opacity-50">
                    {cargando ? t('auth_creando') : t('auth_continuar')}
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex mb-5 bg-surface rounded-lg p-1">
                    <button onClick={() => { setModo('login'); resetearFormulario(); }} className={`flex-1 py-1.5 rounded-md text-sm font-medium transition cursor-pointer ${modo === 'login' ? 'bg-primary text-white' : 'text-white/50'}`}>{t('auth_login')}</button>
                    <button onClick={() => { setModo('registro'); resetearFormulario(); }} className={`flex-1 py-1.5 rounded-md text-sm font-medium transition cursor-pointer ${modo === 'registro' ? 'bg-primary text-white' : 'text-white/50'}`}>{t('auth_registro')}</button>
                  </div>

                  <form onSubmit={handleSubmit}>
                    {modo === 'registro' && <Campo label={t('auth_username')} name="username" value={form.username} onChange={actualizarCampo} required />}
                    <Campo
                      label={t('auth_email')}
                      type="email"
                      name="email"
                      value={form.email}
                      onChange={actualizarCampo}
                      pattern="^[^\s@]+@[^\s@]+\.[^\s@]{2,}$"
                      title={idioma === 'en' ? 'Enter a valid email address' : 'Ingresá un correo electrónico válido con dominio (ej: usuario@gmail.com)'}
                      required
                    />
                    <Campo label={t('auth_password')} type="password" name="password" value={form.password} onChange={actualizarCampo} required />

                    {modo === 'registro' && (
                      <Campo label={t('auth_confirm_password')} type="password" name="confirmPassword" value={form.confirmPassword} onChange={actualizarCampo} required />
                    )}

                    {modo === 'registro' && (
                      <>
                        <label className="block mb-3">
                          <span className="block text-sm text-white/60 mb-1">{t('auth_rango_edad')}</span>
                          <select name="rango_edad" value={form.rango_edad} onChange={actualizarCampo} className="w-full bg-surface border border-white/10 rounded-lg px-3 py-2 text-white">
                            {RANGOS_EDAD.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                          </select>
                        </label>

                        <label className="block mb-4">
                          <span className="block text-sm text-white/60 mb-1">{t('auth_modo_juego')}</span>
                          <select name="modo_juego" value={form.modo_juego} onChange={actualizarCampo} className="w-full bg-surface border border-white/10 rounded-lg px-3 py-2 text-white">
                            {MODOS_JUEGO.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                          </select>
                        </label>

                        <div className="flex items-start gap-2 mb-3 select-none">
                          <input
                            type="checkbox"
                            id="aceptaTerminos"
                            name="aceptaTerminos"
                            checked={form.aceptaTerminos}
                            onChange={actualizarCampo}
                            className="mt-0.5 rounded bg-surface border-white/20 text-primary focus:ring-0 cursor-pointer"
                          />
                          <label htmlFor="aceptaTerminos" className="text-xs text-white/70 leading-tight cursor-pointer">
                            {idioma === 'en' ? 'I accept the ' : 'Acepto los '}
                            <button
                              type="button"
                              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setVista('terminos'); }}
                              className="text-primary underline"
                            >
                              {idioma === 'en' ? 'Terms of Service' : 'Términos de Servicio'}
                            </button>{' '}
                            {idioma === 'en' ? 'and the ' : 'y la '}
                            <button
                              type="button"
                              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setVista('privacidad'); }}
                              className="text-primary underline"
                            >
                              {idioma === 'en' ? 'Privacy Policy' : 'Política de Privacidad'}
                            </button>.
                          </label>
                        </div>

                        {form.rango_edad === 'menor_18' && (
                          <div className="flex items-start gap-2 mb-4 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 select-none">
                            <input
                              type="checkbox"
                              id="aceptaSupervisionParental"
                              name="aceptaSupervisionParental"
                              checked={form.aceptaSupervisionParental}
                              onChange={actualizarCampo}
                              className="mt-0.5 rounded bg-surface border-amber-400/40 text-amber-400 focus:ring-0 cursor-pointer"
                            />
                            <label htmlFor="aceptaSupervisionParental" className="text-xs text-amber-200/90 leading-tight cursor-pointer">
                              {idioma === 'en' ? (
                                <>I declare that I have the consent and supervision of a parent or legal guardian to use this platform (</>
                              ) : (
                                <>Declaro que cuento con consentimiento y supervisión de madre, padre o tutor legal para utilizar la plataforma (</>
                              )}
                              <button
                                type="button"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMostrarPadres(true); }}
                                className="text-amber-400 underline font-medium"
                              >
                                {idioma === 'en' ? 'see info for parents' : 'ver info para padres'}
                              </button>
                              ).
                            </label>
                          </div>
                        )}
                      </>
                    )}

                    {error && (
                      <div className={`text-xs rounded-xl p-3 mb-4 border ${
                        error.toLowerCase().includes('suspendid')
                          ? 'bg-red-500/20 border-red-500/50 text-red-300 font-medium'
                          : 'bg-red-500/10 border-red-500/20 text-red-400'
                      }`}>
                        {error}
                      </div>
                    )}

                    <button type="submit" disabled={cargando} className="w-full bg-primary hover:bg-primary/90 text-white font-medium rounded-lg py-2 transition disabled:opacity-50 mb-4 cursor-pointer">
                      {cargando ? t('auth_procesando') : modo === 'registro' ? t('auth_crear') : t('auth_entrar')}
                    </button>
                  </form>

                  <div className="flex items-center gap-3 mb-4">
                    <div className="h-px bg-white/10 flex-1" />
                    <span className="text-white/40 text-xs">{t('auth_o_continuar')}</span>
                    <div className="h-px bg-white/10 flex-1" />
                  </div>

                  <div className="flex flex-col items-center gap-2">
                    {GOOGLE_CLIENT_ID ? (
                      <>
                        <button
                          type="button"
                          onClick={handleGoogleRedirect}
                          disabled={cargando}
                          className="w-full py-2.5 px-4 rounded-xl bg-white text-black font-semibold flex items-center justify-center gap-2 hover:bg-gray-100 transition disabled:opacity-50 cursor-pointer"
                        >
                          <img src="/google-icon.svg" alt="Google" className="w-5 h-5" />
                          {t('auth_google')}
                        </button>
                        <p className="text-[11px] text-white/40 text-center leading-tight">
                          {idioma === 'en' ? 'By continuing with Google, you accept the ' : 'Al continuar con Google, aceptás los '}
                          <button type="button" onClick={() => setVista('terminos')} className="text-white/60 underline">
                            {idioma === 'en' ? 'Terms' : 'Términos'}
                          </button>{' '}
                          {idioma === 'en' ? 'and ' : 'y la '}
                          <button type="button" onClick={() => setVista('privacidad')} className="text-white/60 underline">
                            {idioma === 'en' ? 'Privacy Policy' : 'Privacidad'}
                          </button>.
                        </p>
                      </>
                    ) : (
                      <p className="text-white/40 text-xs text-center">Falta VITE_GOOGLE_CLIENT_ID en el .env</p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          <Footer
            onAbrirPrivacidad={() => setVista('privacidad')}
            onAbrirTerminos={() => setVista('terminos')}
            onAbrirPadres={() => setMostrarPadres(true)}
          />

          {mostrarPadres && createPortal(
            <ModalPadres onClose={() => setMostrarPadres(false)} />,
            document.body
          )}
        </div>
      </GoogleOAuthProvider>
    );
  }

  const estadoActual = sesion.usuario?.estado || 'conectado';

  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <div className={`${vista === 'chat' ? 'h-screen overflow-hidden' : 'min-h-screen'} bg-gm-gradient flex flex-col`}>
        <header className="bg-card/80 backdrop-blur border-b border-white/10 px-4 py-2.5 sticky top-0 z-30">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <span
                className="text-white font-bold text-base sm:text-lg cursor-pointer shrink-0"
                onClick={() => { setVista('busqueda'); setMenuAbierto(false); }}
              >
                GameMatch
              </span>
              <div className="flex gap-1 sm:gap-2">
                <button
                  onClick={() => { setVista('busqueda'); setMenuAbierto(false); }}
                  className={`text-xs px-2.5 sm:px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    vista === 'busqueda' ? 'bg-primary text-white' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {t('nav_buscar')}
                </button>
                <button
                  onClick={() => { setVista('chat'); setMenuAbierto(false); }}
                  className={`text-xs px-2.5 sm:px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                    vista === 'chat' ? 'bg-primary text-white' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {t('nav_chat')}
                  {totalMensajesNoLeidos > 0 && (
                    <span className="bg-repRojo text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full animate-pulse">
                      {totalMensajesNoLeidos}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Derecha en PC */}
            <div className="hidden md:flex items-center gap-3">
              <div className="flex items-center gap-1.5 bg-surface border border-white/10 px-2.5 py-1.5 rounded-xl text-xs">
                <span className={`w-2.5 h-2.5 rounded-full ${
                  estadoActual === 'conectado' ? 'bg-green-500' :
                  estadoActual === 'ausente' ? 'bg-amber-500' : 'bg-slate-500'
                }`} />
                <select
                  value={estadoActual}
                  onChange={(e) => handleCambiarEstado(e.target.value)}
                  className="bg-transparent text-white text-xs outline-none cursor-pointer"
                >
                  <option value="conectado" className="bg-slate-800 text-white">{t('estado_conectado')}</option>
                  <option value="ausente" className="bg-slate-800 text-white">{t('estado_ausente')}</option>
                  <option value="desconectado" className="bg-slate-800 text-white">{t('estado_desconectado')}</option>
                </select>
              </div>

              <Campanita notificaciones={notificaciones} onAceptar={aceptarInvitacion} onRechazar={rechazarInvitacion} />

              {/* MENÚ DESPLEGABLE DEL USUARIO */}
              <div className="relative" ref={menuPerfilRef}>
                <button
                  onClick={() => setMenuPerfilAbierto((prev) => !prev)}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl transition cursor-pointer border ${
                    menuPerfilAbierto || vista === 'perfil'
                      ? 'bg-primary/20 border-primary/50 text-white'
                      : 'bg-surface/60 border-white/10 hover:bg-white/10 text-white/90'
                  }`}
                >
                  <div className="w-6 h-6 rounded-full bg-surface border border-white/20 flex items-center justify-center text-[10px] font-bold overflow-hidden shrink-0">
                    {sesion.usuario?.foto_perfil ? (
                      <img src={sesion.usuario.foto_perfil} alt="" className="w-full h-full object-cover" />
                    ) : (
                      (sesion.usuario?.username?.[0] || 'U').toUpperCase()
                    )}
                  </div>
                  <span className="text-xs font-medium">{sesion.usuario?.username}</span>
                  {sesion.usuario?.es_premium && <span className="text-amber-400 text-xs" title="GameMatch Premium">⭐</span>}
                  <span className="text-[10px] text-white/50 ml-0.5">▾</span>
                </button>

                {menuPerfilAbierto && (
                  <div className="absolute right-0 mt-2 w-56 bg-card border border-white/10 rounded-2xl shadow-2xl p-2 z-50 flex flex-col gap-1">
                    <button
                      onClick={() => { setVista('perfil'); setMenuPerfilAbierto(false); }}
                      className="w-full text-left text-xs px-3 py-2 rounded-xl hover:bg-white/10 text-white/90 transition flex items-center gap-2 cursor-pointer"
                    >
                      <span>{t('nav_ver_perfil')}</span>
                    </button>

                    {sesion.usuario?.rol === 'admin' && (
                      <button
                        onClick={() => { setVista('admin'); setMenuPerfilAbierto(false); }}
                        className={`w-full text-left text-xs px-3 py-2 rounded-xl transition flex items-center gap-2 font-semibold cursor-pointer ${
                          vista === 'admin'
                            ? 'bg-amber-500 text-black'
                            : 'text-amber-300 hover:bg-amber-500/20'
                        }`}
                      >
                        <span>{t('nav_panel_admin')}</span>
                      </button>
                    )}

                    <button
                      onClick={() => { setMostrarBloqueados(true); setMenuPerfilAbierto(false); }}
                      className="w-full text-left text-xs px-3 py-2 rounded-xl hover:bg-white/10 text-white/90 transition flex items-center gap-2 cursor-pointer"
                    >
                      <span>{t('nav_usuarios_bloqueados')}</span>
                    </button>

                    <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface/60 border border-white/5 mt-0.5">
                      <span className="text-xs text-white/70 flex items-center gap-2">
                        <span>{t('idioma_label')}</span>
                      </span>
                      <select
                        value={idioma}
                        onChange={(e) => setIdioma(e.target.value)}
                        className="bg-transparent text-white text-xs outline-none cursor-pointer font-medium"
                      >
                        <option value="es" className="bg-slate-800 text-white">Español</option>
                        <option value="en" className="bg-slate-800 text-white">English</option>
                      </select>
                    </div>

                    <div className="h-px bg-white/10 my-1" />

                    <button
                      onClick={() => { setMenuPerfilAbierto(false); cerrarSesion(); }}
                      className="w-full text-left text-xs px-3 py-2 rounded-xl hover:bg-repRojo/20 text-red-300 transition flex items-center gap-2 cursor-pointer"
                    >
                      <span>{t('nav_cerrar_sesion')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex md:hidden items-center gap-2 shrink-0">
              <Campanita notificaciones={notificaciones} onAceptar={aceptarInvitacion} onRechazar={rechazarInvitacion} />
              <button
                onClick={() => setMenuAbierto((prev) => !prev)}
                className="p-2 bg-surface hover:bg-white/10 border border-white/10 rounded-lg text-white text-sm leading-none transition cursor-pointer"
                aria-label="Abrir menú"
              >
                {menuAbierto ? '✕' : '☰'}
              </button>
            </div>
          </div>

          {/* Panel desplegable del menú hamburguesa en móvil */}
          {menuAbierto && (
            <div className="md:hidden mt-3 pt-3 border-t border-white/10 flex flex-col gap-2">
              <button
                onClick={() => { setVista('perfil'); setMenuAbierto(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left transition ${
                  vista === 'perfil' ? 'bg-primary/20 border border-primary/50 text-white' : 'bg-surface/60 hover:bg-white/10 text-white/90'
                }`}
              >
                <div className="w-8 h-8 rounded-full bg-surface border border-white/20 flex items-center justify-center text-xs font-bold overflow-hidden shrink-0">
                  {sesion.usuario?.foto_perfil ? (
                    <img src={sesion.usuario.foto_perfil} alt="" className="w-full h-full object-cover" />
                  ) : (
                    (sesion.usuario?.username?.[0] || 'U').toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate flex items-center gap-1">
                    {sesion.usuario?.username}
                    {sesion.usuario?.es_premium && <span className="text-amber-400 text-xs">⭐</span>}
                  </p>
                  <p className="text-[11px] text-white/50">{t('nav_ver_perfil')}</p>
                </div>
              </button>

              <div className="flex items-center justify-between bg-surface/60 border border-white/10 px-3 py-2 rounded-xl">
                <span className="text-xs text-white/70 flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${
                    estadoActual === 'conectado' ? 'bg-green-500' :
                    estadoActual === 'ausente' ? 'bg-amber-500' : 'bg-slate-500'
                  }`} />
                  {t('estado_label')}
                </span>
                <select
                  value={estadoActual}
                  onChange={(e) => handleCambiarEstado(e.target.value)}
                  className="bg-transparent text-white text-xs outline-none cursor-pointer"
                >
                  <option value="conectado" className="bg-slate-800 text-white">{t('estado_conectado')}</option>
                  <option value="ausente" className="bg-slate-800 text-white">{t('estado_ausente')}</option>
                  <option value="desconectado" className="bg-slate-800 text-white">{t('estado_desconectado')}</option>
                </select>
              </div>

              {sesion.usuario?.rol === 'admin' && (
                <button
                  onClick={() => { setVista('admin'); setMenuAbierto(false); }}
                  className={`w-full text-left text-xs px-3 py-2.5 rounded-xl transition flex items-center gap-2 font-semibold ${
                    vista === 'admin'
                      ? 'bg-amber-500 text-black'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30'
                  }`}
                >
                  <span>{t('nav_panel_admin')}</span>
                </button>
              )}

              <button
                onClick={() => { setMostrarBloqueados(true); setMenuAbierto(false); }}
                className="w-full text-left text-xs bg-surface/60 hover:bg-white/10 border border-white/10 text-white/90 px-3 py-2.5 rounded-xl transition flex items-center gap-2"
              >
                <span>{t('nav_usuarios_bloqueados')}</span>
              </button>

              <div className="flex items-center justify-between bg-surface/60 border border-white/10 px-3 py-2 rounded-xl">
                <span className="text-xs text-white/70 flex items-center gap-2">
                  <span>{t('idioma_label')}</span>
                </span>
                <select
                  value={idioma}
                  onChange={(e) => setIdioma(e.target.value)}
                  className="bg-transparent text-white text-xs outline-none cursor-pointer"
                >
                  <option value="es" className="bg-slate-800 text-white">Español</option>
                  <option value="en" className="bg-slate-800 text-white">English</option>
                </select>
              </div>

              <button
                onClick={() => { setMenuAbierto(false); cerrarSesion(); }}
                className="w-full text-left text-xs bg-repRojo/15 hover:bg-repRojo/25 border border-repRojo/30 text-red-300 px-3 py-2.5 rounded-xl transition flex items-center gap-2"
              >
                <span>{t('nav_cerrar_sesion')}</span>
              </button>
            </div>
          )}
        </header>

        <main className={`flex-1 ${vista === 'chat' ? 'min-h-0 flex flex-col overflow-hidden' : ''}`}>
          {vista === 'admin' ? (
            <AdminPanel
              token={sesion.token}
              onVolver={() => setVista('busqueda')}
            />
          ) : vista === 'busqueda' ? (
            <Busqueda
              key={refrescoKey}
              token={sesion.token}
              usuario={sesion.usuario}
              onVerPerfil={handleVerPerfil}
              onVolver={() => setVista('busqueda')}
            />
          ) : vista === 'chat' ? (
            <Chat
              token={sesion.token}
              usuario={sesion.usuario}
              onVolver={() => setVista('busqueda')}
              onIrAVerificacion={() => setVista('perfil')}
              mensajesNoLeidos={mensajesNoLeidos}
              setMensajesNoLeidos={setMensajesNoLeidos}
              setSalaActivaId={setSalaActivaId}
            />
          ) : vista === 'perfil' ? (
            <MiPerfil
              token={sesion.token}
              usuario={sesion.usuario}
              onActualizarUsuario={handleActualizarUsuario}
              onVolver={() => setVista('busqueda')}
            />
          ) : vista === 'privacidad' ? (
            <PoliticaPrivacidad onVolver={() => setVista('busqueda')} />
          ) : vista === 'terminos' ? (
            <TerminosServicio onVolver={() => setVista('busqueda')} />
          ) : null}
        </main>

        {vista !== 'chat' && (
          <Footer
            onAbrirPrivacidad={() => setVista('privacidad')}
            onAbrirTerminos={() => setVista('terminos')}
            onAbrirPadres={() => setMostrarPadres(true)}
          />
        )}

        {mostrarBloqueados && createPortal(
          <ModalBloqueados
            token={sesion.token}
            onClose={() => setMostrarBloqueados(false)}
            onDesbloquear={incrementarRefresco}
          />,
          document.body
        )}

        {perfilVerId && createPortal(
          <ModalPerfilUsuario
            token={sesion.token}
            usuarioId={perfilVerId}
            usuarioActual={sesion.usuario}
            onClose={() => setPerfilVerId(null)}
            onIrAlChat={(sala) => {
              setPerfilVerId(null);
              setVista('chat');
              if (sala?.id) setSalaActivaId(sala.id);
            }}
          />,
          document.body
        )}

        {mostrarPadres && createPortal(
          <ModalPadres onClose={() => setMostrarPadres(false)} />,
          document.body
        )}
      </div>
    </GoogleOAuthProvider>
  );
}

function Campanita({ notificaciones, onAceptar, onRechazar }) {
  const { idioma, t } = useLanguage();
  const [abierto, setAbierto] = useState(false);
  const sinLeer = notificaciones.length;

  return (
    <div className="relative">
      <button
        onClick={() => setAbierto(!abierto)}
        className="relative p-2 bg-surface hover:bg-white/10 rounded-full transition text-base text-white flex items-center justify-center cursor-pointer"
        title={t('notif_titulo')}
      >
        🔔
        {sinLeer > 0 && (
          <span className="absolute -top-1 -right-1 bg-repRojo text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center border-2 border-card">
            {sinLeer}
          </span>
        )}
      </button>

      {abierto && (
        <div className="absolute right-0 mt-2 w-72 bg-card border border-white/10 rounded-2xl shadow-2xl p-3 z-50">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
            <span className="text-white text-xs font-semibold">{t('notif_titulo')}</span>
            <span className="text-white/40 text-[10px]">{sinLeer} {t('notif_pendientes')}</span>
          </div>

          {notificaciones.length === 0 ? (
            <p className="text-white/40 text-xs text-center py-4">{t('notif_sin_pendientes')}</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {notificaciones.map((n) => (
                <div key={n.id || n.sala_id} className="bg-surface border border-white/5 p-2 rounded-xl text-xs text-white">
                  <p className="font-medium text-white text-[11px] mb-0.5">{t('notif_invitacion')}</p>
                  <p className="text-white/70 text-[11px] mb-2">
                    <span className="text-primary font-bold">{n.invitado_por}</span>{' '}
                    {idioma === 'en' ? 'invited you to room' : 'te invitó a la sala'}{' '}
                    <span className="text-white font-semibold">"{n.nombre_sala}"</span>.
                  </p>
                  <div className="flex justify-end gap-1.5">
                    <button
                      onClick={() => onRechazar(n)}
                      className="px-2 py-0.5 bg-white/10 hover:bg-white/20 text-white/80 rounded text-[10px] transition cursor-pointer"
                    >
                      {t('notif_descartar')}
                    </button>
                    <button
                      onClick={() => { onAceptar(n); setAbierto(false); }}
                      className="px-2 py-0.5 bg-primary hover:bg-primary/90 text-white font-medium rounded text-[10px] transition cursor-pointer"
                    >
                      {t('notif_unirme')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}