import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export type PrayerRequest = Database["public"]["Tables"]["prayer_requests"]["Row"];
export type PastoralVisit = Database["public"]["Tables"]["pastoral_visits"]["Row"];
export type BibleStudy = Database["public"]["Tables"]["bible_studies"]["Row"];
export type ServicePlan = Database["public"]["Tables"]["service_plans"]["Row"];
export type BoardNote = Database["public"]["Tables"]["board_notes"]["Row"];

const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida no formato AAAA-MM-DD.");

const optionalIsoDate = z
  .union([isoDateString, z.literal(""), z.null()])
  .optional()
  .transform((value) => (value ? value : null));

export const PRAYER_CATEGORY_VALUES = [
  "pessoal",
  "familia",
  "igreja",
  "saude",
  "visita",
  "outro",
] as const;
export type PrayerCategory = (typeof PRAYER_CATEGORY_VALUES)[number];

export const PRAYER_CATEGORY_LABELS: Record<PrayerCategory, string> = {
  pessoal: "Pessoal",
  familia: "Família",
  igreja: "Igreja",
  saude: "Saúde",
  visita: "Visita",
  outro: "Outro",
};

export const prayerRequestInput = z.object({
  id: z.string().uuid().optional(),
  person_name: z.string().trim().max(150).default(""),
  title: z.string().trim().min(1, "Informe o motivo ou título do pedido.").max(200),
  category: z.enum(PRAYER_CATEGORY_VALUES).default("igreja"),
  notes: z.string().trim().max(5000).default(""),
  status: z.enum(["praying", "answered"]).default("praying"),
});

export type PrayerRequestInput = z.infer<typeof prayerRequestInput>;

export const VISIT_TYPE_VALUES = [
  "familia",
  "enfermo",
  "idoso",
  "interessado",
  "afastado",
  "outro",
] as const;
export type VisitType = (typeof VISIT_TYPE_VALUES)[number];

export const VISIT_TYPE_LABELS: Record<VisitType, string> = {
  familia: "Família",
  enfermo: "Enfermo",
  idoso: "Idoso",
  interessado: "Interessado",
  afastado: "Membro afastado",
  outro: "Outro",
};

export const pastoralVisitInput = z.object({
  id: z.string().uuid().optional(),
  person_name: z.string().trim().min(1, "Informe o nome da pessoa ou família.").max(200),
  visit_type: z.enum(VISIT_TYPE_VALUES).default("familia"),
  visit_date: isoDateString,
  follow_up_date: optionalIsoDate,
  status: z.enum(["planned", "completed"]).default("planned"),
  notes: z.string().trim().max(8000).default(""),
});

export type PastoralVisitInput = z.infer<typeof pastoralVisitInput>;

export const STUDY_STATUS_VALUES = ["active", "paused", "completed"] as const;
export type StudyStatus = (typeof STUDY_STATUS_VALUES)[number];

export const STUDY_STATUS_LABELS: Record<StudyStatus, string> = {
  active: "Em andamento",
  paused: "Pausado",
  completed: "Concluído",
};

export const bibleStudyInput = z.object({
  id: z.string().uuid().optional(),
  student_name: z.string().trim().min(1, "Informe o nome do estudante ou interessado.").max(200),
  series_name: z.string().trim().max(200).default(""),
  current_lesson: z.string().trim().max(200).default(""),
  completed_lessons: z.number().int().min(0).max(500).default(0),
  total_lessons: z.number().int().min(0).max(500).default(0),
  next_meeting: optionalIsoDate,
  status: z.enum(STUDY_STATUS_VALUES).default("active"),
  notes: z.string().trim().max(8000).default(""),
});

export type BibleStudyInput = z.infer<typeof bibleStudyInput>;

export const SERVICE_TYPE_VALUES = ["sabado", "quarta", "domingo", "especial"] as const;
export type ServiceType = (typeof SERVICE_TYPE_VALUES)[number];

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  sabado: "Culto de Sábado",
  quarta: "Culto de Quarta",
  domingo: "Culto de Domingo",
  especial: "Programa Especial",
};

export const servicePlanInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Dê um título ao culto ou programação.").max(200),
  service_type: z.enum(SERVICE_TYPE_VALUES).default("sabado"),
  service_date: isoDateString,
  preacher: z.string().trim().max(150).default(""),
  elder_on_duty: z.string().trim().max(150).default(""),
  worship_team: z.string().trim().max(250).default(""),
  deacons: z.string().trim().max(250).default(""),
  order_items: z.string().trim().max(10000).default(""),
  notes: z.string().trim().max(5000).default(""),
});

export type ServicePlanInput = z.infer<typeof servicePlanInput>;

export const BOARD_MEETING_TYPE_VALUES = ["comissao", "anciaos", "outro"] as const;
export type BoardMeetingType = (typeof BOARD_MEETING_TYPE_VALUES)[number];

export const BOARD_MEETING_TYPE_LABELS: Record<BoardMeetingType, string> = {
  comissao: "Comissão da Igreja",
  anciaos: "Reunião de Anciãos",
  outro: "Outra Reunião",
};

export const BOARD_STATUS_VALUES = ["open", "decided", "done"] as const;
export type BoardStatus = (typeof BOARD_STATUS_VALUES)[number];

export const BOARD_STATUS_LABELS: Record<BoardStatus, string> = {
  open: "Em aberto",
  decided: "Decidido",
  done: "Concluído",
};

export const boardNoteInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Informe o assunto ou título da pauta.").max(200),
  meeting_type: z.enum(BOARD_MEETING_TYPE_VALUES).default("comissao"),
  meeting_date: isoDateString,
  status: z.enum(BOARD_STATUS_VALUES).default("open"),
  agenda: z.string().trim().max(10000).default(""),
  decisions: z.string().trim().max(10000).default(""),
});

export type BoardNoteInput = z.infer<typeof boardNoteInput>;

export const DEFAULT_SERVICE_ORDERS: Record<ServiceType, string> = {
  sabado: `1. Prelúdio e entrada da plataforma
2. Boas-vindas e anúncios essenciais
3. Hino inicial congregacional
4. Oração de invocação
5. Adoração infantil
6. Dízimos e ofertas (leitura bíblica e oração)
7. Oração intercessória
8. Música especial
9. Mensagem da Palavra (Sermão)
10. Hino final e bênção
11. Poslúdio e despedida acolhedora`,
  quarta: `1. Boas-vindas e louvor inicial (2 hinos)
2. Testemunhos breves de gratidão
3. Meditação bíblica (15 min)
4. Momento de oração em grupos ou duplas
5. Oração intercessória pelos pedidos da igreja
6. Hino final e bênção`,
  domingo: `1. Recepção acolhedora aos visitantes
2. Louvor congregacional
3. Oração inicial
4. Música especial
5. Mensagem evangelística (Bíblia aberta)
6. Apelo e oração de entrega
7. Despedida e convite para o próximo encontro`,
  especial: `1. Abertura e boas-vindas
2. Louvor especial
3. Leitura bíblica e oração
4. Parte principal / Cerimônia
5. Mensagem breve
6. Consagração e encerramento`,
};

export function todayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDateBr(value: string | null | undefined): string {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const localDate = new Date(year, month - 1, day);
    if (!Number.isNaN(localDate.getTime())) {
      return new Intl.DateTimeFormat("pt-BR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(localDate);
    }
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function computeStudyProgress(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((completed / total) * 100)));
}

export function isFollowUpDue(
  followUpDate: string | null | undefined,
  referenceToday?: string,
): boolean {
  if (!followUpDate) return false;
  const today = referenceToday ?? todayIsoDate();
  return followUpDate <= today;
}

export function sanitizePostgrestQuery(term: string): string {
  return term
    .trim()
    .replace(/[\\%_]/g, "\\$&")
    .replace(/[,()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
