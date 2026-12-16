import { DEVELOPER_CONTACT, SERVICE_FEE_DOP } from '../types/dgii';
import { formatCurrencyDop } from './dgii';

export type CampaignAudience =
  | 'pymes'
  | 'independientes'
  | 'contadores'
  | 'lanzamiento';

export const CAMPAIGN_AUDIENCES: {
  id: CampaignAudience;
  label: string;
  description: string;
}[] = [
  {
    id: 'lanzamiento',
    label: 'Lanzamiento General RD',
    description: 'Empresas y contribuyentes listos para facturar en línea hoy.',
  },
  {
    id: 'pymes',
    label: 'Pymes y Comercios SRL',
    description: 'Sociedades con RNC que requieren nombrar representante 100/100.',
  },
  {
    id: 'independientes',
    label: 'Profesionales Independientes',
    description: 'Personas físicas con cédula que emiten E31/E32 sin complicaciones.',
  },
  {
    id: 'contadores',
    label: 'Contadores y Colaboradores',
    description: 'Asesores fiscales que gestionan múltiples expedientes DGII.',
  },
];

export interface SocialCampaignPack {
  audience: CampaignAudience;
  headline: string;
  subheadline: string;
  whatsappMessage: string;
  facebookPost: string;
  instagramCaption: string;
  reelsScript: string;
  linkedinPost: string;
  xPost: string;
  hashtags: string[];
  generatedByAi: boolean;
  generatedAt: string;
}

export interface SocialShareLinks {
  whatsapp: string;
  facebook: string;
  linkedin: string;
  x: string;
  telegram: string;
  email: string;
}

export interface LaunchCheckItem {
  id: string;
  label: string;
  ready: boolean;
  detail: string;
}

export function buildTrackableShareUrl(
  baseUrl: string,
  source: string,
): string {
  const fallback = 'https://ais-pre-riwk5tksa72khef6buqpdb-182188652662.us-west2.run.app';
  const raw = (baseUrl || '').trim() || fallback;
  try {
    const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    url.searchParams.set('utm_source', source);
    url.searchParams.set('utm_medium', 'social');
    url.searchParams.set('utm_campaign', 'facturaya_dgii');
    return url.toString();
  } catch {
    return fallback;
  }
}

export function buildSocialShareLinks(
  baseUrl: string,
  pack: SocialCampaignPack,
): SocialShareLinks {
  const waUrl = buildTrackableShareUrl(baseUrl, 'whatsapp');
  const fbUrl = buildTrackableShareUrl(baseUrl, 'facebook');
  const liUrl = buildTrackableShareUrl(baseUrl, 'linkedin');
  const xUrl = buildTrackableShareUrl(baseUrl, 'x');
  const tgUrl = buildTrackableShareUrl(baseUrl, 'telegram');
  const mailUrl = buildTrackableShareUrl(baseUrl, 'email');

  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(
      `${pack.whatsappMessage}\n\nRegístrate aquí: ${waUrl}`,
    )}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
      fbUrl,
    )}&quote=${encodeURIComponent(pack.headline)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
      liUrl,
    )}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(
      pack.xPost,
    )}&url=${encodeURIComponent(xUrl)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(
      tgUrl,
    )}&text=${encodeURIComponent(pack.headline)}`,
    email: `mailto:?subject=${encodeURIComponent(
      pack.headline,
    )}&body=${encodeURIComponent(
      `${pack.whatsappMessage}\n\nEnlace directo de registro: ${mailUrl}`,
    )}`,
  };
}

export function createDefaultCampaignPack(
  audience: CampaignAudience,
  shareUrl: string,
): SocialCampaignPack {
  const priceText = formatCurrencyDop(SERVICE_FEE_DOP, 'DOP');
  const cleanUrl = buildTrackableShareUrl(shareUrl, 'registro');

  const audienceLead: Record<CampaignAudience, string> = {
    lanzamiento: 'Activa hoy tu empresa en el Facturador Gratuito de la DGII paso a paso con Inteligencia Artificial gratuita.',
    pymes: '¿Tu SRL o EIRL aún no emite Comprobantes Fiscales Electrónicos (e-CF)? Habilita tu representante 100/100 sin enredos.',
    independientes: 'Si eres profesional independiente o persona física en RD, afíliate al Facturador Gratuito DGII con tu cédula en minutos.',
    contadores: 'Contadores y firmas en RD: gestiona el expediente completo, evidencias con IA y cartas de nombramiento 100/100 para tus clientes.',
  };

  return {
    audience,
    headline: 'Afíliate al Facturador Gratuito DGII y emite tu primera e-CF hoy',
    subheadline: audienceLead[audience],
    whatsappMessage:
      `🚀 *FacturaYa DGII — Lanzamiento Oficial RD*\n\n${audienceLead[audience]}\n\n` +
      `✅ Validación instantánea de RNC/Cédula\n` +
      `✅ Carga y lectura IA gratuita de Cédula y Registro Mercantil\n` +
      `✅ Carta de Nombramiento y Afiliación Full 100/100\n` +
      `✅ Emisión inmediata de tu primera factura electrónica e-CF (E31, E32, E44, E45)\n\n` +
      `💳 Activación completa: *${priceText}* (o acceso de colaborador/cortesía previa validación)\n` +
      `📞 Soporte directo: ${DEVELOPER_CONTACT.name} · ${DEVELOPER_CONTACT.phoneDisplay}\n` +
      `📧 ${DEVELOPER_CONTACT.email}`,
    facebookPost:
      `¡Empieza a facturar electrónicamente ante la DGII sin complicaciones!\n\n` +
      `${audienceLead[audience]}\n\n` +
      `Con FacturaYa DGII completas el registro paso a paso con Asistente IA gratuito: validas tu RNC, subes tu cédula y registro mercantil, generas tu carta de Representante Full 100/100, subes tu comprobante (${priceText}) y emites tu primera e-CF con código QR.\n\n` +
      `Regístrate aquí: ${cleanUrl}\n` +
      `Contacto directo: ${DEVELOPER_CONTACT.name} · WhatsApp/Tel: ${DEVELOPER_CONTACT.phoneDisplay}`,
    instagramCaption:
      `Tu empresa lista para la Facturación Electrónica DGII hoy 🇩🇴✨\n\n` +
      `${audienceLead[audience]}\n\n` +
      `Qué incluye FacturaYa DGII:\n` +
      `1. Guía IA gratuita en cada paso.\n` +
      `2. Validación de RNC, cédula y registro mercantil.\n` +
      `3. Poder de Representante Full 100/100.\n` +
      `4. Emisión de tu primera e-CF con QR válido.\n\n` +
      `Inversión única de activación: ${priceText}.\n` +
      `Escríbenos al ${DEVELOPER_CONTACT.phoneDisplay} o regístrate en el enlace de nuestra bio.`,
    reelsScript:
      `[0-3s Gancho]: ¿Todavía no tienes activo el Facturador Gratuito de la DGII en República Dominicana?\n` +
      `[4-12s Problema/Solución]: En FacturaYa DGII nuestra IA gratuita te guía paso a paso: validas tu RNC, subes tu cédula y registro mercantil y nombras tu representante Full 100/100.\n` +
      `[13-22s Oferta]: Regístrate hoy con activación única de ${priceText}, valida tu pago directo con el ${DEVELOPER_CONTACT.name} y emite tu primera factura e-CF.\n` +
      `[23-30s Cierre]: Haz clic en el enlace del perfil o escríbenos al ${DEVELOPER_CONTACT.phoneDisplay}.`,
    linkedinPost:
      `Transformación fiscal en República Dominicana: presentamos FacturaYa DGII, una plataforma guiada por Inteligencia Artificial gratuita para acelerar la adopción del Facturador Gratuito e-CF de la DGII.\n\n` +
      `${audienceLead[audience]}\n\n` +
      `Incluye validación de dígitos verificadores RNC/Cédula, bóveda documental verificada por IA, carta formal de Representante Legal Full 100/100 y activación supervisada (${priceText}).\n\n` +
      `Accede aquí: ${cleanUrl}`,
    xPost:
      `Afíliate al Facturador Gratuito DGII 🇩🇴 paso a paso con IA gratis: valida RNC, sube cédula/registro mercantil, nombra representante 100/100 y emite tu primera e-CF hoy (${priceText}).`,
    hashtags: [
      '#FacturacionElectronicaRD',
      '#DGII',
      '#eCF',
      '#PymesRD',
      '#EmprendedoresRD',
      '#ContabilidadRD',
    ],
    generatedByAi: false,
    generatedAt: new Date().toISOString(),
  };
}

export function computeLaunchReadiness(params: {
  seoMetaDetected: boolean;
  serverHealthy: boolean;
  campaignGenerated: boolean;
  shareUrlValid: boolean;
}): { items: LaunchCheckItem[]; percentage: number } {
  const items: LaunchCheckItem[] = [
    {
      id: 'seo_cards',
      label: 'Tarjetas OpenGraph, Twitter/X y Schema.org activas',
      ready: params.seoMetaDetected,
      detail: 'Permite vistas previas ricas al compartir en Facebook, WhatsApp y LinkedIn.',
    },
    {
      id: 'server_live',
      label: 'Servidor en línea y API IA operativa',
      ready: params.serverHealthy,
      detail: 'Endpoint /api/health respondiendo correctamente en producción.',
    },
    {
      id: 'campaign_pack',
      label: 'Campaña publicitaria multi-red creada',
      ready: params.campaignGenerated,
      detail: 'Copies listos para WhatsApp, Facebook, Instagram, Reels, LinkedIn y X.',
    },
    {
      id: 'share_url',
      label: 'Enlace público con rastreo UTM configurado',
      ready: params.shareUrlValid,
      detail: 'Listo para recibir registros RD$15,000 y solicitudes de aprobación.',
    },
  ];

  const readyCount = items.filter((item) => item.ready).length;
  const percentage = Math.round((readyCount / items.length) * 100);
  return { items, percentage };
}
