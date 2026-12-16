import {
  CompanyOnboardingProfile,
  DEVELOPER_CONTACT,
  ECF_CATALOG,
  EcfType,
  EvidenceDocument,
  InvoiceLineItem,
  ReadinessChecklistItem,
  ReadinessSummary,
  SERVICE_FEE_DOP,
  ServiceActivationRequest,
} from '../types/dgii';

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return DEVELOPER_CONTACT.adminEmails.some(
    (adminEmail) => adminEmail.toLowerCase() === normalized,
  );
}

export function getApprovalTierLabel(
  tier?: ServiceActivationRequest['approvalTier'],
): string {
  switch (tier) {
    case 'cliente_pagado':
      return 'Cliente Pagado (RD$15,000)';
    case 'colaborador':
      return 'Colaborador Autorizado';
    case 'aprobado_gratis':
      return 'Aprobado Gratis (Cortesía)';
    default:
      return 'Pendiente de Aprobación';
  }
}

export function createDemoApprovedServiceRequest(
  profile: CompanyOnboardingProfile,
): ServiceActivationRequest {
  return {
    id: 'req_demo_rd',
    ownerId: 'demo',
    clientEmail: profile.correoNotificaciones || 'fiscal@caribedigital.do',
    rnc: profile.rnc || '131582461',
    razonSocial: profile.razonSocial || 'COMERCIALIZADORA CARIBE DIGITAL SRL',
    repNombre: profile.repNombre || 'Carlos Manuel Rodríguez Pérez',
    repTelefono: profile.repTelefono || '809-555-0199',
    planAmountDop: SERVICE_FEE_DOP,
    paymentMethod: 'Transferencia Bancaria',
    paymentReference: 'TRF-2026-88412',
    paymentReceiptName: 'comprobante_15000_caribe.pdf',
    paymentReceiptSummary: 'Transferencia verificada por RD$15,000.00.',
    approvalStatus: 'aprobado_full',
    approvalTier: 'cliente_pagado',
    adminNotes: 'Ejemplo pre-aprobado para demostración inmediata.',
    approvedBy: DEVELOPER_CONTACT.name,
  };
}

export function normalizeDigits(raw: string): string {
  return (raw || '').replace(/\D/g, '');
}

export function formatRncDisplay(raw: string): string {
  const digits = normalizeDigits(raw);
  if (digits.length === 9) {
    return `${digits.slice(0, 1)}-${digits.slice(1, 3)}-${digits.slice(3, 8)}-${digits.slice(8, 9)}`;
  }
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 10)}-${digits.slice(10, 11)}`;
  }
  return digits;
}

export function formatCedulaDisplay(raw: string): string {
  const digits = normalizeDigits(raw);
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 10)}-${digits.slice(10, 11)}`;
  }
  return raw.trim();
}

export function isValidRncCheckDigit(digits: string): boolean {
  if (!/^\d{9}$/.test(digits)) return false;
  const weights = [7, 9, 8, 6, 5, 4, 3, 2];
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    sum += Number(digits[i]) * weights[i];
  }
  const remainder = sum % 11;
  let expectedDigit: number;
  if (remainder === 0) {
    expectedDigit = 2;
  } else if (remainder === 1) {
    expectedDigit = 1;
  } else {
    expectedDigit = 11 - remainder;
  }
  return Number(digits[8]) === expectedDigit;
}

export function isValidCedulaCheckDigit(digits: string): boolean {
  if (!/^\d{11}$/.test(digits)) return false;
  if (digits === '00000000000') return false;
  const multipliers = [1, 2, 1, 2, 1, 2, 1, 2, 1, 2];
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const product = Number(digits[i]) * multipliers[i];
    sum += product >= 10 ? Math.floor(product / 10) + (product % 10) : product;
  }
  const expected = (10 - (sum % 10)) % 10;
  return Number(digits[10]) === expected;
}

export interface IdValidationResult {
  valid: boolean;
  type: 'RNC' | 'CEDULA' | null;
  clean: string;
  formatted: string;
  error?: string;
}

export function validateRncOrCedula(raw: string): IdValidationResult {
  const clean = normalizeDigits(raw);
  if (!clean) {
    return { valid: false, type: null, clean: '', formatted: '', error: 'Ingresa un RNC (9 dígitos) o Cédula (11 dígitos).' };
  }
  if (clean.length === 9) {
    const valid = isValidRncCheckDigit(clean);
    return {
      valid,
      type: 'RNC',
      clean,
      formatted: formatRncDisplay(clean),
      error: valid ? undefined : 'El dígito verificador del RNC de 9 dígitos no coincide con el estándar DGII.',
    };
  }
  if (clean.length === 11) {
    const valid = isValidCedulaCheckDigit(clean);
    return {
      valid,
      type: 'CEDULA',
      clean,
      formatted: formatCedulaDisplay(clean),
      error: valid ? undefined : 'El dígito verificador de la Cédula de 11 dígitos no es válido.',
    };
  }
  return {
    valid: false,
    type: null,
    clean,
    formatted: clean,
    error: 'Debe tener exactamente 9 dígitos (RNC Sociedad) o 11 dígitos (Cédula / Persona Física).',
  };
}

export function formatENcf(tipo: EcfType, sequenceNumber: number): string {
  const safeSeq = Math.max(1, Math.floor(sequenceNumber));
  const padded = String(safeSeq).padStart(10, '0');
  return `${tipo}${padded}`;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface InvoiceTotalsResult {
  subtotalBruto: number;
  descuentoTotal: number;
  subtotalNeto: number;
  itbisTotal: number;
  total: number;
}

export function calculateInvoiceTotals(items: InvoiceLineItem[]): InvoiceTotalsResult {
  let subtotalBruto = 0;
  let descuentoTotal = 0;
  let itbisTotal = 0;

  for (const item of items) {
    const qty = Math.max(0, Number(item.cantidad) || 0);
    const price = Math.max(0, Number(item.precioUnitario) || 0);
    const lineGross = qty * price;
    const discount = Math.min(lineGross, Math.max(0, Number(item.descuento) || 0));
    const taxable = Math.max(0, lineGross - discount);
    const rate = Number(item.tasaItbis) || 0;
    const lineItbis = taxable * (rate / 100);

    subtotalBruto += lineGross;
    descuentoTotal += discount;
    itbisTotal += lineItbis;
  }

  const roundedBruto = roundCurrency(subtotalBruto);
  const roundedDesc = roundCurrency(descuentoTotal);
  const subtotalNeto = roundCurrency(Math.max(0, roundedBruto - roundedDesc));
  const roundedItbis = roundCurrency(itbisTotal);
  const total = roundCurrency(subtotalNeto + roundedItbis);

  return {
    subtotalBruto: roundedBruto,
    descuentoTotal: roundedDesc,
    subtotalNeto,
    itbisTotal: roundedItbis,
    total,
  };
}

export function computeReadinessStatus(
  profile: CompanyOnboardingProfile,
  evidences: EvidenceDocument[],
  serviceRequest?: ServiceActivationRequest | null,
): ReadinessSummary {
  const rncCheck = validateRncOrCedula(profile.rnc);
  const repCedulaCheck = validateRncOrCedula(profile.repCedula);

  const hasCedulaFrontal = evidences.some((e) => e.tipo === 'cedula_frontal');
  const hasCedulaReverso = evidences.some((e) => e.tipo === 'cedula_reverso');
  const hasRegistroMercantil = evidences.some((e) => e.tipo === 'registro_mercantil');
  const isPaymentApproved = serviceRequest?.approvalStatus === 'aprobado_full';

  const checklist: ReadinessChecklistItem[] = [
    {
      id: 'rnc_razon',
      label: 'RNC válido y Razón Social registrada',
      completed: rncCheck.valid && profile.razonSocial.trim().length >= 2,
      step: 1,
    },
    {
      id: 'direccion_regimen',
      label: 'Régimen Tributario y Domicilio Fiscal en RD',
      completed:
        Boolean(profile.regimenTributario) &&
        profile.provincia.trim().length >= 2 &&
        profile.direccionFiscal.trim().length >= 5,
      step: 1,
    },
    {
      id: 'rep_identidad',
      label: 'Datos y Cédula del Representante Legal validados',
      completed:
        profile.repNombre.trim().length >= 3 &&
        repCedulaCheck.valid &&
        repCedulaCheck.type === 'CEDULA' &&
        profile.repCargo.trim().length >= 2,
      step: 2,
    },
    {
      id: 'rep_full_nombramiento',
      label: 'Nombramiento y Afiliación Full 100/100 firmada',
      completed: profile.repFacultadFull && profile.repCartaAceptada,
      step: 2,
    },
    {
      id: 'evidencia_cedula',
      label: 'Evidencia de Cédula del Representante (Frontal y Reverso)',
      completed: hasCedulaFrontal && hasCedulaReverso,
      step: 3,
    },
    {
      id: 'evidencia_mercantil',
      label: 'Evidencia de Registro Mercantil vigente cargada',
      completed: hasRegistroMercantil,
      step: 3,
    },
    {
      id: 'ofv_firma',
      label: 'Acceso OFV DGII y Firma Digital verificados',
      completed: profile.ofvValidado && profile.firmaDigitalLista,
      step: 4,
    },
    {
      id: 'pago_aprobacion',
      label: 'Soporte RD$15,000 o Aprobación del Desarrollador (Full 100/100)',
      completed: isPaymentApproved,
      step: 4,
    },
  ];

  const completedCount = checklist.filter((c) => c.completed).length;
  const totalCount = checklist.length;
  const percentage = Math.round((completedCount / totalCount) * 100);
  const missingRequirements = checklist.filter((c) => !c.completed).map((c) => c.label);

  const readyForAffiliation = completedCount === totalCount;
  const readyToIssueInvoice = readyForAffiliation && profile.status === 'afiliado_full';

  return {
    percentage,
    completedCount,
    totalCount,
    readyForAffiliation,
    readyToIssueInvoice,
    missingRequirements,
    checklist,
  };
}

export function generateSecurityCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function generateTrackId(): string {
  const hex = Math.random().toString(16).slice(2, 10).toUpperCase();
  const ts = Date.now().toString().slice(-6);
  return `DGII-${ts}-${hex}`;
}

export function createEmptyProfile(): CompanyOnboardingProfile {
  return {
    rnc: '',
    razonSocial: '',
    nombreComercial: '',
    actividadEconomica: '',
    regimenTributario: 'Ordinario',
    provincia: 'Distrito Nacional',
    direccionFiscal: '',
    telefonoEmpresa: '',
    correoNotificaciones: '',
    repNombre: '',
    repCedula: '',
    repCargo: 'Gerente General',
    repEmail: '',
    repTelefono: '',
    repFacultadFull: false,
    repPoderNumero: '',
    repCartaAceptada: false,
    repFechaNombramiento: new Date().toISOString().slice(0, 10),
    ofvValidado: false,
    firmaDigitalLista: false,
    secuenciaInicialEcf: 'E310000000001',
    status: 'borrador',
    currentStep: 1,
  };
}

export function buildDemoProfile(): CompanyOnboardingProfile {
  return {
    rnc: '131582461',
    razonSocial: 'COMERCIALIZADORA CARIBE DIGITAL SRL',
    nombreComercial: 'Caribe Digital',
    actividadEconomica: 'Servicios de Tecnología y Consultoría Empresarial',
    regimenTributario: 'Ordinario',
    provincia: 'Distrito Nacional',
    direccionFiscal: 'Av. Abraham Lincoln No. 412, Ensanche Piantini, Santo Domingo',
    telefonoEmpresa: '809-555-0148',
    correoNotificaciones: 'fiscal@caribedigital.do',
    repNombre: 'Carlos Manuel Rodríguez Pérez',
    repCedula: '00113847297',
    repCargo: 'Gerente General y Representante Autorizado',
    repEmail: 'crodriguez@caribedigital.do',
    repTelefono: '809-555-0199',
    repFacultadFull: true,
    repPoderNumero: 'ACTA-2026-041-SDQ',
    repCartaAceptada: true,
    repFechaNombramiento: new Date().toISOString().slice(0, 10),
    ofvValidado: true,
    firmaDigitalLista: true,
    secuenciaInicialEcf: 'E310000000001',
    status: 'en_revision',
    currentStep: 4,
  };
}

export function formatCurrencyDop(amount: number, currency: 'DOP' | 'USD' = 'DOP'): string {
  return new Intl.NumberFormat('es-DO', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function getEcfTypeName(tipo: EcfType): string {
  return ECF_CATALOG[tipo]?.name ?? 'Comprobante Fiscal Electrónico';
}
