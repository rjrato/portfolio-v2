export const privacy = {
  eyebrow: "// Privacidade",
  title: "Política de Privacidade",
  updated: "Atualizada a 26 de dezembro de 2026",
  back: "Voltar ao portfolio",
  intro:
    "Este é o meu site pessoal. Só recolho os dados que me envias pelo formulário de contacto e uso-os para te responder. Não os vendo nem os uso para publicidade.",
  sections: [
    {
      heading: "Quem é o responsável",
      paragraphs: ["Ricardo Rato, em Portugal. Para qualquer questão sobre os teus dados, escreve para projects@ricardorato.dev."],
      items: [],
    },
    {
      heading: "Que dados recolho e para quê",
      paragraphs: [
        "Quando envias o formulário, guardo o nome, o email, o motivo do contacto, a mensagem, a língua do site e a data de envio. Uso-os para ler a tua mensagem, responder-te e dar seguimento à conversa.",
        "O fundamento legal é o meu interesse legítimo em responder a quem me contacta ou, se falarmos de um trabalho, os passos necessários antes de um contrato. Os campos são obrigatórios porque sem eles não consigo responder.",
      ],
      items: [],
    },
    {
      heading: "Quem trata os dados por mim",
      paragraphs: ["Uso estes serviços para o site funcionar:"],
      items: [
        "Supabase: guarda as mensagens, em servidores na Irlanda.",
        "Resend: envia o email que recebo e a confirmação que recebes.",
        "Amazon Web Services: recebe o meu email, em servidores nos EUA.",
        "Cloudflare Turnstile: distingue pessoas de robôs no formulário e, para isso, analisa dados técnicos como o endereço IP.",
        "Vercel: aloja o site, trata dados técnicos como o endereço IP e dá-me estatísticas de visitas anónimas.",
      ],
    },
    {
      heading: "Dados fora da União Europeia",
      paragraphs: [
        "Alguns destes serviços são de empresas dos EUA e podem tratar dados fora da União Europeia. Nesses casos, aplicam-se as garantias previstas no RGPD, como as cláusulas contratuais-tipo.",
      ],
      items: [],
    },
    {
      heading: "Durante quanto tempo",
      paragraphs: ["Guardo as mensagens até 12 meses. Depois apago-as, a não ser que estejamos a trabalhar juntos ou que a lei me obrigue a guardá-las. Podes pedir que as apague antes."],
      items: [],
    },
    {
      heading: "Cookies",
      paragraphs: [
        "Este site não usa cookies de publicidade nem de seguimento, e as estatísticas de visitas não usam cookies. O Cloudflare Turnstile pode usar cookies estritamente necessários à segurança do formulário.",
        "A animação 3D guarda no teu browser as escolhas de som e de qualidade gráfica. Essa informação não me é enviada.",
      ],
      items: [],
    },
    {
      heading: "Os teus direitos",
      paragraphs: [
        "Podes pedir para ver, corrigir, apagar ou receber uma cópia dos teus dados, limitar o seu uso ou opor-te a ele. Basta um email para projects@ricardorato.dev, e respondo no prazo de um mês.",
        "Se achares que não tratei bem os teus dados, podes apresentar queixa à Comissão Nacional de Proteção de Dados, em cnpd.pt.",
      ],
      items: [],
    },
  ] as { heading: string; paragraphs: string[]; items: string[] }[],
};
