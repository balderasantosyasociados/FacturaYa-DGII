import { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  AlertCircle,
  KeyRound,
  LogOut,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  adminApproveServiceRequest,
  deleteRemoteEvidence,
  loadAllServiceRequestsForAdmin,
  loadLocalWorkspace,
  loadRemoteWorkspace,
  saveLocalWorkspace,
  saveRemoteEvidence,
  saveRemoteInvoice,
  saveRemoteProfile,
  submitRemoteServiceRequest,
} from './services/fiscalStore';
import {
  AiChatMessage,
  ApprovalStatus,
  ApprovalTier,
  CompanyOnboardingProfile,
  DEVELOPER_CONTACT,
  ElectronicInvoice,
  EvidenceDocument,
  ServiceActivationRequest,
} from './types/dgii';
import {
  buildDemoProfile,
  computeReadinessStatus,
  createDemoApprovedServiceRequest,
  createEmptyProfile,
  formatRncDisplay,
  isAdminEmail,
} from './utils/dgii';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppSection, TopBar } from './components/TopBar';
import { LandingView } from './components/LandingView';
import { OnboardingWizard } from './components/OnboardingWizard';
import { EvidenceVault } from './components/EvidenceVault';
import { InvoicesView } from './components/InvoicesView';
import { AiGuidePanel } from './components/AiGuidePanel';
import { AppointmentLetterModal } from './components/AppointmentLetterModal';
import { InvoicePreviewModal } from './components/InvoicePreviewModal';
import { AuthModal } from './components/AuthModal';
import { PaymentAndContactPanel } from './components/PaymentAndContactPanel';
import { AdminApprovalView } from './components/AdminApprovalView';
import { CampaignLaunchView } from './components/CampaignLaunchView';

const INITIAL_AI_MESSAGE: AiChatMessage = {
  id: 'welcome_ai',
  role: 'assistant',
  content:
    '¡Hola! Soy tu Asistente Fiscal IA gratuito para el Facturador Gratuito de la DGII. Te guiaré paso a paso desde validar tu RNC, cargar tu cédula y registro mercantil, nombrar a tu representante full 100/100, registrar tu pago de RD$15,000 o solicitud de aprobación y emitir tu primera factura electrónica e-CF. ¿En qué paso necesitas ayuda ahora?',
  timestamp: 'Ahora',
};

function MainWorkspace() {
  const initialAutostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [activeSection, setActiveSection] = useState<AppSection>(
    initialAutostart ? 'pasos' : 'inicio',
  );
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [verificationBusy, setVerificationBusy] = useState(false);

  const [profile, setProfile] = useState<CompanyOnboardingProfile>(() =>
    loadLocalWorkspace().profile,
  );
  const [evidences, setEvidences] = useState<EvidenceDocument[]>(() =>
    loadLocalWorkspace().evidences,
  );
  const [invoices, setInvoices] = useState<ElectronicInvoice[]>(() =>
    loadLocalWorkspace().invoices,
  );
  const [serviceRequest, setServiceRequest] =
    useState<ServiceActivationRequest | null>(
      () => loadLocalWorkspace().serviceRequest,
    );

  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [showLetterModal, setShowLetterModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] =
    useState<ElectronicInvoice | null>(null);
  const [mobileAiOpen, setMobileAiOpen] = useState(false);

  const [aiMessages, setAiMessages] = useState<AiChatMessage[]>([
    INITIAL_AI_MESSAGE,
  ]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const canSyncCloud = Boolean(user && user.emailVerified);
  const userIsAdmin = Boolean(
    user && user.emailVerified && isAdminEmail(user.email),
  );

  const readiness = useMemo(
    () => computeReadinessStatus(profile, evidences, serviceRequest),
    [profile, evidences, serviceRequest],
  );

  useEffect(() => {
    saveLocalWorkspace({ profile, evidences, invoices, serviceRequest });
  }, [profile, evidences, invoices, serviceRequest]);

  const syncAfterVerifiedAuth = async (verifiedUser: User) => {
    try {
      const remote = await loadRemoteWorkspace(verifiedUser.uid);
      if (
        !remote.profile.rnc &&
        (profile.rnc || evidences.length > 0 || serviceRequest)
      ) {
        if (profile.rnc) {
          await saveRemoteProfile(verifiedUser.uid, profile);
        }
        for (const ev of evidences) {
          await saveRemoteEvidence(verifiedUser.uid, ev);
        }
        for (const inv of invoices) {
          await saveRemoteInvoice(verifiedUser.uid, inv);
        }
        if (serviceRequest) {
          await submitRemoteServiceRequest(verifiedUser.uid, {
            ...serviceRequest,
            id: verifiedUser.uid,
            ownerId: verifiedUser.uid,
            clientEmail: serviceRequest.clientEmail || verifiedUser.email || '',
          });
        }
        setSyncNotice('Tu expediente e historial quedaron protegidos en la nube.');
      } else if (
        remote.profile.rnc ||
        remote.evidences.length > 0 ||
        remote.invoices.length > 0 ||
        remote.serviceRequest
      ) {
        setProfile(remote.profile);
        setEvidences(remote.evidences);
        setInvoices(remote.invoices);
        if (remote.serviceRequest) {
          setServiceRequest(remote.serviceRequest);
        }
        setSyncNotice('Historial recuperado de forma segura desde tu cuenta.');
      }
    } catch (err) {
      console.error('Error synchronizing verified workspace:', err);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified) {
        try {
          const remote = await loadRemoteWorkspace(nextUser.uid);
          if (
            remote.profile.rnc ||
            remote.evidences.length > 0 ||
            remote.invoices.length > 0 ||
            remote.serviceRequest
          ) {
            setProfile(remote.profile);
            setEvidences(remote.evidences);
            setInvoices(remote.invoices);
            if (remote.serviceRequest) {
              setServiceRequest(remote.serviceRequest);
            }
          }
        } catch (err) {
          console.error('Error loading remote workspace:', err);
        }
      }
    });
    return unsub;
  }, []);

  const handleAuthenticated = async (
    authUser: User,
    isNewAccount: boolean,
  ) => {
    setSyncNotice(null);
    if (authUser.emailVerified) {
      await syncAfterVerifiedAuth(authUser);
    } else if (isNewAccount) {
      setSyncNotice(
        'Usuario creado. Confirma el enlace enviado a tu correo para activar el guardado en la nube.',
      );
    } else {
      setSyncNotice(
        'Tu correo aún requiere verificación para sincronizar datos en la nube.',
      );
    }
  };

  const handleGoogleSignIn = async () => {
    setSyncNotice(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user && cred.user.emailVerified) {
        await syncAfterVerifiedAuth(cred.user);
      }
    } catch {
      setSyncNotice('No se pudo completar el inicio de sesión con Google.');
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setVerificationBusy(true);
    try {
      await sendEmailVerification(user);
      setSyncNotice(
        `Enlace de verificación reenviado a ${user.email}. Revisa tu bandeja o spam.`,
      );
    } catch {
      setSyncNotice('Espera unos segundos antes de reenviar el correo.');
    } finally {
      setVerificationBusy(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!user) return;
    setVerificationBusy(true);
    try {
      await user.reload();
      const refreshed = auth.currentUser;
      setUser(refreshed);
      if (refreshed && refreshed.emailVerified) {
        await syncAfterVerifiedAuth(refreshed);
      } else {
        setSyncNotice(
          'Tu correo aún no aparece verificado. Abre el enlace recibido y vuelve a presionar aquí.',
        );
      }
    } finally {
      setVerificationBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setSyncNotice(
      'Sesión cerrada. Tu borrador local permanece resguardado en este dispositivo.',
    );
  };

  const handleUpdateProfile = (patch: Partial<CompanyOnboardingProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  };

  const handleSaveProfile = async (
    overrideProfile?: CompanyOnboardingProfile,
  ) => {
    const target = overrideProfile || profile;
    if (canSyncCloud && user) {
      await saveRemoteProfile(user.uid, target);
    }
  };

  const handleAnalyzeEvidence = async (
    evidenceId: string,
    base64Data: string,
  ) => {
    const docItem = evidences.find((e) => e.id === evidenceId);
    if (!docItem) return;

    const response = await fetch('/api/ai/analyze-evidence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: docItem.tipo,
        fileName: docItem.fileName,
        mimeType: docItem.mimeType,
        base64Data,
        expectedName: profile.repNombre || profile.razonSocial,
        expectedRncOrCedula: docItem.tipo.startsWith('cedula')
          ? profile.repCedula
          : profile.rnc,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Error analizando la evidencia con IA.');
    }

    const updatedEv: EvidenceDocument = {
      ...docItem,
      estadoValidacion: data.estadoValidacion,
      resumenIa: data.resumenIa,
      datosExtraidos: data.datosExtraidos,
    };

    setEvidences((prev) =>
      prev.map((ev) => (ev.id === evidenceId ? updatedEv : ev)),
    );
    if (canSyncCloud && user) {
      await saveRemoteEvidence(user.uid, updatedEv);
    }
  };

  const handleAddOrReplaceEvidence = async (
    newDoc: EvidenceDocument,
    base64ForAi?: string,
  ) => {
    const existingSameType = evidences.filter((e) => e.tipo === newDoc.tipo);
    setEvidences((prev) => [
      newDoc,
      ...prev.filter((e) => e.tipo !== newDoc.tipo),
    ]);

    if (canSyncCloud && user) {
      for (const old of existingSameType) {
        await deleteRemoteEvidence(user.uid, old.id);
      }
      await saveRemoteEvidence(user.uid, newDoc);
    }

    if (base64ForAi) {
      try {
        await handleAnalyzeEvidence(newDoc.id, base64ForAi);
      } catch {
        // Keep uploaded evidence even if optional AI call fails
      }
    }
  };

  const handleDeleteEvidence = async (evidenceId: string) => {
    setEvidences((prev) => prev.filter((e) => e.id !== evidenceId));
    if (canSyncCloud && user) {
      await deleteRemoteEvidence(user.uid, evidenceId);
    }
  };

  const handleIssueInvoice = async (invoice: ElectronicInvoice) => {
    setInvoices((prev) => [invoice, ...prev]);
    if (canSyncCloud && user) {
      await saveRemoteInvoice(user.uid, invoice);
    }
    setSelectedInvoice(invoice);
  };

  const handleSubmitPaymentRequest = async (
    reqData: ServiceActivationRequest,
  ) => {
    const normalizedReq: ServiceActivationRequest = {
      ...reqData,
      id: canSyncCloud && user ? user.uid : reqData.id,
      ownerId: canSyncCloud && user ? user.uid : reqData.ownerId,
    };
    setServiceRequest(normalizedReq);
    if (canSyncCloud && user) {
      await submitRemoteServiceRequest(user.uid, normalizedReq);
    }
  };

  const handleLoadAllRequestsForAdmin = async () => {
    if (!canSyncCloud) {
      return serviceRequest ? [serviceRequest] : [];
    }
    return await loadAllServiceRequestsForAdmin();
  };

  const handleApproveRequest = async (
    requestId: string,
    status: ApprovalStatus,
    tier: ApprovalTier,
    notes: string,
  ) => {
    const adminEmail = user?.email || DEVELOPER_CONTACT.email;
    if (
      canSyncCloud &&
      requestId !== 'local' &&
      !requestId.startsWith('req_demo_')
    ) {
      await adminApproveServiceRequest(requestId, status, tier, notes, adminEmail);
    }
    if (serviceRequest && serviceRequest.id === requestId) {
      setServiceRequest({
        ...serviceRequest,
        approvalStatus: status,
        approvalTier: tier,
        adminNotes: notes,
        approvedBy: adminEmail,
      });
    }
    setSyncNotice(
      status === 'aprobado_full'
        ? 'Solicitud aprobada y activada Full 100/100.'
        : 'Solicitud actualizada.',
    );
  };

  const handleLoadDemo = () => {
    const demo = buildDemoProfile();
    const demoEvidences: EvidenceDocument[] = [
      {
        id: 'ev_demo_cf',
        tipo: 'cedula_frontal',
        fileName: 'cedula_carlos_rodriguez_frontal.jpg',
        mimeType: 'image/jpeg',
        fileSizeBytes: 342100,
        estadoValidacion: 'verificado_ia',
        resumenIa:
          'Cédula legible y vigente. Coincide con el representante Carlos Manuel Rodríguez Pérez.',
        datosExtraidos: 'Cédula 001-1384729-7 · Vigente',
      },
      {
        id: 'ev_demo_cr',
        tipo: 'cedula_reverso',
        fileName: 'cedula_carlos_rodriguez_reverso.jpg',
        mimeType: 'image/jpeg',
        fileSizeBytes: 318400,
        estadoValidacion: 'verificado_ia',
        resumenIa:
          'Código de barras legible sin reflejos ni cortes en los bordes.',
        datosExtraidos: 'Reverso validado · Junta Central Electoral RD',
      },
      {
        id: 'ev_demo_rm',
        tipo: 'registro_mercantil',
        fileName: 'registro_mercantil_caribe_digital.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 894200,
        estadoValidacion: 'verificado_ia',
        resumenIa:
          'Registro Mercantil activo en Cámara de Comercio de Santo Domingo.',
        datosExtraidos: 'RNC 1-31-58246-1 · Gerente: Carlos Rodríguez',
      },
    ];
    setProfile(demo);
    setEvidences(demoEvidences);
    setServiceRequest(createDemoApprovedServiceRequest(demo));
    setActiveSection('pasos');
    setSyncNotice(
      'Ejemplo de empresa dominicana cargado con aprobación demo. Revisa el Paso 4 para activar Full 100/100 y emitir tu primera e-CF.',
    );
  };

  const handleResetWorkspace = () => {
    setProfile(createEmptyProfile());
    setEvidences([]);
    setInvoices([]);
    setServiceRequest(null);
    setSyncNotice('Expediente reiniciado en este dispositivo.');
  };

  const handleSendAiMessage = async (text: string) => {
    setAiError(null);
    const userMsg: AiChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString('es-DO', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    const nextHistory = [...aiMessages, userMsg];
    setAiMessages(nextHistory);
    setAiLoading(true);

    try {
      const profileSummary = [
        `RNC: ${profile.rnc ? formatRncDisplay(profile.rnc) : 'Sin completar'}`,
        `Razón Social: ${profile.razonSocial || 'Sin completar'}`,
        `Régimen: ${profile.regimenTributario}`,
        `Representante Legal: ${profile.repNombre || 'Sin designar'} (${profile.repCedula || 'Sin cédula'})`,
        `Afiliación Full 100/100: ${profile.repFacultadFull && profile.repCartaAceptada ? 'Aceptada' : 'Pendiente'}`,
        `Evidencias cargadas: ${evidences.map((e) => e.tipo).join(', ') || 'Ninguna'}`,
        `Pago RD$15,000 / Aprobación: ${serviceRequest?.approvalStatus || 'pendiente_pago'}`,
        `Estado general: ${profile.status} (${readiness.percentage}% completado)`,
        `Facturas emitidas: ${invoices.length}`,
      ].join('\n');

      const res = await fetch('/api/ai/guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          step: profile.currentStep,
          profileSummary,
          missingRequirements: readiness.missingRequirements,
          history: nextHistory.slice(-6),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error consultando la guía IA.');
      }

      const replyMsg: AiChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toLocaleTimeString('es-DO', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setAiMessages((prev) => [...prev, replyMsg]);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'No se pudo obtener respuesta del asistente IA.',
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleTopBarPrimaryAction = () => {
    if (activeSection === 'inicio') {
      setActiveSection('pasos');
      return;
    }
    if (profile.status === 'afiliado_full') {
      setActiveSection('pasos');
      handleUpdateProfile({ currentStep: 5 });
    } else {
      setActiveSection('pasos');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        onPrimaryAction={handleTopBarPrimaryAction}
        primaryActionLabel={
          activeSection === 'inicio'
            ? 'Comenzar Paso a Paso'
            : profile.status === 'afiliado_full'
              ? 'Emitir e-CF'
              : 'Continuar Afiliación'
        }
      />

      {activeSection !== 'inicio' && (
        <div className="no-print bg-white border-b border-slate-200">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-8 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4 text-xs">
            <div className="flex items-center gap-2 text-slate-600 min-w-0 max-w-full">
              <span className="truncate">
                Contribuyente:{' '}
                <strong className="text-slate-900">
                  {profile.razonSocial || 'Nuevo expediente DGII'}
                </strong>
              </span>
              {profile.rnc && (
                <span className="font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                  · RNC {formatRncDisplay(profile.rnc)}
                </span>
              )}
              {syncNotice && (
                <span className="hidden xl:inline text-teal-800 font-medium truncate">
                  · {syncNotice}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 w-full sm:w-auto sm:ml-auto justify-between sm:justify-end shrink-0">
              <button
                type="button"
                onClick={() => setActiveSection('evidencias')}
                className="text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer"
              >
                Evidencias y Poder
              </button>

              <button
                type="button"
                onClick={handleResetWorkspace}
                className="text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer"
              >
                Reiniciar borrador
              </button>

              {userIsAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveSection('admin')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Panel Admin</span>
                </button>
              )}

              {authReady && !user && (
                <button
                  type="button"
                  onClick={() => setShowAuthModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Crear Usuario / Entrar</span>
                </button>
              )}

              {authReady && user && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{user.email}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {user && !user.emailVerified && activeSection !== 'inicio' && (
        <div className="no-print bg-amber-50 border-b border-amber-200">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Verifica tu correo ({user.email}) para activar la protección y respaldo automático en la nube. Mientras tanto tus datos se guardan localmente.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={verificationBusy}
                onClick={handleResendVerification}
                className="px-3 py-1 font-medium bg-white border border-amber-300 rounded-md hover:bg-amber-100 cursor-pointer"
              >
                Reenviar correo
              </button>
              <button
                type="button"
                disabled={verificationBusy}
                onClick={handleCheckVerification}
                className="px-3 py-1 font-semibold text-white bg-amber-900 rounded-md hover:bg-amber-800 cursor-pointer"
              >
                Ya verifiqué mi correo
              </button>
            </div>
          </div>
        </div>
      )}

      {activeSection === 'inicio' ? (
        <LandingView
          onStartWizard={() => setActiveSection('pasos')}
          onLoadDemoAndStart={handleLoadDemo}
          onOpenPublicity={() => setActiveSection('publicidad')}
          readinessPercentage={readiness.percentage}
          issuedCount={invoices.length}
        />
      ) : (
        <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-8 py-8">
          <div className="flex flex-col lg:flex-row gap-8 items-start">
            <div className="flex-1 min-w-0 w-full">
              {activeSection === 'pasos' && (
                <OnboardingWizard
                  profile={profile}
                  evidences={evidences}
                  invoicesCount={invoices.length}
                  readiness={readiness}
                  serviceRequest={serviceRequest}
                  onUpdateProfile={handleUpdateProfile}
                  onSaveProfile={handleSaveProfile}
                  onAddOrReplaceEvidence={handleAddOrReplaceEvidence}
                  onAnalyzeEvidence={handleAnalyzeEvidence}
                  onDeleteEvidence={handleDeleteEvidence}
                  onIssueInvoice={handleIssueInvoice}
                  onOpenLetterModal={() => setShowLetterModal(true)}
                  onGoToPayment={() => setActiveSection('pagos')}
                  onLoadDemo={handleLoadDemo}
                />
              )}

              {activeSection === 'evidencias' && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
                  <EvidenceVault
                    profile={profile}
                    evidences={evidences}
                    onAddOrReplaceEvidence={handleAddOrReplaceEvidence}
                    onAnalyzeEvidence={handleAnalyzeEvidence}
                    onDeleteEvidence={handleDeleteEvidence}
                    onOpenLetterModal={() => setShowLetterModal(true)}
                  />
                </div>
              )}

              {activeSection === 'pagos' && (
                <PaymentAndContactPanel
                  profile={profile}
                  userEmail={user?.email}
                  userUid={user?.uid}
                  serviceRequest={serviceRequest}
                  onSubmitPaymentRequest={handleSubmitPaymentRequest}
                  onOpenAuthModal={() => setShowAuthModal(true)}
                />
              )}

              {activeSection === 'publicidad' && (
                <CampaignLaunchView
                  onGoToWizard={() => setActiveSection('pasos')}
                  onGoToPayment={() => setActiveSection('pagos')}
                />
              )}

              {activeSection === 'facturas' && (
                <InvoicesView
                  invoices={invoices}
                  onGoToEmit={() => {
                    handleUpdateProfile({ currentStep: 5 });
                    setActiveSection('pasos');
                  }}
                  onSelectInvoice={(inv) => setSelectedInvoice(inv)}
                />
              )}

              {activeSection === 'admin' && (
                <AdminApprovalView
                  userEmail={user?.email}
                  emailVerified={user?.emailVerified}
                  localRequest={serviceRequest}
                  onLoadAllRequests={handleLoadAllRequestsForAdmin}
                  onApproveRequest={handleApproveRequest}
                  onSignInAdmin={handleGoogleSignIn}
                />
              )}
            </div>

            <div className="hidden lg:block w-[360px] shrink-0">
              <AiGuidePanel
                currentStep={profile.currentStep}
                profile={profile}
                readiness={readiness}
                messages={aiMessages}
                onSendMessage={handleSendAiMessage}
                isLoading={aiLoading}
                errorMsg={aiError}
              />
            </div>
          </div>

          <div className="lg:hidden mt-6">
            <button
              type="button"
              onClick={() => setMobileAiOpen((v) => !v)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-slate-900 rounded-xl cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
              <span>
                {mobileAiOpen
                  ? 'Ocultar Guía IA Gratuita DGII'
                  : 'Abrir Guía IA Gratuita DGII'}
              </span>
            </button>
            {mobileAiOpen && (
              <div className="mt-4">
                <AiGuidePanel
                  currentStep={profile.currentStep}
                  profile={profile}
                  readiness={readiness}
                  messages={aiMessages}
                  onSendMessage={handleSendAiMessage}
                  isLoading={aiLoading}
                  errorMsg={aiError}
                />
              </div>
            )}
          </div>
        </main>
      )}

      <footer className="no-print border-t border-slate-200 bg-white py-6 mt-auto">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            FacturaYa DGII · Desarrollador: {DEVELOPER_CONTACT.name} ·{' '}
            {DEVELOPER_CONTACT.email} · Tel. {DEVELOPER_CONTACT.phoneDisplay}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveSection('evidencias')}
              className="hover:text-slate-900 underline cursor-pointer"
            >
              Evidencias y Poder
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('publicidad')}
              className="hover:text-slate-900 underline cursor-pointer"
            >
              Publicidad y Compartir
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('pagos')}
              className="hover:text-slate-900 underline cursor-pointer"
            >
              Pago RD$15,000
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('admin')}
              className="hover:text-slate-900 underline cursor-pointer"
            >
              Panel Admin · {DEVELOPER_CONTACT.name}
            </button>
          </div>
        </div>
      </footer>

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onAuthenticated={handleAuthenticated}
        />
      )}

      {showLetterModal && (
        <AppointmentLetterModal
          profile={profile}
          onClose={() => setShowLetterModal(false)}
        />
      )}

      {selectedInvoice && (
        <InvoicePreviewModal
          invoice={selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainWorkspace />
    </ErrorBoundary>
  );
}
