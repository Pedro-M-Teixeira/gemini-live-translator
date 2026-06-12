/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { motion } from "motion/react";
import { 
  Sparkles, 
  Mic, 
  FileText, 
  Volume2, 
  BookOpen, 
  Globe2, 
  Cpu, 
  ArrowRight,
  Monitor
} from "lucide-react";

import { SUPPORTED_LANGUAGES } from "./types";
import WebSocketMode from "./components/WebSocketMode";
import TextStreamMode from "./components/TextStreamMode";
import SmartSpeechMode from "./components/SmartSpeechMode";
import DeploymentInfo from "./components/DeploymentInfo";

type ActiveTab = "voice" | "text_sse" | "tts" | "deploy";

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("voice");
  const [targetLang, setTargetLang] = useState("pt"); // Default to Portuguese
  const [selectedVoice, setSelectedVoice] = useState("Zephyr");

  const tabOptions = [
    {
      id: "voice" as ActiveTab,
      label: "Voz Simultânea (Gemini 3.5)",
      desc: "Simultaneous voice translation via WebSockets",
      icon: Mic,
      color: "text-blue-600 bg-blue-50 border-blue-200/80",
    },
    {
      id: "text_sse" as ActiveTab,
      label: "Texto em Streaming (SSE)",
      desc: "Vercel-compatible text translator",
      icon: FileText,
      color: "text-blue-600 bg-blue-50 border-blue-200/80",
    },
    {
      id: "tts" as ActiveTab,
      label: "Texto-Voz Inteligente (TTS)",
      desc: "Full translate & voice synthesization",
      icon: Volume2,
      color: "text-blue-600 bg-blue-50 border-blue-200/80",
    },
    {
      id: "deploy" as ActiveTab,
      label: "Guia de Instalação",
      desc: "How to deploy worldwide",
      icon: BookOpen,
      color: "text-blue-600 bg-blue-50 border-blue-200/80",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col antialiased selection:bg-blue-500/30 selection:text-slate-900 selection:font-medium">
      
      {/* Upper subtle atmospheric banner */}
      <div className="bg-white border-b border-slate-200 py-3 px-4 text-center text-xs font-mono text-slate-500 flex items-center justify-center gap-1.5 flex-wrap shrink-0">
        <Sparkles className="w-3.5 h-3.5 text-blue-600 animate-pulse" />
        <span>Tradução Simultânea em Tempo Real orientada por</span>
        <strong className="text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded border border-blue-100 font-sans">
          gemini-3.5-live-translate-preview
        </strong>
      </div>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-8 lg:py-12 flex flex-col lg:flex-row gap-8 items-start">
        
        {/* Left Side Header with tab selectors */}
        <div className="w-full lg:w-[350px] space-y-6 shrink-0">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shadow-sm shrink-0">
                <Globe2 className="w-6 h-6 text-white stroke-[2]" />
              </div>
              <div>
                <h1 className="font-bold text-lg tracking-tight uppercase text-slate-900 font-display">Gemini Translate</h1>
                <p className="text-[10px] text-slate-400 font-bold tracking-widest uppercase">Streaming Engine 3.5</p>
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed font-sans">
              Tradução de voz e texto com baixa latência, preparada para Vercel, Cloud Run ou VPS em qualquer país.
            </p>
          </div>

          {/* Navigation vertical list */}
          <nav className="space-y-2.5 w-full">
            {tabOptions.map((tab) => {
              const TabIcon = tab.icon;
              const isActive = activeTab === tab.id;
              
              return (
                <button
                  key={tab.id}
                  id={`tab_select_${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center gap-3.5 cursor-pointer group ${
                    isActive 
                      ? "bg-white border-blue-500/30 shadow-sm translate-x-1" 
                      : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div className={`p-2.5 rounded-xl border ${
                    isActive ? tab.color : "bg-slate-50 border-slate-100 text-slate-400 group-hover:text-slate-600"
                  }`}>
                    <TabIcon className="w-4 h-4" />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <span className={`text-xs font-bold font-display block transition-colors ${
                      isActive ? "text-blue-600" : "text-slate-700 group-hover:text-slate-900"
                    }`}>
                      {tab.label}
                    </span>
                    <span className="text-[10px] text-slate-500 truncate block mt-0.5 font-medium">
                      {tab.desc}
                    </span>
                  </div>

                  <ArrowRight className={`w-3.5 h-3.5 transition-transform ${
                    isActive ? "translate-x-0.5 text-blue-600" : "text-slate-400 opacity-0 group-hover:opacity-100"
                  }`} />
                </button>
              );
            })}
          </nav>

          {/* Tech Spec status footer */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 font-mono text-[10.5px] text-slate-500 shadow-sm">
            <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1 font-display">
              <Cpu className="w-3.5 h-3.5 text-blue-600" /> Detalhes Técnicos
            </span>
            <div className="space-y-1">
              <div className="flex justify-between border-b border-slate-100 pb-1">
                <span>Versão do SDK:</span>
                <span className="text-slate-800 font-medium">@google/genai ^2.4.0</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-1">
                <span>Microfone (Input):</span>
                <span className="text-slate-800 font-medium">16kHz 16-bit PCM</span>
              </div>
              <div className="flex justify-between">
                <span>Codec (Output):</span>
                <span className="text-slate-800 font-medium">24kHz PCM linear</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side Content Container */}
        <div className="flex-1 w-full bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm min-h-[500px] flex flex-col justify-between">
          <div className="space-y-6">
            
            {/* Direct Heading for current active Tab */}
            <div className="space-y-1">
              <span className="text-[10px] font-mono font-bold tracking-widest text-blue-600 uppercase">
                {activeTab === "voice" && "Low-Latency Speech Translation"}
                {activeTab === "text_sse" && "HTTP Server-Sent Events Translation"}
                {activeTab === "tts" && "Translation + Voice Synthesis"}
                {activeTab === "deploy" && "Configuration & Cloud Instructions"}
              </span>
              <h2 className="text-2xl font-bold text-slate-900 font-display">
                {activeTab === "voice" && "Tradução de Voz em Tempo Real"}
                {activeTab === "text_sse" && "Canal de Texto em Streaming"}
                {activeTab === "tts" && "Texto-Voz Inteligente (TTS)"}
                {activeTab === "deploy" && "Guia de Implantação e Deploy"}
              </h2>
            </div>

            {/* Component Mounting depending on selection */}
            <div className="mt-4">
              {activeTab === "voice" && (
                <WebSocketMode
                  languages={SUPPORTED_LANGUAGES}
                  selectedTargetLang={targetLang}
                  setSelectedTargetLang={setTargetLang}
                  selectedVoice={selectedVoice}
                  setSelectedVoice={setSelectedVoice}
                />
              )}

              {activeTab === "text_sse" && (
                <TextStreamMode
                  languages={SUPPORTED_LANGUAGES}
                  selectedTargetLang={targetLang}
                  setSelectedTargetLang={setTargetLang}
                />
              )}

              {activeTab === "tts" && (
                <SmartSpeechMode
                  languages={SUPPORTED_LANGUAGES}
                  selectedTargetLang={targetLang}
                  setSelectedTargetLang={setTargetLang}
                  selectedVoice={selectedVoice}
                  setSelectedVoice={setSelectedVoice}
                />
              )}

              {activeTab === "deploy" && <DeploymentInfo />}
            </div>

          </div>

          <div className="mt-8 border-t border-slate-100 pt-4 text-center text-[10.5px] font-mono text-slate-400">
            © 2026 Gemini Live Translation Hub · Desenvolvido com Antigravity & Google AI Studio
          </div>
        </div>

      </main>
    </div>
  );
}
