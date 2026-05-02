import React, { useEffect, useRef } from "react";
import hljs from "highlight.js";
import "highlight.js/styles/atom-one-dark.css";
import { cn } from "@/lib/utils";

interface CodeBlockProps {
  language: string;
  code: string;
  className?: string;
}

export function CodeBlock({ language, code, className }: CodeBlockProps) {
  const codeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (codeRef.current) {
      // @ts-ignore
      delete codeRef.current.dataset.highlighted;
      hljs.highlightElement(codeRef.current);
    }
  }, [code, language]);

  return (
    <pre className={cn("rounded-lg bg-[#282c34] p-4 overflow-auto", className)}>
      <code
        ref={codeRef}
        className={cn(`language-${language}`, "font-mono text-sm")}
      >
        {code}
      </code>
    </pre>
  );
}
