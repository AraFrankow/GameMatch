import { useLanguage } from '../context/LanguageContext';

export function InsigniasUsuario({ usuario }) {
  const { idioma, t } = useLanguage();
  const esMenor = usuario.rango_edad === 'menor_18';
  const labelEdad = esMenor ? t('menor') : t('adulto');

  return (
    <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
      <span
        className={`text-[10px] px-2 py-0.5 rounded-md font-medium border ${
          esMenor
            ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
        }`}
      >
        {labelEdad}
      </span>

      {Boolean(usuario.verificado) && (
        <span
          className="text-[10px] px-2 py-0.5 rounded-md font-medium bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 flex items-center gap-1"
          title={idioma === 'en' ? 'Verified account' : 'Cuenta verificada'}
        >
          ✓ {t('verificado')}
        </span>
      )}

      {Boolean(usuario.es_premium) && (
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