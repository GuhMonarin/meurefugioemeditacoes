import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { formatDateBr, sanitizePostgrestQuery, type ServiceType } from "./ministry";

export type ChurchEvent = Database["public"]["Tables"]["church_events"]["Row"];

export const EVENT_TYPE_VALUES = [
  "escala",
  "evento",
  "sabado_especial",
  "santa_ceia",
  "semana_oracao",
  "reuniao",
  "outro",
] as const;

export type ChurchEventType = (typeof EVENT_TYPE_VALUES)[number];

export const EVENT_TYPE_LABELS: Record<ChurchEventType, string> = {
  escala: "Escala de Pregação",
  evento: "Evento da Igreja",
  sabado_especial: "Sábado Especial",
  santa_ceia: "Santa Ceia",
  semana_oracao: "Semana de Oração",
  reuniao: "Reunião / Concílio",
  outro: "Outro",
};

export const MONTH_NAMES_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida no formato AAAA-MM-DD.");

const optionalIsoDate = z
  .union([isoDateString, z.literal(""), z.null()])
  .optional()
  .transform((value) => (value ? value : null));

export const churchEventInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Informe o título do evento ou culto.").max(200),
  event_type: z.enum(EVENT_TYPE_VALUES).default("escala"),
  event_date: isoDateString,
  end_date: optionalIsoDate,
  event_time: z.string().trim().max(40).default(""),
  preacher: z.string().trim().max(150).default(""),
  elder_on_duty: z.string().trim().max(150).default(""),
  location: z.string().trim().max(200).default(""),
  notes: z.string().trim().max(5000).default(""),
});

export type ChurchEventInput = z.infer<typeof churchEventInput>;

export const batchImportEventsInput = z.object({
  events: z
    .array(churchEventInput.omit({ id: true }))
    .min(1, "Selecione pelo menos um evento para importar.")
    .max(250, "Importe até 250 eventos por vez."),
});

export const agendaAiParseInput = z.object({
  rawText: z
    .string()
    .trim()
    .min(10, "O texto extraído do PDF está muito curto para organizar.")
    .max(28000),
  defaultYear: z.number().int().min(2000).max(2100),
});

export const agendaImageAiParseInput = z.object({
  imageDataUrl: z
    .string()
    .regex(
      /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/,
      "Formato de imagem não suportado. Use PNG, JPG ou WEBP.",
    )
    .max(6_500_000, "A imagem ficou muito grande. Tente um recorte menor."),
  defaultYear: z.number().int().min(2000).max(2100),
});

export interface ImportedEventDraft {
  tempId: string;
  selected: boolean;
  title: string;
  event_type: ChurchEventType;
  event_date: string;
  end_date: string;
  event_time: string;
  preacher: string;
  elder_on_duty: string;
  location: string;
  notes: string;
}

const MONTH_NAME_TO_NUMBER: Record<string, number> = {
  janeiro: 1,
  jan: 1,
  fevereiro: 2,
  fev: 2,
  marco: 3,
  mar: 3,
  abril: 4,
  abr: 4,
  maio: 5,
  mai: 5,
  junho: 6,
  jun: 6,
  julho: 7,
  jul: 7,
  agosto: 8,
  ago: 8,
  setembro: 9,
  set: 9,
  outubro: 10,
  out: 10,
  novembro: 11,
  nov: 11,
  dezembro: 12,
  dez: 12,
};

function stripAccents(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function toIsoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function normalizeYear(rawYear: string | undefined, fallbackYear: number): number {
  if (!rawYear) return fallbackYear;
  const parsed = Number.parseInt(rawYear, 10);
  if (Number.isNaN(parsed)) return fallbackYear;
  return parsed < 100 ? 2000 + parsed : parsed;
}

export function inferEventType(text: string, hasPreacher: boolean): ChurchEventType {
  const normalized = stripAccents(text).toLowerCase();
  if (/santa\s+ceia|lava[-\s]?pes|comunhao/.test(normalized)) return "santa_ceia";
  if (/semana\s+de\s+oracao|semana\s+santa|10\s+dias\s+de\s+oracao|dez\s+dias/.test(normalized)) {
    return "semana_oracao";
  }
  if (/comissao|reuniao|concilio|assembleia|treinamento/.test(normalized)) return "reuniao";
  if (
    /impacto\s+esperanca|quebrando\s+o\s+silencio|batismo|dia\s+mundial|sabado\s+especial|mutirao|evangelismo|colheita/.test(
      normalized,
    )
  ) {
    return "sabado_especial";
  }
  if (hasPreacher || /escala|pregador|sermao|culto\s+divino|culto\s+de\s+quarta/.test(normalized)) {
    return "escala";
  }
  return "evento";
}

function extractTime(line: string): { time: string; rest: string } {
  const match = /\b([01]?\d|2[0-3])(?:h|:)([0-5]\d)?\b/i.exec(line);
  if (!match) return { time: "", rest: line };
  const hour = match[1]?.padStart(2, "0") ?? "09";
  const minute = match[2] ?? "00";
  // Avoid mistaking bare "10h" inside "10h" vs day numbers; only accept if ":" or "h" present
  const time = `${hour}:${minute}`;
  const rest = `${line.slice(0, match.index)} ${line.slice(match.index + match[0].length)}`.trim();
  return { time, rest };
}

function extractPreacherAndElder(text: string): {
  preacher: string;
  elder: string;
  cleaned: string;
} {
  let preacher = "";
  let elder = "";
  let cleaned = text;

  const elderMatch =
    /(?:anci[aã]o(?:\s+de\s+plant[aã]o)?|anc\.?)\s*[:-]?\s*([A-ZÀ-Ú][A-Za-zÀ-ú\s.]{1,40})/i.exec(
      cleaned,
    );
  if (elderMatch?.[1]) {
    elder = elderMatch[1]
      .trim()
      .replace(/[|•\-–,;]+$/, "")
      .trim();
    cleaned = cleaned.replace(elderMatch[0], " ").trim();
  }

  const preacherMatch =
    /(?:pregador|orador|mensagem)\s*[:-]?\s*([A-ZÀ-Ú][A-Za-zÀ-ú\s.]{1,45})/i.exec(cleaned) ??
    /\b((?:Pr\.|Pastor|Pra\.|Ev\.|Evangelista)\s+[A-ZÀ-Ú][A-Za-zÀ-ú\s]{1,35})/.exec(cleaned);

  if (preacherMatch?.[1]) {
    preacher = preacherMatch[1]
      .trim()
      .replace(/[|•\-–,;]+$/, "")
      .trim();
  }

  return { preacher, elder, cleaned };
}

/**
 * Local, zero-cost parser for Brazilian church calendars and preacher schedules extracted from PDFs.
 * Supports:
 * - Numeric dates: 07/03/2027, 07/03, ranges 12 a 19/04/2027, 12-19/04
 * - Written Portuguese dates: 15 de março, 10 a 19 de fevereiro de 2027
 * - Standalone month headers (e.g. "MARÇO 2027") followed by lines starting with day numbers ("07 - Culto...")
 */
export function parseScheduleTextToEvents(
  rawText: string,
  defaultYear: number,
): ImportedEventDraft[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  let activeYear = defaultYear;
  let activeMonth: number | null = null;
  const results: ImportedEventDraft[] = [];
  const seen = new Set<string>();

  const monthHeadingRegex =
    /^(janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s*[/\-–de\s]*\s*(20\d{2}))?$/i;

  // Pattern 1: "12 a 19/04/2027 ..." or "12/04/2027 - 19/04/2027 ..." or "07/03/2027 ..." or "07/03 ..."
  const numericRangeRegex =
    /(?:^|\s)(\d{1,2})(?:\s*(?:a|até|-|–)\s*(\d{1,2}))?\/(\d{1,2})(?:\/(\d{2,4}))?(?:\s*(?:a|até|-|–)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?)?/i;

  // Pattern 2: "15 de março (de 2027)" or "10 a 19 de fevereiro"
  const writtenDateRegex =
    /(?:^|\s)(\d{1,2})(?:\s*(?:a|até|-|–)\s*(\d{1,2}))?\s+de\s+(janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+de\s+(20\d{2}))?/i;

  // Pattern 3: Under a month heading, lines starting with "07 - Pr. João" or "12 a 19 — Semana de Oração"
  const dayOnlyRegex = /^(\d{1,2})(?:\s*(?:a|até|-|–)\s*(\d{1,2}))?\s*[-–|•:]\s*(.+)$/;

  for (const line of lines) {
    // Check standalone year line
    const yearOnly = /^(?:calend[aá]rio|escala|agenda)?\s*(20\d{2})$/i.exec(line);
    if (yearOnly?.[1]) {
      activeYear = Number.parseInt(yearOnly[1], 10);
      continue;
    }

    // Check month header line
    const monthHeader = monthHeadingRegex.exec(line);
    if (monthHeader?.[1]) {
      const key = stripAccents(monthHeader[1]).toLowerCase();
      activeMonth = MONTH_NAME_TO_NUMBER[key] ?? activeMonth;
      if (monthHeader[2]) activeYear = Number.parseInt(monthHeader[2], 10);
      continue;
    }

    let startIso: string | null = null;
    let endIso: string | null = null;
    let remainder = "";

    const numMatch = numericRangeRegex.exec(line);
    const writtenMatch = !numMatch ? writtenDateRegex.exec(line) : null;
    const dayMatch = !numMatch && !writtenMatch && activeMonth ? dayOnlyRegex.exec(line) : null;

    if (numMatch) {
      const d1 = Number.parseInt(numMatch[1] ?? "0", 10);
      const d1End = numMatch[2] ? Number.parseInt(numMatch[2], 10) : null;
      const m1 = Number.parseInt(numMatch[3] ?? "0", 10);
      const y1 = normalizeYear(numMatch[4], activeYear);
      startIso = toIsoDate(y1, m1, d1);

      if (numMatch[5] && numMatch[6]) {
        const d2 = Number.parseInt(numMatch[5], 10);
        const m2 = Number.parseInt(numMatch[6], 10);
        const y2 = normalizeYear(numMatch[7], y1);
        endIso = toIsoDate(y2, m2, d2);
      } else if (d1End) {
        endIso = toIsoDate(y1, m1, d1End);
      }

      remainder =
        `${line.slice(0, numMatch.index)} ${line.slice(numMatch.index + numMatch[0].length)}`.trim();
    } else if (writtenMatch) {
      const d1 = Number.parseInt(writtenMatch[1] ?? "0", 10);
      const d2 = writtenMatch[2] ? Number.parseInt(writtenMatch[2], 10) : null;
      const monthKey = stripAccents(writtenMatch[3] ?? "").toLowerCase();
      const m1 = MONTH_NAME_TO_NUMBER[monthKey] ?? 0;
      const y1 = normalizeYear(writtenMatch[4], activeYear);
      startIso = toIsoDate(y1, m1, d1);
      if (d2) endIso = toIsoDate(y1, m1, d2);
      remainder =
        `${line.slice(0, writtenMatch.index)} ${line.slice(writtenMatch.index + writtenMatch[0].length)}`.trim();
    } else if (dayMatch && activeMonth) {
      const d1 = Number.parseInt(dayMatch[1] ?? "0", 10);
      const d2 = dayMatch[2] ? Number.parseInt(dayMatch[2], 10) : null;
      startIso = toIsoDate(activeYear, activeMonth, d1);
      if (d2) endIso = toIsoDate(activeYear, activeMonth, d2);
      remainder = (dayMatch[3] ?? "").trim();
    }

    if (!startIso) continue;

    // Clean leading punctuation or weekday prefixes like "Sáb -", "Qua |"
    let cleaned = remainder
      .replace(
        /^(?:s[aá]b(?:ado)?|dom(?:ingo)?|seg(?:unda)?|ter[cç]a?|qua(?:rta)?|qui(?:nta)?|sex(?:ta)?)\.?\s*[-–|•:,]?\s*/i,
        "",
      )
      .replace(/^[-–|•:,]+\s*/, "")
      .trim();

    const { time, rest } = extractTime(cleaned);
    cleaned = rest
      .replace(/^[-–|•:,]+\s*/, "")
      .replace(/\s{2,}/g, " ")
      .trim();

    const { preacher, elder, cleaned: afterRoles } = extractPreacherAndElder(cleaned);
    const titleCandidate = (
      afterRoles ||
      cleaned ||
      (preacher ? `Escala — ${preacher}` : "")
    ).slice(0, 200);

    if (!titleCandidate || titleCandidate.length < 2) continue;

    const dedupeKey = `${startIso}|${titleCandidate.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const eventType = inferEventType(line, Boolean(preacher));

    results.push({
      tempId: `draft-${results.length + 1}-${startIso}`,
      selected: true,
      title: titleCandidate,
      event_type: eventType,
      event_date: startIso,
      end_date: endIso && endIso >= startIso ? endIso : "",
      event_time: time,
      preacher,
      elder_on_duty: elder,
      location: "",
      notes: "",
    });
  }

  return results;
}

export function formatEventDateRange(startDate: string, endDate: string | null): string {
  if (!endDate || endDate === startDate) return formatDateBr(startDate);
  return `${formatDateBr(startDate)} até ${formatDateBr(endDate)}`;
}

export function groupEventsByMonth(
  events: ChurchEvent[],
): { key: string; label: string; items: ChurchEvent[] }[] {
  const map = new Map<string, { key: string; label: string; items: ChurchEvent[] }>();
  for (const ev of events) {
    const match = /^(\d{4})-(\d{2})/.exec(ev.event_date);
    const year = match?.[1] ?? "";
    const monthNum = Number.parseInt(match?.[2] ?? "1", 10);
    const monthName = MONTH_NAMES_PT[monthNum - 1] ?? "Mês";
    const key = `${year}-${String(monthNum).padStart(2, "0")}`;
    const label = `${monthName} ${year}`;
    const existing = map.get(key);
    if (existing) {
      existing.items.push(ev);
    } else {
      map.set(key, { key, label, items: [ev] });
    }
  }
  return Array.from(map.values());
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function addDaysToIso(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days);
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
}

export function buildAgendaIcs(events: ChurchEvent[]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Meu Refugio//Agenda da Igreja//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

  for (const ev of events) {
    const startCompact = ev.event_date.replace(/-/g, "");
    const endExclusive = addDaysToIso(ev.end_date || ev.event_date, 1);
    const typeLabel = EVENT_TYPE_LABELS[ev.event_type as ChurchEventType] ?? ev.event_type;
    const descParts = [
      `Tipo: ${typeLabel}`,
      ev.event_time ? `Horário: ${ev.event_time}` : "",
      ev.preacher ? `Pregador: ${ev.preacher}` : "",
      ev.elder_on_duty ? `Ancião de plantão: ${ev.elder_on_duty}` : "",
      ev.notes ? `Observações: ${ev.notes}` : "",
    ].filter(Boolean);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${ev.id}@meurefugio`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;VALUE=DATE:${startCompact}`);
    lines.push(`DTEND;VALUE=DATE:${endExclusive}`);
    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    if (ev.location) lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
    if (descParts.length > 0) lines.push(`DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

export function downloadAgendaIcs(
  events: ChurchEvent[],
  filename = "agenda-meu-refugio.ics",
): void {
  const ics = buildAgendaIcs(events);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function inferServiceTypeFromEvent(eventDate: string, eventType: string): ServiceType {
  if (eventType === "santa_ceia" || eventType === "sabado_especial") return "sabado";
  if (eventType === "semana_oracao" || eventType === "evento") return "especial";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(eventDate);
  if (match) {
    const dayOfWeek = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getDay();
    if (dayOfWeek === 6) return "sabado";
    if (dayOfWeek === 3) return "quarta";
    if (dayOfWeek === 0) return "domingo";
  }
  return "sabado";
}

export function addDaysIso(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export { sanitizePostgrestQuery };
