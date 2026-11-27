import { useState, useEffect } from 'react';
import { authApi } from '../api';
import VerificacionCamara from './VerificacionCamara';
import BotonPremium from './BotonPremium';
import TarjetaRiot from './TarjetaRiot';

const RANGOS_EDAD = [
  { value: 'menor_18', label: 'Menor de 18' },
  { value: '18_25', label: '18 a 25' },
  { value: '26_35', label: '26 a 35' },
  { value: '36_mas', label: '36 o más' },
];

const MODOS_JUEGO = [
  { value: 'casual', label: 'Casual' },
  { value: 'competitivo', label: 'Competitivo' },
  { value: 'ambos', label: 'Ambos' },
];

export default function MiPerfil({ token, usuario, onActualizarUsuario, onVolver }) {
  const [perfil, setPerfil] = useState(null);
  const [editando, setEditando] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  // Formularios de edición
  const [form, setForm] = useState({
    username: usuario?.username || '',
    foto_perfil: usuario?.foto_perfil || '',
    rango_edad: usuario?.rango_edad || '18_25',
    modo_juego: usuario?.modo_juego || 'casual',
    biografia: usuario?.biografia || '',
  });

  const [tipoFoto, setTipoFoto] = useState('url');
  const [mostrarCamara, setMostrarCamara] = useState(false);
  const [edadVerificada, setEdadVerificada] = useState(usuario?.edad_estimada || null);

  // Integraciones (Riot / Steam)
  const [datosRiot, setDatosRiot] = useState(null);
  const [datosSteam, setDatosSteam] = useState(null);
  const [juegosLista, setJuegosLista] = useState([]);
  const [mostrarRiotInput, setMostrarRiotInput] = useState(false);
  const [mostrarSteamInput, setMostrarSteamInput] = useState(false);
  const [riotForm, setRiotForm] = useState({ game_name: '', tag_line: '', region: 'las' });
  const [steamIdInput, setSteamIdInput] = useState('');
  const [cargandoIntegracion, setCargandoIntegracion] = useState(false);
  const [errorIntegracion, setErrorIntegracion] = useState('');

  const cargarPerfil = async () => {
    try {
      const res = await authApi.obtenerMiPerfil(token);
      if (res.perfil) {
        setPerfil(res.perfil);
        setDatosRiot(res.perfil.riot || null);
        setDatosSteam(res.perfil.steam || null);
        setJuegosLista(res.perfil.juegos || []);
        setForm({
          username: res.perfil.username || '',
          foto_perfil: res.perfil.foto_perfil || '',
          rango_edad: res.perfil.rango_edad || '18_25',
          modo_juego: res.perfil.modo_juego || 'casual',
          biografia: res.perfil.biografia || '',
        });
      }
    } catch (err) {
      console.error('Error al cargar perfil:', err);
    }
  };

  useEffect(() => {
    cargarPerfil();
  }, [token]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setForm((prev) => ({ ...prev, foto_perfil: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGuardar = async (e) => {
    e.preventDefault();
    setCargando(true);
    setError('');
    setExito('');

    try {
      const res = await authApi.actualizarPerfil(token, form);
      if (res.perfil || res.usuario) {
        const u = res.perfil || res.usuario;
        setExito('Perfil actualizado con éxito');
        setEditando(false);
        if (onActualizarUsuario) onActualizarUsuario(u);
        cargarPerfil();
      }
    } catch (err) {
      setError(err.message || 'Error al guardar los cambios');
    } finally {
      setCargando(false);
    }
  };

  const handleVincularRiot = async (e) => {
    e.preventDefault();
    setCargandoIntegracion(true);
    setErrorIntegracion('');

    try {
      const res = await authApi.vincularRiot(token, riotForm);
      if (res.exito) {
        setMostrarRiotInput(false);
        setRiotForm({ game_name: '', tag_line: '', region: 'las' });
        cargarPerfil();
      }
    } catch (err) {
      setErrorIntegracion(err.message || 'Error al vincular Riot ID');
    } finally {
      setCargandoIntegracion(false);
    }
  };

  const handleVincularSteam = async (e) => {
    e.preventDefault();
    setCargandoIntegracion(true);
    setErrorIntegracion('');

    try {
      const res = await authApi.vincularSteam(token, steamIdInput);
      if (res.exito) {
        setMostrarSteamInput(false);
        setSteamIdInput('');
        cargarPerfil();
      }
    } catch (err) {
      setErrorIntegracion(err.message || 'Error al vincular Steam');
    } finally {
      setCargandoIntegracion(false);
    }
  };

  const handleVincularSteamOficial = () => {
    const usuarioId = usuario?.id || perfil?.id;
    const baseUrl = (import.meta.env.VITE_API_URL || 'https://gamematch-947f.onrender.com').replace(/\/$/, '');
    const apiUrl = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;
    window.location.href = `${apiUrl}/integraciones/steam/auth?usuario_id=${usuarioId}`;
  };

  const handleDesvincular = async (tipo) => {
    if (!window.confirm(`¿Querés desvincular tu cuenta de ${tipo.toUpperCase()}?`)) return;
    try {
      if (tipo === 'riot') await authApi.desvincularRiot(token);
      if (tipo === 'steam') await authApi.desvincularSteam(token);
      cargarPerfil();
    } catch (err) {
      setErrorIntegracion(err.message || 'Error al desvincular');
    }
  };

  const esPremium = Boolean(usuario?.es_premium || perfil?.es_premium);
  const estaVerificado = Boolean(usuario?.verificado || perfil?.verificado);
  const edadMostrar = edadVerificada || usuario?.edad_estimada || perfil?.edad_estimada;
  const esMayorDeEdad = form.rango_edad !== 'menor_18';
  const rangoTexto = RANGOS_EDAD.find((r) => r.value === form.rango_edad)?.label || form.rango_edad;
  const modoJuegoTexto = MODOS_JUEGO.find((m) => m.value === form.modo_juego)?.label || form.modo_juego;

  return (
    <div className="w-full max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
      <button
        onClick={onVolver}
        className="text-white/60 hover:text-white text-xs mb-4 flex items-center gap-1 transition"
      >
        ← Volver
      </button>

      <div className="bg-card border border-white/10 rounded-2xl p-6 shadow-xl space-y-6">
        {/* CABECERA DEL PERFIL */}
        <div className="flex flex-col sm:flex-row items-center gap-5 border-b border-white/10 pb-6">
          <div className="relative group">
            <div
              className={`w-24 h-24 rounded-full bg-surface overflow-hidden flex items-center justify-center text-3xl font-bold text-white shadow-lg border-2 ${
                esPremium ? 'border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.3)]' : 'border-primary/50'
              }`}
            >
              {form.foto_perfil ? (
                <img src={form.foto_perfil} alt={form.username} className="w-full h-full object-cover" />
              ) : (
                (form.username?.[0] || 'U').toUpperCase()
              )}
            </div>
          </div>

          <div className="text-center sm:text-left flex-1">
            <h2 className="text-2xl font-bold text-white flex items-center justify-center sm:justify-start gap-2 flex-wrap">
              <span>{form.username}</span>

              {/* Insignia Verificado */}
              {Boolean(estaVerificado) && (
                <span
                  className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-sm"
                  title="Edad verificada por Amazon AWS Rekognition"
                >
                  ✓ Verificado {edadMostrar ? `(${edadMostrar} años)` : ''}
                </span>
              )}

              {/* Insignia Premium */}
              {Boolean(esPremium) && (
                <span
                  className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-sm"
                  title="Usuario Premium"
                >
                  ⭐ Suscripto
                </span>
              )}
            </h2>

            <p className="text-white/50 text-xs mt-1">{usuario?.email}</p>
            
            <div className="flex gap-2 flex-wrap justify-center sm:justify-start mt-2">
              <span className="bg-primary/20 text-primary border border-primary/30 text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                {rangoTexto}
              </span>
              <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                {modoJuegoTexto}
              </span>
            </div>
          </div>

          {!editando && (
            <button
              onClick={() => {
                setEditando(true);
                setExito('');
                setError('');
              }}
              className="bg-primary hover:bg-primary/90 text-white text-xs font-semibold px-4 py-2 rounded-xl transition shadow-md shrink-0 cursor-pointer"
            >
              Editar perfil
            </button>
          )}
        </div>

        {/* ESTADO DE LA CUENTA (PREMIUM / GRATUITO) */}
        <div className="bg-surface/50 border border-white/5 rounded-2xl p-4 shadow-lg">
          <h3 className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-3">
            Estado de la cuenta
          </h3>

          {esPremium ? (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <span className="text-3xl shrink-0 mt-0.5">⭐</span>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <p className="text-amber-300 font-bold text-base whitespace-nowrap">
                        GameMatch Premium Activo
                      </p>

                      <span
                        className={`text-[11px] border px-2.5 py-0.5 rounded-full font-semibold whitespace-nowrap ${
                          usuario?.cancel_at_period_end
                            ? 'bg-red-500/20 text-red-300 border-red-500/40'
                            : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        }`}
                      >
                        {usuario?.cancel_at_period_end ? 'Cancelado (Período Pagado)' : 'Suscripto'}
                      </span>
                    </div>

                    <p className="text-white/70 text-xs leading-relaxed max-w-xl">
                      {usuario?.cancel_at_period_end
                        ? 'Tu suscripción no se renovará. Conservás todos los beneficios hasta finalizar el ciclo.'
                        : 'Plan Mensual · Renovación automática cada 30 días'}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 self-start md:self-center w-full md:w-auto">
                  {!usuario?.cancel_at_period_end ? (
                    <button
                      onClick={async () => {
                        if (window.confirm('¿Seguro que querés desactivar la renovación automática de tu suscripción?')) {
                          try {
                            const res = await authApi.cancelarSuscripcion(token);
                            if (res.exito) {
                              alert(res.mensaje || 'Renovación automática desactivada.');
                              if (onActualizarUsuario && res.usuario) {
                                onActualizarUsuario(res.usuario);
                              }
                              cargarPerfil();
                            }
                          } catch (err) {
                            alert(err.message || 'Error al cancelar la suscripción.');
                          }
                        }
                      }}
                      className="w-full md:w-auto text-xs bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 px-4 py-2 rounded-xl transition font-medium whitespace-nowrap text-center cursor-pointer"
                    >
                      Cancelar renovación
                    </button>
                  ) : (
                    <div className="text-xs text-red-300 bg-red-500/15 border border-red-500/30 px-4 py-2 rounded-xl font-medium whitespace-nowrap text-center">
                      Vence al finalizar los 30 días
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3.5 border-t border-amber-500/20 flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8 text-xs text-white/80">
                <div className="flex items-center gap-2">
                  <span className="text-amber-400 font-bold">✓</span> Filtros avanzados en búsquedas
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-amber-400 font-bold">✓</span> Borde dorado y badge exclusivo
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-surface border border-white/5 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <p className="text-white font-medium text-sm">Plan Gratuito</p>
                <p className="text-white/50 text-xs mt-0.5">
                  Aumentá tus oportunidades de encontrar squad filtrando por reputación y rol.
                </p>
              </div>
              <div className="shrink-0 w-full sm:w-auto">
                <BotonPremium token={token} esPremium={false} />
              </div>
            </div>
          )}
        </div>

        {error && <p className="bg-repRojo/10 text-repRojo text-xs p-3 rounded-xl">{error}</p>}
        {exito && (
          <p className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs p-3 rounded-xl font-medium">
            {exito}
          </p>
        )}

        {!editando ? (
          <div className="space-y-6">
            <div>
              <h3 className="text-xs uppercase text-white/40 font-semibold mb-1">Sobre mí</h3>
              <p className="text-white/80 text-sm bg-surface/50 p-3 rounded-xl border border-white/5 min-h-[60px]">
                {form.biografia || 'Sin descripción por el momento.'}
              </p>
            </div>

            <div>
              <h3 className="text-xs uppercase text-white/40 font-semibold mb-2">Verificación de Identidad</h3>

              {estaVerificado ? (
                <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-sm">
                    ✓
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-emerald-400 flex items-center gap-2">
                      Tu edad está verificada
                      {edadMostrar && (
                        <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/30">
                          {edadMostrar} años
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-white/50">
                      Identidad confirmada mediante la API de visión artificial de Amazon AWS Rekognition.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-surface/50 border border-white/5 p-4 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-white">Verificar Edad con Webcam</p>
                      <p className="text-[11px] text-white/40">
                        Tomate una selfie rápida para validar tu edad y obtener tu insignia de verificación.
                      </p>
                    </div>
                    <button
                      onClick={() => setMostrarCamara(!mostrarCamara)}
                      className="text-xs bg-primary hover:bg-primary/90 text-white px-3 py-1.5 rounded-lg transition font-medium cursor-pointer"
                    >
                      {mostrarCamara ? 'Ocultar' : 'Verificar ahora'}
                    </button>
                  </div>

                  {mostrarCamara && (
                    <div className="pt-3 border-t border-white/5">
                      <VerificacionCamara
                        token={token}
                        onSuccess={(data) => {
                          const edadCalculada = data?.edad_estimada || data?.edadEstimada;
                          const nuevoRango = data?.rango_edad || data?.rangoEdad;

                          if (edadCalculada) setEdadVerificada(edadCalculada);
                          if (nuevoRango) {
                            setForm((prev) => ({ ...prev, rango_edad: nuevoRango }));
                          }

                          const mensajeTexto =
                            data?.message ||
                            data?.mensaje ||
                            `Rostro verificado correctamente con AWS${
                              edadCalculada ? ` (${edadCalculada} años)` : ''
                            }.`;

                          setExito(mensajeTexto);
                          setMostrarCamara(false);

                          if (onActualizarUsuario) {
                            onActualizarUsuario({
                              verificado: true,
                              edad_estimada: edadCalculada,
                              rango_edad: nuevoRango || usuario?.rango_edad,
                            });
                          }
                          cargarPerfil();
                        }}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs uppercase text-white/40 font-semibold mb-2">Cuentas Vinculadas</h3>

              {errorIntegracion && (
                <p className="bg-repRojo/10 text-repRojo text-xs p-2.5 rounded-xl mb-3">
                  {errorIntegracion}
                </p>
              )}

              <div className="space-y-3">
                {/* Riot Games */}
                <div className="bg-surface/50 border border-white/5 p-4 rounded-xl flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-red-500/20 text-red-400 flex items-center justify-center font-bold text-xs">
                        Riot
                      </div>
                      <div>
                        <p className="text-xs font-medium text-white">Riot Games</p>
                        <p className="text-[11px] text-white/40">
                          {datosRiot
                            ? `${datosRiot.riot_username} (${datosRiot.region?.toUpperCase()})`
                            : 'No vinculada'}
                        </p>
                      </div>
                    </div>

                    {!datosRiot ? (
                      <button
                        onClick={() => setMostrarRiotInput(!mostrarRiotInput)}
                        className="text-xs bg-primary hover:bg-primary/90 text-white px-3 py-1.5 rounded-lg transition cursor-pointer"
                      >
                        {mostrarRiotInput ? 'Cancelar' : 'Vincular'}
                      </button>
                    ) : (
                      <button
                        onClick={() => handleDesvincular('riot')}
                        className="text-xs bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 px-3 py-1 rounded-lg transition cursor-pointer"
                      >
                        Desvincular
                      </button>
                    )}
                  </div>

                  {mostrarRiotInput && !datosRiot && (
                    <form onSubmit={handleVincularRiot} className="pt-2 border-t border-white/5 space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Nombre (ej: Faker)"
                          value={riotForm.game_name}
                          onChange={(e) => setRiotForm({ ...riotForm, game_name: e.target.value })}
                          className="flex-1 bg-surface border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-primary"
                          required
                        />
                        <input
                          type="text"
                          placeholder="#Tag (ej: KR1)"
                          value={riotForm.tag_line}
                          onChange={(e) => setRiotForm({ ...riotForm, tag_line: e.target.value })}
                          className="w-24 bg-surface border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-primary"
                          required
                        />
                        <select
                          value={riotForm.region}
                          onChange={(e) => setRiotForm({ ...riotForm, region: e.target.value })}
                          className="bg-surface border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white outline-none focus:border-primary"
                        >
                          <option value="las">LAS</option>
                          <option value="lan">LAN</option>
                          <option value="br1">BR</option>
                          <option value="na1">NA</option>
                          <option value="euw1">EUW</option>
                          <option value="kr">KR</option>
                        </select>
                      </div>
                      <button
                        type="submit"
                        disabled={cargandoIntegracion}
                        className="w-full bg-primary hover:bg-primary/90 text-white text-xs py-1.5 rounded-lg font-medium transition disabled:opacity-50 cursor-pointer"
                      >
                        {cargandoIntegracion ? 'Verificando...' : 'Guardar Riot ID'}
                      </button>
                    </form>
                  )}

                  {datosRiot && (
                    <TarjetaRiot
                      riot={perfil?.riot || datosRiot}
                      token={token}
                      esMiPerfil={true}
                      esUsuarioPremium={esPremium}
                      onActualizar={cargarPerfil}
                    />
                  )}
                </div>

                {/* Steam */}
                <div className="bg-surface/50 border border-white/5 p-4 rounded-xl flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-xs">
                        Steam
                      </div>
                      <div>
                        <p className="text-xs font-medium text-white">Steam</p>
                        <p className="text-[11px] text-white/40">
                          {datosSteam ? `ID: ${datosSteam.steam_id}` : 'No vinculada'}
                        </p>
                      </div>
                    </div>

                    {!datosSteam ? (
                      <button
                        onClick={() => setMostrarSteamInput(!mostrarSteamInput)}
                        className="text-xs bg-surface hover:bg-white/10 text-white border border-white/10 px-3 py-1.5 rounded-lg transition cursor-pointer"
                      >
                        {mostrarSteamInput ? 'Cancelar' : 'Vincular'}
                      </button>
                    ) : (
                      <button
                        onClick={() => handleDesvincular('steam')}
                        className="text-xs bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 px-3 py-1 rounded-lg transition cursor-pointer"
                      >
                        Desvincular
                      </button>
                    )}
                  </div>

                  {mostrarSteamInput && !datosSteam && (
                    <div className="pt-3 border-t border-white/5 space-y-3">
                      <button
                        type="button"
                        onClick={handleVincularSteamOficial}
                        className="w-full bg-[#171a21] hover:bg-[#2a475e] text-white border border-[#66c0f4]/40 text-xs py-2.5 px-4 rounded-xl font-bold transition flex items-center justify-center gap-2.5 shadow-md group cursor-pointer"
                      >
                        <svg 
                          className="w-4 h-4 fill-current text-[#66c0f4] shrink-0" 
                          viewBox="0 0 24 24"
                        >
                          <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.029 4.524 4.524s-2.03 4.525-4.524 4.525c-.103 0-.204-.007-.306-.013l-4.032 2.915c.002.051.007.102.007.154 0 1.841-1.493 3.334-3.334 3.334-1.503 0-2.771-.997-3.187-2.361L.387 15.11C1.821 20.285 6.462 24 11.979 24c6.627 0 12-5.373 12-12s-5.373-12-12-12zM8.366 17.15c0 .002 0 .004 0 .006a1.53 1.53 0 0 1-1.529 1.529 1.53 1.53 0 0 1 1.529-1.529c.321 0 .618.101.865.271l-1.391.575a.384.384 0 0 0-.218.498c.077.185.286.273.471.196l2.12-.876a1.517 1.517 0 0 1 .182.859zm8.558-8.24a1.81 1.81 0 1 0 0 3.619 1.81 1.81 0 0 0 0-3.619z"/>
                        </svg>
                        <span>Iniciar sesión con Steam (Oficial)</span>
                      </button>

                      <div className="relative flex py-1 items-center">
                        <div className="flex-grow border-t border-white/10"></div>
                        <span className="flex-shrink mx-2 text-[10px] text-white/40 uppercase font-semibold">o ingresar ID manualmente</span>
                        <div className="flex-grow border-t border-white/10"></div>
                      </div>

                      <form onSubmit={handleVincularSteam} className="space-y-2">
                        <input
                          type="text"
                          placeholder="SteamID64 (ej: 76561198860923712)"
                          value={steamIdInput}
                          onChange={(e) => setSteamIdInput(e.target.value)}
                          className="w-full bg-surface border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-primary"
                          required
                        />
                        <button
                          type="submit"
                          disabled={cargandoIntegracion}
                          className="w-full bg-primary hover:bg-primary/90 text-white text-xs py-1.5 rounded-lg font-medium transition disabled:opacity-50 cursor-pointer"
                        >
                          {cargandoIntegracion ? 'Importando juegos...' : 'Vincular por ID'}
                        </button>
                      </form>
                    </div>
                  )}

                  {datosSteam && (
                    <div className="pt-2 border-t border-white/5 space-y-1.5">
                      <p className="text-[11px] font-semibold text-white/50">
                        Juegos vinculados en tu catálogo ({juegosLista?.length || 0}):
                      </p>

                      {juegosLista && juegosLista.length > 0 ? (
                        <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                          {juegosLista.map((juego, index) => {
                            const horas =
                              juego.horas_steam ??
                              (juego.playtime_forever ? Math.round(juego.playtime_forever / 60) : 0);

                            return (
                              <div
                                key={juego.id || juego.appid || index}
                                className="bg-black/40 border border-white/10 hover:border-white/20 text-white/90 text-xs px-2.5 py-1.5 rounded-lg flex items-center gap-2 transition-all group"
                              >
                                {juego.imagen_url ? (
                                  <img
                                    src={juego.imagen_url}
                                    alt={juego.nombre || juego.name}
                                    className="w-5 h-5 rounded object-cover bg-white/5"
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                    }}
                                  />
                                ) : (
                                  <span className="text-xs">🎮</span>
                                )}

                                <span className="font-medium">{juego.nombre || juego.name}</span>

                                {horas > 0 && (
                                  <span className="text-primary font-bold text-[11px] bg-primary/10 px-1.5 py-0.5 rounded">
                                    {horas} hs
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-[11px] text-amber-400/90 bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
                          No se detectaron juegos. Asegurate de que los <b>"Detalles de los juegos"</b> estén
                          en <b>Público</b> en la privacidad de tu perfil de Steam.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleGuardar} className="space-y-4">
            <div>
              <label className="block text-xs text-white/60 mb-1 font-medium">Nombre de usuario</label>
              <input
                type="text"
                name="username"
                value={form.username}
                onChange={handleChange}
                required
                className="w-full bg-surface border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-primary transition"
              />
            </div>

            <div>
              <label className="block text-xs text-white/60 mb-2 font-medium">Foto de perfil</label>
              <div className="flex gap-2 mb-3">
                <button
                  type="button"
                  onClick={() => setTipoFoto('url')}
                  className={`text-xs px-3 py-1 rounded-lg transition cursor-pointer ${
                    tipoFoto === 'url'
                      ? 'bg-primary text-white font-semibold'
                      : 'bg-surface text-white/50 hover:text-white'
                  }`}
                >
                  Pegar URL
                </button>
                <button
                  type="button"
                  onClick={() => setTipoFoto('archivo')}
                  className={`text-xs px-3 py-1 rounded-lg transition cursor-pointer ${
                    tipoFoto === 'archivo'
                      ? 'bg-primary text-white font-semibold'
                      : 'bg-surface text-white/50 hover:text-white'
                  }`}
                >
                  Subir foto desde el PC
                </button>
              </div>

              {tipoFoto === 'url' ? (
                <input
                  type="url"
                  name="foto_perfil"
                  placeholder="https://ejemplo.com/mi-avatar.jpg"
                  value={form.foto_perfil}
                  onChange={handleChange}
                  className="w-full bg-surface border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-primary transition"
                />
              ) : (
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="w-full bg-surface border border-white/10 rounded-xl px-3 py-2 text-xs text-white file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-white hover:file:bg-primary/80 transition cursor-pointer"
                />
              )}
            </div>

            <div>
              <label className="block text-xs text-white/60 mb-1 font-medium">Rango de edad</label>
              <select
                name="rango_edad"
                value={form.rango_edad}
                onChange={handleChange}
                className="w-full bg-surface border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-primary transition cursor-pointer"
              >
                {RANGOS_EDAD.map((r) => {
                  const opcionBloqueada = esMayorDeEdad && r.value === 'menor_18';
                  return (
                    <option key={r.value} value={r.value} disabled={opcionBloqueada}>
                      {r.label} {opcionBloqueada ? '(No permitido)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs text-white/60 mb-1 font-medium">Modo de juego</label>
              <select
                name="modo_juego"
                value={form.modo_juego}
                onChange={handleChange}
                className="w-full bg-surface border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-primary transition cursor-pointer"
              >
                {MODOS_JUEGO.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-white/60 mb-1 font-medium">Biografía / Presentación</label>
              <textarea
                name="biografia"
                rows="3"
                value={form.biografia}
                onChange={handleChange}
                placeholder="¡Contanos qué juegos te gustan o cuándo jugas!"
                className="w-full bg-surface border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-primary transition resize-none"
              />
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => setEditando(false)}
                className="bg-surface hover:bg-white/10 text-white/70 text-xs px-4 py-2 rounded-xl transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={cargando}
                className="bg-primary hover:bg-primary/90 text-white text-xs font-semibold px-5 py-2 rounded-xl transition disabled:opacity-50 cursor-pointer"
              >
                {cargando ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}