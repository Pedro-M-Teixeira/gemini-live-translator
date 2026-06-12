import express from "express";
import http from "http";
import path from "path";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Modality } from "@google/genai";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

/**
 * Lazy-initialized Gemini API client.
 * This prevents the server from crashing on startup if the API key is not present immediately,
 * which is a requirement of the workspace environment.
 */
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not defined. Please configure it in your Secrets or Environment Variables.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware for parsing JSON
  app.use(express.json());

  // API Route: Get available languages
  app.get("/api/languages", (req, res) => {
    res.json([
      { code: "pt", name: "Portuguese (Português)", native: "Português" },
      { code: "en", name: "English", native: "English" },
      { code: "es", name: "Spanish (Español)", native: "Español" },
      { code: "fr", name: "French (Français)", native: "Français" },
      { code: "de", name: "German (Deutsch)", native: "Deutsch" },
      { code: "it", name: "Italian (Italiano)", native: "Italiano" },
      { code: "ja", name: "Japanese (日本語)", native: "日本語" },
      { code: "ko", name: "Korean (한국어)", native: "한국어" },
      { code: "zh", name: "Chinese (中文)", native: "中文" },
      { code: "hi", name: "Hindi (हिन्दी)", native: "हिन्दी" },
      { code: "ru", name: "Russian (Русский)", native: "Русский" },
    ]);
  });

  // API Route: Streaming text translation (SSE) - Vercel-ready!
  app.get("/api/translate-stream", async (req, res) => {
    const { text, targetLang, sourceLang } = req.query;
    
    if (!text) {
      res.status(400).json({ error: "Missing 'text' query parameter" });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    try {
      const ai = getGeminiClient();
      const prompt = `Translate the following text from ${sourceLang || "auto"} directly into ${targetLang || "Portuguese"}. Provide ONLY the translation, with no explanations or metadata: \n\n${text}`;
      
      const responseStream = await ai.models.generateContentStream({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      for await (const chunk of responseStream) {
        if (chunk.text) {
          res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
        }
      }
      res.write("data: [DONE]\n\n");
      res.end();
    } catch (err: any) {
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    }
  });

  // API Route: Translate and synthesize voice (TTS fallback) - Vercel-ready!
  app.post("/api/translate-speech", async (req, res) => {
    const { text, targetLang, sourceLang, voice } = req.body;
    if (!text) {
      res.status(400).json({ error: "Missing 'text' to translate" });
      return;
    }

    try {
      const ai = getGeminiClient();
      
      // Step 1: Translate
      const translationPrompt = `Translate the following text from ${sourceLang || "auto"} to ${targetLang || "Portuguese"}. Return ONLY the direct translation:\n\n${text}`;
      const translateResponse = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: translationPrompt
      });
      
      const translatedText = translateResponse.text || "";

      // Step 2: Speech synthesis using gemini-3.1-flash-tts-preview
      const ttsResponse = await ai.models.generateContent({
        model: "gemini-3.1-flash-tts-preview",
        contents: [{ parts: [{ text: translatedText }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice || "Zephyr" }
            }
          }
        }
      });

      const base64Audio = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || "";

      res.json({
        translatedText,
        audio: base64Audio
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Create HTTP server
  const server = http.createServer(app);

  // Set up WebSocket Server for the live audio stream
  const wss = new WebSocketServer({ noServer: true });

  wss.on("connection", async (clientWs: WebSocket, request: http.IncomingMessage) => {
    console.log("WebSocket client connected to live transition bridge");

    // Parse parameters
    const url = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
    const targetLang = url.searchParams.get("targetLang") || "pt";
    const voice = url.searchParams.get("voice") || "Zephyr";

    let session: any = null;

    try {
      const ai = getGeminiClient();
      
      session = await ai.live.connect({
        model: "gemini-3.5-live-translate-preview",
        config: {
          responseModalities: [Modality.AUDIO],
          translationConfig: {
            targetLanguageCode: targetLang,
            echoTargetLanguage: false
          },
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice }
            }
          },
          systemInstruction: `You are an elite, low-latency simultaneous translator. Your client is speaking. Instantly translate all spoken words directly into the target language: ${targetLang}. Respond solely with the translated narrative and speak with the tone and rhythm of a professional live translator. Do not explain, greet, or chat.`,
          outputAudioTranscription: {},
          inputAudioTranscription: {},
        },
        callbacks: {
          onmessage: (message: any) => {
            const dataToSend: any = {};

            // Extract audio content
            const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audioData) {
              dataToSend.audio = audioData;
            }

            // Extract transcriptions
            if (message.outputTranscription) {
              dataToSend.outputTranscription = message.outputTranscription.text;
            }
            if (message.inputTranscription) {
              dataToSend.inputTranscription = message.inputTranscription.text;
            }

            // Also check standard message pathways for textual feedback
            const outputText = message.serverContent?.modelTurn?.parts?.[0]?.text;
            if (outputText) {
              dataToSend.outputText = outputText;
            }

            // Check if user was interrupted
            if (message.serverContent?.interrupted) {
              dataToSend.interrupted = true;
            }

            if (Object.keys(dataToSend).length > 0) {
              clientWs.send(JSON.stringify(dataToSend));
            }
          },
          onclose: () => {
            console.log("Gemini Live session closed");
            clientWs.close();
          },
          onerror: (err: any) => {
            console.error("Gemini Live session error:", err);
            clientWs.send(JSON.stringify({ error: `Gemini Live error: ${err.message}` }));
          }
        }
      });

      console.log("Gemini 3.5 Live session connected successfully");

    } catch (err: any) {
      console.error("Failed to connect to Gemini Live translation API:", err);
      clientWs.send(JSON.stringify({ error: `Failed to connect to translation system: ${err.message}` }));
      clientWs.close();
      return;
    }

    clientWs.on("message", (msg) => {
      if (!session) return;
      try {
        const parsed = JSON.parse(msg.toString());
        if (parsed.audio) {
          session.sendRealtimeInput({
            audio: {
              data: parsed.audio,
              mimeType: "audio/pcm;rate=16000"
            }
          });
        } else if (parsed.text) {
          session.sendRealtimeInput({
            text: parsed.text
          });
        }
      } catch (err) {
        console.error("Error sending input data to Gemini live session:", err);
      }
    });

    clientWs.on("close", () => {
      console.log("Client closed websocket. Clean up Gemini Live session.");
      if (session) {
        try {
          session.close();
        } catch (e) {
          // ignore
        }
      }
    });
  });

  // Handle WS upgrade correctly to support Vite routes alongside WS routes
  server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    if (pathname === "/api/live-translate") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else {
      // Allow other protocols or let them hang
    }
  });

  // Vite middleware for development vs static asset serving for production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`[Server] Live Translation Hub running at http://localhost:${PORT}`);
    console.log(`[Server] Websocket upgrade available on /api/live-translate`);
  });
}

startServer().catch((err) => {
  console.error("Critical error starting application server:", err);
});
