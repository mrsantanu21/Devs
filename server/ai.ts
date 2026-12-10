import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  AiAnalysisResponseSchema,
  AiStructuredReportSchema,
  type AiAnalysisResponse,
  type AiStructuredReport,
  type UrgencyLevel,
} from '../shared/schemas.js';
import type { StoredAttachmentRow } from './db.js';

const GEMINI_TIMEOUT_MS = 15000;

export class AiServiceError extends Error {
  code: 'GEMINI_UNAVAILABLE' | 'GEMINI_REQUEST_FAILED' | 'GEMINI_INVALID_RESPONSE';
  statusCode: number;

  constructor(
    code: 'GEMINI_UNAVAILABLE' | 'GEMINI_REQUEST_FAILED' | 'GEMINI_INVALID_RESPONSE',
    message: string,
    statusCode = 503,
  ) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Gemini request timed out after ${ms}ms`));
    }, ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function extractJsonObject(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

function buildImageParts(
  attachments: StoredAttachmentRow[],
  uploadsDir: string,
): Array<{ inlineData: { data: string; mimeType: string } }> {
  const parts: Array<{ inlineData: { data: string; mimeType: string } }> = [];
  const resolvedBase = path.resolve(uploadsDir);

  for (const att of attachments) {
    if (!att.isImage) continue;
    const safeFilePath = path.resolve(uploadsDir, path.basename(att.storedFilename));
    if (!safeFilePath.startsWith(resolvedBase)) continue;
    if (!fs.existsSync(safeFilePath)) continue;

    const bytes = fs.readFileSync(safeFilePath);
    parts.push({
      inlineData: {
        data: bytes.toString('base64'),
        mimeType: att.mimeType,
      },
    });
  }

  return parts;
}

const COMPONENT_REGISTRY_PROMPT = `
You must return ONLY valid JSON matching this exact schema (no markdown, no code fences, no extra text):
{
  "category": "string (concise human-readable category fitting the actual problem)",
  "subcategory": "string (optional)",
  "urgency": "Low | Medium | High | Critical",
  "urgencyReason": "string",
  "assistantReply": "string (1-2 sentence reply explaining what you understood from the text and any attached images, and what follow-ups are needed)",
  "observedFromImage": ["string (only directly observable facts from attached images; empty array [] if no images were provided)"],
  "uncertainties": ["string (missing information or uncertainties that need clarification)"],
  "safetyNotice": null | { "severity": "danger" | "warning" | "info", "title": "string", "body": "string" },
  "suggestedTitle": "string (concise 4-9 word report title)",
  "suggestedSummary": "string (2-3 sentence neutral summary separating what the user reported vs what is observed)",
  "detectedLocation": "string (location extracted from text/image if present, else empty string)",
  "components": [
    {
      "id": "string (unique snake_case id)",
      "type": "one of: location_confirmation | single_choice_chips | multiple_choice_chips | safety_risk_cards | short_text | multiline_text | datetime | image_upload | attachment_upload | voice_input",
      "registryName": "matching PascalCase name: LocationConfirmationCard | SingleChoiceChips | MultipleChoiceChips | SafetyRiskCards | ShortTextInput | MultilineTextInput | DateTimeControl | ImagePreviewCard | AttachmentUploadCard | VoiceInputCard",
      "question": "string (clear contextual question specific to this problem)",
      "optional": true | false,
      "placeholder": "string (optional)",
      "options": [ { "id": "string", "label": "string", "description": "string (optional)" } ]
    }
  ]
}

Rules:
1. Base your analysis strictly on the user's actual description and actual attached images. Never fabricate facts or details not present in the input.
2. Choose 3 to 5 contextual components in "components" tailored to the specific problem and missing information.
3. If the problem involves health/medical symptoms or an accident/injury, include a "safetyNotice" with severity "danger" stating that Record does not provide medical diagnoses or automatic emergency dispatch.
4. If the problem involves theft/allegation/interpersonal dispute, include a "safetyNotice" with severity "info" noting that Record documents accounts neutrally as reported information.
5. For "safety_risk_cards", provide exactly 2 options with "label" and "description".
6. For "single_choice_chips" or "multiple_choice_chips", provide 2 to 5 concise options.
`;

export async function analyzeProblem(input: {
  description: string;
  location?: string;
  attachments?: StoredAttachmentRow[];
  uploadsDir: string;
}): Promise<AiAnalysisResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiServiceError(
      'GEMINI_UNAVAILABLE',
      'Gemini AI is not configured on the server (missing GEMINI_API_KEY). You can continue with manual reporting.',
      503,
    );
  }

  const attachments = input.attachments ?? [];
  const imageParts = buildImageParts(attachments, input.uploadsDir);
  const nonImageNames = attachments.filter((a) => !a.isImage).map((a) => a.originalName);

  const prompt = `
You are Record AI, the multimodal problem-intake engine for Record (a Universal Problem Reporting & Response Coordination Platform).
Analyze the user's description${imageParts.length > 0 ? ` and the ${imageParts.length} attached photograph(s)` : ''}.

User description: "${input.description}"
${input.location ? `User-provided location: "${input.location}"` : ''}
${nonImageNames.length > 0 ? `Attached non-image documents: ${nonImageNames.join(', ')}` : ''}

${COMPONENT_REGISTRY_PROMPT}
`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
    const contents = imageParts.length > 0 ? [prompt, ...imageParts] : prompt;

    const response = await withTimeout(
      ai.models.generateContent({
        model,
        contents,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      }),
      GEMINI_TIMEOUT_MS,
    );

    const rawText = response.text;
    if (!rawText) {
      throw new AiServiceError(
        'GEMINI_INVALID_RESPONSE',
        'Gemini returned an empty response.',
        502,
      );
    }

    let parsedJson: Record<string, unknown>;
    try {
      parsedJson = extractJsonObject(rawText) as Record<string, unknown>;
    } catch {
      throw new AiServiceError(
        'GEMINI_INVALID_RESPONSE',
        'Gemini returned malformed JSON that could not be parsed.',
        502,
      );
    }

    const validated = AiAnalysisResponseSchema.safeParse({
      ...parsedJson,
      source: 'gemini',
    });

    if (!validated.success) {
      throw new AiServiceError(
        'GEMINI_INVALID_RESPONSE',
        'Gemini response failed schema validation.',
        502,
      );
    }

    return validated.data;
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    throw new AiServiceError(
      'GEMINI_REQUEST_FAILED',
      `Gemini analysis failed: ${(err as Error).message}`,
      502,
    );
  }
}

export async function structureReport(input: {
  description: string;
  category: string;
  urgency: UrgencyLevel;
  location?: string;
  answers: Record<string, string | string[]>;
  attachments?: StoredAttachmentRow[];
  uploadsDir: string;
}): Promise<AiStructuredReport> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiServiceError(
      'GEMINI_UNAVAILABLE',
      'Gemini AI is not configured on the server (missing GEMINI_API_KEY). You can review and edit the report manually.',
      503,
    );
  }

  const attachments = input.attachments ?? [];
  const imageParts = buildImageParts(attachments, input.uploadsDir);

  const prompt = `
Synthesize a neutral, structured incident report from the user's original description, follow-up answers, and any attached photographs.
Do NOT fabricate any details that were not provided or directly observed.
Return ONLY valid JSON:
{
  "title": "concise 4-9 word title",
  "category": "category string",
  "summary": "2-3 sentence neutral factual summary",
  "observedFacts": ["observable facts from attached images, or empty array []"],
  "userClaims": ["key claims/details provided by the reporter"],
  "urgency": "Low | Medium | High | Critical",
  "severityLabel": "e.g. 'High — Immediate Safety Risk' or 'Medium — Standard Review'",
  "location": "confirmed location string or empty string",
  "occurredAt": "ISO timestamp or human-readable time if specified, else empty string"
}

Original description: "${input.description}"
Category: "${input.category}"
Initial urgency: "${input.urgency}"
Location: "${input.location || ''}"
Follow-up answers: ${JSON.stringify(input.answers)}
Attachment filenames: ${JSON.stringify(attachments.map((a) => a.originalName))}
`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
    const contents = imageParts.length > 0 ? [prompt, ...imageParts] : prompt;

    const response = await withTimeout(
      ai.models.generateContent({
        model,
        contents,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      }),
      GEMINI_TIMEOUT_MS,
    );

    const rawText = response.text;
    if (!rawText) {
      throw new AiServiceError('GEMINI_INVALID_RESPONSE', 'Gemini returned an empty response.', 502);
    }

    let parsedJson: Record<string, unknown>;
    try {
      parsedJson = extractJsonObject(rawText) as Record<string, unknown>;
    } catch {
      throw new AiServiceError('GEMINI_INVALID_RESPONSE', 'Gemini returned malformed JSON.', 502);
    }

    const validated = AiStructuredReportSchema.safeParse({
      ...parsedJson,
      source: 'gemini',
    });
    if (!validated.success) {
      throw new AiServiceError(
        'GEMINI_INVALID_RESPONSE',
        'Gemini structured report failed schema validation.',
        502,
      );
    }

    return validated.data;
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    throw new AiServiceError(
      'GEMINI_REQUEST_FAILED',
      `Gemini report structuring failed: ${(err as Error).message}`,
      502,
    );
  }
}
