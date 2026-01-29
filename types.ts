

export enum AppMode {
  KID = 'KID',
  PARENT = 'PARENT'
}

export interface PracticeWord {
  id: string;
  word: string;
  notes?: string;
  completed: boolean;
  customVoiceMessageBase64?: string; // New: Optional custom voice message for the word
}

export interface SessionState {
  currentWordIndex: number;
  isListening: boolean;
  isSpeaking: boolean;
  lastTranscription: string;
}