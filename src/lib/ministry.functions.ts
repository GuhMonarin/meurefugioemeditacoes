import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  bibleStudyInput,
  boardNoteInput,
  pastoralVisitInput,
  prayerRequestInput,
  sanitizePostgrestQuery,
  servicePlanInput,
} from "./ministry";

/* ---------- Summary counts ---------- */

export const getMinistrySummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [prayers, visits, studies, services, board] = await Promise.all([
      context.supabase
        .from("prayer_requests")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .eq("status", "praying"),
      context.supabase
        .from("pastoral_visits")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .eq("status", "planned"),
      context.supabase
        .from("bible_studies")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .eq("status", "active"),
      context.supabase
        .from("service_plans")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId),
      context.supabase
        .from("board_notes")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .eq("status", "open"),
    ]);

    if (prayers.error || visits.error || studies.error || services.error || board.error) {
      throw new Error("Não foi possível carregar o resumo do ministério.");
    }

    return {
      prayingCount: prayers.count ?? 0,
      plannedVisitsCount: visits.count ?? 0,
      activeStudiesCount: studies.count ?? 0,
      servicePlansCount: services.count ?? 0,
      openBoardCount: board.count ?? 0,
    };
  });

/* ---------- Prayer Requests ---------- */

export const listPrayerRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      status: z.enum(["praying", "answered"]).optional(),
      category: z.string().optional(),
      q: z.string().max(200).default(""),
    }),
  )
  .handler(async ({ data, context }) => {
    let query = context.supabase.from("prayer_requests").select("*").eq("user_id", context.userId);

    if (data.status) query = query.eq("status", data.status);
    if (data.category) query = query.eq("category", data.category);

    const cleanQ = sanitizePostgrestQuery(data.q);
    if (cleanQ) {
      const pattern = `%${cleanQ}%`;
      query = query.or(
        `title.ilike.${pattern},person_name.ilike.${pattern},notes.ilike.${pattern}`,
      );
    }

    const { data: rows, error } = await query
      .order("updated_at", { ascending: false })
      .order("id")
      .limit(200);

    if (error) throw new Error("Não foi possível carregar os pedidos de oração.");
    return rows ?? [];
  });

export const savePrayerRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(prayerRequestInput)
  .handler(async ({ data, context }) => {
    const now = new Date().toISOString();
    const values = {
      person_name: data.person_name,
      title: data.title,
      category: data.category,
      notes: data.notes,
      status: data.status,
      answered_at: data.status === "answered" ? now : null,
      updated_at: now,
    };

    const query = data.id
      ? context.supabase
          .from("prayer_requests")
          .update(values)
          .eq("id", data.id)
          .eq("user_id", context.userId)
      : context.supabase.from("prayer_requests").insert({ ...values, user_id: context.userId });

    const { data: row, error } = await query.select().single();
    if (error) throw new Error("Não foi possível salvar o pedido de oração.");
    return row;
  });

export const togglePrayerStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), status: z.enum(["praying", "answered"]) }))
  .handler(async ({ data, context }) => {
    const now = new Date().toISOString();
    const { data: row, error } = await context.supabase
      .from("prayer_requests")
      .update({
        status: data.status,
        answered_at: data.status === "answered" ? now : null,
        updated_at: now,
      })
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select()
      .single();

    if (error) throw new Error("Não foi possível atualizar o status do pedido.");
    return row;
  });

export const deletePrayerRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("prayer_requests")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id");

    if (error || !rows?.length) throw new Error("Não foi possível excluir este pedido.");
    return { success: true };
  });

/* ---------- Pastoral Visits ---------- */

export const listPastoralVisits = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      status: z.enum(["planned", "completed"]).optional(),
      visit_type: z.string().optional(),
      q: z.string().max(200).default(""),
    }),
  )
  .handler(async ({ data, context }) => {
    let query = context.supabase.from("pastoral_visits").select("*").eq("user_id", context.userId);

    if (data.status) query = query.eq("status", data.status);
    if (data.visit_type) query = query.eq("visit_type", data.visit_type);

    const cleanQ = sanitizePostgrestQuery(data.q);
    if (cleanQ) {
      const pattern = `%${cleanQ}%`;
      query = query.or(`person_name.ilike.${pattern},notes.ilike.${pattern}`);
    }

    const { data: rows, error } = await query
      .order("visit_date", { ascending: false })
      .order("id")
      .limit(200);

    if (error) throw new Error("Não foi possível carregar as visitas pastorais.");
    return rows ?? [];
  });

export const savePastoralVisit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(pastoralVisitInput)
  .handler(async ({ data, context }) => {
    const values = {
      person_name: data.person_name,
      visit_type: data.visit_type,
      visit_date: data.visit_date,
      follow_up_date: data.follow_up_date,
      status: data.status,
      notes: data.notes,
      updated_at: new Date().toISOString(),
    };

    const query = data.id
      ? context.supabase
          .from("pastoral_visits")
          .update(values)
          .eq("id", data.id)
          .eq("user_id", context.userId)
      : context.supabase.from("pastoral_visits").insert({ ...values, user_id: context.userId });

    const { data: row, error } = await query.select().single();
    if (error) throw new Error("Não foi possível salvar a visita.");
    return row;
  });

export const toggleVisitStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), status: z.enum(["planned", "completed"]) }))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("pastoral_visits")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select()
      .single();

    if (error) throw new Error("Não foi possível atualizar a visita.");
    return row;
  });

export const deletePastoralVisit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("pastoral_visits")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id");

    if (error || !rows?.length) throw new Error("Não foi possível excluir esta visita.");
    return { success: true };
  });

/* ---------- Bible Studies ---------- */

export const listBibleStudies = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      status: z.enum(["active", "paused", "completed"]).optional(),
      q: z.string().max(200).default(""),
    }),
  )
  .handler(async ({ data, context }) => {
    let query = context.supabase.from("bible_studies").select("*").eq("user_id", context.userId);

    if (data.status) query = query.eq("status", data.status);

    const cleanQ = sanitizePostgrestQuery(data.q);
    if (cleanQ) {
      const pattern = `%${cleanQ}%`;
      query = query.or(
        `student_name.ilike.${pattern},series_name.ilike.${pattern},current_lesson.ilike.${pattern},notes.ilike.${pattern}`,
      );
    }

    const { data: rows, error } = await query
      .order("updated_at", { ascending: false })
      .order("id")
      .limit(200);

    if (error) throw new Error("Não foi possível carregar os estudos bíblicos.");
    return rows ?? [];
  });

export const saveBibleStudy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(bibleStudyInput)
  .handler(async ({ data, context }) => {
    const values = {
      student_name: data.student_name,
      series_name: data.series_name,
      current_lesson: data.current_lesson,
      completed_lessons: data.completed_lessons,
      total_lessons: data.total_lessons,
      next_meeting: data.next_meeting,
      status: data.status,
      notes: data.notes,
      updated_at: new Date().toISOString(),
    };

    const query = data.id
      ? context.supabase
          .from("bible_studies")
          .update(values)
          .eq("id", data.id)
          .eq("user_id", context.userId)
      : context.supabase.from("bible_studies").insert({ ...values, user_id: context.userId });

    const { data: row, error } = await query.select().single();
    if (error) throw new Error("Não foi possível salvar o estudo bíblico.");
    return row;
  });

export const incrementBibleStudyLesson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      id: z.string().uuid(),
      completed_lessons: z.number().int().min(0).max(500),
      total_lessons: z.number().int().min(0).max(500),
    }),
  )
  .handler(async ({ data, context }) => {
    const nextCompleted = data.completed_lessons + 1;
    const isNowComplete = data.total_lessons > 0 && nextCompleted >= data.total_lessons;
    const { data: row, error } = await context.supabase
      .from("bible_studies")
      .update({
        completed_lessons: nextCompleted,
        ...(isNowComplete ? { status: "completed" } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select()
      .single();

    if (error) throw new Error("Não foi possível avançar a lição.");
    return row;
  });

export const deleteBibleStudy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("bible_studies")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id");

    if (error || !rows?.length) throw new Error("Não foi possível excluir este estudo.");
    return { success: true };
  });

/* ---------- Service Plans ---------- */

export const listServicePlans = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      service_type: z.enum(["sabado", "quarta", "domingo", "especial"]).optional(),
      q: z.string().max(200).default(""),
    }),
  )
  .handler(async ({ data, context }) => {
    let query = context.supabase.from("service_plans").select("*").eq("user_id", context.userId);

    if (data.service_type) query = query.eq("service_type", data.service_type);

    const cleanQ = sanitizePostgrestQuery(data.q);
    if (cleanQ) {
      const pattern = `%${cleanQ}%`;
      query = query.or(
        `title.ilike.${pattern},preacher.ilike.${pattern},elder_on_duty.ilike.${pattern},order_items.ilike.${pattern}`,
      );
    }

    const { data: rows, error } = await query
      .order("service_date", { ascending: false })
      .order("id")
      .limit(200);

    if (error) throw new Error("Não foi possível carregar os cultos e escalas.");
    return rows ?? [];
  });

export const saveServicePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(servicePlanInput)
  .handler(async ({ data, context }) => {
    const values = {
      title: data.title,
      service_type: data.service_type,
      service_date: data.service_date,
      preacher: data.preacher,
      elder_on_duty: data.elder_on_duty,
      worship_team: data.worship_team,
      deacons: data.deacons,
      order_items: data.order_items,
      notes: data.notes,
      updated_at: new Date().toISOString(),
    };

    const query = data.id
      ? context.supabase
          .from("service_plans")
          .update(values)
          .eq("id", data.id)
          .eq("user_id", context.userId)
      : context.supabase.from("service_plans").insert({ ...values, user_id: context.userId });

    const { data: row, error } = await query.select().single();
    if (error) throw new Error("Não foi possível salvar a programação do culto.");
    return row;
  });

export const deleteServicePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("service_plans")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id");

    if (error || !rows?.length) throw new Error("Não foi possível excluir esta programação.");
    return { success: true };
  });

/* ---------- Board Notes ---------- */

export const listBoardNotes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      status: z.enum(["open", "decided", "done"]).optional(),
      meeting_type: z.enum(["comissao", "anciaos", "outro"]).optional(),
      q: z.string().max(200).default(""),
    }),
  )
  .handler(async ({ data, context }) => {
    let query = context.supabase.from("board_notes").select("*").eq("user_id", context.userId);

    if (data.status) query = query.eq("status", data.status);
    if (data.meeting_type) query = query.eq("meeting_type", data.meeting_type);

    const cleanQ = sanitizePostgrestQuery(data.q);
    if (cleanQ) {
      const pattern = `%${cleanQ}%`;
      query = query.or(`title.ilike.${pattern},agenda.ilike.${pattern},decisions.ilike.${pattern}`);
    }

    const { data: rows, error } = await query
      .order("meeting_date", { ascending: false })
      .order("id")
      .limit(200);

    if (error) throw new Error("Não foi possível carregar as pautas.");
    return rows ?? [];
  });

export const saveBoardNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(boardNoteInput)
  .handler(async ({ data, context }) => {
    const values = {
      title: data.title,
      meeting_type: data.meeting_type,
      meeting_date: data.meeting_date,
      status: data.status,
      agenda: data.agenda,
      decisions: data.decisions,
      updated_at: new Date().toISOString(),
    };

    const query = data.id
      ? context.supabase
          .from("board_notes")
          .update(values)
          .eq("id", data.id)
          .eq("user_id", context.userId)
      : context.supabase.from("board_notes").insert({ ...values, user_id: context.userId });

    const { data: row, error } = await query.select().single();
    if (error) throw new Error("Não foi possível salvar a pauta.");
    return row;
  });

export const deleteBoardNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("board_notes")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id");

    if (error || !rows?.length) throw new Error("Não foi possível excluir esta pauta.");
    return { success: true };
  });
