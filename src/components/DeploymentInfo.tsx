import React from "react";
import { Server, Cloud, Shield, Globe, Cpu, Terminal } from "lucide-react";

export default function DeploymentInfo() {
  return (
    <div id="deployment_info_wrapper" className="space-y-6 font-sans">
      <div className="prose max-w-none text-slate-600 space-y-4">
        <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 font-display">
          <Globe className="w-5 h-5 text-blue-600" /> Como Hospedar este Hub em Qualquer País
        </h3>
        <p className="text-sm leading-relaxed text-slate-600">
          Esta aplicação foi estruturada estrategicamente para ser **altamente resiliente**, dependendo da plataforma de destino que você escolher. Você pode implantá-la em qualquer lugar do mundo.
        </p>

        {/* Options grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
          {/* Vercel card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-slate-50 rounded-lg border border-slate-200 text-blue-600 flex items-center justify-center">
                <Cloud className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 block">Opção 1: Vercel (Gratuito & Global)</h4>
                <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider font-semibold">Serverless / Edge</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Ideal para hospedar gratuitamente o **Canal de Texto em Streaming (SSE)** e o **Sintetizador Inteligente de Voz**. Ele roda de forma rápida e serve o frontend React a partir do local mais próximo de qualquer usuário no planeta.
            </p>

            <div className="space-y-1.5 pt-1 text-xs">
              <span className="font-bold text-slate-800 block text-[11px]">Como configurar:</span>
              <ul className="list-decimal pl-4.5 space-y-1 text-slate-500">
                <li>Instale a CLI da Vercel (<code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-[10px] text-slate-800">npm i -g vercel</code>) ou conecte ao seu GitHub.</li>
                <li>Importe o repositório na dashboard da Vercel.</li>
                <li>Adicione a variável de ambiente <strong className="text-slate-700">GEMINI_API_KEY</strong> aos Secrets do projeto na aba de configurações.</li>
                <li>Implante e use imediatamente!</li>
              </ul>
            </div>
            
            <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 text-[10px] font-mono text-amber-800 leading-normal">
              ⚠️ Nota: Como plataformas Serverless (Vercel) têm limite de duração e não suportam WebSockets persistentes, o Modo Voz Simultâneo não estará disponível nelas. Use opções como o Render para funcionalidade total de Voz.
            </div>
          </div>

          {/* VPS/Cloud Run card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-slate-50 rounded-lg border border-slate-200 text-blue-600 flex items-center justify-center">
                <Server className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 block">Opção 2: Cloud Run / Render / VPS</h4>
                <span className="text-[10px] font-mono text-blue-600 uppercase tracking-wider font-semibold">Suporte Completo a WebSockets</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Dá suporte a **todas as funcionalidades**, incluindo a tradução de voz bidirecional por WebSocket de ultra baixa latência do Gemini 3.5. Mantém servidores dedicados ativos e responsivos.
            </p>

            <div className="space-y-1.5 pt-1 text-xs">
              <span className="font-bold text-slate-800 block text-[11px]">Como implantar no Render (Gratuito):</span>
              <ul className="list-decimal pl-4.5 space-y-1 text-slate-500">
                <li>Crie um serviço de tipo <strong className="text-slate-700 font-bold">Web Service</strong> apontando para seu repositório.</li>
                <li>Defina o comando de Build como: <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-[10px] text-slate-800">npm install && npm run build</code></li>
                <li>Defina o comando de Start como: <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-[10px] text-slate-800">npm run start</code></li>
                <li>Cadastre a variável <strong className="text-slate-700 font-bold">GEMINI_API_KEY</strong> nas configurações para liberar a IA em qualquer país.</li>
              </ul>
            </div>

            <div className="p-2.5 bg-blue-50 rounded-xl border border-blue-200 text-[10px] font-mono text-blue-800 leading-normal">
              🚀 Dica: O preview atual de desenvolvimento no Google Cloud Run já é 100% compatível com a Opção 2! Seus canais WebSocket estão totalmente funcionais e prontos para teste imediato.
            </div>
          </div>
        </div>

        {/* Security / Key config info block */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-start sm:items-center shadow-sm">
          <Shield className="w-8 h-8 text-blue-600 shrink-0" />
          <div className="text-xs">
            <h5 className="font-bold text-slate-900 mb-0.5">Segurança Inteligente em Primeiro Lugar</h5>
            <p className="text-slate-500 leading-relaxed">
              O token de autenticação <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-slate-800">GEMINI_API_KEY</code> reside **exclusivamente no servidor**. O código do cliente (browser) nunca tem conhecimento ou acesso a ele, evitando vazamentos acidentais para terceiros ou bloqueios, não importando de onde você o utilize.
            </p>
          </div>
        </div>

        {/* CLI/Command example block */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 shadow-sm">
          <span className="text-xs font-mono text-slate-400 uppercase tracking-widest flex items-center gap-1.5 font-bold">
            <Terminal className="w-3.5 h-3.5 text-blue-600" /> Comandos de Inicialização (Local/Servidor)
          </span>
          <pre className="text-xs font-mono text-slate-750 text-slate-700 p-1 bg-transparent overflow-x-auto leading-relaxed">
            # Instalar dependências completas<br />
            $ npm install<br /><br />
            # Rodar o servidor de desenvolvimento full-stack com Vite e Express<br />
            $ npm run dev<br /><br />
            # Empacotar para produção (Compila React para estático e gera server.cjs)<br />
            $ npm run build
          </pre>
        </div>
      </div>
    </div>
  );
}
