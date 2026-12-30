import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assistanceInput, documentInput } from "./documents";

function sanitizeSearchTerm(term: string): string {
  return term
    .trim()
    .replace(/[\\%_]/g, "\\$&")
    .replace(/[,()]/g, " ")
    .trim();
}

export const listDocuments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      kind: z.enum(["meditation", "sermon"]).optional(),
      q: z.string().max(200).default(""),
      favorite: z.boolean().default(false),
      page: z.number().int().min(1).max(100000).default(1),
    }),
  )
  .handler(async ({ data, context }) => {
    let query = context.supabase
      .from("documents")
      .select("*", { count: "exact" })
      .eq("user_id", context.userId);

    if (data.kind === "meditation" || data.kind === "sermon") {
      query = query.eq("kind", data.kind);
    }
    if (data.favorite) {
      query = query.eq("favorite", true);
    }
    const cleanQ = sanitizeSearchTerm(data.q);
    if (cleanQ) {
      const pattern = `%${cleanQ}%`;
      query = query.or(
        `title.ilike.${pattern},reference.ilike.${pattern},content.ilike.${pattern}`,
      );
    }

    const start = (data.page - 1) * 12;
    const {
      data: rows,
      error,
      count,
    } = await query
      .order("updated_at", { ascending: false })
      .order("id")
      .range(start, start + 11);

    if (error) {
      throw new Error("Não foi possível carregar seus textos. Tente novamente.");
    }
    return { rows: rows ?? [], count: count ?? 0 };
  });

export const getDocumentCounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [meditationsRes, sermonsRes, favoritesRes] = await Promise.all([
      context.supabase
        .from("documents")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .eq("kind", "meditation"),
      context.supabase
        .from("documents")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .eq("kind", "sermon"),
      context.supabase
        .from("documents")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .eq("favorite", true),
    ]);

    if (meditationsRes.error || sermonsRes.error || favoritesRes.error) {
      throw new Error("Não foi possível carregar o resumo da sua biblioteca.");
    }

    const meditations = meditationsRes.count ?? 0;
    const sermons = sermonsRes.count ?? 0;
    const favorites = favoritesRes.count ?? 0;

    return {
      total: meditations + sermons,
      meditations,
      sermons,
      favorites,
    };
  });

export const getDocument = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("documents")
      .select("*")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (error) {
      throw new Error("Não foi possível abrir este texto. Tente novamente.");
    }
    return row;
  });

export const saveDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(documentInput)
  .handler(async ({ data, context }) => {
    const values = {
      kind: data.kind,
      title: data.title,
      reference: data.reference,
      content: data.content,
      favorite: data.favorite,
      updated_at: new Date().toISOString(),
    };

    const query = data.id
      ? context.supabase
          .from("documents")
          .update(values)
          .eq("id", data.id)
          .eq("user_id", context.userId)
      : context.supabase.from("documents").insert({ ...values, user_id: context.userId });

    const { data: row, error } = await query.select().single();
    if (error) {
      throw new Error("Não foi possível salvar. Seu texto continua no editor.");
    }
    return row;
  });

export const toggleFavoriteDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), favorite: z.boolean() }))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("documents")
      .update({ favorite: data.favorite, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select()
      .single();

    if (error) {
      throw new Error("Não foi possível atualizar o favorito.");
    }
    return row;
  });

export const deleteDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("documents")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id");

    if (error || !rows?.length) {
      throw new Error("Não foi possível excluir este texto.");
    }
    return { success: true };
  });

export const assistDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(assistanceInput)
  .handler(async ({ data }) => {
    const { createSuggestion } = await import("./documents-ai.server");
    return createSuggestion(data);
  });
