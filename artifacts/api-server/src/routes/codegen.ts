import { Router } from "express";
import { db } from "@workspace/db";
import { codeGenerationsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";

const router = Router();

// POST /api/codegen/generate — stream code generation via SSE
router.post("/codegen/generate", async (req, res) => {
  const { prompt } = req.body as { prompt?: string };

  if (!prompt || typeof prompt !== "string" || prompt.trim().length === 0) {
    res.status(400).json({ error: "prompt is required" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const systemPrompt = `You are an expert frontend developer. Given a description, generate clean, modern, responsive frontend code.

CRITICAL: You MUST respond with ONLY a valid JSON object in this exact format, nothing else:
{
  "html": "<the complete HTML code here>",
  "css": "<the complete CSS code here>",
  "js": "<the complete JavaScript code here>"
}

Rules for the generated code:
- HTML: Complete semantic HTML5 structure (no <html>/<head>/<body> wrappers, just the inner content for embedding). Use modern semantic tags.
- CSS: Modern, clean CSS with smooth animations, hover effects, transitions. Mobile-responsive with media queries. Use CSS variables for theming. Style should be SaaS/startup quality.
- JS: Functional, clean vanilla JavaScript. Add interactivity, animations, and dynamic behavior. No jQuery.
- Make designs visually stunning with gradients, shadows, modern typography (use Google Fonts via @import if needed).
- Include smooth animations: fade-in on load, hover effects, scroll animations if applicable.
- Use flexbox/grid for layouts.
- Include placeholder content that matches the requested design.
- Add helpful comments explaining key sections.`;

  let fullResponse = "";

  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 8192,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Generate frontend code for: ${prompt.trim()}` },
      ],
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        fullResponse += content;
        res.write(`data: ${JSON.stringify({ type: "chunk", content })}\n\n`);
      }
    }

    // Parse the final response to extract HTML/CSS/JS
    let html = "";
    let css = "";
    let js = "";

    try {
      // Try to extract JSON from the response
      const jsonMatch = fullResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as { html?: string; css?: string; js?: string };
        html = parsed.html ?? "";
        css = parsed.css ?? "";
        js = parsed.js ?? "";
      }
    } catch {
      req.log.warn("Failed to parse AI response as JSON, using raw response");
      html = fullResponse;
    }

    // Save to DB
    const [saved] = await db.insert(codeGenerationsTable).values({
      prompt: prompt.trim(),
      html,
      css,
      js,
    }).returning();

    res.write(`data: ${JSON.stringify({ type: "done", id: saved?.id, html, css, js })}\n\n`);
    res.end();
  } catch (err) {
    req.log.error({ err }, "Error generating code");
    res.write(`data: ${JSON.stringify({ type: "error", error: "Failed to generate code" })}\n\n`);
    res.end();
  }
});

// GET /api/codegen/history
router.get("/codegen/history", async (req, res) => {
  try {
    const items = await db
      .select()
      .from(codeGenerationsTable)
      .orderBy(codeGenerationsTable.createdAt)
      .limit(50);

    res.json({ items });
  } catch (err) {
    req.log.error({ err }, "Error fetching history");
    res.status(500).json({ error: "Failed to fetch history" });
  }
});

// GET /api/codegen/history/:id
router.get("/codegen/history/:id", async (req, res) => {
  const id = parseInt(req.params.id ?? "", 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  try {
    const [item] = await db
      .select()
      .from(codeGenerationsTable)
      .where(eq(codeGenerationsTable.id, id))
      .limit(1);

    if (!item) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    res.json(item);
  } catch (err) {
    req.log.error({ err }, "Error fetching history item");
    res.status(500).json({ error: "Failed to fetch history item" });
  }
});

// DELETE /api/codegen/history/:id
router.delete("/codegen/history/:id", async (req, res) => {
  const id = parseInt(req.params.id ?? "", 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  try {
    const deleted = await db
      .delete(codeGenerationsTable)
      .where(eq(codeGenerationsTable.id, id))
      .returning();

    if (deleted.length === 0) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Error deleting history item");
    res.status(500).json({ error: "Failed to delete history item" });
  }
});

export default router;
