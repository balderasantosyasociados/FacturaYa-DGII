import { Printer, X, CheckCircle2 } from 'lucide-react';
import { ElectronicInvoice } from '../types/dgii';
import { formatCurrencyDop, formatRncDisplay } from '../utils/dgii';

interface InvoicePreviewModalProps {
  invoice: ElectronicInvoice;
  onClose: () => void;
}

function DeterministicQrSvg({ seed }: { seed: string }) {
  const size = 9;
  const cells: boolean[] = [];
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const isCorner =
        (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      if (isCorner) {
        cells.push(true);
      } else {
        const bit = ((hash >> ((r * size + c) % 24)) ^ (r * 7 + c * 13)) & 1;
        cells.push(bit === 1);
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-24 h-24 border border-slate-200 p-1 bg-white rounded"
      role="img"
      aria-label={`Código QR de verificación DGII para ${seed}`}
    >
      {cells.map((filled, idx) =>
        filled ? (
          <rect
            key={idx}
            x={idx % size}
            y={Math.floor(idx / size)}
            width={0.9}
            height={0.9}
            fill="#0f172a"
          />
        ) : null,
      )}
    </svg>
  );
}

export function InvoicePreviewModal({ invoice, onClose }: InvoicePreviewModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ecf-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="no-print px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <h2 id="ecf-modal-title" className="text-base font-semibold text-slate-900">
              Representación Impresa e-CF · {invoice.eNcf}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Imprimir / Guardar PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar representación impresa e-CF"
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="print-only-area p-8 overflow-y-auto space-y-6 text-sm">
          <div className="flex flex-col sm:flex-row justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <p className="text-lg font-bold text-slate-900">{invoice.emisorRazonSocial}</p>
              <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                RNC Emisor: {formatRncDisplay(invoice.emisorRnc)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Emitido mediante Facturador Gratuito DGII · República Dominicana
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-medium text-teal-800">{invoice.tipoNombre}</p>
              <p className="text-xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
                {invoice.eNcf}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                Fecha Emisión: {invoice.fechaEmision}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4">
            <div>
              <p className="text-xs text-slate-500">Razón Social / Nombre del Comprador</p>
              <p className="font-semibold text-slate-900 mt-0.5">{invoice.compradorNombre}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">RNC / Cédula del Comprador</p>
              <p className="font-mono text-slate-900 mt-0.5 tabular-nums">
                {invoice.compradorRnc ? formatRncDisplay(invoice.compradorRnc) : 'Consumidor Final'}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-3 font-medium">Descripción del Bien o Servicio</th>
                  <th className="py-2.5 px-3 font-medium text-right">Cant.</th>
                  <th className="py-2.5 px-3 font-medium text-right">Precio Unit.</th>
                  <th className="py-2.5 px-3 font-medium text-right">Desc.</th>
                  <th className="py-2.5 px-3 font-medium text-right">ITBIS</th>
                  <th className="py-2.5 px-3 font-medium text-right">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items.map((item) => {
                  const net = Math.max(0, item.cantidad * item.precioUnitario - item.descuento);
                  return (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3 text-slate-900">{item.descripcion}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {item.cantidad}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatCurrencyDop(item.precioUnitario, invoice.moneda)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatCurrencyDop(item.descuento, invoice.moneda)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {item.tasaItbis}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-medium text-slate-900 tabular-nums">
                        {formatCurrencyDop(net, invoice.moneda)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6 pt-2">
            <div className="flex items-center gap-4">
              <DeterministicQrSvg seed={`${invoice.eNcf}-${invoice.codigoSeguridad}`} />
              <div className="space-y-1 text-xs">
                <p className="text-slate-500">
                  Estado DGII: <strong className="text-teal-800">{invoice.estadoDgii}</strong>
                </p>
                <p className="text-slate-600 font-mono tabular-nums">
                  Código de Seguridad: <strong>{invoice.codigoSeguridad}</strong>
                </p>
                <p className="text-slate-600 font-mono tabular-nums">
                  TrackID: {invoice.trackIdDgii}
                </p>
              </div>
            </div>

            <div className="w-full sm:w-64 space-y-2 text-xs border border-slate-200 rounded-lg p-4 bg-slate-50">
              <div className="flex justify-between">
                <span className="text-slate-600">Subtotal Gravado/Exento</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatCurrencyDop(invoice.subtotal, invoice.moneda)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Total ITBIS</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatCurrencyDop(invoice.itbisTotal, invoice.moneda)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold text-slate-900">
                <span>Total Facturado</span>
                <span className="font-mono tabular-nums">
                  {formatCurrencyDop(invoice.total, invoice.moneda)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
