export type RegimenTributario =
  | 'Ordinario'
  | 'RST - Régimen Simplificado de Tributación'
  | 'Zona Franca / Especial';

export type OnboardingStatus = 'borrador' | 'en_revision' | 'afiliado_full';

export type EvidenceType =
  | 'cedula_frontal'
  | 'cedula_reverso'
  | 'registro_mercantil'
  | 'acta_nombramiento'
  | 'certificacion_rnc'
  | 'soporte_pago';

export type EvidenceValidationState = 'cargado' | 'verificado_ia' | 'observacion';

export type EcfType = 'E31' | 'E32' | 'E44' | 'E45';

export type CurrencyCode = 'DOP' | 'USD';

export type DgiiInvoiceState = 'Aceptado' | 'Aceptado Condicional' | 'En Proceso';

export type PaymentMethod =
  | 'Transferencia Bancaria'
  | 'Depósito'
  | 'Solicitud Cortesía / Colaborador';

export type ApprovalStatus =
  | 'pendiente_pago'
  | 'en_validacion'
  | 'aprobado_full'
  | 'rechazado';

export type ApprovalTier =
  | 'pendiente'
  | 'cliente_pagado'
  | 'colaborador'
  | 'aprobado_gratis';

export interface ServiceActivationRequest {
  id: string;
  ownerId: string;
  clientEmail: string;
  rnc: string;
  razonSocial: string;
  repNombre: string;
  repTelefono: string;
  planAmountDop: number;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentReceiptName: string;
  paymentReceiptSummary: string;
  approvalStatus: ApprovalStatus;
  approvalTier: ApprovalTier;
  adminNotes: string;
  approvedBy: string;
  createdAtIso?: string;
}

export interface CompanyOnboardingProfile {
  rnc: string;
  razonSocial: string;
  nombreComercial: string;
  actividadEconomica: string;
  regimenTributario: RegimenTributario;
  provincia: string;
  direccionFiscal: string;
  telefonoEmpresa: string;
  correoNotificaciones: string;
  repNombre: string;
  repCedula: string;
  repCargo: string;
  repEmail: string;
  repTelefono: string;
  repFacultadFull: boolean;
  repPoderNumero: string;
  repCartaAceptada: boolean;
  repFechaNombramiento: string;
  ofvValidado: boolean;
  firmaDigitalLista: boolean;
  secuenciaInicialEcf: string;
  status: OnboardingStatus;
  currentStep: number;
}

export interface EvidenceDocument {
  id: string;
  tipo: EvidenceType;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  estadoValidacion: EvidenceValidationState;
  resumenIa: string;
  datosExtraidos: string;
  previewUrl?: string;
  createdAtIso?: string;
}

export interface InvoiceLineItem {
  id: string;
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  descuento: number;
  tasaItbis: 18 | 16 | 0;
}

export interface ElectronicInvoice {
  id: string;
  eNcf: string;
  tipoEcf: EcfType;
  tipoNombre: string;
  emisorRnc: string;
  emisorRazonSocial: string;
  compradorRnc: string;
  compradorNombre: string;
  fechaEmision: string;
  moneda: CurrencyCode;
  subtotal: number;
  itbisTotal: number;
  total: number;
  codigoSeguridad: string;
  trackIdDgii: string;
  estadoDgii: DgiiInvoiceState;
  items: InvoiceLineItem[];
}

export interface ReadinessChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  step: number;
}

export interface ReadinessSummary {
  percentage: number;
  completedCount: number;
  totalCount: number;
  readyForAffiliation: boolean;
  readyToIssueInvoice: boolean;
  missingRequirements: string[];
  checklist: ReadinessChecklistItem[];
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export const SERVICE_FEE_DOP = 15000;

export const DEVELOPER_CONTACT = {
  name: 'Lic. Pedro Baldera',
  email: 'licpedrobalderlicpedeoa@gmail.com',
  phoneRaw: '18297717390',
  phoneDisplay: '+1 (829) 771-7390',
  adminEmails: [
    'licpedrobaldera@gmail.com',
    'licpedrobalderlicpedeoa@gmail.com',
  ],
} as const;

export const FIELD_LIMITS = {
  RNC_REGEX: /^[0-9]{9,11}$/,
  ENCF_REGEX: /^E[0-9]{12}$/,
  RAZON_SOCIAL_MAX: 180,
  NOMBRE_COMERCIAL_MAX: 180,
  ACTIVIDAD_MAX: 180,
  DIRECCION_MAX: 250,
  EMAIL_MAX: 120,
  PHONE_MAX: 40,
  REP_NOMBRE_MAX: 150,
  REP_CEDULA_MAX: 20,
  REP_CARGO_MAX: 100,
  REP_PODER_MAX: 80,
  FILE_NAME_MAX: 180,
  MAX_FILE_BYTES: 15728640,
  MAX_INVOICE_ITEMS: 25,
} as const;

export const ECF_CATALOG: Record<EcfType, { code: EcfType; name: string; description: string }> = {
  E31: {
    code: 'E31',
    name: 'Factura de Crédito Fiscal Electrónica',
    description: 'Sustenta gastos y costos para ITBIS e ISR entre empresas o contribuyentes con RNC.',
  },
  E32: {
    code: 'E32',
    name: 'Factura de Consumo Electrónica',
    description: 'Para ventas a consumidor final que no requieren crédito fiscal.',
  },
  E44: {
    code: 'E44',
    name: 'Regímenes Especiales Electrónica',
    description: 'Para ventas exentas de ITBIS a Zonas Francas o leyes de incentivo.',
  },
  E45: {
    code: 'E45',
    name: 'Gubernamental Electrónica',
    description: 'Para facturación de bienes o servicios a instituciones del Estado Dominicano.',
  },
};

export const EVIDENCE_CATALOG: {
  tipo: EvidenceType;
  label: string;
  required: boolean;
  description: string;
}[] = [
  {
    tipo: 'cedula_frontal',
    label: 'Cédula del Representante (Frontal)',
    required: true,
    description: 'Fotografía o PDF legible de la cara frontal de la Cédula de Identidad y Electoral.',
  },
  {
    tipo: 'cedula_reverso',
    label: 'Cédula del Representante (Reverso)',
    required: true,
    description: 'Cara posterior de la cédula donde se visualiza el código de barras y fecha de expiración.',
  },
  {
    tipo: 'registro_mercantil',
    label: 'Registro Mercantil Vigente',
    required: true,
    description: 'Certificado emitido por la Cámara de Comercio y Producción donde conste el representante.',
  },
  {
    tipo: 'soporte_pago',
    label: 'Soporte de Pago (RD$15,000.00)',
    required: false,
    description: 'Comprobante de transferencia o depósito para validación y activación Full 100/100.',
  },
  {
    tipo: 'acta_nombramiento',
    label: 'Acta de Asamblea / Poder de Representación',
    required: false,
    description: 'Acta o poder notarial que designa y faculta al representante full 100/100 ante la DGII.',
  },
  {
    tipo: 'certificacion_rnc',
    label: 'Acta / Constancia de Inscripción RNC',
    required: false,
    description: 'Certificación de RNC descargada de la Oficina Virtual (OFV) de la DGII.',
  },
];
