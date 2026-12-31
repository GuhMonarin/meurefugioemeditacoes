import { describe, expect, it } from "vitest";
import {
  bibleStudyInput,
  boardNoteInput,
  computeStudyProgress,
  DEFAULT_SERVICE_ORDERS,
  formatDateBr,
  isFollowUpDue,
  pastoralVisitInput,
  prayerRequestInput,
  sanitizePostgrestQuery,
  servicePlanInput,
} from "@/lib/ministry";

describe("Ferramentas do ministério de ancião", () => {
  it("valida pedidos de oração corretamente", () => {
    expect(
      prayerRequestInput.safeParse({
        person_name: "Família Souza",
        title: "Saúde do irmão João",
        category: "saude",
        notes: "Cirurgia na terça-feira",
        status: "praying",
      }).success,
    ).toBe(true);

    expect(
      prayerRequestInput.safeParse({
        title: "   ",
        category: "igreja",
      }).success,
    ).toBe(false);
  });

  it("valida visitas pastorais e transforma data de retorno vazia em null", () => {
    const parsed = pastoralVisitInput.safeParse({
      person_name: "Irmã Ana",
      visit_type: "idoso",
      visit_date: "2026-12-31",
      follow_up_date: "",
      status: "planned",
      notes: "Levar lição da Escola Sabatina",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.follow_up_date).toBeNull();
    }
  });

  it("valida estudos bíblicos e calcula progresso corretamente", () => {
    expect(
      bibleStudyInput.safeParse({
        student_name: "Marcos",
        series_name: "Ouvindo a Voz de Deus",
        completed_lessons: 5,
        total_lessons: 20,
        status: "active",
      }).success,
    ).toBe(true);

    expect(computeStudyProgress(5, 20)).toBe(25);
    expect(computeStudyProgress(25, 20)).toBe(100);
    expect(computeStudyProgress(3, 0)).toBe(0);
  });

  it("valida ordem de cultos e pautas de comissão", () => {
    expect(
      servicePlanInput.safeParse({
        title: "Culto Divino",
        service_type: "sabado",
        service_date: "2027-01-02",
        preacher: "Pr. Lucas",
        order_items: DEFAULT_SERVICE_ORDERS.sabado,
      }).success,
    ).toBe(true);

    expect(
      boardNoteInput.safeParse({
        title: "Comissão de Janeiro",
        meeting_type: "comissao",
        meeting_date: "2027-01-05",
        status: "open",
        agenda: "Calendário de Santa Ceia",
      }).success,
    ).toBe(true);
  });

  it("detecta retornos pendentes, formata datas e sanitiza buscas", () => {
    expect(isFollowUpDue("2026-12-30", "2026-12-31")).toBe(true);
    expect(isFollowUpDue("2027-01-05", "2026-12-31")).toBe(false);
    expect(isFollowUpDue(null, "2026-12-31")).toBe(false);

    expect(formatDateBr("2026-12-31")).toContain("2026");
    expect(sanitizePostgrestQuery("Salmos, (23)%_")).toBe("Salmos 23 \\%\\_");
  });
});
