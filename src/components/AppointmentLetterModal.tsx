import { Printer, X } from 'lucide-react';
import { CompanyOnboardingProfile } from '../types/dgii';
import { formatCedulaDisplay, formatRncDisplay } from '../utils/dgii';

interface AppointmentLetterModalProps {
  profile: CompanyOnboardingProfile;
  onClose: () => void;
}

export function AppointmentLetterModal({
  profile,
  onClose,
}: AppointmentLetterModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="letter-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="no-print px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="letter-modal-title" className="text-base font-semibold text-slate-900">
            Carta de Nombramiento y Afiliación Full 100/100
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Imprimir / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar vista de carta de nombramiento"
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="print-only-area p-8 overflow-y-auto text-sm text-slate-800 leading-relaxed space-y-5">
          <div className="border-b border-slate-200 pb-4 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-slate-500">
                DIRECCIÓN GENERAL DE IMPUESTOS INTERNOS (DGII)
              </p>
              <h3 className="mt-1 text-lg font-bold text-slate-900">
                DESIGNACIÓN Y AFILIACIÓN FULL 100/100 DE REPRESENTANTE LEGAL (e-CF)
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
              Fecha: {profile.repFechaNombramiento || new Date().toISOString().slice(0, 10)}
            </span>
          </div>

          <p>
            Señores:<br />
            <strong>Dirección General de Impuestos Internos (DGII)</strong><br />
            Gerencia de Facturación Electrónica · República Dominicana
          </p>

          <p>
            Por medio de la presente, la entidad contribuyente{' '}
            <strong>{profile.razonSocial || '[RAZÓN SOCIAL DEL CONTRIBUYENTE]'}</strong>,
            portadora del RNC No.{' '}
            <strong className="font-mono tabular-nums">
              {formatRncDisplay(profile.rnc) || '[0-00-00000-0]'}
            </strong>
            , acogida al régimen{' '}
            <strong>{profile.regimenTributario}</strong>, con domicilio fiscal en{' '}
            <strong>
              {profile.direccionFiscal || '[DIRECCIÓN FISCAL]'}, {profile.provincia}
            </strong>
            , hace constar formalmente el nombramiento y afiliación plena (100/100) como{' '}
            <strong>Representante Legal y Administrador de Facturación Electrónica (e-CF)</strong> a:
          </p>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block">Nombre Completo</span>
              <strong className="text-sm text-slate-900">
                {profile.repNombre || '[Nombre del Representante]'}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Cédula de Identidad y Electoral</span>
              <strong className="text-sm font-mono tabular-nums text-slate-900">
                {formatCedulaDisplay(profile.repCedula) || '[000-0000000-0]'}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Cargo / Calidad</span>
              <strong className="text-slate-900">{profile.repCargo || 'Gerente General'}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Acta / Poder Referencia</span>
              <strong className="font-mono text-slate-900">
                {profile.repPoderNumero || 'Nombramiento Directo / Registro Mercantil'}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Correo Autorizado OFV</span>
              <strong className="text-slate-900">{profile.repEmail || profile.correoNotificaciones || '—'}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Alcance de Facultades</span>
              <strong className="text-teal-800">
                {profile.repFacultadFull
                  ? 'Afiliación Full 100/100 (Emisión, Firma y Gestión e-NCF)'
                  : 'Pendiente de facultar al 100%'}
              </strong>
            </div>
          </div>

          <p>
            El representante designado queda facultado al 100/100 para gestionar la afiliación al{' '}
            <strong>Facturador Gratuito DGII</strong>, administrar el acceso en la Oficina Virtual (OFV), vincular el certificado de Firma Digital, solicitar secuencias de Comprobantes Fiscales Electrónicos (e-NCF E31, E32, E44, E45) y emitir, firmar y remitir facturas electrónicas válidas ante la Administración Tributaria.
          </p>

          <div className="pt-8 grid grid-cols-2 gap-8 text-xs text-slate-600">
            <div className="border-t border-slate-300 pt-2">
              <p className="font-semibold text-slate-900">
                {profile.repNombre || 'Representante Legal Designado'}
              </p>
              <p>Cédula: {formatCedulaDisplay(profile.repCedula) || '—'}</p>
            </div>
            <div className="border-t border-slate-300 pt-2">
              <p className="font-semibold text-slate-900">
                {profile.razonSocial || 'Entidad Contribuyente'}
              </p>
              <p>RNC: {formatRncDisplay(profile.rnc) || '—'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
