import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CompanyOnboardingProfile,
  EVIDENCE_CATALOG,
  EvidenceDocument,
  EvidenceType,
  FIELD_LIMITS,
} from '../types/dgii';

interface EvidenceVaultProps {
  profile: CompanyOnboardingProfile;
  evidences: EvidenceDocument[];
  onAddOrReplaceEvidence: (
    evidence: EvidenceDocument,
    base64ForAi?: string,
  ) => Promise<void>;
  onAnalyzeEvidence: (
    evidenceId: string,
    base64Data: string,
  ) => Promise<void>;
  onDeleteEvidence: (evidenceId: string) => Promise<void>;
  onOpenLetterModal: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsBase64(file: File): Promise<{ base64: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      resolve({ base64, dataUrl: result });
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

export function EvidenceVault({
  profile,
  evidences,
  onAddOrReplaceEvidence,
  onAnalyzeEvidence,
  onDeleteEvidence,
  onOpenLetterModal,
}: EvidenceVaultProps) {
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [base64Cache, setBase64Cache] = useState<Record<string, string>>({});

  const handleFileSelected = async (
    tipo: EvidenceType,
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setUploadError(null);
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ];
    if (!allowedTypes.includes(file.type)) {
      setUploadError(
        'Formato no admitido. Usa imágenes JPG, PNG, WEBP o documentos PDF.',
      );
      return;
    }

    if (file.size > FIELD_LIMITS.MAX_FILE_BYTES) {
      setUploadError('El archivo supera el límite máximo permitido de 15 MB.');
      return;
    }

    try {
      const { base64, dataUrl } = await readFileAsBase64(file);
      const id = `ev_${tipo}_${Date.now()}`;
      const newDoc: EvidenceDocument = {
        id,
        tipo,
        fileName: file.name,
        mimeType: file.type,
        fileSizeBytes: file.size,
        estadoValidacion: 'cargado',
        resumenIa:
          'Documento cargado. Presiona "Validar con IA" para verificar legibilidad y extraer datos.',
        datosExtraidos: '',
        previewUrl: file.type.startsWith('image/') ? dataUrl : undefined,
        createdAtIso: new Date().toISOString(),
      };

      setBase64Cache((prev) => ({ ...prev, [id]: base64 }));
      await onAddOrReplaceEvidence(newDoc, base64);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Error al procesar el archivo.',
      );
    }
  };

  const triggerAiAnalysis = async (docItem: EvidenceDocument) => {
    const cached = base64Cache[docItem.id];
    if (!cached) {
      setUploadError(
        'Vuelve a seleccionar el archivo para enviarlo al análisis visual de la IA.',
      );
      return;
    }
    setUploadError(null);
    setAnalyzingId(docItem.id);
    try {
      await onAnalyzeEvidence(docItem.id, cached);
    } finally {
      setAnalyzingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Expediente de Evidencias Documentales DGII
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Carga la cédula del representante (ambos lados) y el Registro Mercantil vigente. La IA gratuita verifica legibilidad y coincidencias.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenLetterModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FileText className="w-4 h-4" aria-hidden="true" />
          <span>Ver Carta de Nombramiento 100/100</span>
        </button>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{uploadError}</span>
        </div>
      )}

      <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white">
        {EVIDENCE_CATALOG.map((slot) => {
          const uploaded = evidences.find((ev) => ev.tipo === slot.tipo);
          const inputId = `upload-${slot.tipo}`;
          const isAnalyzing = uploaded && analyzingId === uploaded.id;

          return (
            <div
              key={slot.tipo}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <h3 className="font-semibold text-slate-900">{slot.label}</h3>
                  <span className="text-xs text-slate-500">
                    · {slot.required ? 'Requisito obligatorio' : 'Opcional recomendado'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {slot.description}
                </p>

                {uploaded && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-start gap-3">
                    {uploaded.previewUrl ? (
                      <img
                        src={uploaded.previewUrl}
                        alt={`Vista previa de ${slot.label}`}
                        referrerPolicy="no-referrer"
                        className="w-20 h-14 object-cover rounded border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-14 rounded border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-slate-500" aria-hidden="true" />
                      </div>
                    )}

                    <div className="min-w-0 space-y-1 flex-1">
                      <p className="text-xs font-medium text-slate-900 truncate">
                        {uploaded.fileName}{' '}
                        <span className="font-mono text-slate-500 tabular-nums">
                          ({formatBytes(uploaded.fileSizeBytes)})
                        </span>
                      </p>

                      <div className="flex items-center gap-1.5 text-xs">
                        {uploaded.estadoValidacion === 'verificado_ia' ? (
                          <span className="inline-flex items-center gap-1 font-medium text-teal-800">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Verificado por IA
                          </span>
                        ) : uploaded.estadoValidacion === 'observacion' ? (
                          <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                            <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            Con observación IA
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                            <CheckCircle2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                            Cargado en expediente
                          </span>
                        )}
                      </div>

                      {uploaded.resumenIa && (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {uploaded.resumenIa}
                        </p>
                      )}
                      {uploaded.datosExtraidos && (
                        <p className="text-xs font-mono text-slate-700 bg-slate-50 px-2.5 py-1 rounded border border-slate-200 inline-block">
                          Datos detectados: {uploaded.datosExtraidos}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label
                  htmlFor={inputId}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{uploaded ? 'Reemplazar archivo' : 'Subir evidencia'}</span>
                </label>
                <input
                  id={inputId}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => handleFileSelected(slot.tipo, e)}
                  className="sr-only"
                />

                {uploaded && base64Cache[uploaded.id] && (
                  <button
                    type="button"
                    disabled={Boolean(analyzingId)}
                    onClick={() => triggerAiAnalysis(uploaded)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {isAnalyzing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{isAnalyzing ? 'Analizando...' : 'Validar con IA'}</span>
                  </button>
                )}

                {uploaded && (
                  <button
                    type="button"
                    onClick={() => onDeleteEvidence(uploaded.id)}
                    aria-label={`Eliminar evidencia ${slot.label}`}
                    className="p-2 text-slate-500 hover:text-red-700 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-600">
        <div>
          <p className="font-semibold text-slate-900">
            Representante vinculado al expediente
          </p>
          <p className="mt-1">
            {profile.repNombre || 'Sin nombre definido'} · Cédula:{' '}
            <span className="font-mono tabular-nums">
              {profile.repCedula || 'Pendiente'}
            </span>{' '}
            · Facultad:{' '}
            <strong>
              {profile.repFacultadFull ? 'Full 100/100' : 'Pendiente'}
            </strong>
          </p>
        </div>
        <span className="font-mono text-slate-500 tabular-nums shrink-0">
          {evidences.length} / {EVIDENCE_CATALOG.length} evidencias cargadas
        </span>
      </div>
    </div>
  );
}
