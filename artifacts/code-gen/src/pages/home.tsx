import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetCodeHistory,
  getGetCodeHistoryQueryKey,
  useGetCodeHistoryItem,
  useDeleteCodeHistoryItem,
} from "@workspace/api-client-react";
import { useGenerateStream, type GeneratedCode } from "@/hooks/use-generate-stream";
import { CodeBlock } from "@/components/code-block";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Loader2,
  Play,
  Code2,
  Copy,
  Trash2,
  Moon,
  Sun,
  Sparkles,
  Plus,
  Check,
  Wand2,
  X,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [activeTab, setActiveTab] = useState<"html" | "css" | "js" | "preview">("html");
  const [selectedHistoryId, setSelectedHistoryId] = useState<number | null>(null);
  const [copiedStates, setCopiedStates] = useState<Record<string, boolean>>({});

  // Refine state
  const [showRefineInput, setShowRefineInput] = useState(false);
  const [refinePrompt, setRefinePrompt] = useState("");
  const [showRefineConfirm, setShowRefineConfirm] = useState(false);

  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { generate, refine, status: genStatus, buffer, result, reset } = useGenerateStream();

  const { data: historyData, isLoading: historyLoading } = useGetCodeHistory({
    query: { queryKey: getGetCodeHistoryQueryKey() },
  });

  const { data: selectedItemData, isLoading: selectedItemLoading } = useGetCodeHistoryItem(
    selectedHistoryId!,
    {
      query: {
        enabled: !!selectedHistoryId,
        queryKey: ["codeHistoryItem", selectedHistoryId],
      },
    },
  );

  const deleteMutation = useDeleteCodeHistoryItem({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCodeHistoryQueryKey() });
        toast({ title: "Elemento eliminado" });
        handleNewProject();
      },
    },
  });

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setActiveTab("html");
    setSelectedHistoryId(null);
    setShowRefineInput(false);
    setRefinePrompt("");
    await generate(prompt);
    queryClient.invalidateQueries({ queryKey: getGetCodeHistoryQueryKey() });
  };

  const handleNewProject = () => {
    setSelectedHistoryId(null);
    setPrompt("");
    reset();
    setActiveTab("html");
    setShowRefineInput(false);
    setRefinePrompt("");
  };

  const handleRefineRequest = () => {
    if (!refinePrompt.trim()) return;
    setShowRefineConfirm(true);
  };

  const handleRefineConfirmed = async () => {
    setShowRefineConfirm(false);
    if (!currentCode) return;
    setActiveTab("html");
    setSelectedHistoryId(null);
    setShowRefineInput(false);
    await refine(refinePrompt.trim(), currentCode);
    setRefinePrompt("");
    queryClient.invalidateQueries({ queryKey: getGetCodeHistoryQueryKey() });
  };

  const currentCode: GeneratedCode | null =
    selectedHistoryId && selectedItemData
      ? { html: selectedItemData.html, css: selectedItemData.css, js: selectedItemData.js }
      : result;

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedStates((prev) => ({ ...prev, [key]: true }));
    setTimeout(() => setCopiedStates((prev) => ({ ...prev, [key]: false })), 2000);
  };

  const copyAll = () => {
    if (!currentCode) return;
    const combined = `<!-- HTML -->\n${currentCode.html}\n\n/* CSS */\n${currentCode.css}\n\n// JS\n${currentCode.js}`;
    copyToClipboard(combined, "all");
  };

  const getCombinedPreview = () => {
    if (!currentCode) return "";

    const errorUI = `
<style>
  #__preview-error {
    display: none;
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    background: #1e1e2e;
    color: #f38ba8;
    font-family: monospace;
    font-size: 12px;
    padding: 10px 14px;
    border-top: 2px solid #f38ba8;
    z-index: 9999;
    max-height: 40%;
    overflow-y: auto;
    white-space: pre-wrap;
    word-break: break-all;
  }
  #__preview-error strong { color: #fab387; }
</style>
<div id="__preview-error"></div>
<script>
  (function() {
    function showError(msg) {
      var el = document.getElementById('__preview-error');
      if (!el) return;
      el.style.display = 'block';
      el.innerHTML = '<strong>Error en la vista previa</strong>\\n' +
        (typeof msg === 'string' ? msg : JSON.stringify(msg));
    }

    // CRITICAL: return true to mark the error as handled so the browser
    // does NOT propagate it as a cross-origin error to the parent window.
    window.onerror = function(msg, src, line, col, err) {
      var text = err ? (err.stack || err.message || String(msg)) : String(msg);
      showError(text + (line ? ' (línea ' + line + ')' : ''));
      return true;
    };

    window.addEventListener('error', function(e) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.error) showError(e.error.stack || e.error.message || String(e.error));
    }, true);

    window.addEventListener('unhandledrejection', function(e) {
      e.preventDefault();
      e.stopImmediatePropagation();
      var msg = e.reason instanceof Error
        ? (e.reason.stack || e.reason.message)
        : String(e.reason);
      showError(msg);
    });
  })();
<\/script>`;

    const safeJs = `
<script>
  (function() {
    try {
      ${currentCode.js}
    } catch (err) {
      var el = document.getElementById('__preview-error');
      if (el) {
        el.style.display = 'block';
        el.innerHTML = '<strong>Error en script generado</strong>\\n' + (err.stack || err.message || String(err));
      }
    }
  })();
<\/script>`;

    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>${currentCode.css}</style>
  ${errorUI}
</head>
<body>
  ${currentCode.html}
  ${safeJs}
</body>
</html>`;
  };

  const isGenerating = genStatus === "streaming";
  const hasCode = !!currentCode;

  return (
    <div className="flex h-screen w-full flex-col bg-background text-foreground overflow-hidden font-sans">
      {/* Barra superior */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border/40 px-4 lg:px-6">
        <div className="flex items-center gap-2 font-semibold text-primary">
          <Sparkles className="h-5 w-5" />
          <span>GenUI</span>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button variant="outline" size="sm" onClick={handleNewProject} className="gap-2">
            <Plus className="h-4 w-4" />
            Nuevo proyecto
          </Button>
        </div>
      </header>

      {/* Contenido principal */}
      <div className="flex flex-1 overflow-hidden">
        {/* Panel izquierdo */}
        <div className="flex w-80 flex-col border-r border-border/40 bg-sidebar">
          {/* Área de prompt */}
          <div className="flex flex-col gap-3 border-b border-border/40 p-4">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Descripción
            </label>
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Una landing page para un gimnasio con animaciones..."
              className="min-h-[120px] resize-none bg-background focus-visible:ring-primary font-mono text-sm"
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  handleGenerate();
                }
              }}
            />
            <Button
              onClick={handleGenerate}
              disabled={isGenerating || !prompt.trim()}
              className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {isGenerating ? "Generando..." : "Generar"}
            </Button>
            <p className="text-[10px] text-muted-foreground text-center">
              Presiona Cmd/Ctrl + Enter para generar
            </p>
          </div>

          {/* Historial */}
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="p-4 pb-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Historial
              </label>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {historyLoading ? (
                <div className="flex justify-center p-4">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
              ) : historyData?.items.length === 0 ? (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  Sin historial aún
                </div>
              ) : (
                historyData?.items.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setSelectedHistoryId(item.id);
                      setShowRefineInput(false);
                      setRefinePrompt("");
                    }}
                    className={cn(
                      "group relative cursor-pointer rounded-md p-3 text-sm transition-colors",
                      selectedHistoryId === item.id
                        ? "bg-primary/10 text-primary"
                        : "hover:bg-muted text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <div className="line-clamp-2 pr-6 leading-tight">{item.prompt}</div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute right-1 top-2 h-6 w-6 opacity-0 group-hover:opacity-100 hover:text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteMutation.mutate({ id: item.id });
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Panel derecho */}
        <div className="flex flex-1 flex-col bg-background overflow-hidden relative">
          {!isGenerating && !hasCode && !selectedItemLoading ? (
            /* Estado vacío */
            <div className="flex flex-1 items-center justify-center p-8">
              <div className="max-w-md text-center space-y-6">
                <div className="mx-auto w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Code2 className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold tracking-tight">¿Qué construimos hoy?</h2>
                  <p className="mt-2 text-muted-foreground">
                    Describe la interfaz que quieres y generaremos el HTML, CSS y JS necesarios para
                    hacerla realidad.
                  </p>
                </div>
                <div className="grid gap-2 text-sm">
                  <Button
                    variant="outline"
                    className="justify-start text-muted-foreground font-normal hover:text-foreground"
                    onClick={() =>
                      setPrompt("Una sección de precios con 3 planes, destacando el plan pro")
                    }
                  >
                    "Una sección de precios con 3 planes, destacando el plan pro"
                  </Button>
                  <Button
                    variant="outline"
                    className="justify-start text-muted-foreground font-normal hover:text-foreground"
                    onClick={() =>
                      setPrompt("Una sección hero para un producto SaaS con fondo degradado")
                    }
                  >
                    "Una sección hero para un producto SaaS con fondo degradado"
                  </Button>
                  <Button
                    variant="outline"
                    className="justify-start text-muted-foreground font-normal hover:text-foreground"
                    onClick={() =>
                      setPrompt(
                        "Un portafolio personal moderno con sección de proyectos y contacto",
                      )
                    }
                  >
                    "Un portafolio personal moderno con sección de proyectos y contacto"
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col">
              {/* Streaming en vivo */}
              {isGenerating && !result ? (
                <div className="flex-1 p-6 overflow-auto font-mono text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                  {buffer}
                  <span className="inline-block w-2 h-4 bg-primary animate-pulse ml-1 align-middle" />
                </div>
              ) : selectedItemLoading ? (
                <div className="flex flex-1 items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : currentCode ? (
                <Tabs
                  value={activeTab}
                  onValueChange={(v) => setActiveTab(v as "html" | "css" | "js" | "preview")}
                  className="flex h-full flex-col"
                >
                  {/* Barra de pestañas */}
                  <div className="flex items-center justify-between border-b border-border/40 px-4 py-2 shrink-0 bg-muted/30">
                    <TabsList className="bg-transparent space-x-1">
                      {(["html", "css", "js", "preview"] as const).map((tab) => (
                        <TabsTrigger
                          key={tab}
                          value={tab}
                          className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary capitalize px-4 rounded-full"
                        >
                          {tab === "preview" ? "Vista previa" : tab.toUpperCase()}
                        </TabsTrigger>
                      ))}
                    </TabsList>

                    <div className="flex items-center gap-2">
                      {/* Botón Refinar */}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setShowRefineInput((v) => !v);
                          setRefinePrompt("");
                        }}
                        disabled={isGenerating}
                        className="h-8 gap-1.5 text-primary hover:bg-primary/10"
                      >
                        <Wand2 className="h-3.5 w-3.5" />
                        Refinar
                      </Button>

                      {activeTab !== "preview" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            copyToClipboard(
                              currentCode[activeTab as keyof typeof currentCode] as string,
                              activeTab,
                            )
                          }
                          className="h-8 gap-1.5"
                        >
                          {copiedStates[activeTab] ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          {copiedStates[activeTab] ? "¡Copiado!" : "Copiar"}
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={copyAll}
                        className="h-8 gap-1.5 border-primary/20 hover:bg-primary/10"
                      >
                        {copiedStates["all"] ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedStates["all"] ? "¡Todo copiado!" : "Copiar todo"}
                      </Button>
                    </div>
                  </div>

                  {/* Panel de refinamiento */}
                  {showRefineInput && (
                    <div className="shrink-0 border-b border-border/40 bg-muted/20 p-3 flex gap-2 items-end">
                      <div className="flex-1 flex flex-col gap-1.5">
                        <label className="text-xs text-muted-foreground font-medium">
                          Describe los cambios que quieres aplicar
                        </label>
                        <Textarea
                          value={refinePrompt}
                          onChange={(e) => setRefinePrompt(e.target.value)}
                          placeholder='Ej: "agrega modo oscuro", "cambia colores a azul", "hazlo más moderno"...'
                          className="min-h-[60px] resize-none bg-background text-sm font-mono focus-visible:ring-primary"
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                              e.preventDefault();
                              handleRefineRequest();
                            }
                          }}
                        />
                      </div>
                      <div className="flex gap-1.5 pb-0.5">
                        <Button
                          onClick={handleRefineRequest}
                          disabled={!refinePrompt.trim() || isGenerating}
                          size="sm"
                          className="gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
                        >
                          <Wand2 className="h-3.5 w-3.5" />
                          Aplicar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setShowRefineInput(false);
                            setRefinePrompt("");
                          }}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Contenido de pestañas */}
                  <div className="flex-1 overflow-hidden relative">
                    <TabsContent
                      value="html"
                      className="h-full m-0 data-[state=active]:flex flex-col p-4 overflow-hidden"
                    >
                      <CodeBlock language="html" code={currentCode.html} className="h-full" />
                    </TabsContent>
                    <TabsContent
                      value="css"
                      className="h-full m-0 data-[state=active]:flex flex-col p-4 overflow-hidden"
                    >
                      <CodeBlock language="css" code={currentCode.css} className="h-full" />
                    </TabsContent>
                    <TabsContent
                      value="js"
                      className="h-full m-0 data-[state=active]:flex flex-col p-4 overflow-hidden"
                    >
                      <CodeBlock
                        language="javascript"
                        code={currentCode.js}
                        className="h-full"
                      />
                    </TabsContent>
                    <TabsContent
                      value="preview"
                      className="h-full m-0 data-[state=active]:flex flex-col bg-white"
                    >
                      <iframe
                        srcDoc={getCombinedPreview()}
                        className="w-full h-full border-0 bg-white"
                        sandbox="allow-scripts"
                      />
                    </TabsContent>
                  </div>
                </Tabs>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* Diálogo de confirmación para Refinar */}
      <AlertDialog open={showRefineConfirm} onOpenChange={setShowRefineConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Aplicar cambios al código actual?</AlertDialogTitle>
            <AlertDialogDescription>
              Se van a aplicar los siguientes cambios al código existente:
              <span className="mt-2 block rounded-md bg-muted px-3 py-2 font-mono text-sm text-foreground">
                "{refinePrompt}"
              </span>
              El código actual será reemplazado con la versión refinada. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setShowRefineConfirm(false)}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleRefineConfirmed}>
              Sí, aplicar cambios
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
