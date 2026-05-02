import { useState, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";

type GenerationState = "idle" | "streaming" | "success" | "error";

export interface GeneratedCode {
  html: string;
  css: string;
  js: string;
  id?: number;
}

async function parseSSEStream(
  response: Response,
  onChunk: (content: string) => void,
  onDone: (result: GeneratedCode) => void,
  onError: (message: string) => void,
) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");

  const decoder = new TextDecoder();
  let localBuffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    localBuffer += decoder.decode(value, { stream: true });
    const lines = localBuffer.split("\n");
    localBuffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const raw = line.slice(6).trim();
      if (!raw) continue;

      let data: Record<string, unknown>;
      try {
        data = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        continue;
      }

      if (data.type === "chunk" && typeof data.content === "string") {
        onChunk(data.content);
      } else if (data.type === "done") {
        onDone({
          html: (data.html as string) ?? "",
          css: (data.css as string) ?? "",
          js: (data.js as string) ?? "",
          id: data.id as number | undefined,
        });
      } else if (data.type === "error") {
        onError((data.error as string) ?? "Error desconocido");
      }
    }
  }
}

export function useGenerateStream() {
  const [status, setStatus] = useState<GenerationState>("idle");
  const [buffer, setBuffer] = useState("");
  const [result, setResult] = useState<GeneratedCode | null>(null);
  const { toast } = useToast();

  const generate = useCallback(async (prompt: string) => {
    setStatus("streaming");
    setBuffer("");
    setResult(null);

    try {
      const response = await fetch("/api/codegen/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });

      if (!response.ok) {
        throw new Error(`Error del servidor: ${response.status}`);
      }

      let finalResult: GeneratedCode | null = null;

      await parseSSEStream(
        response,
        (content) => setBuffer((prev) => prev + content),
        (res) => { finalResult = res; setResult(res); setStatus("success"); },
        (msg) => { throw new Error(msg); },
      );

      if (!finalResult) {
        setStatus("error");
        toast({ title: "Generación fallida", description: "No se recibió código del servidor.", variant: "destructive" });
      }
    } catch (error) {
      setStatus("error");
      toast({
        title: "Error al generar",
        description: error instanceof Error ? error.message : "Error desconocido",
        variant: "destructive",
      });
    }
  }, [toast]);

  const refine = useCallback(async (refinementPrompt: string, currentCode: GeneratedCode) => {
    setStatus("streaming");
    setBuffer("");

    try {
      const response = await fetch("/api/codegen/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          refinementPrompt,
          html: currentCode.html,
          css: currentCode.css,
          js: currentCode.js,
          historyId: currentCode.id,
        }),
      });

      if (!response.ok) {
        throw new Error(`Error del servidor: ${response.status}`);
      }

      let finalResult: GeneratedCode | null = null;

      await parseSSEStream(
        response,
        (content) => setBuffer((prev) => prev + content),
        (res) => { finalResult = res; setResult(res); setStatus("success"); },
        (msg) => { throw new Error(msg); },
      );

      if (!finalResult) {
        setStatus("error");
        toast({ title: "Refinado fallido", description: "No se recibió código del servidor.", variant: "destructive" });
      }
    } catch (error) {
      setStatus("error");
      toast({
        title: "Error al refinar",
        description: error instanceof Error ? error.message : "Error desconocido",
        variant: "destructive",
      });
    }
  }, [toast]);

  const reset = useCallback(() => {
    setStatus("idle");
    setBuffer("");
    setResult(null);
  }, []);

  return { generate, refine, status, buffer, result, reset };
}
