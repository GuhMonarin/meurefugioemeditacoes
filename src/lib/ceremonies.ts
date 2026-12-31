import type { DocumentKind } from "./documents";

export interface CeremonyChecklistItem {
  id: string;
  label: string;
  phase: "Preparação" | "Durante a cerimônia" | "Acompanhamento";
}

export interface CeremonyGuide {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  biblicalReferences: string[];
  recommendedTemplateId?: string;
  recommendedKind: DocumentKind;
  pastoralNotes: string;
  orderOfService: string[];
  checklist: CeremonyChecklistItem[];
}

export const CEREMONY_GUIDES: CeremonyGuide[] = [
  {
    id: "santa-ceia",
    title: "Santa Ceia (Lava-pés e Comunhão)",
    subtitle: "Cerimônia da Humildade e Ceia do Senhor com ordem, reverência e serviço.",
    category: "Ordenança",
    biblicalReferences: ["João 13:1–17", "1 Coríntios 11:23–29", "Mateus 26:26–30"],
    recommendedTemplateId: "santa-ceia",
    recommendedKind: "sermon",
    pastoralNotes:
      "Alinhe previamente com o pastor distrital, diáconos e diaconisas. Lembre à congregação que a Santa Ceia é aberta a todos os que amam a Cristo e desejam renovar sua comunhão.",
    orderOfService: [
      "1. Hino de abertura e breve mensagem bíblica sobre graça e humildade.",
      "2. Convite à Cerimônia da Humildade (Lava-pés), orientando salas separadas para homens, mulheres e casais.",
      "3. Retorno ao santuário em clima de louvor suave enquanto a congregação se reúne.",
      "4. Descoberta da mesa, leitura de 1 Coríntios 11:23–24, oração pelo pão sem fermento e distribuição.",
      "5. Todos participam juntos do pão em momento de silêncio e gratidão.",
      "6. Leitura de 1 Coríntios 11:25–26, oração pelo cálice (suco de uva não fermentado) e distribuição.",
      "7. Todos participam juntos do cálice, seguido de oferta para os necessitados (se costume local), hino final e bênção.",
    ],
    checklist: [
      {
        id: "sc-1",
        phase: "Preparação",
        label: "Confirmar com diaconisas o preparo do pão sem fermento e do suco de uva puro.",
      },
      {
        id: "sc-2",
        phase: "Preparação",
        label:
          "Conferir bacias, jarras com água morna/limpa, toalhas e cadeiras nas salas do lava-pés.",
      },
      {
        id: "sc-3",
        phase: "Preparação",
        label:
          "Organizar a escala de diáconos e anciãos que servirão os emblemas (e a mesa da plataforma).",
      },
      {
        id: "sc-4",
        phase: "Preparação",
        label:
          "Verificar se há membros acamados ou idosos que precisarão receber a Ceia em casa após o culto.",
      },
      {
        id: "sc-5",
        phase: "Durante a cerimônia",
        label:
          "Lavar as mãos antes de servir os emblemas à mesa e conduzir as orações com serenidade.",
      },
      {
        id: "sc-6",
        phase: "Durante a cerimônia",
        label:
          "Convidar os diáconos para a plataforma ao final para recolher e cobrir a mesa com reverência.",
      },
      {
        id: "sc-7",
        phase: "Acompanhamento",
        label:
          "Garantir o descarte respeitoso das sobras dos emblemas conforme a orientação dos diáconos.",
      },
    ],
  },
  {
    id: "uncao-enfermos",
    title: "Unção de Enfermos",
    subtitle: "Momento de fé, entrega e intercessão por quem enfrenta uma enfermidade grave.",
    category: "Cuidado Pastoral",
    biblicalReferences: ["Tiago 5:14–16", "Salmos 103:1–5", "Marcos 1:40–42", "2 Coríntios 12:9"],
    recommendedKind: "meditation",
    pastoralNotes:
      "Conduza preferencialmente em conjunto com o pastor ou outros anciãos, respeitando a energia física do enfermo. O ambiente deve ser calmo, breve, sem pressa e sem promessas que vão além da soberania amorosa de Deus.",
    orderOfService: [
      "1. Chegada tranquila e conversa breve e acolhedora com o enfermo e a família.",
      "2. Leitura curta das Escrituras (Tiago 5:14–16 e uma promessa de paz).",
      "3. Momento suave de entrega e perdão: convidar a pessoa a confiar sua vida nas mãos de Deus.",
      "4. Oração de unção: o oficiante aplica discretamente uma gota de óleo de oliva na testa enquanto intercede pela cura e pela paz.",
      "5. Demais anciãos ou familiares presentes podem unir-se em oração breve colocando a mão com delicadeza.",
      "6. Palavras finais de esperança e despedida sem prolongar o cansaço do paciente.",
    ],
    checklist: [
      {
        id: "ue-1",
        phase: "Preparação",
        label: "Alinhar horário com a família (e regras do hospital, se houver internação).",
      },
      {
        id: "ue-2",
        phase: "Preparação",
        label:
          "Levar pequeno frasco com óleo de oliva puro e a Bíblia marcada nos textos escolhidos.",
      },
      {
        id: "ue-3",
        phase: "Preparação",
        label:
          "Orar antes com os anciãos/pastor que participarão para ir com espírito humilde e unido.",
      },
      {
        id: "ue-4",
        phase: "Durante a cerimônia",
        label: "Manter a visita breve (cerca de 15–20 min), respeitando o repouso do enfermo.",
      },
      {
        id: "ue-5",
        phase: "Durante a cerimônia",
        label:
          "Orar tanto pela restauração física quanto pela paz espiritual e consolo da família.",
      },
      {
        id: "ue-6",
        phase: "Acompanhamento",
        label:
          "Enviar mensagem ou fazer nova visita na semana seguinte para saber como o irmão está.",
      },
    ],
  },
  {
    id: "dedicacao-criancas",
    title: "Dedicação de Crianças",
    subtitle: "Consagração da criança ao Senhor e compromisso dos pais e da igreja.",
    category: "Família",
    biblicalReferences: [
      "1 Samuel 1:27–28",
      "Marcos 10:13–16",
      "Deuteronômio 6:5–7",
      "Provérbios 22:6",
    ],
    recommendedKind: "meditation",
    pastoralNotes:
      "Na IASD, a dedicação não é batismo, mas um ato público de gratidão e consagração em que os pais e a igreja assumem o compromisso de conduzir a criança a conhecer Jesus.",
    orderOfService: [
      "1. Convidar os pais (e avós/irmãos, se desejarem) à frente enquanto a igreja canta um louvor suave.",
      "2. Breve leitura bíblica sobre o amor de Jesus pelas crianças (Marcos 10:13–16).",
      "3. Palavra curta de encorajamento aos pais sobre o exemplo no lar e à igreja sobre acolher a família.",
      "4. Pergunta de compromisso aos pais e à congregação.",
      "5. Oração de dedicação segurando a criança (se ela estiver confortável) ou impondo a mão com carinho.",
      "6. Entrega do certificado de dedicação e lembrança da igreja.",
    ],
    checklist: [
      {
        id: "dc-1",
        phase: "Preparação",
        label:
          "Confirmar com os pais o nome completo da criança, data de nascimento e grafia correta.",
      },
      {
        id: "dc-2",
        phase: "Preparação",
        label:
          "Solicitar à secretaria o certificado de dedicação preenchido e assinado previamente.",
      },
      {
        id: "dc-3",
        phase: "Preparação",
        label:
          "Alinhar com o ministério da criança/família uma lembrança simples e o louvor do momento.",
      },
      {
        id: "dc-4",
        phase: "Durante a cerimônia",
        label:
          "Respeitar o conforto da criança (não forçar colo se ela estranhar; orar junto aos pais).",
      },
      {
        id: "dc-5",
        phase: "Acompanhamento",
        label:
          "Aproximar os pais das classes infantis (Rol do Berço / Jardim) para integração da família.",
      },
    ],
  },
  {
    id: "apoio-batismo",
    title: "Cerimônia Batismal (Apoio do Ancião)",
    subtitle: "Organização prática e acolhimento caloroso aos novos membros na fé.",
    category: "Ordenança",
    biblicalReferences: ["Mateus 28:18–20", "Romanos 6:3–4", "Atos 2:38", "2 Coríntios 5:17"],
    recommendedKind: "sermon",
    pastoralNotes:
      "Mesmo quando o pastor conduz o batismo no tanque, o ancião tem papel essencial na logística, no voto da igreja, no acolhimento dos familiares visitantes e no discipulado pós-batismo.",
    orderOfService: [
      "1. Conferência prévia do tanque, som e roupas antes do início do culto.",
      "2. Apresentação dos candidatos e breve testemunho (ou história de conversão).",
      "3. Leitura ou confirmação do voto batismal diante da igreja.",
      "4. Voto oficial da congregação recebendo os novos membros em comunhão.",
      "5. Batismo por imersão acompanhado de louvor alegre da igreja.",
      "6. Entrega de certificado, Bíblia/lembrança e corredor de boas-vindas ao final.",
    ],
    checklist: [
      {
        id: "ab-1",
        phase: "Preparação",
        label:
          "Verificar com os diáconos a água do tanque (nível e temperatura) e o acesso seguro dos degraus.",
      },
      {
        id: "ab-2",
        phase: "Preparação",
        label: "Confirmar túnicas, toalhas secas e apoio de diáconos e diaconisas nos vestiários.",
      },
      {
        id: "ab-3",
        phase: "Preparação",
        label: "Conferir com a secretaria as fichas de membros e certificados de batismo prontos.",
      },
      {
        id: "ab-4",
        phase: "Durante a cerimônia",
        label: "Acolher familiares e amigos visitantes dos batizandos em lugares bem posicionados.",
      },
      {
        id: "ab-5",
        phase: "Acompanhamento",
        label:
          "Integrar cada novo membro em uma classe da Escola Sabatina e em um Pequeno Grupo na semana seguinte.",
      },
    ],
  },
  {
    id: "recepcao-sabado",
    title: "Recepção de Sábado (Pôr do Sol)",
    subtitle: "Encontro breve de gratidão e descanso para abrir as horas sagradas do sábado.",
    category: "Culto Semanal",
    biblicalReferences: ["Gênesis 2:1–3", "Êxodo 20:8–11", "Isaías 58:13–14", "Salmos 92:1–4"],
    recommendedTemplateId: "por-do-sol",
    recommendedKind: "meditation",
    pastoralNotes:
      "Mantenha o encontro leve, acolhedor e pontual em torno do horário do pôr do sol. Ideal para a igreja, pequenos grupos ou visitas em lares.",
    orderOfService: [
      "1. Dois ou três hinos tranquilos de louvor e gratidão pela semana.",
      "2. Breve momento de testemunhos curtos de agradecimento.",
      "3. Leitura bíblica e meditação objetiva (5 a 10 minutos).",
      "4. Oração de consagração recebendo o sábado no pôr do sol.",
    ],
    checklist: [
      {
        id: "rs-1",
        phase: "Preparação",
        label:
          "Conferir o horário exato do pôr do sol na sua cidade para iniciar com tranquilidade.",
      },
      {
        id: "rs-2",
        phase: "Preparação",
        label: "Selecionar hinos conhecidos e uma meditação curta focada em descanso e gratidão.",
      },
      {
        id: "rs-3",
        phase: "Durante a cerimônia",
        label: "Encerrar com oração acolhedora desejando um feliz sábado às famílias presentes.",
      },
    ],
  },
  {
    id: "cerimonia-funebre",
    title: "Culto de Consolo (Cerimônia Fúnebre)",
    subtitle: "Presença compassiva e mensagem bíblica de esperança na ressurreição em Cristo.",
    category: "Cuidado Pastoral",
    biblicalReferences: [
      "1 Tessalonicenses 4:13–18",
      "João 11:25–26",
      "Salmos 23:1–6",
      "Apocalipse 21:3–4",
    ],
    recommendedKind: "meditation",
    pastoralNotes:
      "Fale com ternura, simplicidade e brevidade (10–15 min). O objetivo não é pregar um sermão longo, mas abraçar a família com a esperança segura de que em Cristo a morte é apenas um sono até a volta de Jesus.",
    orderOfService: [
      "1. Acolhida serena à família e leitura de uma passagem de consolo (Salmos 23 ou João 14:1–3).",
      "2. Música suave ou hino de esperança (se a família desejar).",
      "3. Breve menção honrosa à vida e memória da pessoa, combinada previamente com os familiares.",
      "4. Mensagem curta e esperançosa centrada na ressurreição (1 Tessalonicenses 4:13–18).",
      "5. Oração de consolo pela família enlutada e palavras finais de apoio.",
    ],
    checklist: [
      {
        id: "cf-1",
        phase: "Preparação",
        label:
          "Conversar brevemente com a família para ouvir lembranças importantes e confirmar pronúncia de nomes.",
      },
      {
        id: "cf-2",
        phase: "Preparação",
        label:
          "Confirmar local, horário exato do sepultamento/velório e tempo disponível com a funerária.",
      },
      {
        id: "cf-3",
        phase: "Durante a cerimônia",
        label:
          "Manter a fala serena, empática e breve, evitando frases frias ou explicações teológicas complexas.",
      },
      {
        id: "cf-4",
        phase: "Acompanhamento",
        label:
          "Fazer uma visita ou ligação carinhosa à família 7 a 15 dias depois, quando o silêncio após o luto aumenta.",
      },
    ],
  },
];
