import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const codeGenerationsTable = pgTable("code_generations", {
  id: serial("id").primaryKey(),
  prompt: text("prompt").notNull(),
  html: text("html").notNull().default(""),
  css: text("css").notNull().default(""),
  js: text("js").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCodeGenerationSchema = createInsertSchema(codeGenerationsTable).omit({ id: true, createdAt: true });
export type InsertCodeGeneration = z.infer<typeof insertCodeGenerationSchema>;
export type CodeGeneration = typeof codeGenerationsTable.$inferSelect;
