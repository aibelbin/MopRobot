"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import RobotFace from "@/components/RobotFace";

type Mode = "idle" | "listening" | "thinking" | "speaking";

// Extend Window for vendor-prefixed SpeechRecognition
interface SpeechRecognitionEvent {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition: new () => SpeechRecognitionInstance;
  }
}

export default function Home() {
  const [mode, setMode] = useState<Mode>("idle");
  const [muted, setMuted] = useState(true);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const isMutedRef = useRef(true);
  const modeRef = useRef<Mode>("idle");

  // Keep refs in sync with state
  useEffect(() => {
    isMutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // ---- Speech Recognition ----
  const startListening = useCallback(() => {
    if (isMutedRef.current) return;

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn("SpeechRecognition API not supported in this browser.");
      return;
    }

    // Clean up any existing instance
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      if (!isMutedRef.current) {
        setMode("listening");
      }
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript && !isMutedRef.current) {
        setMode("thinking");
        sendToAPI(transcript);
      }
    };

    recognition.onerror = (event: { error: string }) => {
      console.warn("Speech recognition error:", event.error);
      // On "no-speech" or "aborted", restart if still unmuted
      if (!isMutedRef.current && event.error !== "not-allowed") {
        setTimeout(() => startListening(), 300);
      } else {
        setMode("idle");
      }
    };

    recognition.onend = () => {
      // If we're still in listening mode and unmuted, restart
      if (!isMutedRef.current && modeRef.current === "listening") {
        setTimeout(() => startListening(), 300);
      }
    };

    try {
      recognition.start();
    } catch (e) {
      console.warn("Failed to start recognition:", e);
    }
  }, []);

  // ---- API Call ----
  const sendToAPI = useCallback(async (message: string) => {
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });

      if (!res.ok) {
        console.error("API error:", res.status);
        setMode("idle");
        if (!isMutedRef.current) {
          setTimeout(() => startListening(), 500);
        }
        return;
      }

      const data = await res.json();
      if (data.reply && !isMutedRef.current) {
        speak(data.reply);
      } else {
        setMode("idle");
        if (!isMutedRef.current) {
          setTimeout(() => startListening(), 500);
        }
      }
    } catch (error) {
      console.error("Failed to call API:", error);
      setMode("idle");
      if (!isMutedRef.current) {
        setTimeout(() => startListening(), 500);
      }
    }
  }, []);

  // ---- TTS ----
  const speak = useCallback((text: string) => {
    if (isMutedRef.current) return;

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onstart = () => {
      setMode("speaking");
    };

    utterance.onend = () => {
      setMode("idle");
      // After speaking, start listening again if unmuted
      if (!isMutedRef.current) {
        setTimeout(() => startListening(), 400);
      }
    };

    utterance.onerror = () => {
      setMode("idle");
      if (!isMutedRef.current) {
        setTimeout(() => startListening(), 400);
      }
    };

    window.speechSynthesis.speak(utterance);
  }, []);

  // ---- Face Click Handler ----
  const handleFaceClick = useCallback(() => {
    const newMuted = !muted;
    setMuted(newMuted);
    isMutedRef.current = newMuted;

    if (newMuted) {
      // Muting: stop everything
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      window.speechSynthesis.cancel();
      setMode("idle");
    } else {
      // Unmuting: start listening
      startListening();
    }
  }, [muted, startListening]);

  return (
    <div className="app-container">
      <RobotFace mode={mode} onClick={handleFaceClick} />
      <div className="status-label" data-mode={mode}>
        {muted ? "tap to start" : mode}
      </div>
    </div>
  );
}
