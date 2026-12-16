import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateRncOrCedula,
  formatENcf,
  calculateInvoiceTotals,
  computeReadinessStatus,
  createEmptyProfile,
  buildDemoProfile,
  createDemoApprovedServiceRequest,
  isAdminEmail,
} from './dgii';
import type { EvidenceDocument } from '../types/dgii';

test('validateRncOrCedula validates a valid 9-digit Dominican RNC', () => {
  const validRnc = validateRncOrCedula('1-31-58246-1');
  assert.equal(validRnc.valid, true);
  assert.equal(validRnc.type, 'RNC');
  assert.equal(validRnc.clean, '131582461');
  assert.equal(validRnc.formatted, '1-31-58246-1');

  const validBuyerRnc = validateRncOrCedula('101000007');
  assert.equal(validBuyerRnc.valid, true);
  assert.equal(validBuyerRnc.type, 'RNC');

  const invalidRnc = validateRncOrCedula('131582469');
  assert.equal(invalidRnc.valid, false);
  assert.equal(invalidRnc.type, 'RNC');
});

test('validateRncOrCedula validates a valid 11-digit Dominican Cedula', () => {
  const validCedula = validateRncOrCedula('001-0000000-9');
  assert.equal(validCedula.valid, true);
  assert.equal(validCedula.type, 'CEDULA');
  assert.equal(validCedula.formatted, '001-0000000-9');

  const invalidCedula = validateRncOrCedula('001-0000000-1');
  assert.equal(invalidCedula.valid, false);
});

test('formatENcf produces 13-char DGII e-NCF format', () => {
  assert.equal(formatENcf('E31', 1), 'E310000000001');
  assert.equal(formatENcf('E32', 42), 'E320000000042');
  assert.equal(formatENcf('E45', 1205), 'E450000001205');
});

test('calculateInvoiceTotals computes subtotal, discounts, ITBIS 18%/16%/0% accurately', () => {
  const totals = calculateInvoiceTotals([
    {
      id: '1',
      descripcion: 'Licencia Sistema Contable',
      cantidad: 2,
      precioUnitario: 5000,
      descuento: 1000,
      tasaItbis: 18,
    },
    {
      id: '2',
      descripcion: 'Servicio Exento Capacitación',
      cantidad: 1,
      precioUnitario: 3500,
      descuento: 0,
      tasaItbis: 0,
    },
  ]);

  assert.equal(totals.subtotalBruto, 13500);
  assert.equal(totals.descuentoTotal, 1000);
  assert.equal(totals.subtotalNeto, 12500);
  assert.equal(totals.itbisTotal, 1620);
  assert.equal(totals.total, 14120);
});

test('computeReadinessStatus calculates 0% for empty profile and 100% when approved and complete', () => {
  const empty = createEmptyProfile();
  const emptyRes = computeReadinessStatus(empty, []);
  assert.equal(emptyRes.percentage, 0);
  assert.equal(emptyRes.readyForAffiliation, false);
  assert.equal(emptyRes.readyToIssueInvoice, false);

  const demo = buildDemoProfile();
  demo.rnc = '131582461';
  demo.repCedula = '00100000009';
  demo.status = 'afiliado_full';

  const evidences: EvidenceDocument[] = [
    {
      id: '1',
      tipo: 'cedula_frontal',
      fileName: 'cedula_frente.jpg',
      mimeType: 'image/jpeg',
      fileSizeBytes: 250000,
      estadoValidacion: 'verificado_ia',
      resumenIa: 'OK',
      datosExtraidos: '001-0000000-9',
    },
    {
      id: '2',
      tipo: 'cedula_reverso',
      fileName: 'cedula_reverso.jpg',
      mimeType: 'image/jpeg',
      fileSizeBytes: 240000,
      estadoValidacion: 'verificado_ia',
      resumenIa: 'OK',
      datosExtraidos: 'Vigente',
    },
    {
      id: '3',
      tipo: 'registro_mercantil',
      fileName: 'registro_mercantil.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 850000,
      estadoValidacion: 'verificado_ia',
      resumenIa: 'OK',
      datosExtraidos: '1-31-58246-1',
    },
  ];

  const pendingRes = computeReadinessStatus(demo, evidences, null);
  assert.equal(pendingRes.readyForAffiliation, false);

  const approvedReq = createDemoApprovedServiceRequest(demo);
  const fullRes = computeReadinessStatus(demo, evidences, approvedReq);
  assert.equal(fullRes.percentage, 100);
  assert.equal(fullRes.readyForAffiliation, true);
  assert.equal(fullRes.readyToIssueInvoice, true);
  assert.equal(fullRes.missingRequirements.length, 0);
});

test('isAdminEmail identifies developer Lic. Pedro Baldera accounts', () => {
  assert.equal(isAdminEmail('licpedrobaldera@gmail.com'), true);
  assert.equal(isAdminEmail('licpedrobalderlicpedeoa@gmail.com'), true);
  assert.equal(isAdminEmail('cliente@empresa.do'), false);
});
