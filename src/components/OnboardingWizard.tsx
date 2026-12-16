import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  FileText,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  CompanyOnboardingProfile,
  CurrencyCode,
  DEVELOPER_CONTACT,
  ECF_CATALOG,
  EcfType,
  ElectronicInvoice,
  EvidenceDocument,
  InvoiceLineItem,
  ReadinessSummary,
  RegimenTributario,
  SERVICE_FEE_DOP,
  ServiceActivationRequest,
} from '../types/dgii';
import {
  calculateInvoiceTotals,
  formatCedulaDisplay,
  formatCurrencyDop,
  formatENcf,
  formatRncDisplay,
  generateSecurityCode,
  generateTrackId,
  getApprovalTierLabel,
  getEcfTypeName,
  normalizeDigits,
  validateRncOrCedula,
} from '../utils/dgii';
import { EvidenceVault } from './EvidenceVault';

interface OnboardingWizardProps {
  profile: CompanyOnboardingProfile;
  evidences: EvidenceDocument[];
  invoicesCount: number;
  readiness: ReadinessSummary;
  serviceRequest: ServiceActivationRequest | null;
  onUpdateProfile: (patch: Partial<CompanyOnboardingProfile>) => void;
  onSaveProfile: (overrideProfile?: CompanyOnboardingProfile) => Promise<void>;
  onAddOrReplaceEvidence: (
    evidence: EvidenceDocument,
    base64ForAi?: string,
  ) => Promise<void>;
  onAnalyzeEvidence: (evidenceId: string, base64Data: string) => Promise<void>;
  onDeleteEvidence: (evidenceId: string) => Promise<void>;
  onIssueInvoice: (invoice: ElectronicInvoice) => Promise<void>;
  onOpenLetterModal: () => void;
  onGoToPayment: () => void;
  onLoadDemo: () => void;
}

const STEP_LABELS = [
  { num: 1, title: 'Empresa y RNC' },
  { num: 2, title: 'Representante 100/100' },
  { num: 3, title: 'Evidencias IA' },
  { num: 4, title: 'Afiliación DGII' },
  { num: 5, title: 'Primera e-CF' },
];

const RD_PROVINCES = [
  'Distrito Nacional',
  'Santo Domingo',
  'Santiago',
  'La Altagracia',
  'La Romana',
  'San Cristóbal',
  'Puerto Plata',
  'Duarte',
  'La Vega',
  'Espaillat',
  'San Pedro de Macorís',
  'Peravia',
  'Barahona',
  'Azua',
];

export function OnboardingWizard({
  profile,
  evidences,
  invoicesCount,
  readiness,
  serviceRequest,
  onUpdateProfile,
  onSaveProfile,
  onAddOrReplaceEvidence,
  onAnalyzeEvidence,
  onDeleteEvidence,
  onIssueInvoice,
  onOpenLetterModal,
  onGoToPayment,
  onLoadDemo,
}: OnboardingWizardProps) {
  const [stepError, setStepError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Step 5 Invoice Draft State
  const [tipoEcf, setTipoEcf] = useState<EcfType>('E31');
  const [moneda, setMoneda] = useState<CurrencyCode>('DOP');
  const [fechaEmision, setFechaEmision] = useState<string>(
    new Date().toISOString().slice(0, 10),
  );
  const [compradorRnc, setCompradorRnc] = useState('');
  const [compradorNombre, setCompradorNombre] = useState('');
  const [items, setItems] = useState<InvoiceLineItem[]>([
    {
      id: 'item_1',
      descripcion: 'Servicios profesionales de consultoría y soporte',
      cantidad: 1,
      precioUnitario: 15000,
      descuento: 0,
      tasaItbis: 18,
    },
  ]);

  const currentStep = profile.currentStep || 1;
  const rncValidation = useMemo(() => validateRncOrCedula(profile.rnc), [profile.rnc]);
  const repCedulaValidation = useMemo(
    () => validateRncOrCedula(profile.repCedula),
    [profile.repCedula],
  );
  const buyerRncValidation = useMemo(
    () => (compradorRnc.trim() ? validateRncOrCedula(compradorRnc) : null),
    [compradorRnc],
  );
  const invoiceTotals = useMemo(() => calculateInvoiceTotals(items), [items]);
  const nextENcf = useMemo(
    () => formatENcf(tipoEcf, invoicesCount + 1),
    [tipoEcf, invoicesCount],
  );

  const goToStep = async (nextStep: number) => {
    setStepError(null);
    const updated = { ...profile, currentStep: nextStep };
    onUpdateProfile({ currentStep: nextStep });
    await onSaveProfile(updated);
  };

  const handleNextStep = async () => {
    setStepError(null);

    if (currentStep === 1) {
      if (!rncValidation.valid) {
        setStepError(
          rncValidation.error || 'Ingresa un RNC o Cédula válido para continuar.',
        );
        return;
      }
      if (profile.razonSocial.trim().length < 2) {
        setStepError('Debes ingresar la Razón Social o Nombre Completo del contribuyente.');
        return;
      }
      if (profile.direccionFiscal.trim().length < 5) {
        setStepError('Ingresa el domicilio fiscal completo registrado ante la DGII.');
        return;
      }
    }

    if (currentStep === 2) {
      if (profile.repNombre.trim().length < 3) {
        setStepError('Ingresa el nombre completo del Representante Legal.');
        return;
      }
      if (!repCedulaValidation.valid || repCedulaValidation.type !== 'CEDULA') {
        setStepError(
          repCedulaValidation.error ||
            'Ingresa una Cédula dominicana válida de 11 dígitos para el representante.',
        );
        return;
      }
      if (!profile.repFacultadFull || !profile.repCartaAceptada) {
        setStepError(
          'Debes otorgar las facultades Full 100/100 y aceptar la Carta de Nombramiento del Representante.',
        );
        return;
      }
    }

    if (currentStep === 3) {
      const hasCedF = evidences.some((e) => e.tipo === 'cedula_frontal');
      const hasCedR = evidences.some((e) => e.tipo === 'cedula_reverso');
      const hasRegM = evidences.some((e) => e.tipo === 'registro_mercantil');
      if (!hasCedF || !hasCedR || !hasRegM) {
        setStepError(
          'Carga al menos las 3 evidencias obligatorias: Cédula Frontal, Cédula Reverso y Registro Mercantil.',
        );
        return;
      }
    }

    setSaving(true);
    try {
      const target = Math.min(5, currentStep + 1);
      const updated = { ...profile, currentStep: target };
      onUpdateProfile({ currentStep: target });
      await onSaveProfile(updated);
    } finally {
      setSaving(false);
    }
  };

  const handleActivateFullAffiliation = async () => {
    setStepError(null);
    if (!readiness.readyForAffiliation) {
      setStepError(
        `Faltan requisitos por completar: ${readiness.missingRequirements.join(', ')}.`,
      );
      return;
    }

    setSaving(true);
    try {
      const updated: CompanyOnboardingProfile = {
        ...profile,
        status: 'afiliado_full',
        currentStep: 5,
      };
      onUpdateProfile({ status: 'afiliado_full', currentStep: 5 });
      await onSaveProfile(updated);
    } finally {
      setSaving(false);
    }
  };

  const handleFillSampleBuyer = () => {
    setCompradorRnc('101000007');
    setCompradorNombre('DISTRIBUIDORA NACIONAL DEL CARIBE SRL');
    setStepError(null);
  };

  const handleAddItem = () => {
    if (items.length >= 25) return;
    setItems((prev) => [
      ...prev,
      {
        id: `item_${Date.now()}`,
        descripcion: '',
        cantidad: 1,
        precioUnitario: 0,
        descuento: 0,
        tasaItbis: tipoEcf === 'E44' ? 0 : 18,
      },
    ]);
  };

  const handleUpdateItem = (
    id: string,
    patch: Partial<InvoiceLineItem>,
  ) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    );
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleEmitInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setStepError(null);

    if (!rncValidation.valid || profile.razonSocial.trim().length < 2) {
      setStepError('Completa primero un RNC válido y Razón Social en el Paso 1.');
      return;
    }

    if (profile.status !== 'afiliado_full') {
      setStepError(
        'Completa y activa la Afiliación Full 100/100 en el Paso 4 antes de emitir tu primera factura e-CF.',
      );
      return;
    }

    if (tipoEcf !== 'E32') {
      if (!compradorRnc.trim() || !buyerRncValidation?.valid) {
        setStepError(
          `Para comprobantes ${tipoEcf} debes ingresar un RNC o Cédula válida del comprador.`,
        );
        return;
      }
    }

    if (compradorNombre.trim().length < 2) {
      setStepError('Ingresa el nombre o razón social del comprador.');
      return;
    }

    const validItems = items.filter(
      (it) => it.descripcion.trim().length >= 2 && it.cantidad > 0 && it.precioUnitario >= 0,
    );
    if (validItems.length === 0) {
      setStepError('Agrega al menos un producto o servicio con descripción válida.');
      return;
    }

    const totals = calculateInvoiceTotals(validItems);
    const invoice: ElectronicInvoice = {
      id: `inv_${Date.now()}`,
      eNcf: nextENcf,
      tipoEcf,
      tipoNombre: getEcfTypeName(tipoEcf),
      emisorRnc: rncValidation.clean,
      emisorRazonSocial: profile.razonSocial.trim(),
      compradorRnc: normalizeDigits(compradorRnc),
      compradorNombre: compradorNombre.trim(),
      fechaEmision,
      moneda,
      subtotal: totals.subtotalNeto,
      itbisTotal: totals.itbisTotal,
      total: totals.total,
      codigoSeguridad: generateSecurityCode(),
      trackIdDgii: generateTrackId(),
      estadoDgii: 'Aceptado',
      items: validItems,
    };

    setSaving(true);
    try {
      await onIssueInvoice(invoice);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Afiliación Facturador Gratuito DGII
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Completa el paso a paso para nombrar tu representante full 100/100 y emitir tu primera e-CF.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="text-right">
              <p className="text-xs text-slate-500">Expediente 100/100</p>
              <p className="text-base font-bold font-mono text-teal-700 tabular-nums">
                {readiness.percentage}% completo
              </p>
            </div>
            <button
              type="button"
              onClick={onLoadDemo}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              Cargar ejemplo RD
            </button>
          </div>
        </div>

        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-teal-700 transition-all duration-300"
            style={{ width: `${readiness.percentage}%` }}
          />
        </div>

        <nav aria-label="Pasos del registro DGII" className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {STEP_LABELS.map((step) => {
            const isActive = currentStep === step.num;
            return (
              <button
                key={step.num}
                type="button"
                onClick={() => goToStep(step.num)}
                className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`block text-[11px] font-mono tabular-nums ${
                    isActive ? 'text-teal-300' : 'text-slate-500'
                  }`}
                >
                  Paso 0{step.num}
                </span>
                <span className="block text-xs font-semibold truncate mt-0.5">
                  {step.title}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {stepError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{stepError}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        {currentStep === 1 && (
          <div className="space-y-6">
            <div className="pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                01. Datos del Contribuyente y Validación de RNC
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Ingresa el RNC de tu empresa (9 dígitos) o tu Cédula si eres Persona Física (11 dígitos).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="empresa-rnc"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  RNC o Cédula del Contribuyente *
                </label>
                <input
                  id="empresa-rnc"
                  type="text"
                  value={profile.rnc}
                  onChange={(e) => onUpdateProfile({ rnc: e.target.value })}
                  placeholder="Ej. 131582461"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
                {profile.rnc.trim().length > 0 && (
                  <p
                    className={`mt-1.5 text-xs flex items-center gap-1 ${
                      rncValidation.valid ? 'text-teal-800' : 'text-amber-800'
                    }`}
                  >
                    {rncValidation.valid ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {rncValidation.type} válido: {rncValidation.formatted}
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{rncValidation.error}</span>
                      </>
                    )}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="empresa-regimen"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Régimen Tributario ante DGII *
                </label>
                <select
                  id="empresa-regimen"
                  value={profile.regimenTributario}
                  onChange={(e) =>
                    onUpdateProfile({
                      regimenTributario: e.target.value as RegimenTributario,
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                >
                  <option value="Ordinario">Ordinario</option>
                  <option value="RST - Régimen Simplificado de Tributación">
                    RST - Régimen Simplificado de Tributación
                  </option>
                  <option value="Zona Franca / Especial">Zona Franca / Especial</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="empresa-razon"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Razón Social o Nombre Legal *
                </label>
                <input
                  id="empresa-razon"
                  type="text"
                  value={profile.razonSocial}
                  onChange={(e) => onUpdateProfile({ razonSocial: e.target.value })}
                  placeholder="Ej. COMERCIALIZADORA CARIBE DIGITAL SRL"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
              </div>

              <div>
                <label
                  htmlFor="empresa-comercial"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nombre Comercial (ONAPI)
                </label>
                <input
                  id="empresa-comercial"
                  type="text"
                  value={profile.nombreComercial}
                  onChange={(e) => onUpdateProfile({ nombreComercial: e.target.value })}
                  placeholder="Ej. Caribe Digital"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
              </div>

              <div>
                <label
                  htmlFor="empresa-actividad"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Actividad Económica Principal
                </label>
                <input
                  id="empresa-actividad"
                  type="text"
                  value={profile.actividadEconomica}
                  onChange={(e) =>
                    onUpdateProfile({ actividadEconomica: e.target.value })
                  }
                  placeholder="Ej. Servicios de Tecnología y Consultoría"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
              </div>

              <div>
                <label
                  htmlFor="empresa-provincia"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Provincia *
                </label>
                <select
                  id="empresa-provincia"
                  value={profile.provincia}
                  onChange={(e) => onUpdateProfile({ provincia: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                >
                  {RD_PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="empresa-telefono"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Teléfono de Contacto
                </label>
                <input
                  id="empresa-telefono"
                  type="tel"
                  value={profile.telefonoEmpresa}
                  onChange={(e) =>
                    onUpdateProfile({ telefonoEmpresa: e.target.value })
                  }
                  placeholder="Ej. 809-555-0148"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="empresa-direccion"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Domicilio Fiscal Completo *
                </label>
                <input
                  id="empresa-direccion"
                  type="text"
                  value={profile.direccionFiscal}
                  onChange={(e) =>
                    onUpdateProfile({ direccionFiscal: e.target.value })
                  }
                  placeholder="Calle, número, sector y municipio"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="empresa-correo"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Correo Electrónico para Notificaciones e-CF
                </label>
                <input
                  id="empresa-correo"
                  type="email"
                  value={profile.correoNotificaciones}
                  onChange={(e) =>
                    onUpdateProfile({ correoNotificaciones: e.target.value })
                  }
                  placeholder="fiscal@tuempresa.do"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
              </div>
            </div>
          </div>
        )}

        {currentStep === 2 && (
          <div className="space-y-6">
            <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  02. Nombrar y Afiliar Representante Full 100/100
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Designa al representante autorizado con facultades completas para firmar digitalmente, gestionar la OFV y emitir e-CF.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenLetterModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors shrink-0 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Previsualizar Carta Formal</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="sm:col-span-2">
                <label
                  htmlFor="rep-nombre"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nombre Completo del Representante Legal *
                </label>
                <input
                  id="rep-nombre"
                  type="text"
                  value={profile.repNombre}
                  onChange={(e) => onUpdateProfile({ repNombre: e.target.value })}
                  placeholder="Ej. Carlos Manuel Rodríguez Pérez"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
              </div>

              <div>
                <label
                  htmlFor="rep-cedula"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Cédula de Identidad y Electoral (11 dígitos) *
                </label>
                <input
                  id="rep-cedula"
                  type="text"
                  value={profile.repCedula}
                  onChange={(e) => onUpdateProfile({ repCedula: e.target.value })}
                  placeholder="Ej. 00113847297"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
                {profile.repCedula.trim().length > 0 && (
                  <p
                    className={`mt-1.5 text-xs flex items-center gap-1 ${
                      repCedulaValidation.valid && repCedulaValidation.type === 'CEDULA'
                        ? 'text-teal-800'
                        : 'text-amber-800'
                    }`}
                  >
                    {repCedulaValidation.valid &&
                    repCedulaValidation.type === 'CEDULA' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Cédula válida: {repCedulaValidation.formatted}</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {repCedulaValidation.error ||
                            'Debe ser una Cédula dominicana de 11 dígitos.'}
                        </span>
                      </>
                    )}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="rep-cargo"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Cargo / Calidad en Registro Mercantil *
                </label>
                <input
                  id="rep-cargo"
                  type="text"
                  value={profile.repCargo}
                  onChange={(e) => onUpdateProfile({ repCargo: e.target.value })}
                  placeholder="Gerente General / Presidente / Apoderado"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
              </div>

              <div>
                <label
                  htmlFor="rep-email"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Correo Electrónico del Representante
                </label>
                <input
                  id="rep-email"
                  type="email"
                  value={profile.repEmail}
                  onChange={(e) => onUpdateProfile({ repEmail: e.target.value })}
                  placeholder="representante@tuempresa.do"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
              </div>

              <div>
                <label
                  htmlFor="rep-telefono"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Teléfono / WhatsApp del Representante
                </label>
                <input
                  id="rep-telefono"
                  type="tel"
                  value={profile.repTelefono}
                  onChange={(e) => onUpdateProfile({ repTelefono: e.target.value })}
                  placeholder="809-555-0199"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
              </div>

              <div>
                <label
                  htmlFor="rep-poder"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Número de Acta de Asamblea o Poder Notarial
                </label>
                <input
                  id="rep-poder"
                  type="text"
                  value={profile.repPoderNumero}
                  onChange={(e) =>
                    onUpdateProfile({ repPoderNumero: e.target.value })
                  }
                  placeholder="Ej. ACTA-2026-041"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
              </div>

              <div>
                <label
                  htmlFor="rep-fecha"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Fecha de Nombramiento
                </label>
                <input
                  id="rep-fecha"
                  type="date"
                  value={profile.repFechaNombramiento}
                  onChange={(e) =>
                    onUpdateProfile({ repFechaNombramiento: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Facultades y Afiliación Full 100/100 para Facturación Electrónica
              </h3>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.repFacultadFull}
                  onChange={(e) =>
                    onUpdateProfile({ repFacultadFull: e.target.checked })
                  }
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span className="text-sm text-slate-700 leading-relaxed">
                  <strong>Otorgo Afiliación Full 100/100 al representante:</strong>{' '}
                  queda plenamente facultado para solicitar secuencias e-NCF, vincular certificado de firma digital, operar el Facturador Gratuito en la OFV y emitir o anular facturas electrónicas.
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.repCartaAceptada}
                  onChange={(e) =>
                    onUpdateProfile({ repCartaAceptada: e.target.checked })
                  }
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span className="text-sm text-slate-700 leading-relaxed">
                  Confirmo y acepto el contenido de la{' '}
                  <strong>Carta de Nombramiento y Afiliación Full 100/100</strong>{' '}
                  para respaldo ante la DGII.
                </span>
              </label>
            </div>
          </div>
        )}

        {currentStep === 3 && (
          <EvidenceVault
            profile={profile}
            evidences={evidences}
            onAddOrReplaceEvidence={onAddOrReplaceEvidence}
            onAnalyzeEvidence={onAnalyzeEvidence}
            onDeleteEvidence={onDeleteEvidence}
            onOpenLetterModal={onOpenLetterModal}
          />
        )}

        {currentStep === 4 && (
          <div className="space-y-6">
            <div className="pb-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                04. Verificación Final y Activación Full 100/100 DGII
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Revisa la lista de cumplimiento integral antes de activar el emisor y pasar a emitir tu primera factura electrónica.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex items-start gap-3 cursor-pointer bg-slate-50 border border-slate-200 rounded-xl p-4">
                <input
                  type="checkbox"
                  checked={profile.ofvValidado}
                  onChange={(e) =>
                    onUpdateProfile({ ofvValidado: e.target.checked })
                  }
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span className="text-sm text-slate-800">
                  <strong>Acceso Oficina Virtual (OFV) DGII activo</strong>
                  <span className="block text-xs text-slate-500 mt-1">
                    El representante posee usuario y clave o token de acceso a la OFV para solicitar el Facturador Gratuito.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer bg-slate-50 border border-slate-200 rounded-xl p-4">
                <input
                  type="checkbox"
                  checked={profile.firmaDigitalLista}
                  onChange={(e) =>
                    onUpdateProfile({ firmaDigitalLista: e.target.checked })
                  }
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span className="text-sm text-slate-800">
                  <strong>Certificado de Firma Digital / Autorización lista</strong>
                  <span className="block text-xs text-slate-500 mt-1">
                    Certificado emitido por prestadora autorizada INDOTEL o credenciales de firma en Facturador Gratuito.
                  </span>
                </span>
              </label>
            </div>

            <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
              {readiness.checklist.map((item) => (
                <div
                  key={item.id}
                  className="px-4 py-3 flex items-center justify-between gap-4 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.completed ? (
                      <CheckCircle2
                        className="w-4 h-4 text-teal-700 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertCircle
                        className="w-4 h-4 text-amber-600 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={
                        item.completed ? 'text-slate-900' : 'text-slate-600'
                      }
                    >
                      {item.label}
                    </span>
                  </div>

                  {item.completed ? (
                    <span className="text-xs font-medium text-teal-800 shrink-0">
                      Completado
                    </span>
                  ) : item.id === 'pago_aprobacion' ? (
                    <button
                      type="button"
                      onClick={onGoToPayment}
                      className="text-xs font-medium text-teal-800 underline hover:text-teal-900 shrink-0 cursor-pointer"
                    >
                      Subir soporte RD$15,000
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => goToStep(item.step)}
                      className="text-xs font-medium text-slate-800 underline hover:text-teal-700 shrink-0 cursor-pointer"
                    >
                      Ir al Paso {item.step}
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-900">
                  Validación de Pago ({formatCurrencyDop(SERVICE_FEE_DOP, 'DOP')}) ·{' '}
                  {getApprovalTierLabel(serviceRequest?.approvalTier)}
                </p>
                <p className="text-xs text-slate-600">
                  Contacto desarrollador: {DEVELOPER_CONTACT.name} · {DEVELOPER_CONTACT.email} · Tel: {DEVELOPER_CONTACT.phoneDisplay}
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToPayment}
                className="px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {serviceRequest?.approvalStatus === 'aprobado_full'
                  ? 'Ver comprobante aprobado'
                  : 'Registrar pago o solicitar aprobación'}
              </button>
            </div>

            <div className="bg-slate-900 text-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-teal-300 font-medium">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Estado actual:{' '}
                    {profile.status === 'afiliado_full'
                      ? 'Afiliado Full 100/100 Activo'
                      : 'Pendiente de activación final'}
                  </span>
                </div>
                <p className="mt-1 text-base font-semibold">
                  {readiness.readyForAffiliation
                    ? 'Expediente 100/100 verificado para emitir comprobantes electrónicos'
                    : `Completa ${readiness.totalCount - readiness.completedCount} requisito(s) pendiente(s) arriba`}
                </p>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleActivateFullAffiliation}
                className="px-5 py-2.5 text-sm font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {profile.status === 'afiliado_full'
                  ? 'Ir a emitir primera e-CF'
                  : 'Activar Afiliación Full 100/100'}
              </button>
            </div>
          </div>
        )}

        {currentStep === 5 && (
          <form onSubmit={handleEmitInvoice} className="space-y-6">
            <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  05. Emitir Primera Factura Electrónica (e-CF)
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Emisor: <strong>{profile.razonSocial || 'Sin Razón Social'}</strong> · RNC{' '}
                  <span className="font-mono tabular-nums">
                    {formatRncDisplay(profile.rnc) || '—'}
                  </span>{' '}
                  · Rep:{' '}
                  <strong>{profile.repNombre || 'Sin Representante'}</strong>
                </p>
              </div>

              <div className="text-left sm:text-right shrink-0">
                <p className="text-xs text-slate-500">Próximo e-NCF</p>
                <p className="text-base font-bold font-mono text-teal-800 tabular-nums">
                  {nextENcf}
                </p>
              </div>
            </div>

            {profile.status !== 'afiliado_full' && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-900">
                <span>
                  Aún no has activado la Afiliación Full 100/100 en el Paso 4. Actívala para habilitar la emisión oficial de tu primer e-CF.
                </span>
                <button
                  type="button"
                  onClick={() => goToStep(4)}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-amber-900 text-white rounded-lg hover:bg-amber-800 shrink-0 cursor-pointer"
                >
                  Completar Paso 4
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="ecf-tipo"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Tipo de Comprobante e-CF
                </label>
                <select
                  id="ecf-tipo"
                  value={tipoEcf}
                  onChange={(e) => setTipoEcf(e.target.value as EcfType)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                >
                  {Object.values(ECF_CATALOG).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} · {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ecf-moneda"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Moneda
                </label>
                <select
                  id="ecf-moneda"
                  value={moneda}
                  onChange={(e) => setMoneda(e.target.value as CurrencyCode)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                >
                  <option value="DOP">DOP - Pesos Dominicanos</option>
                  <option value="USD">USD - Dólares Estadounidenses</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="ecf-fecha"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Fecha de Emisión
                </label>
                <input
                  id="ecf-fecha"
                  type="date"
                  value={fechaEmision}
                  onChange={(e) => setFechaEmision(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                />
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Datos del Comprador / Cliente
                </h3>
                <button
                  type="button"
                  onClick={handleFillSampleBuyer}
                  className="text-xs font-medium text-teal-800 hover:underline cursor-pointer"
                >
                  Usar cliente de prueba
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="buyer-rnc"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    RNC o Cédula del Comprador {tipoEcf !== 'E32' ? '*' : '(Opcional en E32)'}
                  </label>
                  <input
                    id="buyer-rnc"
                    type="text"
                    value={compradorRnc}
                    onChange={(e) => setCompradorRnc(e.target.value)}
                    placeholder="Ej. 101000003"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                  />
                  {buyerRncValidation && (
                    <p
                      className={`mt-1 text-xs ${
                        buyerRncValidation.valid ? 'text-teal-800' : 'text-amber-800'
                      }`}
                    >
                      {buyerRncValidation.valid
                        ? `${buyerRncValidation.type} válido: ${buyerRncValidation.formatted}`
                        : buyerRncValidation.error}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="buyer-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Razón Social o Nombre del Cliente *
                  </label>
                  <input
                    id="buyer-name"
                    type="text"
                    value={compradorNombre}
                    onChange={(e) => setCompradorNombre(e.target.value)}
                    placeholder="Ej. Distribuidora Nacional SRL"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Detalle de Bienes o Servicios
                </h3>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Agregar línea</span>
                </button>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3 font-semibold min-w-[210px]">
                        Descripción
                      </th>
                      <th className="py-2.5 px-3 font-semibold w-20">Cant.</th>
                      <th className="py-2.5 px-3 font-semibold w-28">Precio</th>
                      <th className="py-2.5 px-3 font-semibold w-24">Desc.</th>
                      <th className="py-2.5 px-3 font-semibold w-24">ITBIS</th>
                      <th className="py-2.5 px-3 font-semibold text-right w-28">
                        Subtotal
                      </th>
                      <th className="py-2.5 px-2 w-10">
                        <span className="sr-only">Quitar</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item, idx) => {
                      const lineNet = Math.max(
                        0,
                        item.cantidad * item.precioUnitario - item.descuento,
                      );
                      return (
                        <tr key={item.id}>
                          <td className="p-2">
                            <input
                              type="text"
                              aria-label={`Descripción línea ${idx + 1}`}
                              value={item.descripcion}
                              onChange={(e) =>
                                handleUpdateItem(item.id, {
                                  descripcion: e.target.value,
                                })
                              }
                              placeholder="Nombre del producto o servicio"
                              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min={1}
                              step="1"
                              aria-label={`Cantidad línea ${idx + 1}`}
                              value={item.cantidad}
                              onChange={(e) =>
                                handleUpdateItem(item.id, {
                                  cantidad: Math.max(1, Number(e.target.value) || 1),
                                })
                              }
                              className="w-full px-2 py-1.5 font-mono tabular-nums bg-slate-50 border border-slate-200 rounded"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              aria-label={`Precio unitario línea ${idx + 1}`}
                              value={item.precioUnitario}
                              onChange={(e) =>
                                handleUpdateItem(item.id, {
                                  precioUnitario: Math.max(
                                    0,
                                    Number(e.target.value) || 0,
                                  ),
                                })
                              }
                              className="w-full px-2 py-1.5 font-mono tabular-nums bg-slate-50 border border-slate-200 rounded"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              aria-label={`Descuento línea ${idx + 1}`}
                              value={item.descuento}
                              onChange={(e) =>
                                handleUpdateItem(item.id, {
                                  descuento: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-full px-2 py-1.5 font-mono tabular-nums bg-slate-50 border border-slate-200 rounded"
                            />
                          </td>
                          <td className="p-2">
                            <select
                              aria-label={`Tasa ITBIS línea ${idx + 1}`}
                              value={item.tasaItbis}
                              onChange={(e) =>
                                handleUpdateItem(item.id, {
                                  tasaItbis: Number(e.target.value) as 18 | 16 | 0,
                                })
                              }
                              className="w-full px-2 py-1.5 font-mono bg-slate-50 border border-slate-200 rounded"
                            >
                              <option value={18}>18%</option>
                              <option value={16}>16%</option>
                              <option value={0}>0% Ex</option>
                            </select>
                          </td>
                          <td className="p-2 text-right font-mono font-medium text-slate-900 tabular-nums">
                            {formatCurrencyDop(lineNet, moneda)}
                          </td>
                          <td className="p-2 text-center">
                            {items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(item.id)}
                                aria-label={`Eliminar línea ${idx + 1}`}
                                className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6 pt-2">
              <div className="text-xs text-slate-500 max-w-md space-y-1">
                <p>
                  Al emitir, se genera el número e-NCF secuencial, código de seguridad DGII y representación impresa con código QR lista para entregar a tu cliente.
                </p>
              </div>

              <div className="w-full sm:w-72 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Subtotal Neto</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatCurrencyDop(invoiceTotals.subtotalNeto, moneda)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">ITBIS Calculado</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatCurrencyDop(invoiceTotals.itbisTotal, moneda)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold text-slate-900">
                  <span>Total e-CF</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrencyDop(invoiceTotals.total, moneda)}
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full mt-3 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                  <span>{saving ? 'Emitiendo...' : 'Emitir Factura e-CF'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {currentStep < 5 && (
          <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-between gap-4">
            <button
              type="button"
              disabled={currentStep === 1 || saving}
              onClick={() => goToStep(Math.max(1, currentStep - 1))}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-40 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Anterior</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleNextStep}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <span>
                {saving ? 'Guardando...' : 'Guardar y continuar'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
