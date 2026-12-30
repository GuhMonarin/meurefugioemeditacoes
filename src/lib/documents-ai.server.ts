import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import type { AssistanceInput } from "./documents";
import { buildAssistancePrompt } from "./documents";

export async function createSuggestion(input: AssistanceInput) {
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      input: buildAssistancePrompt(input),
      reasoning: { effort: "low" },
      max_output_tokens: 2200,
    });

    let text = "";
    let completed = false;
    let refused = false;

    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
      if (event.type === "response.refusal.delta") refused = true;
      if (event.type === "response.completed") completed = event.response.status === "completed";
    }

    if (refused) {
      return {
        text: "",
        error: "A IA não pôde atender a esse pedido. Seu texto foi preservado.",
      };
    }

    if (!completed || !text.trim()) {
      return {
        text: "",
        error: "A sugestão não foi concluída. Seu texto foi preservado.",
      };
    }

    return { text: text.trim(), error: "" };
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("Assistance gateway error", { code: error.code, ids: error.ids });
    } else {
      console.error("Assistance failed", error);
    }
    return {
      text: "",
      error:
        "Não foi possível concluir a ajuda de IA. Seu texto foi preservado; tente novamente mais tarde.",
    };
  }
}
