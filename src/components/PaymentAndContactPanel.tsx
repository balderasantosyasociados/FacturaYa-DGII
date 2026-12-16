import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  CompanyOnboardingProfile,
  DEVELOPER_CONTACT,
  FIELD_LIMITS,
  PaymentMethod,
  SERVICE_FEE_DOP,
  ServiceActivationRequest,
} from '../types/dgii';
import {
  formatCurrencyDop,
  formatRncDisplay,
  getApprovalTierLabel,
  validateRncOrCedula,
} from '../utils/dgii';

interface PaymentAndContactPanelProps {
  profile: CompanyOnboardingProfile;
  userEmail?: string | null;
  userUid?: string | null;
  serviceRequest: ServiceActivationRequest | null;
  onSubmitPaymentRequest: (
    request: ServiceActivationRequest,
  ) => Promise<void>;
  onOpenAuthModal: () => void;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el comprobante.'));
    reader.readAsDataURL(file);
  });
}

export function PaymentAndContactPanel({
  profile,
  userEmail,
  userUid,
  serviceRequest,
  onSubmitPaymentRequest,
  onOpenAuthModal,
}: PaymentAndContactPanelProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    serviceRequest?.paymentMethod ?? 'Transferencia Bancaria',
  );
  const [paymentReference, setPaymentReference] = useState(
    serviceRequest?.paymentReference ?? '',
  );
  const [clientEmail, setClientEmail] = useState(
    serviceRequest?.clientEmail ||
      userEmail ||
      profile.correoNotificaciones ||
      '',
  );
  const [receiptName, setReceiptName] = useState(
    serviceRequest?.paymentReceiptName ?? '',
  );
  const [receiptSummary, setReceiptSummary] = useState(
    serviceRequest?.paymentReceiptSummary ?? '',
  );
  const [analyzingReceipt, setAnalyzingReceipt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const handleReceiptUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setError(null);
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const allowed = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ];
    if (!allowed.includes(file.type)) {
      setError('Usa una imagen JPG, PNG, WEBP o PDF para el soporte de pago.');
      return;
    }
    if (file.size > FIELD_LIMITS.MAX_FILE_BYTES) {
      setError('El comprobante supera el tamaño máximo de 15 MB.');
      return;
    }

    setReceiptName(file.name);
    setAnalyzingReceipt(true);
    try {
      const base64 = await readFileAsBase64(file);
      const res = await fetch('/api/ai/analyze-evidence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'soporte_pago',
          fileName: file.name,
          mimeType: file.type,
          base64Data: base64,
          expectedName: DEVELOPER_CONTACT.name,
          expectedRncOrCedula: '15000',
        }),
      });
      const data = await res.json();
      if (res.ok && data.resumenIa) {
        setReceiptSummary(
          `${data.resumenIa}${data.datosExtraidos ? ` (${data.datosExtraidos})` : ''}`.slice(0, 580),
        );
      } else {
        setReceiptSummary('Comprobante adjuntado para revisión del desarrollador.');
      }
    } catch {
      setReceiptSummary('Comprobante adjuntado para revisión manual.');
    } finally {
      setAnalyzingReceipt(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessNotice(null);

    const rncCheck = validateRncOrCedula(profile.rnc);
    if (!rncCheck.valid || profile.razonSocial.trim().length < 2) {
      setError(
        'Completa primero tu RNC válido y Razón Social en el Paso 1 antes de registrar el soporte de pago.',
      );
      return;
    }

    if (!clientEmail.trim() || !clientEmail.includes('@')) {
      setError('Ingresa un correo electrónico válido para tu registro y seguimiento.');
      return;
    }

    if (
      paymentMethod !== 'Solicitud Cortesía / Colaborador' &&
      !receiptName &&
      paymentReference.trim().length < 3
    ) {
      setError(
        'Adjunta el soporte de pago (imagen/PDF) o ingresa el número de referencia de transferencia por RD$15,000.',
      );
      return;
    }

    const reqPayload: ServiceActivationRequest = {
      id: userUid || serviceRequest?.id || `req_${Date.now()}`,
      ownerId: userUid || 'local',
      clientEmail: clientEmail.trim(),
      rnc: rncCheck.clean,
      razonSocial: profile.razonSocial.trim(),
      repNombre: profile.repNombre.trim(),
      repTelefono: profile.repTelefono.trim() || profile.telefonoEmpresa.trim(),
      planAmountDop: SERVICE_FEE_DOP,
      paymentMethod,
      paymentReference: paymentReference.trim(),
      paymentReceiptName: receiptName,
      paymentReceiptSummary: receiptSummary,
      approvalStatus: 'en_validacion',
      approvalTier: 'pendiente',
      adminNotes: serviceRequest?.adminNotes ?? '',
      approvedBy: '',
      createdAtIso: serviceRequest?.createdAtIso ?? new Date().toISOString(),
    };

    setSubmitting(true);
    try {
      await onSubmitPaymentRequest(reqPayload);
      setSuccessNotice(
        'Soporte registrado y enviado a validación del Lic. Pedro Baldera. Al aprobarse se activará tu acceso Full 100/100.',
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo enviar el soporte de pago.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isApproved = serviceRequest?.approvalStatus === 'aprobado_full';

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-teal-800">
              Tarifa Única de Afiliación e Implementación DGII
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 tracking-tight">
              Registro de Pago y Activación Full 100/100
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Registra tu comprobante de pago o solicita aprobación como colaborador o cortesía con el desarrollador.
            </p>
          </div>

          <div className="bg-slate-900 text-white rounded-xl px-5 py-4 shrink-0">
            <p className="text-xs text-slate-300">Costo único de servicio</p>
            <p className="text-2xl font-bold font-mono tabular-nums mt-0.5">
              {formatCurrencyDop(SERVICE_FEE_DOP, 'DOP')}
            </p>
            <p className="text-[11px] text-teal-300 mt-1">
              Incluye soporte hasta 1ra e-CF
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
            <p className="text-xs font-semibold text-slate-500">
              Contacto Directo del Desarrollador y Validador
            </p>
            <h2 className="text-base font-bold text-slate-900">
              {DEVELOPER_CONTACT.name}
            </h2>
            <div className="space-y-1.5 text-sm text-slate-700 pt-1">
              <a
                href={`mailto:${DEVELOPER_CONTACT.email}`}
                className="flex items-center gap-2 hover:text-teal-800 transition-colors"
              >
                <Mail className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span className="break-all">{DEVELOPER_CONTACT.email}</span>
              </a>
              <a
                href={`tel:+${DEVELOPER_CONTACT.phoneRaw}`}
                className="flex items-center gap-2 hover:text-teal-800 transition-colors font-mono tabular-nums"
              >
                <Phone className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>{DEVELOPER_CONTACT.phoneDisplay}</span>
              </a>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
            <p className="text-xs font-semibold text-slate-500">
              Estado de tu Activación
            </p>
            <div className="flex items-center gap-2 pt-1">
              {isApproved ? (
                <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0" aria-hidden="true" />
              )}
              <span className="text-base font-bold text-slate-900">
                {isApproved
                  ? 'Aprobado Full 100/100 Activo'
                  : serviceRequest?.approvalStatus === 'en_validacion'
                    ? 'En validación por Lic. Pedro Baldera'
                    : serviceRequest?.approvalStatus === 'rechazado'
                      ? 'Requiere corrección de soporte'
                      : 'Pendiente de envío de soporte'}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Modalidad:{' '}
              <strong>{getApprovalTierLabel(serviceRequest?.approvalTier)}</strong>
            </p>
            {serviceRequest?.adminNotes && (
              <p className="text-xs text-slate-700 bg-white border border-slate-200 rounded-lg p-2.5 mt-2">
                Nota del validador: {serviceRequest.adminNotes}
              </p>
            )}
          </div>
        </div>

        {!userUid && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
            <span className="text-slate-700">
              Crea tu usuario y clave para guardar tu historial y vincular el pago a tu cuenta protegida.
            </span>
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Crear usuario y clave
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {successNotice && (
          <div className="flex items-start gap-2.5 p-3.5 text-sm text-teal-900 bg-teal-50 border border-teal-200 rounded-lg">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{successNotice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="pay-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Correo del Solicitante / Cuenta *
              </label>
              <input
                id="pay-email"
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="correo@tuempresa.do"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="pay-method"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Modalidad de Registro / Pago
              </label>
              <select
                id="pay-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="Transferencia Bancaria">
                  Transferencia Bancaria (RD$15,000)
                </option>
                <option value="Depósito">Depósito Bancario (RD$15,000)</option>
                <option value="Solicitud Cortesía / Colaborador">
                  Solicitud Cortesía / Colaborador (Aprobación directa)
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pay-ref"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Número de Referencia o Nota de Solicitud
              </label>
              <input
                id="pay-ref"
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="Ej. TRF-908412 o Colaborador / Cortesía"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Comprobante / Soporte de Pago (Imagen o PDF)
              </span>
              <div className="flex items-center gap-3">
                <label
                  htmlFor="payment-receipt-upload"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {analyzingReceipt ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {analyzingReceipt
                      ? 'Leyendo comprobante...'
                      : receiptName
                        ? 'Cambiar comprobante'
                        : 'Cargar soporte de pago'}
                  </span>
                </label>
                <input
                  id="payment-receipt-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleReceiptUpload}
                  className="sr-only"
                />
                {receiptName && (
                  <span className="text-xs font-mono text-slate-600 truncate">
                    {receiptName}
                  </span>
                )}
              </div>
            </div>
          </div>

          {receiptSummary && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
              <strong>Lectura del soporte:</strong> {receiptSummary}
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-200">
            <p className="text-xs text-slate-500">
              Empresa vinculada: <strong>{profile.razonSocial || 'Sin definir'}</strong>{' '}
              {profile.rnc ? `· RNC ${formatRncDisplay(profile.rnc)}` : ''}
            </p>
            <button
              type="submit"
              disabled={submitting || analyzingReceipt}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <CreditCard className="w-4 h-4" aria-hidden="true" />
              <span>
                {submitting
                  ? 'Enviando...'
                  : 'Enviar soporte para validación'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
