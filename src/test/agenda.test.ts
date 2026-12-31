import { describe, expect, it } from "vitest";
import {
  addDaysIso,
  agendaImageAiParseInput,
  buildAgendaIcs,
  churchEventInput,
  groupEventsByMonth,
  inferEventType,
  inferServiceTypeFromEvent,
  parseScheduleTextToEvents,
  type ChurchEvent,
} from "@/lib/agenda";

describe("Agenda Anual e Importação de PDF", () => {
  it("extrai eventos com datas brasileiras numéricas, intervalos e pregadores", () => {
    const sample = `
ESCALA DE PREGADORES 2027
06/03/2027 09:00 Culto Divino - Pr. Lucas Silva | Anc. Marcos
13/03/2027 Santa Ceia e Lava-pés
10 a 19/04/2027 Semana de Oração Jovem
`;
    const drafts = parseScheduleTextToEvents(sample, 2027);
    expect(drafts).toHaveLength(3);

    expect(drafts[0]).toMatchObject({
      event_date: "2027-03-06",
      event_time: "09:00",
      preacher: "Pr. Lucas Silva",
      elder_on_duty: "Marcos",
      event_type: "escala",
    });

    expect(drafts[1]).toMatchObject({
      event_date: "2027-03-13",
      event_type: "santa_ceia",
    });

    expect(drafts[2]).toMatchObject({
      event_date: "2027-04-10",
      end_date: "2027-04-19",
      event_type: "semana_oracao",
    });
  });

  it("reconhece cabeçalhos de mês e datas por extenso em português", () => {
    const sample = `
MAIO 2027
08 - Impacto Esperança
22 de maio - Comissão da Igreja
`;
    const drafts = parseScheduleTextToEvents(sample, 2027);
    expect(drafts).toHaveLength(2);
    expect(drafts[0]).toMatchObject({
      event_date: "2027-05-08",
      event_type: "sabado_especial",
      title: "Impacto Esperança",
    });
    expect(drafts[1]).toMatchObject({
      event_date: "2027-05-22",
      event_type: "reuniao",
      title: "Comissão da Igreja",
    });
  });

  it("classifica tipos de evento e valida schema Zod", () => {
    expect(inferEventType("Batismo da Primavera", false)).toBe("sabado_especial");
    expect(inferEventType("Reunião de Anciãos", false)).toBe("reuniao");
    expect(inferEventType("Culto Divino", true)).toBe("escala");

    expect(
      churchEventInput.safeParse({
        title: "Culto Divino",
        event_type: "escala",
        event_date: "2027-03-06",
        end_date: "",
        preacher: "Pr. Lucas",
      }).success,
    ).toBe(true);

    expect(
      agendaImageAiParseInput.safeParse({
        imageDataUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
        defaultYear: 2027,
      }).success,
    ).toBe(true);

    expect(
      agendaImageAiParseInput.safeParse({
        imageDataUrl: "https://example.com/foto.jpg",
        defaultYear: 2027,
      }).success,
    ).toBe(false);
  });

  it("agrupa eventos por mês e exporta arquivo iCalendar (.ics) válido", () => {
    const events: ChurchEvent[] = [
      {
        id: "00000000-0000-4000-8000-000000000001",
        user_id: "user-1",
        title: "Santa Ceia",
        event_type: "santa_ceia",
        event_date: "2027-03-27",
        end_date: null,
        event_time: "09:00",
        preacher: "Pr. Lucas",
        elder_on_duty: "Gustavo",
        location: "IASD Central",
        notes: "Trazer toalhas",
        created_at: "2027-01-01T00:00:00Z",
        updated_at: "2027-01-01T00:00:00Z",
      },
    ];

    const grouped = groupEventsByMonth(events);
    expect(grouped).toHaveLength(1);
    expect(grouped[0]?.label).toBe("Março 2027");

    const ics = buildAgendaIcs(events);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270327");
    expect(ics).toContain("DTEND;VALUE=DATE:20270328");
    expect(ics).toContain("SUMMARY:Santa Ceia");
    expect(ics).toContain("LOCATION:IASD Central");
    expect(ics).toContain("END:VCALENDAR");
  });

  it("infere o tipo de culto pela data/evento e calcula datas futuras corretamente", () => {
    // 2027-03-06 is Saturday, 2027-03-03 is Wednesday, 2027-03-07 is Sunday
    expect(inferServiceTypeFromEvent("2027-03-06", "escala")).toBe("sabado");
    expect(inferServiceTypeFromEvent("2027-03-03", "escala")).toBe("quarta");
    expect(inferServiceTypeFromEvent("2027-03-07", "escala")).toBe("domingo");
    expect(inferServiceTypeFromEvent("2027-03-04", "santa_ceia")).toBe("sabado");
    expect(inferServiceTypeFromEvent("2027-03-04", "semana_oracao")).toBe("especial");
    expect(addDaysIso("2026-12-31", 7)).toBe("2027-01-07");
  });
});
