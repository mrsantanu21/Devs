import React, { createContext, useContext, useEffect, useState } from 'react';
import type {
  AiAnalysisResponse,
  AiStructuredReport,
  IncidentRecord,
  UploadedAttachment,
} from '../../shared/schemas';

export interface ReportDraftState {
  description: string;
  location: string;
  attachments: UploadedAttachment[];
  analysis: AiAnalysisResponse | null;
  answers: Record<string, string | string[]>;
  structuredReport: AiStructuredReport | null;
  additionalDetails: string;
  submittedIncident: IncidentRecord | null;
}

const DEFAULT_DRAFT: ReportDraftState = {
  description: '',
  location: '',
  attachments: [],
  analysis: null,
  answers: {},
  structuredReport: null,
  additionalDetails: '',
  submittedIncident: null,
};

const DRAFT_STORAGE_KEY = 'record_active_draft_v1';
const MY_REPORTS_STORAGE_KEY = 'record_my_report_codes_v1';

interface ReportContextValue {
  draft: ReportDraftState;
  setDescription: (description: string) => void;
  setLocation: (location: string) => void;
  addAttachment: (att: UploadedAttachment) => void;
  removeAttachment: (id: string) => void;
  setAnalysis: (analysis: AiAnalysisResponse | null) => void;
  setAnswer: (componentId: string, value: string | string[]) => void;
  setStructuredReport: (report: AiStructuredReport | null) => void;
  setAdditionalDetails: (details: string) => void;
  setSubmittedIncident: (incident: IncidentRecord | null) => void;
  resetDraft: () => void;
  myReportCodes: string[];
  rememberSubmittedCode: (code: string) => void;
  forgetSubmittedCode: (code: string) => void;
  flashNotice: string | null;
  setFlashNotice: (message: string | null) => void;
}

const ReportContext = createContext<ReportContextValue | null>(null);

export function ReportProvider({ children }: { children: React.ReactNode }) {
  const [draft, setDraft] = useState<ReportDraftState>(() => {
    try {
      const saved = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_DRAFT, ...JSON.parse(saved) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_DRAFT;
  });

  const [myReportCodes, setMyReportCodes] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(MY_REPORTS_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [flashNotice, setFlashNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore storage errors
    }
  }, [draft]);

  const setDescription = (description: string) =>
    setDraft((prev) => ({ ...prev, description }));

  const setLocation = (location: string) =>
    setDraft((prev) => ({ ...prev, location }));

  const addAttachment = (att: UploadedAttachment) =>
    setDraft((prev) => ({
      ...prev,
      attachments: [...prev.attachments.filter((a) => a.id !== att.id), att],
    }));

  const removeAttachment = (id: string) =>
    setDraft((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((a) => a.id !== id),
    }));

  const setAnalysis = (analysis: AiAnalysisResponse | null) =>
    setDraft((prev) => ({
      ...prev,
      analysis,
      answers: analysis?.detectedLocation && !prev.location
        ? { ...prev.answers, location: analysis.detectedLocation }
        : prev.answers,
    }));

  const setAnswer = (componentId: string, value: string | string[]) =>
    setDraft((prev) => {
      const next: ReportDraftState = {
        ...prev,
        answers: { ...prev.answers, [componentId]: value },
      };
      if (componentId === 'location' && typeof value === 'string') {
        next.location = value;
      }
      return next;
    });

  const setStructuredReport = (structuredReport: AiStructuredReport | null) =>
    setDraft((prev) => ({ ...prev, structuredReport }));

  const setAdditionalDetails = (additionalDetails: string) =>
    setDraft((prev) => ({ ...prev, additionalDetails }));

  const setSubmittedIncident = (submittedIncident: IncidentRecord | null) =>
    setDraft((prev) => ({ ...prev, submittedIncident }));

  const resetDraft = () => setDraft(DEFAULT_DRAFT);

  const rememberSubmittedCode = (code: string) => {
    setMyReportCodes((prev) => {
      const next = [code, ...prev.filter((c) => c !== code)];
      try {
        localStorage.setItem(MY_REPORTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const forgetSubmittedCode = (code: string) => {
    const normalized = code.trim().toUpperCase();
    setMyReportCodes((prev) => {
      const next = prev.filter((c) => c.trim().toUpperCase() !== normalized);
      try {
        localStorage.setItem(MY_REPORTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setDraft((prev) =>
      prev.submittedIncident?.trackingCode.toUpperCase() === normalized
        ? { ...prev, submittedIncident: null }
        : prev,
    );
  };

  return (
    <ReportContext.Provider
      value={{
        draft,
        setDescription,
        setLocation,
        addAttachment,
        removeAttachment,
        setAnalysis,
        setAnswer,
        setStructuredReport,
        setAdditionalDetails,
        setSubmittedIncident,
        resetDraft,
        myReportCodes,
        rememberSubmittedCode,
        forgetSubmittedCode,
        flashNotice,
        setFlashNotice,
      }}
    >
      {children}
    </ReportContext.Provider>
  );
}

export function useReportDraft(): ReportContextValue {
  const ctx = useContext(ReportContext);
  if (!ctx) throw new Error('useReportDraft must be used inside ReportProvider');
  return ctx;
}
