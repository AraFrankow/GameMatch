import React, { useState } from 'react';
import { authApi } from '../api';
import Modal from './Modal';
import { useLanguage } from '../context/LanguageContext';

export default function ModalReportarUsuario({ token, reportadoId, usernameReportado, onClose }) {
  const { idioma, t } = useLanguage();
  const [motivo, setMotivo] = useState('Comportamiento tóxico');
  const [descripcion, setDescripcion] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [exito, setExito] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!descripcion.trim()) {
      setError(idioma === 'en' ? 'Please enter a detail or reason for the report.' : 'Por favor, ingresá un detalle o motivo del reporte.');
      return;
    }

    setEnviando(true);
    setError('');

    try {
      await authApi.reportar(token, {
        reportado_id: reportadoId,
        motivo,
        descripcion
      });
      setExito(true);
      setTimeout(() => onClose(), 1500);
    } catch (err) {
      setError(err.message || (idioma === 'en' ? 'Error submitting report.' : 'Error al enviar el reporte.'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal 
      isOpen={true} 
      onClose={onClose} 
      titulo={<><span>🚨</span> {t('reportar_titulo')} @{usernameReportado}</>}
    >
      <div className="space-y-4">
        {exito ? (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-4 rounded-xl text-center text-sm font-medium">
            {idioma === 'en' ? 'Report sent successfully. An admin will review the case.' : 'Reporte enviado correctamente. Un administrador revisará el caso.'}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-300 text-xs p-2.5 rounded-xl">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-white/70 mb-1.5">
                {t('reportar_motivo')}
              </label>
              <select
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className="w-full bg-surface border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-primary cursor-pointer"
              >
                <option value="Comportamiento tóxico">{idioma === 'en' ? 'Toxic behavior' : 'Comportamiento tóxico'}</option>
                <option value="Acoso o lenguaje ofensivo">{idioma === 'en' ? 'Harassment or offensive language' : 'Acoso o lenguaje ofensivo'}</option>
                <option value="Perfil falso o suplantación">{idioma === 'en' ? 'Fake profile or impersonation' : 'Perfil falso o suplantación'}</option>
                <option value="Trampa o AFK frecuente">{idioma === 'en' ? 'Cheating or frequent AFK' : 'Trampa o AFK frecuente'}</option>
                <option value="Spam o enlaces maliciosos">{idioma === 'en' ? 'Spam or malicious links' : 'Spam o enlaces maliciosos'}</option>
                <option value="Otro">{idioma === 'en' ? 'Other' : 'Otro'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-white/70 mb-1.5">
                {t('reportar_detalle')}
              </label>
              <textarea
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder={idioma === 'en' ? 'Briefly explain what happened...' : 'Explicá brevemente lo sucedido...'}
                rows={3}
                className="w-full bg-surface border border-white/10 rounded-xl p-3 text-sm text-white placeholder-white/30 focus:outline-none focus:border-primary resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-surface hover:bg-white/10 text-xs font-medium text-white/70 transition cursor-pointer"
              >
                {t('cancelar')}
              </button>
              <button
                type="submit"
                disabled={enviando}
                className="px-4 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-xs font-semibold text-white transition disabled:opacity-50 cursor-pointer"
              >
                {enviando ? (idioma === 'en' ? 'Sending...' : 'Enviando...') : t('reportar_enviar')}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}