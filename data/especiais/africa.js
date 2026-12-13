/**
 * Curadoria "Especiais WallTravel": África.
 *
 * Config declarativa lida por data/especiais/render.js. Para criar uma nova
 * curadoria (Turquia, Europa), copie este arquivo, troque textos, imagens,
 * mapa e slugs, e registre em data/especiais/index.js.
 *
 * Imagens locais em public/images/especiais/africa/:
 *   vinicolas.webp: South African Tourism, Wikimedia Commons (CC BY 2.0)
 *   bo-kaap.webp: Barry haynes, Wikimedia Commons (CC BY-SA 4.0)
 *
 * Regras de copy: sem travessão, nunca "pacote" (use "planejamento"),
 * evitar "alguém" (prefira "equipe" ou "especialista"). Preços nunca são
 * escritos aqui: vêm sempre dos dados reais da vitrine.
 */

const SB = "https://eryfwytpcqmkcmegtlua.supabase.co/storage/v1/object/public/storefront/experiences";
const PEXELS = (id, w = 1600) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

/**
 * Planejamentos exibidos no fim da página, na ordem abaixo.
 * LISTA PROVISÓRIA: troque os slugs pelos definidos pelo Ronilson.
 * Slugs existentes na vitrine (categoria "africa") hoje:
 *   safari-cidade-do-cabo, africa-do-sul-cape-town, africa-do-sul-garden-route,
 *   cidade-do-cabo, africa-do-sul, africa-do-sul-e-zanzibar,
 *   doha-e-zanzibar, seychelles-e-dubai
 * Slugs que não existirem ou não estiverem publicados são ignorados.
 */
export const AFRICA_OFFER_SLUGS = [
  "safari-cidade-do-cabo",
  "africa-do-sul-cape-town",
  "africa-do-sul-garden-route",
  "cidade-do-cabo",
];

/** Contorno simplificado da África do Sul [lon, lat] e o enclave do Lesotho. */
const SOUTH_AFRICA_OUTLINE = [
  [[31.52,-29.26],[31.33,-29.4],[30.9,-29.91],[30.62,-30.42],[30.06,-31.14],[28.93,-32.17],[28.22,-32.77],[27.46,-33.23],[26.42,-33.61],[25.91,-33.67],[25.78,-33.94],[25.17,-33.8],[24.68,-33.99],[23.59,-33.79],[22.99,-33.92],[22.57,-33.86],[21.54,-34.26],[20.69,-34.42],[20.07,-34.8],[19.62,-34.82],[19.19,-34.46],[18.86,-34.44],[18.42,-34.0],[18.38,-34.14],[18.24,-33.87],[18.25,-33.28],[17.93,-32.61],[18.25,-32.43],[18.22,-31.66],[17.57,-30.73],[17.06,-29.88],[16.34,-28.58],[16.82,-28.08],[17.22,-28.36],[17.39,-28.78],[17.84,-28.86],[18.46,-29.05],[19.0,-28.97],[19.89,-28.46],[19.9,-24.77],[20.17,-24.92],[20.76,-25.87],[20.67,-26.48],[20.89,-26.83],[21.61,-26.73],[22.11,-26.28],[22.58,-25.98],[22.82,-25.5],[23.31,-25.27],[23.73,-25.39],[24.21,-25.67],[25.03,-25.72],[25.66,-25.49],[25.77,-25.17],[25.94,-24.7],[26.49,-24.62],[26.79,-24.24],[27.12,-23.57],[28.02,-22.83],[29.43,-22.09],[29.84,-22.1],[30.32,-22.27],[30.66,-22.15],[31.19,-22.25],[31.67,-23.66],[31.93,-24.37],[31.75,-25.48],[31.84,-25.84],[31.33,-25.66],[31.04,-25.73],[30.95,-26.02],[30.68,-26.4],[30.69,-26.74],[31.28,-27.29],[31.87,-27.18],[32.07,-26.73],[32.83,-26.74],[32.58,-27.47],[32.46,-28.3],[32.2,-28.75]],
  [[28.98,-28.96],[28.54,-28.65],[28.07,-28.85],[27.53,-29.24],[27.0,-29.88],[27.75,-30.65],[28.11,-30.55],[28.29,-30.23],[28.85,-30.07],[29.02,-29.74],[29.33,-29.26]],
];

const WA_MESSAGE =
  "Olá! Vim pela página Especiais WallTravel: África e quero planejar minha viagem para a África do Sul com a equipe.";

/**
 * Controle de publicação. Enquanto for false, a página fica fora do índice:
 * noindex (meta e header, inclusive no pré-render do Edge) e fora do sitemap.
 * Para publicar: PUBLICADO = true e, se quiser, restaurar o redirect
 * /especiais -> /especiais/africa no vercel.json.
 */
export const PUBLICADO = false;

export const AFRICA_ESPECIAL = {
  slug: "africa",
  publicado: PUBLICADO,
  path: "/especiais/africa",
  entity: "Especiais WallTravel: África",
  whatsappMessage: WA_MESSAGE,
  seo: {
    title: "Viagem para a África do Sul: safári no Kruger e Cidade do Cabo | WallTravel",
    description:
      "Planejamentos para a África do Sul com safári no Kruger em lodge sofisticado, tudo incluído, e Cidade do Cabo com vinícolas. Voos saindo de Rio ou São Paulo.",
    ogImage: "/images/vitrine/africa-do-sul.jpg",
    keywords: [
      "viagem para a África do Sul",
      "safári na África do Sul",
      "safári no Kruger",
      "Cidade do Cabo",
      "vinícolas Stellenbosch",
      "lodge all inclusive Kruger",
    ],
  },
  breadcrumb: [
    { name: "Início", path: "/" },
    { name: "Especiais WallTravel", path: null },
    { name: "África", path: "/especiais/africa" },
  ],
  sections: [
    {
      type: "hero",
      id: "topo",
      kicker: "Especiais WallTravel",
      title: "África do Sul: safári no Kruger e Cidade do Cabo",
      lede:
        "Lodge sofisticado no Kruger, tudo incluído e 6 safáris em 3 noites. Depois, 3 noites na Cidade do Cabo, entre vinícolas, praias e paisagens.",
      primaryCta: { label: "Falar com um especialista", placement: "hero" },
      secondaryCta: { label: "Ver planejamentos", href: "#planejamentos" },
      chips: [
        "Voos saindo de Rio ou São Paulo",
        "Tudo incluído no lodge",
        "Assessoria antes e durante",
      ],
      slides: [
        {
          src: "/images/vitrine/africa-do-sul.jpg",
          webp: "/images/vitrine/africa-do-sul.webp",
          alt: "Safári ao pôr do sol na savana africana",
          width: 1600,
          height: 1600,
        },
        { src: PEXELS(25950662), alt: "Leões descansando nas rochas durante o safári" },
        { src: `${SB}/safari-cidade-do-cabo/g1.webp`, alt: "Elefantes ao entardecer na savana" },
        { src: PEXELS(15444869), alt: "Estrada cênica entre montanhas na África do Sul" },
        { src: `${SB}/africa-do-sul-cape-town/g4.webp`, alt: "Table Mountain e o mar da Cidade do Cabo" },
        { src: PEXELS(26729463), alt: "Girafa na água durante o safári" },
      ],
    },
    {
      type: "stats",
      id: "visao-geral",
      kicker: "Curadoria WallTravel",
      title: "A África do Sul em uma só viagem",
      body:
        "Selecionamos os planejamentos que unem as duas faces do país: a savana do Kruger, com lodge sofisticado e safáris guiados, e a Cidade do Cabo, com montanha, oceano e vinícolas. Você viaja com a equipe da WallTravel ao lado em cada etapa.",
      items: [
        { value: "6 safáris", label: "em 3 noites no Kruger" },
        { value: "3 noites", label: "na Cidade do Cabo" },
        { value: "Rio ou São Paulo", label: "saída dos voos" },
        { value: "Assessoria", label: "antes e durante a viagem" },
      ],
    },
    {
      type: "regions",
      id: "regioes",
      nav: "Regiões",
      kicker: "Mapa da viagem",
      title: "Regiões da África do Sul: Kruger, Cidade do Cabo e vinícolas",
      body:
        "Toque em uma região para ver o que torna cada parada especial. Os planejamentos combinam essas paradas em ritmos diferentes.",
      mapNote: "Mapa ilustrativo, sem escala.",
      map: {
        outline: SOUTH_AFRICA_OUTLINE,
        hubs: [{ label: "Joanesburgo", lon: 28.05, lat: -26.2 }],
      },
      regions: [
        {
          id: "kruger",
          label: "Kruger",
          title: "Greater Kruger: lodge sofisticado e tudo incluído",
          text:
            "Três noites em um lodge sofisticado, com tudo incluído e seis safáris guiados em veículo aberto. A região reúne uma fauna rica, com chance de ver os cinco grandes animais da savana.",
          bullets: [
            "6 safáris em 3 noites",
            "Guia local e veículo aberto",
            "Chance de ver leões, elefantes, leopardos e girafas",
          ],
          image: { src: `${SB}/africa-do-sul-cape-town/g1.webp`, alt: "Veículo de safári na savana do Kruger" },
          lon: 30.95,
          lat: -24.35,
          keyword: "safári no Kruger",
        },
        {
          id: "cidade-do-cabo",
          label: "Cidade do Cabo",
          title: "Cidade do Cabo: Table Mountain, praias e paisagens",
          text:
            "Três noites entre montanha e oceano. Tempo para subir a Table Mountain, caminhar pelo V&A Waterfront, conhecer as casas coloridas de Bo-Kaap e visitar praias com pinguins.",
          bullets: [
            "Table Mountain e vistas da baía",
            "V&A Waterfront e Bo-Kaap",
            "Praias e estradas cênicas na costa",
          ],
          image: { src: `${SB}/safari-cidade-do-cabo/g3.webp`, alt: "Vista aérea da Cidade do Cabo e da Table Mountain" },
          lon: 18.42,
          labelSide: "bottom",
          lat: -33.92,
          keyword: "Cidade do Cabo",
        },
        {
          id: "vinicolas",
          label: "Vinícolas",
          title: "Vinícolas de Stellenbosch e Franschhoek",
          text:
            "Perto da Cidade do Cabo, os vales de vinho completam a viagem com degustações, almoços e paisagens de montanha entre os vinhedos.",
          bullets: [
            "Stellenbosch, Franschhoek e Paarl",
            "Degustações e harmonizações",
            "Passeio de um dia saindo da cidade",
          ],
          image: {
            src: "/images/especiais/africa/vinicolas.webp",
            alt: "Vinhedos e montanhas na região de vinhos do Cabo Ocidental",
          },
          lon: 19.6,
          labelSide: "top",
          lat: -33.15,
          keyword: "vinícolas na África do Sul",
        },
        {
          id: "garden-route",
          label: "Garden Route",
          title: "Garden Route: a estrada cênica da costa",
          text:
            "Nos planejamentos mais longos, a viagem segue de carro pela costa, com paradas em Hermanus, Plettenberg Bay e Tsitsikamma, entre falésias, baías e florestas.",
          bullets: [
            "Hermanus, Plettenberg Bay e Tsitsikamma",
            "Estradas panorâmicas à beira-mar",
            "Disponível nos planejamentos mais longos",
          ],
          image: { src: PEXELS(15444869), alt: "Estrada cênica da Garden Route entre montanhas" },
          lon: 23.37,
          labelSide: "right",
          lat: -34.05,
          keyword: "Garden Route",
        },
      ],
    },
    {
      type: "story",
      id: "safari-kruger",
      nav: "Safári",
      kicker: "Safári no Kruger",
      title: "Safári no Kruger: 6 saídas em 3 noites",
      body:
        "No Greater Kruger, a rotina gira em torno da savana. Dois safáris por dia, guiados por equipe local em veículo aberto, e um lodge sofisticado com tudo incluído para descansar entre uma saída e outra.",
      image: { src: PEXELS(25950662), alt: "Leões descansando nas rochas durante o safári" },
      tabsLabel: "Momentos do safári",
      tabs: [
        {
          id: "manha",
          label: "Manhã",
          heading: "Primeira saída do dia",
          text: "O dia começa cedo, em veículo aberto, com a luz suave da savana e um guia local atento a cada rastro.",
        },
        {
          id: "tarde",
          label: "Entardecer",
          heading: "Segunda saída do dia",
          text: "Nova saída ao fim da tarde, quando o céu muda de cor sobre a reserva e a fauna se movimenta.",
        },
        {
          id: "lodge",
          label: "No lodge",
          heading: "Entre um safári e outro",
          text: "Refeições e bebidas incluídas, descanso em ambiente sofisticado e a equipe cuidando de cada detalhe.",
        },
      ],
      species: ["Leão", "Elefante", "Leopardo", "Búfalo", "Rinoceronte", "Girafa"],
    },
    {
      type: "gallery",
      id: "cidade-do-cabo",
      nav: "Cidade do Cabo",
      kicker: "Cidade do Cabo",
      title: "Cidade do Cabo: Table Mountain, praias e paisagens",
      body:
        "Três noites para conhecer a cidade entre a montanha e o Atlântico, no seu ritmo, com sugestões da equipe para cada dia.",
      items: [
        { src: `${SB}/africa-do-sul-cape-town/g2.webp`, alt: "Table Mountain vista do alto", caption: "Table Mountain" },
        {
          src: "/images/especiais/africa/bo-kaap.webp",
          alt: "Casas coloridas do bairro Bo-Kaap na Cidade do Cabo",
          caption: "Bo-Kaap",
        },
        { src: `${SB}/safari-cidade-do-cabo/g4.webp`, alt: "Pinguins na praia entre rochas gigantes", caption: "Praias com pinguins" },
      ],
      bullets: [
        "Table Mountain e vistas panorâmicas",
        "V&A Waterfront, restaurantes e frutos do mar",
        "Bo-Kaap e o centro histórico",
        "Chapman's Peak e a costa do Atlântico",
      ],
    },
    {
      type: "journey",
      id: "roteiro",
      nav: "Roteiro",
      kicker: "Como funciona a viagem",
      title: "Roteiro pela África do Sul em etapas",
      body:
        "O ritmo base dos nossos planejamentos. Hotéis, datas e duração variam em cada opção, e a equipe ajusta tudo ao seu perfil.",
      steps: [
        {
          id: "voo",
          title: "Voo saindo do Rio ou de São Paulo",
          text: "Voos internacionais e internos organizados pela WallTravel, com saída do Rio de Janeiro ou de São Paulo.",
        },
        {
          id: "kruger",
          title: "Kruger: 3 noites e 6 safáris",
          text: "Lodge sofisticado com tudo incluído e dois safáris guiados por dia em veículo aberto.",
          region: "kruger",
        },
        {
          id: "cabo",
          title: "Cidade do Cabo: 3 noites",
          text: "Table Mountain, praias, paisagens e as vinícolas de Stellenbosch e Franschhoek.",
          region: "cidade-do-cabo",
        },
        {
          id: "suporte",
          title: "Assessoria antes e durante",
          text: "A equipe WallTravel prepara a viagem com você e acompanha cada etapa, inclusive durante o roteiro.",
        },
      ],
    },
    {
      type: "includes",
      id: "incluso",
      nav: "O que inclui",
      kicker: "O que entra no planejamento",
      title: "Já resolvido pela WallTravel",
      items: [
        "Voos saindo do Rio ou de São Paulo",
        "Lodge sofisticado no Kruger, tudo incluído",
        "6 safáris guiados em 3 noites",
        "3 noites na Cidade do Cabo",
        "Assessoria WallTravel antes e durante a viagem",
      ],
      stepsTitle: "Como falamos com você",
      steps: [
        "Você conta o que busca e a época desejada",
        "Um especialista monta e ajusta o planejamento",
        "Você viaja com a equipe ao seu lado",
      ],
    },
    {
      type: "offers",
      id: "planejamentos",
      nav: "Planejamentos",
      kicker: "Planejamentos selecionados",
      title: "Planejamentos para a África do Sul",
      body:
        "Opções reais da vitrine WallTravel, com os mesmos valores. A equipe confirma datas, origem e disponibilidade no atendimento.",
      slugs: AFRICA_OFFER_SLUGS,
      emptyText:
        "Estamos atualizando os planejamentos desta seleção. Fale com a equipe para receber as opções atuais.",
      footnote: "Valores a partir de, conforme a vitrine. Datas e disponibilidade confirmadas no atendimento.",
    },
    {
      type: "faq",
      id: "perguntas",
      nav: "Perguntas",
      kicker: "Perguntas frequentes",
      title: "Perguntas frequentes sobre a viagem para a África do Sul",
      items: [
        {
          q: "Quantos safáris estão incluídos?",
          a: "Nos planejamentos com lodge no Kruger, são 6 safáris guiados em 3 noites, com dois safáris por dia. Os detalhes de cada opção aparecem na vitrine e no atendimento.",
        },
        {
          q: "De onde saem os voos?",
          a: "Os planejamentos desta curadoria têm voos saindo do Rio de Janeiro ou de São Paulo. A equipe confirma a opção de cada planejamento.",
        },
        {
          q: "Como é a hospedagem no Kruger?",
          a: "Selecionamos lodges sofisticados, com tudo incluído, para você aproveitar os safáris sem se preocupar com refeições e bebidas.",
        },
        {
          q: "Dá para conhecer as vinícolas perto da Cidade do Cabo?",
          a: "Sim. As regiões de Stellenbosch e Franschhoek ficam perto da Cidade do Cabo e podem entrar no roteiro, com degustações e passeios.",
        },
        {
          q: "Quanto custa a viagem para a África do Sul?",
          a: "Os valores a partir de aparecem nos cartões de planejamento desta página, os mesmos da vitrine. O valor final depende da data, da origem e das escolhas de hospedagem, e a equipe confirma tudo no atendimento.",
        },
        {
          q: "A WallTravel acompanha durante a viagem?",
          a: "Sim. A assessoria WallTravel atua antes e durante a viagem, com um especialista disponível para ajudar em cada etapa.",
        },
      ],
    },
    {
      type: "close",
      id: "fale-com-a-equipe",
      kicker: "Especiais WallTravel",
      title: "Vamos planejar sua viagem para a África?",
      body:
        "Fale com a equipe no WhatsApp e conte o que você imagina: safári, Cidade do Cabo, vinícolas ou tudo isso junto.",
      cta: { label: "Falar no WhatsApp", placement: "close" },
    },
  ],
};
