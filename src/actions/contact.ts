"use server";
import { Resend } from 'resend';
import { z } from "zod";
import { db } from "@/db";
import { contacts } from "@/db/schema/contacts";
import { getDictionary } from "@/lib/i18n/dictionaries";

type TurnstileVerifyResult = {
  success: boolean
  'error-codes'?: string[]
  hostname?: string
  action?: string
  challenge_ts?: string
}

const resend = new Resend(process.env.RESEND_API_KEY!)
const TURNSTILE_SECRET_KEY = process.env.TURNSTILE_SECRET_KEY;
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"

const contactSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(50, "Limited to 50 characters"),
  email: z.email("Invalid email address"),
  // Motivo do contacto. O nome vem da coluna `service` da base de dados.
  service: z.enum(["job-opportunity", "project", "other"], { message: "Please select a reason" }),
  message: z.string().min(10, "Message must be at least 10 characters"),
  locale: z.enum(["pt", "en"]).default("en"),
  turnstileToken: z.string().min(1),
});

async function verifyTurnstile(token: string): Promise<TurnstileVerifyResult> {
  try {
    const body = new URLSearchParams({
      secret: TURNSTILE_SECRET_KEY!,
      response: token,
    })

    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    })

    if (!res.ok) {
      return { success: false, 'error-codes': ['http-error'] }
    }

    return (await res.json()) as TurnstileVerifyResult
  } catch {
    return { success: false, 'error-codes': ['internal-error'] }
  }
}

export type ContactFormData = z.infer<typeof contactSchema>;

export type ContactFormState = {
  success?: boolean;
  errors?: z.ZodFormattedError<ContactFormData>;
  serverError?: string;
};

export async function submitContact(
  prev: ContactFormState,
  formData: FormData
): Promise<ContactFormState> {
  const result = contactSchema.safeParse(Object.fromEntries(formData));
  

  if (!result.success) {
    return { errors: result.error.format() };
  }

  const turnstile = await verifyTurnstile(result.data.turnstileToken);
  if (!turnstile.success) {
    return { serverError: "Security verification failed. Please try again." };
  }

  try {
    await db.insert(contacts).values({
      name: result.data.name,
      email: result.data.email,
      service: result.data.service,
      message: result.data.message,
      locale: result.data.locale
    });

    const dict = await getDictionary(result.data.locale)
    const confirmationEmail = dict.contact.confirmationEmail

    const [notifResult, confirmResult] = await Promise.all([
      // Notification to us
      resend.emails.send({
        from: 'ricardorato.dev <noreply@ricardorato.dev>',
        to: ['projects@ricardorato.dev'],
        subject: `Novo Contacto: ${result.data.name}`,
        template: {
          id: 'ricardorato-income-message',
          variables: {
            name: result.data.name,
            email: result.data.email,
            service: result.data.service,
            message: result.data.message,
          },
        },
      }),
      // Confirmation to the sender
      resend.emails.send({
        from: 'ricardorato.dev <noreply@ricardorato.dev>',
        to: [result.data.email],
        subject: confirmationEmail.subject,
        template: {
          id: 'ricardorato-form-auto-response',
          variables: {
            salutation: confirmationEmail.salutation,
            name: result.data.name,
            intro: confirmationEmail.intro,
            message: confirmationEmail.message,
            sign_off: confirmationEmail.signOff,
            team_name: confirmationEmail.teamName,
            website_url: 'https://ricardorato.dev',
            privacy_url: `https://ricardorato.dev/${result.data.locale}/privacy`,
            privacy_label: confirmationEmail.privacyLabel,
          },
        },
      }),
    ])

    if (notifResult.error) console.error("Resend notification error:", notifResult.error)
    if (confirmResult.error) console.error("Resend confirmation error:", confirmResult.error)

    return { success: true }
  } catch (error) {
    console.error("Contact form error:", error);
    return { serverError: "Something went wrong. Please try again." };
  }
}