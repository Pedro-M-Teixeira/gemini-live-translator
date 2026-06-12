import React, { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { Mic, MicOff, Volume2, PhoneOff, AlertTriangle, Languages, Sparkles } from "lucide-react";
import { Language, VOICE_OPTIONS, TranslationMessage } from "../types";

interface WebSocketModeProps {
  languages: Language[];
  selectedTargetLang: string;
  setSelectedTargetLang: (code: string) => void;
  selectedVoice: string;
  setSelectedVoice: (name: string) => void;
}

export default function WebSocketMode({
  languages,
  selectedTargetLang,
  setSelectedTargetLang,
  selectedVoice,
  setSelectedVoice,
}: WebSocketModeProps) {
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<"disconnected" | "connecting" | "connected" | "error">("disconnected");
  const [errorMessage, setErrorMessage] = useState("");
  const [messages, setMessages] = useState<TranslationMessage[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Refs for audio processing and sockets (avoiding stale closures)
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const activeInputTranscriptRef = useRef<string>("");
  const activeOutputTranscriptRef = useRef<string>("");

  useEffect(() => {
    // Autoscroll conversation list
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isListening, isSpeaking]);

  // Clean raw speech state / cleanup on unmount
  useEffect(() => {
    return () => {
      stopLiveSession();
    };
  }, []);

  // Convert float32 array PCM to 16-bit Int16 PCM array buffer
  const floatTo16BitPCM = (float32Array: Float32Array): ArrayBuffer => {
    const buffer = new ArrayBuffer(float32Array.length * 2);
    const view = new DataView(buffer);
    let offset = 0;
    for (let i = 0; i < float32Array.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
    return buffer;
  };

  // Convert ArrayBuffer to Base64 String
  const base64ArrayBuffer = (arrayBuffer: ArrayBuffer): string => {
    let binary = "";
    const bytes = new Uint8Array(arrayBuffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  };

  const playAudioChunk = (base64Audio: string) => {
    try {
      if (!outputAudioCtxRef.current) {
        outputAudioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      
      const audioCtx = outputAudioCtxRef.current;
      
      // If audio context is suspended, resume it
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }

      // Decode Base64 to binary
      const binaryString = window.atob(base64Audio);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Convert PCM 16-bit to float [-1.0, 1.0]
      const numSamples = len / 2;
      const floatData = new Float32Array(numSamples);
      const dataView = new DataView(bytes.buffer);
      for (let i = 0; i < numSamples; i++) {
        floatData[i] = dataView.getInt16(i * 2, true) / 32768;
      }

      // Create audio buffer (1 channel, 24kHz)
      const audioBuffer = audioCtx.createBuffer(1, numSamples, 24000);
      audioBuffer.copyToChannel(floatData, 0);

      // Create audio source node
      const sourceNode = audioCtx.createBufferSource();
      sourceNode.buffer = audioBuffer;
      sourceNode.connect(audioCtx.destination);

      // Micro-scheduling to avoid gaps and clicks (jitter buffer rule)
      const currentTime = audioCtx.currentTime;
      if (nextStartTimeRef.current < currentTime) {
        nextStartTimeRef.current = currentTime + 0.05; // 50ms scheduling safe cushion
      }

      sourceNode.start(nextStartTimeRef.current);
      nextStartTimeRef.current += audioBuffer.duration;
      
      // Set speaking animation trigger
      setIsSpeaking(true);
      const stopDurationMs = audioBuffer.duration * 1000;
      setTimeout(() => {
        // If we haven't scheduled anything new, turn off active indicator
        if (audioCtx.currentTime >= nextStartTimeRef.current - 0.01) {
          setIsSpeaking(false);
        }
      }, stopDurationMs);

    } catch (err) {
      console.error("Erro ao decodificar/reproduzir áudio:", err);
    }
  };

  const startLiveSession = async () => {
    setErrorMessage("");
    setConnectionStatus("connecting");
    setMessages([]);

    try {
      // 1. Get browser microphone support
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      // 2. Initialize input AudioContext at 16kHz (Gemini Web Socket standard)
      inputAudioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const audioCtx = inputAudioCtxRef.current;
      const source = audioCtx.createMediaStreamSource(stream);

      // Create raw script processor
      processorRef.current = audioCtx.createScriptProcessor(4096, 1, 1);
      const processor = processorRef.current;

      // 3. Setup websocket connection
      const localWebsocketProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const targetUrl = `${localWebsocketProtocol}//${window.location.host}/api/live-translate?targetLang=${selectedTargetLang}&voice=${selectedVoice}`;
      
      const ws = new WebSocket(targetUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnectionStatus("connected");
        setIsLiveActive(true);
        setIsListening(true);

        // Start processing input mic audio and streaming
        source.connect(processor);
        processor.connect(audioCtx.destination);

        processor.onaudioprocess = (e) => {
          if (ws.readyState === WebSocket.OPEN) {
            const channelData = e.inputBuffer.getChannelData(0);
            const pcmBuffer = floatTo16BitPCM(channelData);
            const base64Audio = base64ArrayBuffer(pcmBuffer);
            ws.send(JSON.stringify({ audio: base64Audio }));
          }
        };
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.error) {
            setErrorMessage(data.error);
            setConnectionStatus("error");
            stopLiveSession();
            return;
          }

          // Handle incoming translator spoken translations
          if (data.audio) {
            playAudioChunk(data.audio);
          }

          // Handle incoming live transcriptions
          if (data.inputTranscription) {
            activeInputTranscriptRef.current = data.inputTranscription;
            updateActiveMessage('user', data.inputTranscription);
          }

          if (data.outputTranscription || data.outputText) {
            const txt = data.outputTranscription || data.outputText;
            activeOutputTranscriptRef.current = txt;
            updateActiveMessage('model', txt);
          }

          if (data.interrupted) {
            // Cancel pending speech scheduler to handle interruption
            setIsSpeaking(false);
            if (outputAudioCtxRef.current) {
              const prev = outputAudioCtxRef.current;
              outputAudioCtxRef.current = null;
              try { prev.close(); } catch (e) {}
            }
            nextStartTimeRef.current = 0;
          }

        } catch (e) {
          console.error("Erro ao tratar mensagem do WebSocket:", e);
        }
      };

      ws.onerror = (err) => {
        console.error("WebSocket erro:", err);
        setErrorMessage("Não foi possível conectar ao servidor WebSocket de tradução.");
        setConnectionStatus("error");
        stopLiveSession();
      };

      ws.onclose = () => {
        console.log("WebSocket fechado");
        setConnectionStatus("disconnected");
        setIsLiveActive(false);
        setIsListening(false);
        setIsSpeaking(false);
      };

    } catch (err: any) {
      console.error("Acesso ao microfone negado:", err);
      setErrorMessage(
        err.message?.includes("Permission") 
          ? "Permissão de microfone negada. Dê acesso ao microfone no navegador e tente de novo." 
          : `Falha ao iniciar áudio: ${err.message}`
      );
      setConnectionStatus("error");
      setIsLiveActive(false);
    }
  };

  // Keep live transcript logs updating elegantly
  const updateActiveMessage = (role: 'user' | 'model', text: string) => {
    setMessages(prev => {
      // Find latest message of this role that is under 5 seconds old or append
      const now = new Date();
      const lastIndex = prev.length - 1;
      
      if (lastIndex >= 0 && prev[lastIndex].role === role && (now.getTime() - prev[lastIndex].timestamp.getTime() < 8000)) {
        const updated = [...prev];
        updated[lastIndex] = {
          ...updated[lastIndex],
          text: text,
          timestamp: now
        };
        return updated;
      } else {
        return [
          ...prev,
          {
            id: Math.random().toString(36),
            role,
            text,
            language: role === 'user' ? 'Geral (Entrada)' : selectedTargetLang,
            timestamp: now
          }
        ];
      }
    });
  };

  const stopLiveSession = () => {
    // 1. Close input media processing
    if (processorRef.current) {
      try { processorRef.current.disconnect(); } catch (e) {}
      processorRef.current = null;
    }
    
    if (inputAudioCtxRef.current) {
      try { inputAudioCtxRef.current.close(); } catch (e) {}
      inputAudioCtxRef.current = null;
    }

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(track => track.stop());
      micStreamRef.current = null;
    }

    // 2. Shut down websocket
    if (wsRef.current) {
      try { wsRef.current.close(); } catch (e) {}
      wsRef.current = null;
    }

    // 3. Clear audio output context
    if (outputAudioCtxRef.current) {
      try { outputAudioCtxRef.current.close(); } catch (e) {}
      outputAudioCtxRef.current = null;
    }

    nextStartTimeRef.current = 0;
    setIsLiveActive(false);
    setIsListening(false);
    setIsSpeaking(false);
    if (connectionStatus !== "error") {
      setConnectionStatus("disconnected");
    }
  };

  const toggleSession = () => {
    if (isLiveActive) {
      stopLiveSession();
    } else {
      startLiveSession();
    }
  };

  return (
    <div id="websocket_mode_wrapper" className="space-y-6">
      {/* Configuration row */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4 shadow-sm">
        <div>
          <label className="text-xs font-mono text-slate-500 block mb-1.5 uppercase tracking-wider flex items-center gap-1.5 font-semibold">
            <Languages className="w-3.5 h-3.5 text-blue-600" /> Idioma de Tradução de Destino
          </label>
          <select
            id="target_lang_ws"
            disabled={isLiveActive}
            value={selectedTargetLang}
            onChange={(e) => setSelectedTargetLang(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-950 font-sans text-sm focus:outline-none focus:border-blue-600 disabled:opacity-50"
          >
            {languages.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name} ({lang.native})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-mono text-slate-500 block mb-1.5 uppercase tracking-wider flex items-center gap-1.5 font-semibold">
            <Volume2 className="w-3.5 h-3.5 text-blue-600" /> Voz de Saída em Tempo Real
          </label>
          <select
            id="voice_select_ws"
            disabled={isLiveActive}
            value={selectedVoice}
            onChange={(e) => setSelectedVoice(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-950 font-sans text-sm focus:outline-none focus:border-blue-600 disabled:opacity-50"
          >
            {VOICE_OPTIONS.map((v) => (
              <option key={v.code} value={v.code}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Translation Interface */}
      <div className="bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden flex flex-col h-[400px] shadow-sm">
        {/* Header Indicator Panel */}
        <div className="bg-white px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              {isLiveActive && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              )}
              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                connectionStatus === "connected" ? "bg-emerald-500" :
                connectionStatus === "connecting" ? "bg-amber-500" :
                connectionStatus === "error" ? "bg-red-500" : "bg-slate-300"
              }`}></span>
            </span>
            <span className="text-xs font-mono font-bold text-slate-700">
              {connectionStatus === "connected" && "Conectado à IA em Tempo Real"}
              {connectionStatus === "connecting" && "Iniciando Canal com Gemini..."}
              {connectionStatus === "error" && "Erro na Conexão"}
              {connectionStatus === "disconnected" && "Pronto para Traduzir Voz"}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono text-slate-500">
            {isListening && (
              <span className="flex items-center gap-1 text-blue-600 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse"></span>
                Ouvindo canais...
              </span>
            )}
            {isSpeaking && (
              <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                <Volume2 className="w-3.5 h-3.5 animate-bounce" /> Falando...
              </span>
            )}
          </div>
        </div>

        {/* Translation Feed scrolling area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 font-sans">
          {messages.length === 0 && !isLiveActive && (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400 space-y-2">
              <Languages className="w-10 h-10 text-slate-300 stroke-[1.5]" />
              <p className="text-sm font-bold text-slate-600">Nenhuma voz capturada ainda.</p>
              <p className="text-xs max-w-sm text-slate-450 leading-relaxed">
                Coloque os fones de ouvido, clique em <strong className="text-slate-600">Iniciar Tradução Simultânea</strong>, fale no microfone, e o Gemini falará e transcreverá na língua escolhida imediatamente.
              </p>
            </div>
          )}

          {messages.length === 0 && isLiveActive && (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500 space-y-3">
              <div className="flex items-center gap-1 justify-center">
                <span className="h-2 w-2 rounded-full bg-blue-600 animate-bounce duration-300 [animation-delay:-0.3s]"></span>
                <span className="h-2 w-2 rounded-full bg-blue-600 animate-bounce duration-300 [animation-delay:-0.15s]"></span>
                <span className="h-2 w-2 rounded-full bg-blue-600 animate-bounce duration-300"></span>
              </div>
              <p className="text-sm">Canal aberto. Pode falar em qualquer idioma agora...</p>
            </div>
          )}

          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <span className="text-[10px] font-mono text-slate-400 mb-1 tracking-wider uppercase font-bold">
                {msg.role === 'user' ? 'Você falou' : `${languages.find(l => l.code === selectedTargetLang)?.name || 'Tradução'}`}
              </span>
              <div className={`px-4 py-2.5 rounded-2xl max-w-[85%] text-sm ${
                msg.role === 'user' 
                  ? 'bg-white border border-slate-200 text-slate-900 rounded-tr-none shadow-sm' 
                  : 'bg-blue-600 text-white rounded-tl-none font-medium shadow-sm'
              }`}>
                {msg.text || (
                  <span className="italic opacity-80 flex items-center gap-1 text-[13px]">
                     Processando áudio...
                  </span>
                )}
              </div>
            </motion.div>
          ))}
          <div ref={feedEndRef} />
        </div>

        {/* Status Error Display */}
        {errorMessage && (
          <div className="mx-4 mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-900">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Erro no Servidor</p>
              <p className="opacity-80 mt-0.5">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Visualizer & Record button block */}
        <div className="bg-white border-t border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {isLiveActive ? (
              <div className="flex items-center gap-1.5 h-6">
                <span className={`w-1 rounded-full bg-blue-600 ${isSpeaking ? 'h-6 animate-pulse' : 'h-2 animate-bounce'}`} style={{animationDelay: "0ms"}}></span>
                <span className={`w-1 rounded-full bg-blue-600 ${isSpeaking ? 'h-4 animate-pulse' : 'h-3 animate-bounce'}`} style={{animationDelay: "150ms"}}></span>
                <span className={`w-1 rounded-full bg-blue-600 ${isSpeaking ? 'h-6 animate-pulse' : 'h-2 animate-bounce'}`} style={{animationDelay: "300ms"}}></span>
                <span className={`w-1 rounded-full bg-blue-600 ${isSpeaking ? 'h-3 animate-pulse' : 'h-4 animate-bounce'}`} style={{animationDelay: "450ms"}}></span>
                <span className={`w-1 rounded-full bg-blue-600 ${isSpeaking ? 'h-5 animate-pulse' : 'h-2 animate-bounce'}`} style={{animationDelay: "600ms"}}></span>
              </div>
            ) : (
              <span className="text-xs font-mono text-slate-400">Microfone inativo</span>
            )}
          </div>

          <button
            id="toggle_ws_translation_btn"
            onClick={toggleSession}
            className={`w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold transition-all shadow-sm cursor-pointer ${
              isLiveActive 
                ? "bg-red-650 hover:bg-red-600 bg-red-600 text-white animate-pulse" 
                : "bg-blue-600 hover:bg-blue-500 text-white"
            }`}
          >
            {isLiveActive ? (
              <>
                <PhoneOff className="w-4 h-4" /> Parar Tradução Simultânea
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" /> Iniciar Tradução Simultânea
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
