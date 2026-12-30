import React from 'react';
import { useLanguage } from '../context/LanguageContext';

export default function Footer({ onAbrirPrivacidad, onAbrirTerminos, onAbrirPadres }) {
  const { idioma } = useLanguage();

  return (
    <footer className="w-full bg-card/60 backdrop-blur border-t border-white/10 pt-8 pb-5 px-6 text-xs text-white/50 mt-auto z-20">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pb-6 border-b border-white/10 text-center sm:text-left">
          {/* Marca */}
          <div className="space-y-2">
            <p className="text-sm font-bold text-white tracking-wide">GameMatch</p>
            <p className="text-white/50 leading-relaxed max-w-xs mx-auto sm:mx-0">
              {idioma === 'en'
                ? 'Find compatible teammates and play in a safe, age-verified environment.'
                : 'Encontrá compañeros compatibles y jugá en un entorno seguro y verificado.'}
            </p>
          </div>

          {/* Legal y Seguridad */}
          <div className="space-y-2">
            <p className="font-semibold text-white/80 uppercase tracking-wider text-[11px]">
              {idioma === 'en' ? 'Legal & Safety' : 'Legal y Seguridad'}
            </p>
            <ul className="space-y-1.5">
              <li>
                <button
                  onClick={onAbrirPrivacidad}
                  className="hover:text-white transition cursor-pointer"
                >
                  {idioma === 'en' ? 'Privacy Policy' : 'Política de Privacidad'}
                </button>
              </li>
              <li>
                <button
                  onClick={onAbrirTerminos}
                  className="hover:text-white transition cursor-pointer"
                >
                  {idioma === 'en' ? 'Terms of Service' : 'Términos de Servicio'}
                </button>
              </li>
              {onAbrirPadres && (
                <li>
                  <button
                    onClick={onAbrirPadres}
                    className="hover:text-amber-400 transition font-medium cursor-pointer"
                  >
                    {idioma === 'en' ? 'Info for Parents' : 'Info para Padres'}
                  </button>
                </li>
              )}
            </ul>
          </div>

          {/* Contacto / Soporte */}
          <div className="space-y-2">
            <p className="font-semibold text-white/80 uppercase tracking-wider text-[11px]">
              {idioma === 'en' ? 'Support' : 'Soporte'}
            </p>
            <ul className="space-y-1.5">
              <li>
                <a
                  href="mailto:soporte@gamematch.app"
                  className="hover:text-white transition"
                >
                  soporte@gamematch.app
                </a>
              </li>
              <li className="text-white/40">
                {idioma === 'en' ? 'Questions, reports or feedback' : 'Consultas, reportes o sugerencias'}
              </li>
            </ul>
          </div>
        </div>

        {/* Copyright */}
        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-white/40">
          <p>
            © {new Date().getFullYear()}{' '}
            <span className="font-semibold text-white/70">GameMatch</span>.{' '}
            {idioma === 'en' ? 'All rights reserved.' : 'Todos los derechos reservados.'}
          </p>
          <p className="text-[11px]">
            {idioma === 'en'
              ? 'Made for gamers 🎮'
              : 'Hecho para gamers 🎮'}
          </p>
        </div>
      </div>
    </footer>
  );
}