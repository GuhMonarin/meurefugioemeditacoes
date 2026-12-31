import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { z } from "zod";
import { EVENT_TYPE_VALUES, type ChurchEventType, type ImportedEventDraft } from "./agenda";

const aiItemSchema = z.object({
  title: z.string().trim().min(1).max(200),
  event_type: z.enum(EVENT_TYPE_VALUES).catch("evento"),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .catch(null),
  event_time: z.string().trim().max(40).optional().default(""),
  preacher: z.string().trim().max(150).optional().default(""),
  elder_on_duty: z.string().trim().max(150).optional().default(""),
  location: z.string().trim().max(200).optional().default(""),
  notes: z.string().trim().max(1000).optional().default(""),
});

const aiPayloadSchema = z.object({
  events: z.array(aiItemSchema).max(200),
});

function buildAgendaExtractionInstructions(defaultYear: number): string {
  return `Você extrai eventos e escalas de pregadores de calendários e escalas de igrejas em português do Brasil.
Retorne APENAS um JSON válido no formato:
{"events":[{"title":"...","event_type":"escala|evento|sabado_especial|santa_ceia|semana_oracao|reuniao|outro","event_date":"YYYY-MM-DD","end_date":null,"event_time":"","preacher":"","elder_on_duty":"","location":"","notes":""}]}

Regras:
- Se o ano não aparecer em uma linha ou coluna, use ${defaultYear}.
- Use event_type="escala" para cultos com pregador escalado, "santa_ceia" para Santa Ceia/Lava-pés, "semana_oracao" para Semanas de Oração/10 Dias/Semana Santa, "sabado_especial" para Sábados Especiais/Impacto Esperança/Quebrando o Silêncio/Batismos, "reuniao" para Comissões/Reuniões/Concílios, "evento" para demais eventos da igreja.
- Leia todas as colunas de tabelas (data, horário, evento/tema, pregador, ancião de plantão, local).
- Não invente datas nem nomes que não estejam visíveis no documento.
- Retorne somente JSON puro, sem explicações nem blocos markdown.`;
}

function parseAiEventsOutput(
  output: string,
  prefix: string,
): { drafts: ImportedEventDraft[]; error: string } {
  const jsonStart = output.indexOf("{");
  const jsonEnd = output.lastIndexOf("}");
  if (jsonStart === -1 || jsonEnd === -1 || jsonEnd <= jsonStart) {
    return {
      drafts: [],
      error: "A resposta da IA não veio em formato estruturado. Tente novamente.",
    };
  }

  const rawParsed = JSON.parse(output.slice(jsonStart, jsonEnd + 1)) as unknown;
  const validated = aiPayloadSchema.safeParse(rawParsed);
  if (!validated.success) {
    return {
      drafts: [],
      error: "Alguns campos retornados não puderam ser validados. Tente novamente.",
    };
  }

  const drafts: ImportedEventDraft[] = validated.data.events.map((item, idx) => ({
    tempId: `${prefix}-${idx + 1}-${item.event_date}`,
    selected: true,
    title: item.title,
    event_type: item.event_type as ChurchEventType,
    event_date: item.event_date,
    end_date: item.end_date ?? "",
    event_time: item.event_time,
    preacher: item.preacher,
    elder_on_duty: item.elder_on_duty,
    location: item.location,
    notes: item.notes,
  }));

  return { drafts, error: "" };
}

export async function parseAgendaTextWithAi(params: {
  rawText: string;
  defaultYear: number;
}): Promise<{ drafts: ImportedEventDraft[]; error: string }> {
  const prompt = `${buildAgendaExtractionInstructions(params.defaultYear)}

Texto do PDF:
${params.rawText.slice(0, 24000)}`;

  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      input: prompt,
      reasoning: { effort: "low" },
      max_output_tokens: 4000,
    });

    let output = "";
    let completed = false;
    let refused = false;

    for await (const event of stream) {
      if (event.type === "response.output_text.delta") output += event.delta;
      if (event.type === "response.refusal.delta") refused = true;
      if (event.type === "response.completed") completed = event.response.status === "completed";
    }

    if (refused || !completed || !output.trim()) {
      return {
        drafts: [],
        error:
          "Não foi possível organizar o texto com IA agora. Você pode revisar pela leitura automática.",
      };
    }

    return parseAiEventsOutput(output, "ai-text");
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("Agenda AI gateway error", { code: error.code, ids: error.ids });
    } else {
      console.error("Agenda AI parse failed", error);
    }
    return {
      drafts: [],
      error: "Não foi possível organizar com IA agora. A leitura automática continua disponível.",
    };
  }
}

export async function parseAgendaImageWithAi(params: {
  imageDataUrl: string;
  defaultYear: number;
}): Promise<{ drafts: ImportedEventDraft[]; error: string }> {
  const prompt = `${buildAgendaExtractionInstructions(params.defaultYear)}

Analise a imagem da escala de pregadores ou calendário da igreja anexa e extraia todos os eventos legíveis.`;

  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: prompt },
            { type: "input_image", image_url: params.imageDataUrl, detail: "high" },
          ],
        },
      ],
      reasoning: { effort: "low" },
      max_output_tokens: 4000,
    });

    let output = "";
    let completed = false;
    let refused = false;

    for await (const event of stream) {
      if (event.type === "response.output_text.delta") output += event.delta;
      if (event.type === "response.refusal.delta") refused = true;
      if (event.type === "response.completed") completed = event.response.status === "completed";
    }

    if (refused || !completed || !output.trim()) {
      return {
        drafts: [],
        error:
          "Não foi possível ler esta imagem agora. Verifique se o texto está nítido e tente novamente.",
      };
    }

    return parseAiEventsOutput(output, "ai-img");
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("Agenda image AI gateway error", { code: error.code, ids: error.ids });
    } else {
      console.error("Agenda image AI parse failed", error);
    }
    return {
      drafts: [],
      error: "Não foi possível interpretar esta imagem agora. Tente novamente mais tarde.",
    };
  }
}
