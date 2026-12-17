import { useCallback, useEffect, useRef, useState } from "react";

function getSpeechRecognitionConstructor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

const SPEECH_ERROR_MESSAGES = {
  "not-allowed":
    "Microphone permission was denied. Please allow microphone access in your browser settings.",
  "service-not-allowed":
    "Speech recognition service is not allowed in this browser context.",
  "no-speech": "No speech was detected. Please speak clearly and try again.",
  "audio-capture": "No working microphone was found on this device.",
  network: "Network error during voice recognition. Please check your connection.",
  aborted: "",
};

/**
 * Reusable Web Speech API hook configured for Indian English (en-IN).
 */
export function useVoiceInput({ lang = "en-IN", onFinalTranscript } = {}) {
  const SpeechRecognitionClass = getSpeechRecognitionConstructor();
  const isSupported = Boolean(SpeechRecognitionClass);

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");

  const recognitionRef = useRef(null);
  const onFinalRef = useRef(onFinalTranscript);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    }
    setIsListening(false);
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript("");
    setError("");
  }, []);

  const startListening = useCallback(() => {
    if (!SpeechRecognitionClass) {
      setError("Voice input is not supported in this browser.");
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
    }

    setError("");
    const recognition = new SpeechRecognitionClass();
    recognition.lang = lang;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      let combined = "";
      let hasFinal = false;

      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) {
          hasFinal = true;
        }
      }

      const cleaned = combined.trim();
      setTranscript(cleaned);
      if (hasFinal && cleaned) {
        onFinalRef.current?.(cleaned);
      }
    };

    recognition.onerror = (event) => {
      const msg =
        SPEECH_ERROR_MESSAGES[event.error] ??
        `Voice recognition error (${event.error || "unknown"}).`;
      if (msg) setError(msg);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setError("Could not start microphone listening. Please try again.");
      setIsListening(false);
    }
  }, [SpeechRecognitionClass, lang]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    transcript,
    error,
    startListening,
    stopListening,
    resetTranscript,
  };
}
