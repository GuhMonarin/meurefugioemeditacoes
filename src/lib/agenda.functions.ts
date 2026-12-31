import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  addDaysIso,
  agendaAiParseInput,
  agendaImageAiParseInput,
  batchImportEventsInput,
  churchEventInput,
  EVENT_TYPE_VALUES,
  sanitizePostgrestQuery,
} from "./agenda";
import { todayIsoDate } from "./ministry";

export const listChurchEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      year: z.number().int().min(2000).max(2100).optional(),
      month: z.number().int().min(1).max(12).optional(),
      event_type: z.enum(EVENT_TYPE_VALUES).optional(),
      upcomingOnly: z.boolean().default(false),
      q: z.string().max(200).default(""),
    }),
  )
  .handler(async ({ data, context }) => {
    let query = context.supabase.from("church_events").select("*").eq("user_id", context.userId);

    if (data.year) {
      if (data.month) {
        const start = `${data.year}-${String(data.month).padStart(2, "0")}-01`;
        const nextMonth = data.month === 12 ? 1 : data.month + 1;
        const nextYear = data.month === 12 ? data.year + 1 : data.year;
        const end = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;
        query = query.gte("event_date", start).lt("event_date", end);
      } else {
        query = query
          .gte("event_date", `${data.year}-01-01`)
          .lte("event_date", `${data.year}-12-31`);
      }
    }

    if (data.upcomingOnly) {
      query = query.gte("event_date", todayIsoDate());
    }

    if (data.event_type) {
      query = query.eq("event_type", data.event_type);
    }

    const cleanQ = sanitizePostgrestQuery(data.q);
    if (cleanQ) {
      const pattern = `%${cleanQ}%`;
      query = query.or(
        `title.ilike.${pattern},preacher.ilike.${pattern},elder_on_duty.ilike.${pattern},location.ilike.${pattern},notes.ilike.${pattern}`,
      );
    }

    const { data: rows, error } = await query
      .order("event_date", { ascending: true })
      .order("event_time", { ascending: true })
      .order("id")
      .limit(500);

    if (error) {
      throw new Error("Não foi possível carregar a agenda. Tente novamente.");
    }
    return rows ?? [];
  });

export const getUpcomingEventsCount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { count, error } = await context.supabase
      .from("church_events")
      .select("id", { count: "exact", head: true })
      .eq("user_id", context.userId)
      .gte("event_date", todayIsoDate());

    if (error) {
      throw new Error("Não foi possível carregar a contagem da agenda.");
    }
    return count ?? 0;
  });

export const getWeeklyOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const today = todayIsoDate();
    const nextWeek = addDaysIso(today, 7);

    const [eventsRes, followUpsRes, plannedRes] = await Promise.all([
      context.supabase
        .from("church_events")
        .select("*")
        .eq("user_id", context.userId)
        .gte("event_date", today)
        .order("event_date", { ascending: true })
        .order("event_time", { ascending: true })
        .limit(3),
      context.supabase
        .from("pastoral_visits")
        .select("*")
        .eq("user_id", context.userId)
        .not("follow_up_date", "is", null)
        .lte("follow_up_date", nextWeek)
        .order("follow_up_date", { ascending: true })
        .limit(4),
      context.supabase
        .from("pastoral_visits")
        .select("*")
        .eq("user_id", context.userId)
        .eq("status", "planned")
        .order("visit_date", { ascending: true })
        .limit(4),
    ]);

    if (eventsRes.error || followUpsRes.error || plannedRes.error) {
      throw new Error("Não foi possível carregar o resumo da semana.");
    }

    // Merge visits needing follow-up first, then upcoming planned visits (deduplicated, up to 4)
    const seen = new Set<string>();
    const attentionVisits = [];
    for (const visit of [...(followUpsRes.data ?? []), ...(plannedRes.data ?? [])]) {
      if (seen.has(visit.id)) continue;
      seen.add(visit.id);
      attentionVisits.push(visit);
      if (attentionVisits.length >= 4) break;
    }

    return {
      upcomingEvents: eventsRes.data ?? [],
      attentionVisits,
    };
  });

export const saveChurchEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(churchEventInput)
  .handler(async ({ data, context }) => {
    const values = {
      title: data.title,
      event_type: data.event_type,
      event_date: data.event_date,
      end_date: data.end_date,
      event_time: data.event_time,
      preacher: data.preacher,
      elder_on_duty: data.elder_on_duty,
      location: data.location,
      notes: data.notes,
      updated_at: new Date().toISOString(),
    };

    const query = data.id
      ? context.supabase
          .from("church_events")
          .update(values)
          .eq("id", data.id)
          .eq("user_id", context.userId)
      : context.supabase.from("church_events").insert({ ...values, user_id: context.userId });

    const { data: row, error } = await query.select().single();
    if (error) {
      throw new Error("Não foi possível salvar este compromisso na agenda.");
    }
    return row;
  });

export const importChurchEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(batchImportEventsInput)
  .handler(async ({ data, context }) => {
    const now = new Date().toISOString();
    const rowsToInsert = data.events.map((ev) => ({
      user_id: context.userId,
      title: ev.title,
      event_type: ev.event_type,
      event_date: ev.event_date,
      end_date: ev.end_date,
      event_time: ev.event_time,
      preacher: ev.preacher,
      elder_on_duty: ev.elder_on_duty,
      location: ev.location,
      notes: ev.notes,
      updated_at: now,
    }));

    const { data: inserted, error } = await context.supabase
      .from("church_events")
      .insert(rowsToInsert)
      .select("id");

    if (error) {
      throw new Error("Não foi possível importar os eventos selecionados. Tente novamente.");
    }
    return { importedCount: inserted?.length ?? 0 };
  });

export const deleteChurchEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("church_events")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id");

    if (error || !rows?.length) {
      throw new Error("Não foi possível excluir este compromisso.");
    }
    return { success: true };
  });

export const organizeAgendaPdfWithAi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(agendaAiParseInput)
  .handler(async ({ data }) => {
    const { parseAgendaTextWithAi } = await import("./agenda-ai.server");
    return parseAgendaTextWithAi(data);
  });

export const organizeAgendaImageWithAi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(agendaImageAiParseInput)
  .handler(async ({ data }) => {
    const { parseAgendaImageWithAi } = await import("./agenda-ai.server");
    return parseAgendaImageWithAi(data);
  });
