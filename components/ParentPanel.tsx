
import React, { useState, useRef, useEffect } from 'react';
import { PracticeWord } from '../types';

interface ParentPanelProps {
  words: PracticeWord[];
  onUpdateWord: (word: PracticeWord) => void;
  onClose: () => void;
  onInstall?: () => void;
  canInstall?: boolean;
  onGenerateWordVisual: (word: string) => string; // New prop for generating word visuals
}

const ParentPanel: React.FC<ParentPanelProps> = ({ 
  words, 
  onUpdateWord,
  onClose,
  onInstall,
  canInstall,
  onGenerateWordVisual // Destructure new prop
}) => {
  const [recordingWordId, setRecordingWordId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudioChunks, setRecordedAudioChunks] = useState<Blob[]>([]);
  const [currentRecordedAudioBase64, setCurrentRecordedAudioBase64] = useState<string | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Cleanup MediaRecorder and audio context if panel closes or component unmounts
    return () => {
      if (mediaRecorderRef.current && isRecording) {
        mediaRecorderRef.current.stop();
      }
      if (audioPreviewRef.current) {
        audioPreviewRef.current.pause();
        audioPreviewRef.current.src = ''; // Clear source
      }
    };
  }, [isRecording]);

  const startRecordingHandler = async (wordId: string) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      
      setRecordedAudioChunks([]);
      setCurrentRecordedAudioBase64(null); // Clear previous recording preview
      setRecordingWordId(wordId);
      setIsRecording(true);

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          setRecordedAudioChunks((prev) => [...prev, event.data]);
        }
      };

      mediaRecorderRef.current.onstop = async () => {
        const audioBlob = new Blob(recordedAudioChunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setCurrentRecordedAudioBase64(reader.result);
          }
        };
        // Stop all tracks in the stream
        stream.getTracks().forEach(track => track.stop());
        setIsRecording(false);
      };

      mediaRecorderRef.current.start();
    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert('Could not access microphone. Please check permissions.');
      setIsRecording(false);
    }
  };

  const stopRecordingHandler = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
  };

  const playAudioHandler = (base64Data: string | undefined) => {
    if (audioPreviewRef.current) {
      audioPreviewRef.current.pause();
      audioPreviewRef.current.src = '';
    }
    if (base64Data) {
      audioPreviewRef.current = new Audio(base64Data);
      audioPreviewRef.current.play().catch(e => console.error("Error playing audio:", e));
    }
  };

  const saveRecordingHandler = (wordId: string) => {
    const wordToUpdate = words.find(w => w.id === wordId);
    if (wordToUpdate && currentRecordedAudioBase64) {
      onUpdateWord({ ...wordToUpdate, customVoiceMessageBase64: currentRecordedAudioBase64 });
      cancelRecording(); // Reset UI after saving
    }
  };

  const deleteRecordingHandler = (wordId: string) => {
    const wordToUpdate = words.find(w => w.id === wordId);
    if (wordToUpdate) {
      // Create a copy and delete the property for type safety and immutability
      const { customVoiceMessageBase64, ...rest } = wordToUpdate;
      onUpdateWord({ ...rest });
      cancelRecording(); // Reset UI after deleting
    }
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop(); // Stop recording if active
    }
    // Ensure all stream tracks are stopped when cancelling
    if (mediaRecorderRef.current && mediaRecorderRef.current.stream) {
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
    setRecordingWordId(null);
    setIsRecording(false);
    setRecordedAudioChunks([]);
    setCurrentRecordedAudioBase64(null);
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-[40px] shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-blue-600 p-6 text-white flex justify-between items-center shrink-0">
          <div>
            <h2 className="text-2xl font-black">Parent Tools</h2>
            <p className="text-blue-100 text-sm font-medium">Customize Buddy's session</p>
          </div>
          <button onClick={onClose} className="bg-blue-700 p-3 rounded-2xl hover:bg-blue-800 transition-colors shadow-lg">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto space-y-8">
          {/* Installation Section */}
          <div className="bg-yellow-50 border-2 border-yellow-200 p-5 rounded-3xl space-y-3">
            <div className="flex items-center gap-3">
              <div className="bg-yellow-400 p-2 rounded-xl">
                <svg className="w-6 h-6 text-yellow-900" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"></path></svg>
              </div>
              <h3 className="font-black text-yellow-900">Install to Phone</h3>
            </div>
            <p className="text-sm text-yellow-800 leading-relaxed">
              Install BuddyTalk to your Android home screen for a full-screen, app-like experience!
            </p>
            {canInstall ? (
              <button 
                onClick={onInstall}
                className="w-full bg-yellow-400 hover:bg-yellow-500 text-yellow-900 font-black py-3 rounded-2xl shadow-md transition-all active:scale-95"
              >
                Install BuddyTalk App
              </button>
            ) : (
              <div className="bg-white/50 p-3 rounded-xl border border-yellow-200">
                <p className="text-xs text-yellow-700 font-bold">
                  To Install: Tap Chrome's menu (⋮) and select "Install app" or "Add to Home screen".
                </p>
              </div>
            )}
          </div>

          {/* Word List Section */}
          <div>
            <h3 className="font-black text-blue-900 mb-4 flex items-center gap-2">
              <span className="bg-blue-100 p-1.5 rounded-lg">📝</span>
              Practice Library
            </h3>
            {/* Removed the form for adding new words */}

            <div className="space-y-2">
              {words.length === 0 && (
                <p className="text-center text-gray-400 italic py-4">No words yet.</p>
              )}
              {words.map((word) => (
                <div key={word.id} className="bg-blue-50/50 p-3 rounded-2xl border border-blue-50 group">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <img
                        src={onGenerateWordVisual(word.word)}
                        alt={`${word.word} visual`}
                        className="w-10 h-10 object-cover rounded-md border border-gray-200"
                      />
                      <span className="font-bold text-blue-900">{word.word}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {word.customVoiceMessageBase64 && recordingWordId !== word.id && (
                          <button
                            onClick={() => playAudioHandler(word.customVoiceMessageBase64)}
                            className="text-blue-400 hover:text-blue-600 p-2 hover:bg-blue-100 rounded-xl transition-all"
                            title="Play custom message"
                          >
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"></path></svg>
                          </button>
                      )}
                      <button 
                        onClick={() => setRecordingWordId(recordingWordId === word.id ? null : word.id)}
                        className="text-blue-400 hover:text-blue-600 p-2 hover:bg-blue-100 rounded-xl transition-all"
                        title="Record/Edit Voice Message"
                      >
                        {recordingWordId === word.id ? (
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"></path></svg>
                        ) : (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
                        )}
                      </button>
                      {/* Removed the remove word button */}
                    </div>
                  </div>

                  {recordingWordId === word.id && (
                    <div className="mt-4 p-3 bg-blue-100 rounded-xl flex flex-col gap-3">
                      <p className="text-blue-900 font-semibold text-sm">Record a custom message for "{word.word}"</p>
                      
                      <div className="flex gap-2 justify-center">
                        {!isRecording ? (
                          <button 
                            onClick={() => startRecordingHandler(word.id)}
                            className="flex-1 bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-3 rounded-lg text-sm active:scale-95"
                          >
                            <span className="flex items-center justify-center gap-2">
                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd"></path></svg>
                                Start Recording
                            </span>
                          </button>
                        ) : (
                          <button 
                            onClick={stopRecordingHandler}
                            className="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-3 rounded-lg text-sm active:scale-95 animate-pulse"
                          >
                            <span className="flex items-center justify-center gap-2">
                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 001 1h4a1 1 0 001-1V8a1 1 0 00-1-1H8z"></path></svg>
                                Stop Recording
                            </span>
                          </button>
                        )}
                        {(currentRecordedAudioBase64 || word.customVoiceMessageBase64) && !isRecording && (
                          <button 
                            onClick={() => playAudioHandler(currentRecordedAudioBase64 || word.customVoiceMessageBase64)}
                            className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-3 rounded-lg text-sm active:scale-95"
                          >
                            <span className="flex items-center justify-center gap-2">
                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"></path></svg>
                                Play Preview
                            </span>
                          </button>
                        )}
                      </div>

                      <div className="flex gap-2 justify-center">
                        {currentRecordedAudioBase64 && !isRecording && (
                          <button 
                            onClick={() => saveRecordingHandler(word.id)}
                            className="flex-1 bg-indigo-500 hover:bg-indigo-600 text-white font-bold py-2 px-3 rounded-lg text-sm active:scale-95"
                          >
                             Save
                          </button>
                        )}
                        {word.customVoiceMessageBase64 && !isRecording && (
                          <button 
                            onClick={() => deleteRecordingHandler(word.id)}
                            className="flex-1 bg-red-400 hover:bg-red-500 text-white font-bold py-2 px-3 rounded-lg text-sm active:scale-95"
                          >
                            Delete Current
                          </button>
                        )}
                        <button 
                            onClick={cancelRecording}
                            className="flex-1 bg-gray-400 hover:bg-gray-500 text-white font-bold py-2 px-3 rounded-lg text-sm active:scale-95"
                          >
                            Cancel
                          </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-6 bg-gray-50 border-t shrink-0">
           <button 
            onClick={onClose}
            className="w-full bg-gray-900 text-white py-4 rounded-3xl font-black text-lg hover:bg-black transition-all shadow-xl active:scale-95"
           >
             Save and Close
           </button>
        </div>
      </div>
    </div>
  );
};

export default ParentPanel;