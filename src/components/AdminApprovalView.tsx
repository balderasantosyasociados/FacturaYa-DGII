import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  ApprovalStatus,
  ApprovalTier,
  DEVELOPER_CONTACT,
  ServiceActivationRequest,
} from '../types/dgii';
import {
  formatCurrencyDop,
  formatRncDisplay,
  getApprovalTierLabel,
  isAdminEmail,
} from '../utils/dgii';

interface AdminApprovalViewProps {
  userEmail?: string | null;
  emailVerified?: boolean;
  localRequest: ServiceActivationRequest | null;
  onLoadAllRequests: () => Promise<ServiceActivationRequest[]>;
  onApproveRequest: (
    requestId: string,
    status: ApprovalStatus,
    tier: ApprovalTier,
    notes: string,
  ) => Promise<void>;
  onSignInAdmin: () => Promise<void>;
}

export function AdminApprovalView({
  userEmail,
  emailVerified,
  localRequest,
  onLoadAllRequests,
  onApproveRequest,
  onSignInAdmin,
}: AdminApprovalViewProps) {
  const isAdmin = isAdminEmail(userEmail) && Boolean(emailVerified);
  const [requests, setRequests] = useState<ServiceActivationRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [filterStatus, setFilterStatus] = useState<'ALL' | ApprovalStatus>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchRequests = async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const list = await onLoadAllRequests();
      setRequests(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las solicitudes de activación.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [isAdmin]);

  const combinedRequests = (() => {
    const map = new Map<string, ServiceActivationRequest>();
    for (const r of requests) map.set(r.id, r);
    if (localRequest && !map.has(localRequest.id)) {
      map.set(localRequest.id, localRequest);
    }
    return Array.from(map.values()).filter((r) =>
      filterStatus === 'ALL' ? true : r.approvalStatus === filterStatus,
    );
  })();

  const handleDecision = async (
    reqItem: ServiceActivationRequest,
    status: ApprovalStatus,
    tier: ApprovalTier,
  ) => {
    setBusyId(reqItem.id);
    setError(null);
    try {
      const note = notesById[reqItem.id] ?? reqItem.adminNotes ?? '';
      await onApproveRequest(reqItem.id, status, tier, note);
      setRequests((prev) =>
        prev.map((item) =>
          item.id === reqItem.id
            ? {
                ...item,
                approvalStatus: status,
                approvalTier: tier,
                adminNotes: note,
                approvedBy: userEmail || DEVELOPER_CONTACT.name,
              }
            : item,
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error aplicando aprobación.',
      );
    } finally {
      setBusyId(null);
    }
  };

  if (!isAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-xl mx-auto text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-slate-700 mx-auto" aria-hidden="true" />
        <h1 className="text-xl font-bold text-slate-900">
          Panel de Validación · {DEVELOPER_CONTACT.name}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Esta sección es exclusiva para el desarrollador y administrador autorizado ({DEVELOPER_CONTACT.email}) para validar soportes de pago RD$15,000 y aprobar clientes, colaboradores o accesos gratuitos.
        </p>
        <button
          type="button"
          onClick={onSignInAdmin}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
        >
          Iniciar sesión de Administrador (Google)
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Panel Administrador · Validación y Aprobaciones
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Valida soportes de RD$15,000 y activa clientes pagados, colaboradores o accesos gratuitos 100/100.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={fetchRequests}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer shrink-0"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Actualizar solicitudes</span>
        </button>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit overflow-x-auto">
        {(
          [
            { id: 'ALL', label: 'Todas' },
            { id: 'en_validacion', label: 'En Validación' },
            { id: 'aprobado_full', label: 'Aprobadas Full' },
            { id: 'rechazado', label: 'Rechazadas' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterStatus(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              filterStatus === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {combinedRequests.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          No hay solicitudes en esta vista todavía. Cuando un cliente registre su RNC y envíe su soporte de pago o solicitud, aparecerá aquí para tu aprobación.
        </div>
      ) : (
        <div className="space-y-4">
          {combinedRequests.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-slate-900">
                    {item.razonSocial}
                  </h2>
                  <p className="text-xs text-slate-600">
                    RNC:{' '}
                    <span className="font-mono tabular-nums">
                      {formatRncDisplay(item.rnc)}
                    </span>{' '}
                    · Correo: <strong>{item.clientEmail}</strong> · Tel:{' '}
                    <span className="font-mono tabular-nums">
                      {item.repTelefono || '—'}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Representante: {item.repNombre || 'Pendiente'} · Modalidad:{' '}
                    {item.paymentMethod} · Ref:{' '}
                    <span className="font-mono">{item.paymentReference || '—'}</span>
                  </p>
                </div>

                <div className="text-left md:text-right shrink-0">
                  <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
                    {formatCurrencyDop(item.planAmountDop, 'DOP')}
                  </p>
                  <p className="text-xs font-medium text-teal-800 mt-0.5">
                    {getApprovalTierLabel(item.approvalTier)}
                  </p>
                </div>
              </div>

              {(item.paymentReceiptName || item.paymentReceiptSummary) && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 space-y-1">
                  {item.paymentReceiptName && (
                    <p>
                      <strong>Soporte adjunto:</strong> {item.paymentReceiptName}
                    </p>
                  )}
                  {item.paymentReceiptSummary && <p>{item.paymentReceiptSummary}</p>}
                </div>
              )}

              <div className="flex flex-col lg:flex-row lg:items-center gap-3">
                <input
                  type="text"
                  aria-label={`Nota de validación para ${item.razonSocial}`}
                  value={notesById[item.id] ?? item.adminNotes ?? ''}
                  onChange={(e) =>
                    setNotesById((prev) => ({
                      ...prev,
                      [item.id]: e.target.value,
                    }))
                  }
                  placeholder="Nota opcional de aprobación (ej. Transferencia BHD verificada)"
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                />

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() =>
                      handleDecision(item, 'aprobado_full', 'cliente_pagado')
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Aprobar Cliente (RD$15,000)</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() =>
                      handleDecision(item, 'aprobado_full', 'aprobado_gratis')
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Aprobar Gratis</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() =>
                      handleDecision(item, 'aprobado_full', 'colaborador')
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50 cursor-pointer"
                  >
                    <span>Aprobar Colaborador</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() =>
                      handleDecision(item, 'rechazado', 'pendiente')
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 rounded-lg hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Rechazar</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
