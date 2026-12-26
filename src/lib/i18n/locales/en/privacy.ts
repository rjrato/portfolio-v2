export const privacy = {
  eyebrow: "// Privacy",
  title: "Privacy Policy",
  updated: "Updated on 26 December 2026",
  back: "Back to portfolio",
  intro:
    "This is my personal website. I only collect the data you send me through the contact form, and I use it to reply to you. I don't sell it or use it for advertising.",
  sections: [
    {
      heading: "Who is responsible",
      paragraphs: ["Ricardo Rato, in Portugal. For any question about your data, write to projects@ricardorato.dev."],
      items: [],
    },
    {
      heading: "What I collect and why",
      paragraphs: [
        "When you send the form, I store your name, email, reason for contact, message, site language and the date you sent it. I use them to read your message, reply and follow up on the conversation.",
        "The legal basis is my legitimate interest in replying to people who contact me or, if we discuss work, the steps needed before a contract. The fields are required because I can't reply without them.",
      ],
      items: [],
    },
    {
      heading: "Who processes the data for me",
      paragraphs: ["I use these services to run the site:"],
      items: [
        "Supabase: stores the messages, on servers in Ireland.",
        "Resend: sends the email I receive and the confirmation you receive.",
        "Amazon Web Services: receives my email, on servers in the US.",
        "Cloudflare Turnstile: tells people from bots in the form and, to do so, analyses technical data such as your IP address.",
        "Vercel: hosts the site, processes technical data such as your IP address and gives me anonymous visit statistics.",
      ],
    },
    {
      heading: "Data outside the European Union",
      paragraphs: [
        "Some of these services belong to US companies and may process data outside the European Union. In those cases, the safeguards required by the GDPR apply, such as standard contractual clauses.",
      ],
      items: [],
    },
    {
      heading: "For how long",
      paragraphs: ["I keep messages for up to 12 months. After that I delete them, unless we are working together or the law requires me to keep them. You can ask me to delete them sooner."],
      items: [],
    },
    {
      heading: "Cookies",
      paragraphs: [
        "This site uses no advertising or tracking cookies, and the visit statistics don't use cookies. Cloudflare Turnstile may use cookies that are strictly necessary to protect the form.",
        "The 3D animation stores your sound and graphics quality choices in your browser. That information is not sent to me.",
      ],
      items: [],
    },
    {
      heading: "Your rights",
      paragraphs: [
        "You can ask to see, correct, delete or receive a copy of your data, restrict its use or object to it. Just email projects@ricardorato.dev and I will reply within one month.",
        "If you think I haven't handled your data properly, you can complain to the Portuguese data protection authority (CNPD), at cnpd.pt, or to the authority in your country.",
      ],
      items: [],
    },
  ] as { heading: string; paragraphs: string[]; items: string[] }[],
};
