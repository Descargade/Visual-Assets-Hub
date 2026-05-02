import { useMemo } from "react";
import hljs from "highlight.js";
import "highlight.js/styles/atom-one-dark.css";
import { cn } from "@/lib/utils";

interface CodeBlockProps {
  language: string;
  code: string;
  className?: string;
}

export function CodeBlock({ language, code, className }: CodeBlockProps) {
  const highlighted = useMemo(() => {
    try {
      const lang = hljs.getLanguage(language) ? language : "plaintext";
      return hljs.highlight(code || "", { language: lang }).value;
    } catch {
      return code || "";
    }
  }, [code, language]);

  return (
    <pre className={cn("rounded-lg bg-[#282c34] p-4 overflow-auto h-full m-0", className)}>
      <code
        className={cn(`language-${language}`, "font-mono text-sm")}
        dangerouslySetInnerHTML={{ __html: highlighted }}
      />
    </pre>
  );
}
