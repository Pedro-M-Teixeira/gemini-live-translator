import React, { useState } from "react";
import { motion } from "motion/react";
import { Send, ArrowRightLeft, Sparkles, Check, Copy } from "lucide-react";
import { Language, SUPPORTED_LANGUAGES } from "../types";

interface TextStreamModeProps {
  languages: Language[];
  selectedTargetLang: string;
  setSelectedTargetLang: (code: string) => void;
}

export default function TextStreamMode({
  languages,
  selectedTargetLang,
  setSelectedTargetLang,
}: TextStreamModeProps) {
  const [selectedSourceLang, setSelectedSourceLang] = useState("auto");
  const [inputText, setInputText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [isTranslating, setIsTranslating] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  // Read SSE stream using modern fetch and chunk reader
  const handleTranslate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    setIsTranslating(true);
    setTranslatedText("");
    setError("");

    try {
      const response = await fetch(
        `/api/translate-stream?text=${encodeURIComponent(inputText)}&targetLang=${selectedTargetLang}&sourceLang=${selectedSourceLang}`
      );

      if (!response.ok) {
        throw new Error(`Erro do servidor (status ${response.status})`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("Não foi possível estabelecer canal de dados com a API.");
      }

      const decoder = new TextDecoder("utf-8");
      let finished = false;
      let accumulated = "";

      while (!finished) {
        const { value, done: readerDone } = await reader.read();
        finished = readerDone;
        if (value) {
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");

          for (const line of lines) {
            const trimmedLine = line.trim();
            if (trimmedLine.startsWith("data: ")) {
              const dataValue = trimmedLine.slice(6);
              if (dataValue === "[DONE]") {
                finished = true;
                break;
              }
              try {
                const parsed = JSON.parse(dataValue);
                if (parsed.text) {
                  accumulated += parsed.text;
                  setTranslatedText(accumulated);
                } else if (parsed.error) {
                  setError(parsed.error);
                }
              } catch (e) {
                // Intermittent line split, can safely skip
              }
            }
          }
        }
      }
    } catch (err: any) {
      console.error("Erro na tradução em streaming:", err);
      setError(err.message || "Erro desconhecido ao transmitir tradução.");
    } finally {
      setIsTranslating(false);
    }
  };

  const handleCopy = () => {
    if (!translatedText) return;
    navigator.clipboard.writeText(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const swapLanguages = () => {
    if (selectedSourceLang === "auto") return;
    const temp = selectedSourceLang;
    setSelectedSourceLang(selectedTargetLang);
    setSelectedTargetLang(temp);
  };

  return (
    <div id="text_stream_wrapper" className="space-y-6">
      <form onSubmit={handleTranslate} className="space-y-6">
        {/* Language Selection Bar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-3 justify-between shadow-sm">
          <div className="w-full sm:w-[45%]">
            <label className="text-xs font-mono text-slate-500 block mb-1.5 uppercase tracking-wider font-semibold">
              Idioma Original
            </label>
            <select
              id="source_lang_select_txt"
              value={selectedSourceLang}
              onChange={(e) => setSelectedSourceLang(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-950 font-sans text-sm focus:outline-none focus:border-blue-600"
            >
              <option value="auto">Detectar automaticamente</option>
              {languages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.native})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={swapLanguages}
            disabled={selectedSourceLang === "auto"}
            className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-blue-600 focus:outline-none transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            title="Inverter Idiomas"
          >
            <ArrowRightLeft className="w-4 h-4" />
          </button>

          <div className="w-full sm:w-[45%]">
            <label className="text-xs font-mono text-slate-500 block mb-1.5 uppercase tracking-wider font-semibold">
              Idioma de Tradução
            </label>
            <select
              id="target_lang_select_txt"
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
        </div>

        {/* Translation Boxes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Input translation */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col h-[280px] shadow-sm">
            <label className="text-xs font-mono text-slate-500 block mb-2 uppercase tracking-wider font-semibold">
              Escreva o Texto
            </label>
            <textarea
              id="input_text_area_txt"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Digite aqui o que você gostaria de traduzir em tempo real..."
              className="flex-1 w-full bg-transparent border-0 outline-none text-slate-900 font-sans text-sm resize-none focus:ring-0 p-0 placeholder:text-slate-400"
              maxLength={2000}
            />
            <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
              <span className="text-xs font-mono text-slate-400">
                {inputText.length}/2000 caracteres
              </span>
              <button
                type="submit"
                disabled={isTranslating || !inputText.trim()}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:hover:bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer"
              >
                {isTranslating ? (
                  <>
                    <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    Traduzindo...
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" /> Traduzir (Stream)
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Render result */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col h-[280px] relative shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-mono text-slate-500 uppercase tracking-wider font-semibold">
                Tradução em Tempo Real
              </label>
              {translatedText && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                  title="Copiar Tradução"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-green-600 font-bold" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto text-slate-900 font-sans text-sm whitespace-pre-wrap leading-relaxed">
              {translatedText ? (
                <span className="font-medium">
                  {translatedText}
                  {isTranslating && (
                    <span className="inline-block w-1.5 h-4 ml-0.5 bg-blue-600 animate-pulse"></span>
                  )}
                </span>
              ) : (
                <span className="text-slate-400 block italic">
                  {isTranslating ? "Estabelecendo stream..." : "Aguardando tradução..."}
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
      </form>
    </div>
  );
}
