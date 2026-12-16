import { useState } from 'react';
import { ArrowRight, FileCheck2, ShieldCheck, Sparkles } from 'lucide-react';

interface LandingViewProps {
  onStartWizard: () => void;
  onLoadDemoAndStart: () => void;
  onOpenPublicity: () => void;
  readinessPercentage: number;
  issuedCount: number;
}

export function LandingView({
  onStartWizard,
  onLoadDemoAndStart,
  onOpenPublicity,
  readinessPercentage,
  issuedCount,
}: LandingViewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <main className="max-w-[1380px] mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-14">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-8 sm:p-10">
          <div>
            <p className="text-xs font-medium text-teal-800 tracking-wide">
              República Dominicana · Facturador Gratuito DGII · Guía IA Sin Costo
            </p>
            <h1 className="mt-4 text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
              Afíliate al Facturador Gratuito DGII y emite tu primera e-CF hoy
            </h1>
            <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-xl">
              Completa el paso a paso guiado por inteligencia artificial gratuita, carga las evidencias de tu empresa (cédula y registro mercantil), nombra y afilia a tu representante legal full 100/100 y genera tu primera factura electrónica válida.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onStartWizard}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                {readinessPercentage > 0
                  ? 'Continuar paso a paso'
                  : 'Iniciar afiliación gratuita'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onLoadDemoAndStart}
              className="px-5 py-3 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Probar con empresa de ejemplo
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[300px] lg:min-h-[420px]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/hero_facturacion_dgii_1797379506052.jpg"
              alt="Escritorio corporativo moderno para gestión de facturación electrónica DGII en República Dominicana"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center text-white bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900">
              <FileCheck2 className="w-12 h-12 text-teal-300 mb-4" aria-hidden="true" />
              <p className="text-lg font-semibold">Portal de Afiliación e-CF DGII</p>
              <p className="mt-2 text-sm text-slate-300 max-w-sm">
                Validación documental, nombramiento de representante 100/100 y emisión de comprobantes electrónicos.
              </p>
            </div>
          )}
        </div>
      </section>

      <section
        aria-label="Resumen de avance y alcance"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-slate-200 rounded-xl p-6"
      >
        <div className="px-2">
          <p className="text-xs font-medium text-slate-500">Activación Full 100/100</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">RD$15,000</p>
          <p className="mt-1 text-xs text-slate-600">Pago único con validación</p>
        </div>
        <div className="px-2 border-l border-slate-100">
          <p className="text-xs font-medium text-slate-500">Asistencia con IA</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">100% Gratis</p>
          <p className="mt-1 text-xs text-slate-600">Guía paso a paso y evidencias</p>
        </div>
        <div className="px-2 lg:border-l border-slate-100">
          <p className="text-xs font-medium text-slate-500">Tu avance actual</p>
          <p className="mt-1 text-2xl font-bold text-teal-700 tabular-nums">
            {readinessPercentage}%
          </p>
          <p className="mt-1 text-xs text-slate-600">Listo para afiliación full</p>
        </div>
        <div className="px-2 border-l border-slate-100">
          <p className="text-xs font-medium text-slate-500">Facturas emitidas</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{issuedCount}</p>
          <p className="mt-1 text-xs text-slate-600">Comprobantes e-CF generados</p>
        </div>
      </section>

      <section className="space-y-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Cómo funciona el proceso completo 100/100
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Cada etapa valida los requisitos que exige la DGII para habilitar el Facturador Gratuito sin errores en tu expediente.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-mono font-semibold text-teal-700">01 · Contribuyente</p>
              <h3 className="mt-2 text-base font-semibold text-slate-900">
                Validación de RNC y Régimen
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Verificamos el dígito verificador de tu RNC o Cédula, razón social, domicilio fiscal y régimen tributario en RD.
              </p>
            </div>
          </article>

          <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-mono font-semibold text-teal-700">02 · Representante</p>
              <h3 className="mt-2 text-base font-semibold text-slate-900">
                Nombramiento Full 100/100
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Designas y afilias al representante legal con facultades completas para firma digital, OFV y emisión e-CF.
              </p>
            </div>
          </article>

          <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-mono font-semibold text-teal-700">03 · Evidencias y Pago</p>
              <h3 className="mt-2 text-base font-semibold text-slate-900">
                Cédula, Mercantil y Soporte
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Sube cédula, registro mercantil y soporte de pago RD$15,000; la IA valida documentos y el desarrollador aprueba tu activación.
              </p>
            </div>
          </article>

          <article className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-mono font-semibold text-teal-700">04 · Primera e-CF</p>
              <h3 className="mt-2 text-base font-semibold text-slate-900">
                Emisión de Factura Electrónica
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Genera tu comprobante E31, E32, E44 o E45 con cálculo automático de ITBIS, código de seguridad y QR imprimible.
              </p>
            </div>
          </article>
        </div>
      </section>

      <section className="bg-slate-900 text-white rounded-xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-medium text-teal-300">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Soporte directo: Lic. Pedro Baldera · licpedrobalderlicpedeoa@gmail.com · 1-829-771-7390</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            ¿Listo para afiliar tu representante y emitir tu primera factura DGII?
          </h2>
          <p className="text-sm text-slate-300">
            Crea tu usuario y clave, guarda tu historial protegido 100/100 y envía tu soporte de pago para aprobación inmediata.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenPublicity}
            className="px-4 py-3 text-sm font-medium text-white bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            Publicidad y compartir
          </button>
          <button
            type="button"
            onClick={onStartWizard}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <span>Entrar al asistente paso a paso</span>
          </button>
        </div>
      </section>
    </main>
  );
}
