import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ApprovalStatus,
  ApprovalTier,
  CompanyOnboardingProfile,
  ElectronicInvoice,
  EvidenceDocument,
  SERVICE_FEE_DOP,
  ServiceActivationRequest,
} from '../types/dgii';
import { createEmptyProfile, normalizeDigits } from '../utils/dgii';

const LOCAL_STORAGE_KEY = 'facturaya_dgii_workspace_v2';

export interface WorkspaceSnapshot {
  profile: CompanyOnboardingProfile;
  evidences: EvidenceDocument[];
  invoices: ElectronicInvoice[];
  serviceRequest: ServiceActivationRequest | null;
}

export function loadLocalWorkspace(): WorkspaceSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      return {
        profile: createEmptyProfile(),
        evidences: [],
        invoices: [],
        serviceRequest: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<WorkspaceSnapshot>;
    return {
      profile: { ...createEmptyProfile(), ...(parsed.profile ?? {}) },
      evidences: Array.isArray(parsed.evidences) ? parsed.evidences : [],
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
      serviceRequest: parsed.serviceRequest ?? null,
    };
  } catch {
    return {
      profile: createEmptyProfile(),
      evidences: [],
      invoices: [],
      serviceRequest: null,
    };
  }
}

export function saveLocalWorkspace(snapshot: WorkspaceSnapshot): void {
  try {
    const compactEvidences = snapshot.evidences.map((ev) => ({
      ...ev,
      previewUrl:
        ev.previewUrl && ev.previewUrl.length < 180_000
          ? ev.previewUrl
          : undefined,
    }));
    localStorage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify({
        profile: snapshot.profile,
        evidences: compactEvidences,
        invoices: snapshot.invoices,
        serviceRequest: snapshot.serviceRequest,
      }),
    );
  } catch {
    // Ignore storage quota issues safely
  }
}

function sanitizeProfilePayload(uid: string, profile: CompanyOnboardingProfile) {
  const cleanRnc = normalizeDigits(profile.rnc).slice(0, 11);
  const validRnc = /^[0-9]{9,11}$/.test(cleanRnc) ? cleanRnc : '000000000';
  return {
    ownerId: uid,
    rnc: validRnc,
    razonSocial: (profile.razonSocial.trim() || 'Contribuyente en Registro').slice(0, 180),
    nombreComercial: profile.nombreComercial.trim().slice(0, 180),
    actividadEconomica: profile.actividadEconomica.trim().slice(0, 180),
    regimenTributario: profile.regimenTributario,
    provincia: profile.provincia.trim().slice(0, 80),
    direccionFiscal: profile.direccionFiscal.trim().slice(0, 250),
    telefonoEmpresa: profile.telefonoEmpresa.trim().slice(0, 40),
    correoNotificaciones: profile.correoNotificaciones.trim().slice(0, 120),
    repNombre: profile.repNombre.trim().slice(0, 150),
    repCedula: profile.repCedula.trim().slice(0, 20),
    repCargo: profile.repCargo.trim().slice(0, 100),
    repEmail: profile.repEmail.trim().slice(0, 120),
    repTelefono: profile.repTelefono.trim().slice(0, 40),
    repFacultadFull: Boolean(profile.repFacultadFull),
    repPoderNumero: profile.repPoderNumero.trim().slice(0, 80),
    repCartaAceptada: Boolean(profile.repCartaAceptada),
    repFechaNombramiento: profile.repFechaNombramiento.trim().slice(0, 40),
    ofvValidado: Boolean(profile.ofvValidado),
    firmaDigitalLista: Boolean(profile.firmaDigitalLista),
    secuenciaInicialEcf: profile.secuenciaInicialEcf.trim().slice(0, 40),
    status: profile.status,
    currentStep: Math.min(5, Math.max(1, Math.round(profile.currentStep || 1))),
  };
}

export async function loadRemoteWorkspace(uid: string): Promise<WorkspaceSnapshot> {
  const profilePath = `users/${uid}/onboarding/profile`;
  let profile = createEmptyProfile();

  try {
    const profileSnap = await getDoc(doc(db, 'users', uid, 'onboarding', 'profile'));
    if (profileSnap.exists()) {
      const data = profileSnap.data();
      profile = {
        ...profile,
        rnc: data.rnc === '000000000' ? '' : String(data.rnc ?? ''),
        razonSocial: data.razonSocial === 'Contribuyente en Registro' ? '' : String(data.razonSocial ?? ''),
        nombreComercial: String(data.nombreComercial ?? ''),
        actividadEconomica: String(data.actividadEconomica ?? ''),
        regimenTributario: data.regimenTributario ?? 'Ordinario',
        provincia: String(data.provincia ?? 'Distrito Nacional'),
        direccionFiscal: String(data.direccionFiscal ?? ''),
        telefonoEmpresa: String(data.telefonoEmpresa ?? ''),
        correoNotificaciones: String(data.correoNotificaciones ?? ''),
        repNombre: String(data.repNombre ?? ''),
        repCedula: String(data.repCedula ?? ''),
        repCargo: String(data.repCargo ?? 'Gerente General'),
        repEmail: String(data.repEmail ?? ''),
        repTelefono: String(data.repTelefono ?? ''),
        repFacultadFull: Boolean(data.repFacultadFull),
        repPoderNumero: String(data.repPoderNumero ?? ''),
        repCartaAceptada: Boolean(data.repCartaAceptada),
        repFechaNombramiento: String(data.repFechaNombramiento ?? new Date().toISOString().slice(0, 10)),
        ofvValidado: Boolean(data.ofvValidado),
        firmaDigitalLista: Boolean(data.firmaDigitalLista),
        secuenciaInicialEcf: String(data.secuenciaInicialEcf ?? 'E310000000001'),
        status: data.status ?? 'borrador',
        currentStep: Number(data.currentStep ?? 1),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  const evidencesPath = `users/${uid}/evidences`;
  const evidences: EvidenceDocument[] = [];
  try {
    const evQuery = query(
      collection(db, 'users', uid, 'evidences'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const evSnap = await getDocs(evQuery);
    evSnap.forEach((docItem) => {
      const d = docItem.data();
      evidences.push({
        id: docItem.id,
        tipo: d.tipo,
        fileName: String(d.fileName ?? ''),
        mimeType: String(d.mimeType ?? ''),
        fileSizeBytes: Number(d.fileSizeBytes ?? 0),
        estadoValidacion: d.estadoValidacion ?? 'cargado',
        resumenIa: String(d.resumenIa ?? ''),
        datosExtraidos: String(d.datosExtraidos ?? ''),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, evidencesPath);
  }

  const invoicesPath = `users/${uid}/invoices`;
  const invoices: ElectronicInvoice[] = [];
  try {
    const invQuery = query(
      collection(db, 'users', uid, 'invoices'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const invSnap = await getDocs(invQuery);
    invSnap.forEach((docItem) => {
      const d = docItem.data();
      invoices.push({
        id: docItem.id,
        eNcf: String(d.eNcf ?? ''),
        tipoEcf: d.tipoEcf ?? 'E31',
        tipoNombre: String(d.tipoNombre ?? ''),
        emisorRnc: String(d.emisorRnc ?? ''),
        emisorRazonSocial: String(d.emisorRazonSocial ?? ''),
        compradorRnc: String(d.compradorRnc ?? ''),
        compradorNombre: String(d.compradorNombre ?? ''),
        fechaEmision: String(d.fechaEmision ?? ''),
        moneda: d.moneda ?? 'DOP',
        subtotal: Number(d.subtotal ?? 0),
        itbisTotal: Number(d.itbisTotal ?? 0),
        total: Number(d.total ?? 0),
        codigoSeguridad: String(d.codigoSeguridad ?? ''),
        trackIdDgii: String(d.trackIdDgii ?? ''),
        estadoDgii: d.estadoDgii ?? 'Aceptado',
        items: Array.isArray(d.items) ? d.items : [],
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, invoicesPath);
  }

  let serviceRequest: ServiceActivationRequest | null = null;
  const reqPath = `serviceRequests/${uid}`;
  try {
    const reqSnap = await getDoc(doc(db, 'serviceRequests', uid));
    if (reqSnap.exists()) {
      const d = reqSnap.data();
      serviceRequest = {
        id: reqSnap.id,
        ownerId: String(d.ownerId ?? uid),
        clientEmail: String(d.clientEmail ?? ''),
        rnc: String(d.rnc ?? ''),
        razonSocial: String(d.razonSocial ?? ''),
        repNombre: String(d.repNombre ?? ''),
        repTelefono: String(d.repTelefono ?? ''),
        planAmountDop: Number(d.planAmountDop ?? SERVICE_FEE_DOP),
        paymentMethod: d.paymentMethod ?? 'Transferencia Bancaria',
        paymentReference: String(d.paymentReference ?? ''),
        paymentReceiptName: String(d.paymentReceiptName ?? ''),
        paymentReceiptSummary: String(d.paymentReceiptSummary ?? ''),
        approvalStatus: d.approvalStatus ?? 'pendiente_pago',
        approvalTier: d.approvalTier ?? 'pendiente',
        adminNotes: String(d.adminNotes ?? ''),
        approvedBy: String(d.approvedBy ?? ''),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, reqPath);
  }

  return { profile, evidences, invoices, serviceRequest };
}

export async function saveRemoteProfile(
  uid: string,
  profile: CompanyOnboardingProfile,
): Promise<void> {
  const path = `users/${uid}/onboarding/profile`;
  const ref = doc(db, 'users', uid, 'onboarding', 'profile');
  const payload = sanitizeProfilePayload(uid, profile);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const { ownerId: _omit, ...updatable } = payload;
      await updateDoc(ref, {
        ...updatable,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveRemoteEvidence(
  uid: string,
  evidence: EvidenceDocument,
): Promise<void> {
  const path = `users/${uid}/evidences/${evidence.id}`;
  const ref = doc(db, 'users', uid, 'evidences', evidence.id);
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        tipo: evidence.tipo,
        fileName: evidence.fileName.slice(0, 180),
        mimeType: evidence.mimeType.slice(0, 80),
        fileSizeBytes: Math.max(1, Math.min(15728640, Math.round(evidence.fileSizeBytes || 1))),
        estadoValidacion: evidence.estadoValidacion,
        resumenIa: (evidence.resumenIa || '').slice(0, 1000),
        datosExtraidos: (evidence.datosExtraidos || '').slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        estadoValidacion: evidence.estadoValidacion,
        resumenIa: (evidence.resumenIa || '').slice(0, 1000),
        datosExtraidos: (evidence.datosExtraidos || '').slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRemoteEvidence(uid: string, evidenceId: string): Promise<void> {
  const path = `users/${uid}/evidences/${evidenceId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'evidences', evidenceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveRemoteInvoice(
  uid: string,
  invoice: ElectronicInvoice,
): Promise<void> {
  const path = `users/${uid}/invoices/${invoice.id}`;
  const ref = doc(db, 'users', uid, 'invoices', invoice.id);
  try {
    await setDoc(ref, {
      ownerId: uid,
      eNcf: invoice.eNcf,
      tipoEcf: invoice.tipoEcf,
      tipoNombre: invoice.tipoNombre.slice(0, 100),
      emisorRnc: normalizeDigits(invoice.emisorRnc).slice(0, 11),
      emisorRazonSocial: invoice.emisorRazonSocial.slice(0, 180),
      compradorRnc: invoice.compradorRnc.slice(0, 20),
      compradorNombre: invoice.compradorNombre.slice(0, 180),
      fechaEmision: invoice.fechaEmision.slice(0, 40),
      moneda: invoice.moneda,
      subtotal: invoice.subtotal,
      itbisTotal: invoice.itbisTotal,
      total: invoice.total,
      codigoSeguridad: invoice.codigoSeguridad.slice(0, 12),
      trackIdDgii: invoice.trackIdDgii.slice(0, 64),
      estadoDgii: invoice.estadoDgii,
      items: invoice.items.slice(0, 25).map((item) => ({
        id: item.id,
        descripcion: item.descripcion.slice(0, 200),
        cantidad: item.cantidad,
        precioUnitario: item.precioUnitario,
        descuento: item.descuento,
        tasaItbis: item.tasaItbis,
      })),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitRemoteServiceRequest(
  uid: string,
  reqData: ServiceActivationRequest,
): Promise<void> {
  const path = `serviceRequests/${uid}`;
  const ref = doc(db, 'serviceRequests', uid);
  const cleanRnc = normalizeDigits(reqData.rnc).slice(0, 11);
  const validRnc = /^[0-9]{9,11}$/.test(cleanRnc) ? cleanRnc : '000000000';

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        clientEmail: reqData.clientEmail.slice(0, 120),
        rnc: validRnc,
        razonSocial: (reqData.razonSocial.trim() || 'Contribuyente en Registro').slice(0, 180),
        repNombre: reqData.repNombre.trim().slice(0, 150),
        repTelefono: reqData.repTelefono.trim().slice(0, 40),
        planAmountDop: SERVICE_FEE_DOP,
        paymentMethod: reqData.paymentMethod,
        paymentReference: reqData.paymentReference.trim().slice(0, 120),
        paymentReceiptName: reqData.paymentReceiptName.trim().slice(0, 180),
        paymentReceiptSummary: reqData.paymentReceiptSummary.trim().slice(0, 600),
        approvalStatus: reqData.approvalStatus === 'en_validacion' ? 'en_validacion' : 'pendiente_pago',
        approvalTier: 'pendiente',
        adminNotes: '',
        approvedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        rnc: validRnc,
        razonSocial: (reqData.razonSocial.trim() || 'Contribuyente en Registro').slice(0, 180),
        repNombre: reqData.repNombre.trim().slice(0, 150),
        repTelefono: reqData.repTelefono.trim().slice(0, 40),
        paymentMethod: reqData.paymentMethod,
        paymentReference: reqData.paymentReference.trim().slice(0, 120),
        paymentReceiptName: reqData.paymentReceiptName.trim().slice(0, 180),
        paymentReceiptSummary: reqData.paymentReceiptSummary.trim().slice(0, 600),
        approvalStatus: reqData.approvalStatus === 'en_validacion' ? 'en_validacion' : 'pendiente_pago',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadAllServiceRequestsForAdmin(): Promise<ServiceActivationRequest[]> {
  const path = 'serviceRequests';
  try {
    const q = query(
      collection(db, path),
      orderBy('updatedAt', 'desc'),
      limit(50),
    );
    const snap = await getDocs(q);
    const list: ServiceActivationRequest[] = [];
    snap.forEach((docItem) => {
      const d = docItem.data();
      list.push({
        id: docItem.id,
        ownerId: String(d.ownerId ?? docItem.id),
        clientEmail: String(d.clientEmail ?? ''),
        rnc: String(d.rnc ?? ''),
        razonSocial: String(d.razonSocial ?? ''),
        repNombre: String(d.repNombre ?? ''),
        repTelefono: String(d.repTelefono ?? ''),
        planAmountDop: Number(d.planAmountDop ?? SERVICE_FEE_DOP),
        paymentMethod: d.paymentMethod ?? 'Transferencia Bancaria',
        paymentReference: String(d.paymentReference ?? ''),
        paymentReceiptName: String(d.paymentReceiptName ?? ''),
        paymentReceiptSummary: String(d.paymentReceiptSummary ?? ''),
        approvalStatus: d.approvalStatus ?? 'pendiente_pago',
        approvalTier: d.approvalTier ?? 'pendiente',
        adminNotes: String(d.adminNotes ?? ''),
        approvedBy: String(d.approvedBy ?? ''),
      });
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminApproveServiceRequest(
  requestId: string,
  approvalStatus: ApprovalStatus,
  approvalTier: ApprovalTier,
  adminNotes: string,
  adminEmail: string,
): Promise<void> {
  const path = `serviceRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'serviceRequests', requestId), {
      approvalStatus,
      approvalTier,
      adminNotes: adminNotes.trim().slice(0, 500),
      approvedBy: adminEmail.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
