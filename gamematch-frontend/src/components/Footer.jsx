import React from 'react';
import { useLanguage } from '../context/LanguageContext';

export default function Footer({ onAbrirPrivacidad, onAbrirTerminos, onAbrirPadres }) {
  const { idioma } = useLanguage();

  return (
    <footer className="w-full bg-card/60 backdrop-blur border-t border-white/10 py-4 px-6 text-xs text-white/50 mt-auto z-20">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="font-semibold text-white/70 tracking-wide">
          GameMatch <span className="text-white/40 font-normal">| Arabela Frankow</span>
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 text-white/60">
          <button onClick={onAbrirPrivacidad} className="hover:text-white transition underline cursor-pointer">
            {idioma === 'en' ? 'Privacy Policy' : 'Política de Privacidad'}
          </button>
          <span>•</span>
          <button onClick={onAbrirTerminos} className="hover:text-white transition underline cursor-pointer">
            {idioma === 'en' ? 'Terms of Service' : 'Términos de Servicio'}
          </button>
          {onAbrirPadres && (
            <>
              <span>•</span>
              <button
                onClick={onAbrirPadres}
                className="hover:text-amber-400 transition underline font-medium cursor-pointer"
              >
                {idioma === 'en' ? '👨‍👩‍👧‍👦 Info for Parents' : '👨‍👩‍👧‍👦 Info para Padres'}
              </button>
            </>
          )}
        </div>

        <p className="text-center sm:text-right text-white/40">
          {idioma === 'en' ? 'Academic project' : 'Proyecto académico'} © {new Date().getFullYear()}
        </p>
      </div>
    </footer>
  );
}