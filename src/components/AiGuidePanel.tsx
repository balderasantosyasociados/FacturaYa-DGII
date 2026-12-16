import { useState } from 'react';
import { Bot, Send, Loader2, Sparkles } from 'lucide-react';
import { AiChatMessage, CompanyOnboardingProfile, ReadinessSummary } from '../types/dgii';

interface AiGuidePanelProps {
  currentStep: number;
  profile: CompanyOnboardingProfile;
  readiness: ReadinessSummary;
  messages: AiChatMessage[];
  onSendMessage: (text: string) => Promise<void>;
  isLoading: boolean;
  errorMsg: string | null;
}

const STEP_SUGGESTIONS: Record<number, string[]> = {
  1: [
    '¿Dónde verifico mi RNC y régimen en la OFV?',
    '¿Qué diferencia hay entre Régimen Ordinario y RST?',
    '¿Puedo afiliarme como Persona Física con mi cédula?',
  ],
  2: [
    '¿Qué facultades incluye el Representante Full 100/100?',
    '¿Qué debe contener el Acta de Nombramiento?',
    '¿El representante puede firmar y emitir e-CF en OFV?',
  ],
  3: [
    '¿Qué pasa si mi Registro Mercantil está próximo a vencer?',
    '¿Cómo deben verse las fotos de la cédula?',
    '¿Qué documentos revisa la DGII para aprobar?',
  ],
  4: [
    '¿Cómo solicito el certificado de Firma Digital en RD?',
    'Revísame qué me falta para estar 100/100 listo',
    '¿Cómo activo el Facturador Gratuito en la Oficina Virtual?',
  ],
  5: [
    '¿Cuándo uso e-CF E31 Crédito Fiscal vs E32 Consumo?',
    '¿Cómo calculo el ITBIS 18% y los ítems exentos?',
    'Explícame qué es el Código de Seguridad y el TrackID',
  ],
};

export function AiGuidePanel({
  currentStep,
  readiness,
  messages,
  onSendMessage,
  isLoading,
  errorMsg,
}: AiGuidePanelProps) {
  const [draft, setDraft] = useState('');
  const [emblemFailed, setEmblemFailed] = useState(false);

  const suggestions = STEP_SUGGESTIONS[currentStep] || STEP_SUGGESTIONS[1];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isLoading) return;
    setDraft('');
    await onSendMessage(trimmed);
  };

  return (
    <aside
      aria-label="Asistente IA gratuito DGII"
      className="bg-white border border-slate-200 rounded-xl flex flex-col h-[520px] lg:h-[calc(100vh-9.5rem)] lg:max-h-[680px] lg:sticky lg:top-20"
    >
      <div className="p-4 border-b border-slate-200 flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-900 shrink-0 flex items-center justify-center">
          {!emblemFailed ? (
            <img
              src="/src/assets/images/emblem_asistente_fiscal_1797379506005.jpg"
              alt="Emblema del Asistente Fiscal IA DGII"
              referrerPolicy="no-referrer"
              onError={() => setEmblemFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <Bot className="w-5 h-5 text-teal-300" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 truncate">
            Guía IA Gratuita DGII
          </h2>
          <p className="text-xs text-slate-500 truncate">
            Paso {currentStep} de 5 · Avance {readiness.percentage}%
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/60">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-800'
              }`}
            >
              {msg.content}
            </div>
            <span className="mt-1 text-[11px] text-slate-400 px-1">
              {msg.role === 'user' ? 'Tú' : 'Asistente DGII'} · {msg.timestamp}
            </span>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 w-fit">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700" aria-hidden="true" />
            <span>Analizando normativa DGII...</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
          >
            {errorMsg}
          </div>
        )}
      </div>

      <div className="p-3 border-t border-slate-200 bg-white rounded-b-xl space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isLoading}
              onClick={() => onSendMessage(q)}
              className="text-left text-[11px] leading-snug px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <label htmlFor="ai-guide-input" className="sr-only">
            Pregunta al asistente IA sobre facturación DGII
          </label>
          <input
            id="ai-guide-input"
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Pregunta sobre RNC, poder o e-CF..."
            disabled={isLoading}
            className="flex-1 min-w-0 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
          />
          <button
            type="submit"
            disabled={isLoading || !draft.trim()}
            aria-label="Enviar consulta a la IA"
            className="p-2.5 rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
          >
            {isLoading ? (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </form>
      </div>
    </aside>
  );
}
