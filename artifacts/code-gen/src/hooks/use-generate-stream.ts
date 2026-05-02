import { useState, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";

type GenerationState = "idle" | "streaming" | "success" | "error";

export function useGenerateStream() {
  const [status, setStatus] = useState<GenerationState>("idle");
  const [buffer, setBuffer] = useState("");
  const [result, setResult] = useState<{ html: string; css: string; js: string; id?: number } | null>(null);
  const { toast } = useToast();

  const generate = useCallback(async (prompt: string, historyId?: number) => {
    setStatus("streaming");
    setBuffer("");
    setResult(null);

    try {
      const response = await fetch("/api/codegen/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt, historyId }),
      });

      if (!response.ok) {
        throw new Error("Failed to generate code");
      }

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
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              
              if (data.type === "chunk") {
                setBuffer((prev) => prev + data.content);
              } else if (data.type === "done") {
                setResult({
                  html: data.html,
                  css: data.css,
                  js: data.js,
                  id: data.id
                });
                setStatus("success");
              } else if (data.type === "error") {
                throw new Error(data.error);
              }
            } catch (err) {
              console.error("Error parsing SSE data", err);
            }
          }
        }
      }
    } catch (error) {
      console.error(error);
      setStatus("error");
      toast({
        title: "Generation failed",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  }, [toast]);

  const reset = useCallback(() => {
    setStatus("idle");
    setBuffer("");
    setResult(null);
  }, []);

  return { generate, status, buffer, result, reset };
}
