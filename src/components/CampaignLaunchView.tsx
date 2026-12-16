import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Megaphone,
  RefreshCw,
  Share2,
  Sparkles,
} from 'lucide-react';
import { DEVELOPER_CONTACT, SERVICE_FEE_DOP } from '../types/dgii';
import { formatCurrencyDop } from '../utils/dgii';
import {
  buildSocialShareLinks,
  buildTrackableShareUrl,
  CAMPAIGN_AUDIENCES,
  CampaignAudience,
  computeLaunchReadiness,
  createDefaultCampaignPack,
  SocialCampaignPack,
} from '../utils/marketing';

const CAMPAIGN_STORAGE_KEY = 'facturaya_dgii_campaign_v1';
const BANNER_IMAGE_SRC = '/src/assets/images/promo_dgii_social_banner_1797381755887.jpg';
const SQUARE_IMAGE_SRC = '/src/assets/images/promo_dgii_square_ad_1797381755906.jpg';
const SHARED_PUBLIC_FALLBACK =
  'https://ais-pre-riwk5tksa72khef6buqpdb-182188652662.us-west2.run.app';

interface CampaignLaunchViewProps {
  onGoToWizard: () => void;
  onGoToPayment: () => void;
}

function getDefaultPublicUrl(): string {
  if (typeof window === 'undefined') return SHARED_PUBLIC_FALLBACK;
  const origin = window.location.origin;
  if (origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1')) {
    return SHARED_PUBLIC_FALLBACK;
  }
  return origin;
}

function loadSavedCampaign(): SocialCampaignPack | null {
  try {
    const raw = localStorage.getItem(CAMPAIGN_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SocialCampaignPack;
  } catch {
    return null;
  }
}

export function CampaignLaunchView({
  onGoToWizard,
  onGoToPayment,
}: CampaignLaunchViewProps) {
  const [shareUrl, setShareUrl] = useState<string>(() => getDefaultPublicUrl());
  const [audience, setAudience] = useState<CampaignAudience>(() => {
    const saved = loadSavedCampaign();
    return saved?.audience ?? 'lanzamiento';
  });
  const [customAngle, setCustomAngle] = useState('');
  const [campaign, setCampaign] = useState<SocialCampaignPack>(() => {
    const saved = loadSavedCampaign();
    return saved ?? createDefaultCampaignPack('lanzamiento', getDefaultPublicUrl());
  });
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [serverHealthy, setServerHealthy] = useState(false);
  const [aiServerReady, setAiServerReady] = useState(false);
  const [seoReady, setSeoReady] = useState(false);
  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const [squareImgFailed, setSquareImgFailed] = useState(false);
  const autoTriggeredRef = useRef(false);

  const shareLinks = useMemo(
    () => buildSocialShareLinks(shareUrl, campaign),
    [shareUrl, campaign],
  );

  const trackableMainUrl = useMemo(
    () => buildTrackableShareUrl(shareUrl, 'social_bio'),
    [shareUrl],
  );

  const launchCheck = useMemo(
    () =>
      computeLaunchReadiness({
        seoMetaDetected: seoReady,
        serverHealthy,
        campaignGenerated: Boolean(campaign.headline && campaign.whatsappMessage),
        shareUrlValid:
          shareUrl.startsWith('https://') || shareUrl.startsWith('http://'),
      }),
    [seoReady, serverHealthy, campaign, shareUrl],
  );

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  const handleGenerateCampaign = async (targetAudience = audience) => {
    setGenerating(true);
    setGenError(null);
    try {
      const res = await fetch('/api/ai/generate-campaign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audience: targetAudience,
          shareUrl: trackableMainUrl,
          customAngle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo generar la campaña.');
      }
      const nextPack: SocialCampaignPack = {
        audience: targetAudience,
        headline: data.headline,
        subheadline: data.subheadline,
        whatsappMessage: data.whatsappMessage,
        facebookPost: data.facebookPost,
        instagramCaption: data.instagramCaption,
        reelsScript: data.reelsScript,
        linkedinPost: data.linkedinPost,
        xPost: data.xPost,
        hashtags: data.hashtags || [],
        generatedByAi: true,
        generatedAt: data.generatedAt || new Date().toISOString(),
      };
      setCampaign(nextPack);
      try {
        localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(nextPack));
      } catch {
        // Ignore storage quota errors
      }
    } catch (err) {
      setGenError(
        err instanceof Error
          ? err.message
          : 'Error generando publicidad automática con IA.',
      );
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const hasOg = Boolean(document.querySelector('meta[property="og:title"]'));
      const hasTwitter = Boolean(document.querySelector('meta[name="twitter:card"]'));
      const hasJsonLd = Boolean(
        document.querySelector('script[type="application/ld+json"]'),
      );
      setSeoReady(hasOg && hasTwitter && hasJsonLd);
    }

    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => {
        setServerHealthy(Boolean(d?.ok));
        setAiServerReady(Boolean(d?.aiConfigured));
      })
      .catch(() => {
        setServerHealthy(false);
      });

    if (!autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      const saved = loadSavedCampaign();
      if (!saved || !saved.generatedByAi) {
        handleGenerateCampaign(audience);
      }
    }
  }, []);

  const handleAudienceSwitch = (nextAud: CampaignAudience) => {
    setAudience(nextAud);
    setCampaign(createDefaultCampaignPack(nextAud, shareUrl));
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: campaign.headline,
          text: campaign.instagramCaption,
          url: trackableMainUrl,
        });
        return;
      } catch {
        // User cancelled or share unavailable
      }
    }
    await copyText('ig_bundle', `${campaign.instagramCaption}\n\n${trackableMainUrl}`);
  };

  const deployCommands = `git init\ngit add .\ngit commit -m "Lanzamiento FacturaYa DGII con Publicidad IA y RD$15,000"\ngit branch -M main\ngit remote add origin <TU_REPOSITORIO_GITHUB>\ngit push -u origin main`;

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-teal-800">
              Marketing Automático IA · Difusión Multi-Red y Lanzamiento en Línea
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 tracking-tight">
              Publicidad Automática y Compartir en Redes Sociales
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Genera anuncios listos para Facebook, WhatsApp, Instagram, Reels, LinkedIn y X con tarjetas OpenGraph y enlace directo de registro.
            </p>
          </div>

          <button
            type="button"
            disabled={generating}
            onClick={() => handleGenerateCampaign(audience)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {generating ? 'Creando publicidad IA...' : 'Generar Publicidad con IA'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-7">
            <label
              htmlFor="share-public-url"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Enlace Público de Registro (Render / AI Studio / Streamlit)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="share-public-url"
                type="url"
                value={shareUrl}
                onChange={(e) => setShareUrl(e.target.value)}
                placeholder="https://tu-sistema-facturaya.onrender.com"
                className="flex-1 min-w-0 px-3.5 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30"
              />
              <button
                type="button"
                onClick={() => copyText('main_url', trackableMainUrl)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === 'main_url' ? (
                  <Check className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedKey === 'main_url' ? 'Copiado' : 'Copiar link'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <label
              htmlFor="campaign-angle"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Enfoque opcional para la siguiente campaña IA
            </label>
            <input
              id="campaign-angle"
              type="text"
              value={customAngle}
              onChange={(e) => setCustomAngle(e.target.value)}
              placeholder="Ej. Promoción lanzamiento RD$15,000 con asesoría hoy"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
          {CAMPAIGN_AUDIENCES.map((aud) => (
            <button
              key={aud.id}
              type="button"
              onClick={() => handleAudienceSwitch(aud.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                audience === aud.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {aud.label}
            </button>
          ))}
        </div>

        {genError && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
            {genError} (Se mantiene activa la campaña base lista para compartir.)
          </p>
        )}

        <div className="bg-slate-900 text-white rounded-xl p-6 flex flex-col gap-4">
          <div className="space-y-1.5">
            <p className="text-xs text-teal-300 font-medium">
              {campaign.generatedByAi
                ? 'Publicidad generada por IA lista para publicar'
                : 'Plantilla oficial lista para compartir (actualizando con IA)'}
            </p>
            <h2 className="text-xl font-bold tracking-tight [text-wrap:balance]">
              {campaign.headline}
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl">{campaign.subheadline}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-800">
            <a
              href={shareLinks.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-600 whitespace-nowrap"
            >
              <span>WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <a
              href={shareLinks.facebook}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 whitespace-nowrap"
            >
              <span>Facebook</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 whitespace-nowrap cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Instagram / Apps</span>
            </button>
            <a
              href={shareLinks.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 whitespace-nowrap"
            >
              <span>LinkedIn</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <a
              href={shareLinks.x}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 whitespace-nowrap"
            >
              <span>X / Twitter</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* Visual Ad Creatives */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <article className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Creativo 16:9 · Facebook, LinkedIn y Vista Previa WhatsApp
              </h2>
              <p className="text-xs text-slate-500">
                Configurado también como imagen OpenGraph automática del sitio.
              </p>
            </div>
            <a
              href={BANNER_IMAGE_SRC}
              download="facturaya-dgii-banner-16x9.jpg"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Descargar 16:9</span>
            </a>
          </div>

          <div className="aspect-video rounded-lg overflow-hidden border border-slate-200 bg-slate-900">
            {!bannerImgFailed ? (
              <img
                src={BANNER_IMAGE_SRC}
                alt="Anuncio promocional horizontal FacturaYa DGII República Dominicana"
                referrerPolicy="no-referrer"
                onError={() => setBannerImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white bg-gradient-to-br from-slate-900 to-teal-900">
                <Megaphone className="w-10 h-10 text-teal-300 mb-3" aria-hidden="true" />
                <p className="text-base font-bold">FacturaYa DGII · {formatCurrencyDop(SERVICE_FEE_DOP, 'DOP')}</p>
                <p className="text-xs text-slate-300 mt-1">Banner promocional 16:9</p>
              </div>
            )}
          </div>
        </article>

        <article className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Creativo 1:1 · Instagram Feed y Estados
              </h2>
              <p className="text-xs text-slate-500">
                Descarga la imagen cuadrada y pega el copy para Instagram.
              </p>
            </div>
            <a
              href={SQUARE_IMAGE_SRC}
              download="facturaya-dgii-instagram-1x1.jpg"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Descargar 1:1</span>
            </a>
          </div>

          <div className="aspect-square max-h-[290px] mx-auto rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
            {!squareImgFailed ? (
              <img
                src={SQUARE_IMAGE_SRC}
                alt="Creativo cuadrado para Instagram y Estados de WhatsApp de FacturaYa DGII"
                referrerPolicy="no-referrer"
                onError={() => setSquareImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-800 bg-slate-100">
                <Megaphone className="w-10 h-10 text-teal-700 mb-3" aria-hidden="true" />
                <p className="text-sm font-bold">FacturaYa DGII · Instagram 1:1</p>
              </div>
            )}
          </div>
        </article>
      </section>

      {/* Channel Copy Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[
          {
            id: 'wa',
            title: 'WhatsApp / Grupos y Estados',
            body: campaign.whatsappMessage,
            actionHref: shareLinks.whatsapp,
            actionLabel: 'Abrir en WhatsApp',
          },
          {
            id: 'fb',
            title: 'Facebook / Página Comercial y Ads',
            body: `${campaign.facebookPost}\n\n${campaign.hashtags.join(' ')}`,
            actionHref: shareLinks.facebook,
            actionLabel: 'Compartir en Facebook',
          },
          {
            id: 'ig',
            title: 'Instagram Feed + Guion Reel (30s)',
            body: `${campaign.instagramCaption}\n\n--- GUION REEL / TIKTOK ---\n${campaign.reelsScript}\n\n${campaign.hashtags.join(' ')}`,
            onActionClick: handleNativeShare,
            actionLabel: 'Compartir / Copiar para IG',
          },
          {
            id: 'li',
            title: 'LinkedIn y X / Twitter',
            body: `${campaign.linkedinPost}\n\n--- VERSIÓN X / TWITTER ---\n${campaign.xPost}`,
            actionHref: shareLinks.linkedin,
            actionLabel: 'Compartir en LinkedIn',
          },
        ].map((card) => (
          <article
            key={card.id}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{card.title}</h3>
                <button
                  type="button"
                  onClick={() => copyText(card.id, card.body)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer whitespace-nowrap"
                >
                  {copiedKey === card.id ? (
                    <Check className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedKey === card.id ? 'Copiado' : 'Copiar texto'}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap break-words font-sans text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-100 rounded-lg p-3.5 max-h-56 overflow-y-auto">
                {card.body}
              </pre>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
              <span className="text-slate-500">
                Contacto incluido: {DEVELOPER_CONTACT.phoneDisplay}
              </span>
              {card.actionHref ? (
                <a
                  href={card.actionHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-teal-800 hover:underline whitespace-nowrap"
                >
                  <span>{card.actionLabel}</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={card.onActionClick}
                  className="inline-flex items-center gap-1 font-semibold text-teal-800 hover:underline whitespace-nowrap cursor-pointer"
                >
                  <span>{card.actionLabel}</span>
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </article>
        ))}
      </section>

      {/* Autonomous Launch Readiness & GitHub / Render / Streamlit Pack */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Centro de Lanzamiento Autónomo y Despliegue Multi-Plataforma
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Verificación en vivo de estado operativo, tarjetas sociales, GitHub, Render (`render.yaml`) y Streamlit (`streamlit_app.py`).
            </p>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <p className="text-xs text-slate-500">Preparación de lanzamiento</p>
            <p className="text-xl font-bold font-mono tabular-nums text-teal-700">
              {launchCheck.percentage}%
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {launchCheck.items.map((item) => (
            <div
              key={item.id}
              className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-start gap-3"
            >
              <CheckCircle2
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  item.ready ? 'text-teal-700' : 'text-amber-600'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900">{item.label}</p>
                <p className="text-xs text-slate-600 mt-0.5">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Globe className="w-4 h-4 text-teal-700" aria-hidden="true" />
              <span>
                Comandos para subir a GitHub y activar Render + Streamlit automático
                {aiServerReady ? ' (Gemini IA verificado)' : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => copyText('git_cmds', deployCommands)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer w-fit"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copiedKey === 'git_cmds' ? 'Comandos copiados' : 'Copiar comandos GitHub'}</span>
            </button>
          </div>
          <pre className="text-xs font-mono text-slate-800 bg-white border border-slate-200 rounded-lg p-3.5 overflow-x-auto">
            {deployCommands}
          </pre>
          <p className="text-xs text-slate-600">
            Al conectar el repositorio en Render se detectará automáticamente <strong>render.yaml</strong> (configura `GEMINI_API_KEY` en Render) y en Streamlit Cloud selecciona <strong>streamlit_app.py</strong> apuntando a tu URL pública.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onGoToWizard}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Probar flujo de registro paso a paso
            </button>
            <button
              type="button"
              onClick={onGoToPayment}
              className="px-4 py-2 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 cursor-pointer"
            >
              Ir a Registro de Pago RD$15,000
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleGenerateCampaign(audience)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Actualizar estado y campaña</span>
          </button>
        </div>
      </section>
    </div>
  );
}
