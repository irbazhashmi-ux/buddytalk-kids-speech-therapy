

import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";

export interface LiveCallbacks {
  onAudioOutput: (base64: string) => void;
  onTranscription: (text: string, isInput: boolean) => void;
  onInterrupted: () => void;
  onOpen: () => void;
  onClose: () => void;
  onError: (error: any) => void;
  onTurnComplete: () => void;
}

// Infer LiveSession type from GoogleGenAI's connect method, as it's not a directly exported member.
type InferredLiveSession = Awaited<ReturnType<GoogleGenAI['live']['connect']>>;

export class GeminiLiveService {
  private ai: GoogleGenAI;
  private session: InferredLiveSession | null = null; // Store the resolved session directly

  constructor() {
    // FIX: Initialize API key directly from process.env.API_KEY as per guidelines.
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  // FIX: Update return type to use the inferred LiveSession type.
  async connect(systemInstruction: string, callbacks: LiveCallbacks): Promise<InferredLiveSession> {
    const sessionPromise = this.ai.live.connect({
      model: 'gemini-2.5-flash-native-audio-preview-12-2025',
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
        },
        systemInstruction,
        inputAudioTranscription: {},
        outputAudioTranscription: {},
      },
      callbacks: {
        onopen: () => callbacks.onOpen(),
        onmessage: async (message: LiveServerMessage) => {
          if (message.serverContent?.modelTurn?.parts[0]?.inlineData?.data) {
            callbacks.onAudioOutput(message.serverContent.modelTurn.parts[0].inlineData.data);
          }
          if (message.serverContent?.inputTranscription) {
            callbacks.onTranscription(message.serverContent.inputTranscription.text, true);
          }
          if (message.serverContent?.outputTranscription) {
            callbacks.onTranscription(message.serverContent.outputTranscription.text, false);
          }
          if (message.serverContent?.interrupted) {
            callbacks.onInterrupted();
          }
          if (message.serverContent?.turnComplete) {
            callbacks.onTurnComplete();
          }
        },
        onerror: (e: any) => callbacks.onError(e),
        onclose: (e: any) => callbacks.onClose(),
      },
    });
    this.session = await sessionPromise; // Store the resolved session
    return this.session; // Return the session for App.tsx to use
  }

  async sendAudio(pcmBlob: { data: string; mimeType: string }) {
    if (!this.session) {
      console.warn("Attempted to send audio but LiveSession is not active.");
      return;
    }
    // CRITICAL: Solely rely on sessionPromise resolves and then call `session.sendRealtimeInput`, **do not** add other condition checks.
    // The `this.session` is already awaited and stored when `connect` resolves, making this a valid call.
    this.session.sendRealtimeInput({ media: pcmBlob });
  }

  // Removed `sendTextMessage` method as `LiveSendRealtimeInputParameters` does not directly support a 'message' property.
  // Text input for Live API is primarily handled via transcribed audio from the `media` stream.

  async close() {
    if (this.session) {
      this.session.close();
      this.session = null;
    }
    // Removed audioProcessor and audioSource management as they belong to App.tsx
  }
}