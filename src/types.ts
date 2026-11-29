export interface ToolReference {
  name: string;
  syntax: string;
  note: string;
}

export interface StageToolkit {
  tools?: ToolReference[];
}

export interface Stage1Payload extends StageToolkit {
  subject: string;
  from: string;
  to: string;
  date: string;
  xMailer: string;
  spoofedAttachmentDisplay: string;
  emailBody: string;
  rawHeaders: string;
  emlContent: string;
  attackerIpNote: string;
}

export interface Stage2Payload extends StageToolkit {
  targetIp: string;
  targetPort: number;
  brief: string;
  suggestedCommand: string;
}

export interface TriviaQuestion {
  id: string;
  question: string;
}

export interface Stage3Payload extends StageToolkit {
  brief: string;
  questions: TriviaQuestion[];
}

export interface Stage4File {
  label: string;
  filename: string;
  url: string;
  description: string;
}

export interface Stage4Payload extends StageToolkit {
  brief: string;
  files: Stage4File[];
  debriefTitle: string;
  debriefBody: string;
  vendorQuote: string;
}

export interface Stage5Payload extends StageToolkit {
  brief: string;
  vendorClaim: string;
  hexBlob: string;
  binUrl: string;
}

export interface Stage6Payload extends StageToolkit {
  brief: string;
  pemText: string;
  pemUrl: string;
}

export interface SuspectCard {
  id: string;
  name: string;
  role: string;
  alibi: string;
}

export interface Stage7Payload extends StageToolkit {
  brief: string;
  sourceIpObserved: string;
  yaraRule: string;
  suspects: SuspectCard[];
}

export interface AlbumPhoto {
  caption: string;
  dataUrl: string;
}

export interface Stage8Payload {
  headline: string;
  subtitle: string;
  vaultPassword: string;
  vaultUrl: string;
  ashleyMessage: string;
  photos: AlbumPhoto[];
  caseSummary: string;
}

export type AnyStagePayload =
  | Stage1Payload
  | Stage2Payload
  | Stage3Payload
  | Stage4Payload
  | Stage5Payload
  | Stage6Payload
  | Stage7Payload
  | Stage8Payload;
