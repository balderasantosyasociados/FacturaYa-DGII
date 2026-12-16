import { useMemo, useState } from 'react';
import { Eye, FileCheck2, Search } from 'lucide-react';
import { EcfType, ElectronicInvoice } from '../types/dgii';
import { formatCurrencyDop, formatRncDisplay } from '../utils/dgii';

interface InvoicesViewProps {
  invoices: ElectronicInvoice[];
  onGoToEmit: () => void;
  onSelectInvoice: (invoice: ElectronicInvoice) => void;
}

export function InvoicesView({
  invoices,
  onGoToEmit,
  onSelectInvoice,
}: InvoicesViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | EcfType>('ALL');

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (typeFilter !== 'ALL' && inv.tipoEcf !== typeFilter) return false;
      if (!q) return true;
      return (
        inv.eNcf.toLowerCase().includes(q) ||
        inv.compradorNombre.toLowerCase().includes(q) ||
        inv.compradorRnc.toLowerCase().includes(q)
      );
    });
  }, [invoices, searchTerm, typeFilter]);

  const filterOptions: { id: 'ALL' | EcfType; label: string }[] = [
    { id: 'ALL', label: 'Todos' },
    { id: 'E31', label: 'E31 Crédito' },
    { id: 'E32', label: 'E32 Consumo' },
    { id: 'E44', label: 'E44 Especial' },
    { id: 'E45', label: 'E45 Estado' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Comprobantes Fiscales Electrónicos (e-CF)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Historial de facturas emitidas y aceptadas en tu Facturador Gratuito DGII.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToEmit}
          className="px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Emitir nueva factura e-CF
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <label htmlFor="invoice-search" className="sr-only">
            Buscar por e-NCF, comprador o RNC
          </label>
          <input
            id="invoice-search"
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por e-NCF, RNC o cliente..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:border-teal-700"
          />
        </div>

        <div
          role="group"
          aria-label="Filtrar por tipo de comprobante"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
        >
          {filterOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTypeFilter(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === opt.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <FileCheck2 className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            {invoices.length === 0
              ? 'Aún no has emitido tu primera factura electrónica'
              : 'No hay comprobantes que coincidan con tu búsqueda'}
          </h2>
          <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
            {invoices.length === 0
              ? 'Completa los pasos de afiliación 100/100 de tu empresa y representante para generar tu primer e-NCF válido.'
              : 'Prueba limpiando los filtros o buscando otro número de e-NCF o cliente.'}
          </p>
          {invoices.length === 0 && (
            <button
              type="button"
              onClick={onGoToEmit}
              className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Ir al paso de emisión e-CF
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <th className="py-3 px-4 font-semibold">e-NCF</th>
                  <th className="py-3 px-4 font-semibold">Tipo</th>
                  <th className="py-3 px-4 font-semibold">Comprador</th>
                  <th className="py-3 px-4 font-semibold">Fecha</th>
                  <th className="py-3 px-4 font-semibold text-right">ITBIS</th>
                  <th className="py-3 px-4 font-semibold text-right">Total</th>
                  <th className="py-3 px-4 font-semibold">Estado</th>
                  <th className="py-3 px-4 font-semibold text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {inv.eNcf}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {inv.tipoEcf}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 truncate max-w-[220px]">
                        {inv.compradorNombre}
                      </p>
                      <p className="text-xs font-mono text-slate-500 tabular-nums">
                        {inv.compradorRnc
                          ? formatRncDisplay(inv.compradorRnc)
                          : 'Consumidor Final'}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {inv.fechaEmision}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatCurrencyDop(inv.itbisTotal, inv.moneda)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatCurrencyDop(inv.total, inv.moneda)}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-teal-800 whitespace-nowrap">
                      {inv.estadoDgii}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectInvoice(inv)}
                        aria-label={`Ver e-CF ${inv.eNcf}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Ver e-CF</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
