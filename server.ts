import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY no está configurada en el servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const DGII_GUIDE_SYSTEM_INSTRUCTION = `Eres "Asistente Fiscal IA DGII", un asesor tributario y técnico experto en el Facturador Gratuito de la Dirección General de Impuestos Internos (DGII) de la República Dominicana.
Tu misión es guiar de manera clara, amable, gratuita y paso a paso a contribuyentes (personas jurídicas SRL/EIRL y personas físicas) desde el registro inicial hasta emitir su primera Factura Electrónica (e-CF).

Reglas de respuesta:
1. Responde siempre en español claro y práctico adaptado a República Dominicana (menciona RNC, Cédula, Oficina Virtual OFV, Registro Mercantil de la Cámara de Comercio, Acta de Asamblea / Poder de Representación Full 100/100, Certificado de Firma Digital, y tipos de e-NCF: E31 Crédito Fiscal, E32 Consumo, E44 Regímenes Especiales, E45 Gubernamental).
2. Usa el contexto exacto del paso actual y de los requisitos faltantes que te envía la aplicación para dar instrucciones concretas sobre qué debe hacer el usuario a continuación.
3. Sé conciso y accionable: máximo 3 a 5 párrafos cortos o una lista breve numerada. Escribe en texto limpio y natural sin usar asteriscos de markdown (** o *). No inventes enlaces falsos ni prometas trámites automáticos ante la DGII fuera del flujo real del contribuyente en OFV.
4. Enfatiza cómo el Nombramiento y Afiliación Full 100/100 faculta al Representante Legal para firmar digitalmente, gestionar secuencias e-NCF y emitir facturas electrónicas sin restricciones.`;

const EVIDENCE_SYSTEM_INSTRUCTION = `Eres un auditor documental especializado en expedientes de Facturación Electrónica DGII (República Dominicana).
Analiza el documento o imagen cargada por el contribuyente y verifica:
1. Si corresponde al tipo de evidencia solicitado (Cédula frontal, Cédula reverso, Registro Mercantil, Acta de Nombramiento o Certificación RNC).
2. Si el texto es legible, no está recortado ni borroso.
3. Extrae los datos clave visibles (nombre completo, número de cédula o RNC, razón social, fecha de vigencia/emisión si aparece) y compáralos con los datos esperados si fueron provistos.
Responde ÚNICAMENTE con el objeto JSON solicitado.`;

const CAMPAIGN_SYSTEM_INSTRUCTION = `Eres un director de marketing digital especializado en servicios fiscales y SaaS B2B en República Dominicana.
Tu objetivo es crear campañas publicitarias de alto impacto en español dominicano profesional para "FacturaYa DGII", la plataforma paso a paso con IA gratuita para afiliarse al Facturador Gratuito de la DGII, nombrar representante legal full 100/100 y emitir facturas electrónicas e-CF.
Datos oficiales obligatorios que debes integrar cuando corresponda:
- Inversión única de activación Full 100/100: RD$15,000.00 (o validación directa para colaboradores/cortesías).
- Guía con Inteligencia Artificial 100% gratuita hasta emitir la primera e-CF.
- Desarrollador y validador oficial: Lic. Pedro Baldera (licpedrobalderlicpedeoa@gmail.com / +1 (829) 771-7390).
Responde ÚNICAMENTE con el objeto JSON solicitado.`;

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'facturaya-dgii',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/ai/guide', async (req, res) => {
    try {
      const {
        message,
        step,
        profileSummary,
        missingRequirements,
        history,
      } = req.body ?? {};

      if (typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Debes escribir una consulta para el asistente.' });
        return;
      }

      const ai = getGeminiClient();

      const contextBlock = [
        `Paso actual del usuario: ${Number(step) || 1} de 5.`,
        profileSummary ? `Resumen del expediente actual:\n${String(profileSummary).slice(0, 2000)}` : '',
        Array.isArray(missingRequirements) && missingRequirements.length > 0
          ? `Requisitos aún pendientes para afiliación 100/100:\n- ${missingRequirements.slice(0, 10).join('\n- ')}`
          : 'Todos los requisitos base del expediente están completos.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const historyBlock = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: { role?: string; content?: string }) =>
              `${h.role === 'assistant' ? 'Asistente' : 'Usuario'}: ${String(h.content || '').slice(0, 600)}`,
            )
            .join('\n')
        : '';

      const fullPrompt = [
        contextBlock,
        historyBlock ? `Conversación reciente:\n${historyBlock}` : '',
        `Consulta actual del contribuyente: ${message.trim().slice(0, 1500)}`,
      ]
        .filter(Boolean)
        .join('\n\n---\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: fullPrompt,
        system_instruction: DGII_GUIDE_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'El asistente IA no devolvió respuesta. Intenta nuevamente.' });
        return;
      }

      res.json({ reply });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error interno consultando la guía IA.';
      console.error('Error in /api/ai/guide:', msg);
      res.status(500).json({
        error: msg.includes('GEMINI_API_KEY')
          ? 'La clave de Gemini AI no está disponible en el servidor.'
          : 'No se pudo conectar con el asistente IA en este momento. Intenta de nuevo.',
      });
    }
  });

  app.post('/api/ai/analyze-evidence', async (req, res) => {
    try {
      const {
        tipo,
        fileName,
        mimeType,
        base64Data,
        expectedName,
        expectedRncOrCedula,
      } = req.body ?? {};

      if (typeof mimeType !== 'string' || typeof base64Data !== 'string' || !base64Data) {
        res.status(400).json({ error: 'Archivo inválido o vacío para análisis.' });
        return;
      }

      const isImage = ['image/jpeg', 'image/png', 'image/webp'].includes(mimeType);
      const isPdf = mimeType === 'application/pdf';
      if (!isImage && !isPdf) {
        res.status(400).json({
          error: 'Formato no soportado para lectura IA. Sube una imagen JPG/PNG/WEBP o un PDF.',
        });
        return;
      }

      const ai = getGeminiClient();

      const promptText = [
        `Tipo de evidencia esperada: ${String(tipo || 'documento')}`,
        `Nombre del archivo: ${String(fileName || 'archivo')}`,
        expectedName ? `Nombre esperado del representante o empresa: ${String(expectedName)}` : '',
        expectedRncOrCedula ? `RNC o Cédula esperada: ${String(expectedRncOrCedula)}` : '',
        'Evalúa la legibilidad, autenticidad aparente de los campos fiscales y extrae los datos clave.',
      ]
        .filter(Boolean)
        .join('\n');

      const mediaBlock = isImage
        ? { type: 'image' as const, mime_type: mimeType, data: base64Data }
        : { type: 'document' as const, mime_type: 'application/pdf', data: base64Data };

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          mediaBlock,
          { type: 'text' as const, text: promptText },
        ],
        system_instruction: EVIDENCE_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              estadoValidacion: {
                type: 'string',
                enum: ['verificado_ia', 'observacion'],
                description: 'verificado_ia si el documento es legible y coincide con el tipo esperado; observacion si falta legibilidad o no coincide.',
              },
              resumenIa: {
                type: 'string',
                description: 'Resumen claro en español de máximo 300 caracteres sobre la validez documental para DGII.',
              },
              datosExtraidos: {
                type: 'string',
                description: 'Datos extraídos clave (ej. Cédula/RNC, nombre, vigencia) en máximo 220 caracteres.',
              },
            },
            required: ['estadoValidacion', 'resumenIa', 'datosExtraidos'],
          },
        },
        store: false,
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'No se recibió resultado del análisis documental.' });
        return;
      }

      const parsed = JSON.parse(rawJson) as {
        estadoValidacion?: string;
        resumenIa?: string;
        datosExtraidos?: string;
      };

      res.json({
        estadoValidacion: parsed.estadoValidacion === 'verificado_ia' ? 'verificado_ia' : 'observacion',
        resumenIa: String(parsed.resumenIa || 'Documento revisado por IA.').slice(0, 950),
        datosExtraidos: String(parsed.datosExtraidos || 'Sin datos adicionales detectados.').slice(0, 480),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error analizando evidencia.';
      console.error('Error in /api/ai/analyze-evidence:', msg);
      res.status(500).json({
        error: 'No se pudo analizar el documento con IA en este momento. Puedes conservar la evidencia cargada e intentar revalidar luego.',
      });
    }
  });

  app.post('/api/ai/generate-campaign', async (req, res) => {
    try {
      const { audience, shareUrl, customAngle } = req.body ?? {};
      const safeAudience = String(audience || 'lanzamiento').slice(0, 60);
      const safeUrl = String(shareUrl || '').slice(0, 300);
      const safeAngle = String(customAngle || '').slice(0, 400);

      const ai = getGeminiClient();

      const promptText = [
        `Audiencia objetivo: ${safeAudience}`,
        `Inversión única obligatoria: RD$15,000.00 (quince mil pesos dominicanos). Nunca menciones otro monto diferente.`,
        safeUrl ? `Enlace oficial de registro: ${safeUrl}` : '',
        safeAngle ? `Enfoque especial: ${safeAngle}` : '',
        `Devuelve estrictamente un objeto JSON válido con exactamente estas claves (en español dominicano, conciso y persuasivo, máximo 3-4 líneas por red):
{
  "headline": "...",
  "subheadline": "...",
  "whatsappMessage": "...",
  "facebookPost": "...",
  "instagramCaption": "...",
  "reelsScript": "...",
  "linkedinPost": "...",
  "xPost": "...",
  "hashtags": ["#FacturacionElectronicaRD", "#DGII", "#eCF", "#PymesRD", "#EmprendedoresRD"]
}`,
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: promptText,
        system_instruction: CAMPAIGN_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
        },
        store: false,
      });

      let rawJson = interaction.output_text?.trim() || '';
      if (!rawJson) {
        res.status(502).json({ error: 'No se pudo generar la campaña publicitaria.' });
        return;
      }

      if (rawJson.startsWith('```')) {
        rawJson = rawJson.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
      }

      const parsed = JSON.parse(rawJson);
      res.json({
        audience: safeAudience,
        headline: String(parsed.headline || 'Afíliate al Facturador Gratuito DGII hoy').slice(0, 140),
        subheadline: String(parsed.subheadline || '').slice(0, 400),
        whatsappMessage: String(parsed.whatsappMessage || '').slice(0, 1500),
        facebookPost: String(parsed.facebookPost || '').slice(0, 1800),
        instagramCaption: String(parsed.instagramCaption || '').slice(0, 1800),
        reelsScript: String(parsed.reelsScript || '').slice(0, 1500),
        linkedinPost: String(parsed.linkedinPost || '').slice(0, 1800),
        xPost: String(parsed.xPost || '').slice(0, 260),
        hashtags: Array.isArray(parsed.hashtags)
          ? parsed.hashtags.slice(0, 8).map((h: unknown) => String(h))
          : ['#FacturacionElectronicaRD', '#DGII', '#eCF'],
        generatedByAi: true,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error generando campaña publicitaria.';
      console.error('Error in /api/ai/generate-campaign:', msg);
      res.status(500).json({
        error: 'No se pudo generar nueva publicidad con IA en este momento. Intenta de nuevo en unos segundos.',
      });
    }
  });

  if (IS_PRODUCTION) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FacturaYa DGII server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
