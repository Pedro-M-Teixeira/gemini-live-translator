import React, { useState, useRef } from "react";
import { motion } from "motion/react";
import { Megaphone, Play, Pause, Languages, Sparkles, Volume2, HelpCircle } from "lucide-react";
import { Language, VOICE_OPTIONS } from "../types";

interface SmartSpeechModeProps {
  languages: Language[];
  selectedTargetLang: string;
  setSelectedTargetLang: (code: string) => void;
  selectedVoice: string;
  setSelectedVoice: (name: string) => void;
}

export default function SmartSpeechMode({
  languages,
  selectedTargetLang,
  setSelectedTargetLang,
  selectedVoice,
  setSelectedVoice,
}: SmartSpeechModeProps) {
  const [inputText, setInputText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handleTranslateAndSpeak = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    setIsProcessing(true);
    setError("");
    setTranslatedText("");
    
    // Stop any currently playing audio
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }

    try {
      const response = await fetch("/api/translate-speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: inputText,
          targetLang: selectedTargetLang,
          sourceLang: "auto",
          voice: selectedVoice,
        }),
      });

      if (!response.ok) {
        throw new Error(`Ocorreu um erro no servidor (status ${response.status})`);
      }

      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      setTranslatedText(data.translatedText);

      if (data.audio) {
        // Decode base64 audio directly into playable blob (standard WAV)
        const binaryString = window.atob(data.audio);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        
        const blob = new Blob([bytes], { type: "audio/wav" });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);

        // Intialize audio player
        const audio = new Audio(url);
        audioRef.current = audio;

        audio.onplay = () => setIsPlaying(true);
        audio.onended = () => setIsPlaying(false);
        audio.onerror = () => {
          setError("Falha ao carregar o arquivo sintetizado de áudio.");
          setIsPlaying(false);
        };

        // Play audio directly
        audio.play().catch(e => console.error("Auto playback blocked:", e));
      } else {
        setError("Nenhuma voz foi trazida do sintetizador Gemini, mas o texto foi traduzido.");
      }

    } catch (err: any) {
      console.error("Falha ao traduzir e falar:", err);
      setError(err.message || "Ocorreu um erro na solicitação.");
    } finally {
      setIsProcessing(false);
    }
  };

  const togglePlayback = () => {
    if (!audioRef.current) return;
    
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(e => console.error("Playback failed:", e));
      setIsPlaying(true);
    }
  };

  return (
    <div id="smart_speech_wrapper" className="space-y-6">
      {/* Intro explain banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-xs text-blue-800 leading-relaxed shadow-sm">
        <span className="font-bold text-blue-900 flex items-center gap-1 mb-1">
          <HelpCircle className="w-3.5 h-3.5 text-blue-600" /> Como funciona o Modo Texto-Voz?
        </span>
        Diferente do Modo Voz Simultâneo que usa canais WebSocket bidirecionais (às vezes limitados pelas plataformas Serverless como Vercel), este modo usa requisições sequenciais de tradução + TTS (Text-to-Speech) de alta fidelidade compatible com Vercel em qualquer país!
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4 shadow-sm">
        <div>
          <label className="text-xs font-mono text-slate-500 block mb-1.5 uppercase tracking-wider font-semibold">
            Traduzir para
          </label>
          <select
            id="target_lang_speech"
            value={selectedTargetLang}
            onChange={(e) => setSelectedTargetLang(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-950 font-sans text-sm focus:outline-none focus:border-blue-600"
          >
            {languages.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name} ({lang.native})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-mono text-slate-500 block mb-1.5 uppercase tracking-wider font-semibold">
            Voz do Narrador Gemini
          </label>
          <select
            id="voice_select_speech"
            value={selectedVoice}
            onChange={(e) => setSelectedVoice(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-950 font-sans text-sm focus:outline-none focus:border-blue-600"
          >
            {VOICE_OPTIONS.map((v) => (
              <option key={v.code} value={v.code}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Interactive area */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input box */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col h-[280px] shadow-sm">
          <label className="text-xs font-mono text-slate-505 text-slate-500 block mb-2 uppercase tracking-wider font-semibold">
            Digite o Texto para Traduzir e Falar
          </label>
          <textarea
            id="speech_input_box"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Digite aqui o que você gostaria de traduzir. Depois, clique em traduzir para falar..."
            className="flex-1 w-full bg-transparent border-0 outline-none text-slate-900 font-sans text-sm resize-none focus:ring-0 p-0 placeholder:text-slate-400"
            maxLength={1000}
          />
          <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400">
              {inputText.length}/1000 caracteres
            </span>
            <button
              id="speak_translate_submit_btn"
              onClick={handleTranslateAndSpeak}
              disabled={isProcessing || !inputText.trim()}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer disabled:opacity-40"
            >
              {isProcessing ? (
                <>
                  <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  Processando...
                </>
              ) : (
                <>
                  <Megaphone className="w-4 h-4" /> Traduzir e Falar
                </>
              )}
            </button>
          </div>
        </div>

        {/* Translation Speech Playback container */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col h-[280px] relative shadow-sm">
          <label className="text-xs font-mono text-slate-500 uppercase tracking-wider mb-2 font-semibold">
            Resultado e Áudio
          </label>

          <div className="flex-1 overflow-y-auto space-y-4">
            {translatedText ? (
              <div className="space-y-3">
                <blockquote className="border-l-2 border-blue-500 pl-3 py-1 text-slate-800 font-medium text-sm leading-relaxed">
                  {translatedText}
                </blockquote>

                {audioUrl && (
                  <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 p-3 rounded-xl shadow-sm">
                    <button
                      type="button"
                      onClick={togglePlayback}
                      className="p-3 bg-blue-600 hover:bg-blue-500 text-white rounded-full transition-transform active:scale-95 cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                    <div>
                      <span className="text-xs font-bold text-slate-850 block">
                        Áudio Pronto
                      </span>
                      <span className="text-[10px] font-mono text-slate-505 text-slate-500">
                        {selectedVoice} · Formato WAV (24kHz)
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <span className="text-slate-400 block italic">
                {isProcessing ? "Traduzindo texto e sintetizando voz..." : "Aguardando tradução inteligente..."}
              </span>
            )}
          </div>

          {error && (
            <div className="absolute inset-x-4 bottom-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
