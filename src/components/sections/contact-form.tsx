"use client";

import { useState, useActionState } from "react";
import { submitContact } from "@/actions/contact";
import type { ContactFormState } from "@/actions/contact";
import { Send, CheckCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { TurnstileWidget } from "@/components/ui/turnstile-widget";
import type { Translations } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";

interface ContactFormProps {
  dict: Translations["contact"];
  lang: Locale;
}

const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

const initialState: ContactFormState = {};

export function ContactForm({ dict, lang }: ContactFormProps) {
  const [state, action, isPending] = useActionState(submitContact, initialState);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [reason, setReason] = useState<string>("");

  if (state.success) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center animate-in fade-in duration-300">
        <CheckCircle className="h-16 w-16 text-primary mb-4" />
        <p className="text-lg font-medium text-foreground">
          {dict.form.success}
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="locale" value={lang} />
      <input type="hidden" name="turnstileToken" value={turnstileToken ?? ""} />

      {/* Motivo — Select controlado com campo oculto. O nome "service" é o da coluna na base de dados. */}
      <input type="hidden" name="service" value={reason} />

      {/* Name */}
      <div className="space-y-2">
        <Label htmlFor="name" className="text-sm font-medium">
          {dict.form.name}
          <span className="text-destructive ml-1">*</span>
        </Label>
        <Input
          id="name"
          name="name"
          type="text"
          placeholder={dict.form.namePlaceholder}
          required
          disabled={isPending}
          className="bg-secondary/50 border-border focus:border-primary"
          aria-describedby={state.errors?.name ? "name-error" : undefined}
        />
        {state.errors?.name && (
          <p id="name-error" className="text-destructive text-xs">
            {state.errors.name._errors[0]}
          </p>
        )}
      </div>

      {/* Email */}
      <div className="space-y-2">
        <Label htmlFor="email" className="text-sm font-medium">
          {dict.form.email}
          <span className="text-destructive ml-1">*</span>
        </Label>
        <Input
          id="email"
          name="email"
          type="email"
          placeholder={dict.form.emailPlaceholder}
          required
          disabled={isPending}
          className="bg-secondary/50 border-border focus:border-primary"
          aria-describedby={state.errors?.email ? "email-error" : undefined}
        />
        {state.errors?.email && (
          <p id="email-error" className="text-destructive text-xs">
            {state.errors.email._errors[0]}
          </p>
        )}
      </div>

      {/* Motivo do contacto */}
      <div className="space-y-2">
        <Label htmlFor="reason" className="text-sm font-medium">
          {dict.form.reason}
          <span className="text-destructive ml-1">*</span>
        </Label>
        <Select onValueChange={setReason} disabled={isPending}>
          <SelectTrigger id="reason" className="bg-secondary/50 border-border">
            <SelectValue placeholder={dict.form.reasonPlaceholder} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="job-opportunity">{dict.form.reasons.jobOpportunity}</SelectItem>
            <SelectItem value="project">{dict.form.reasons.project}</SelectItem>
            <SelectItem value="other">{dict.form.reasons.other}</SelectItem>
          </SelectContent>
        </Select>
        {state.errors?.service && (
          <p className="text-destructive text-xs">
            {state.errors.service._errors[0]}
          </p>
        )}
      </div>

      {/* Message */}
      <div className="space-y-2">
        <Label htmlFor="message" className="text-sm font-medium">
          {dict.form.message}
          <span className="text-destructive ml-1">*</span>
        </Label>
        <Textarea
          id="message"
          name="message"
          placeholder={dict.form.messagePlaceholder}
          required
          rows={5}
          disabled={isPending}
          className="bg-secondary/50 border-border focus:border-primary resize-none"
          aria-describedby={state.errors?.message ? "message-error" : undefined}
        />
        {state.errors?.message && (
          <p id="message-error" className="text-destructive text-xs">
            {state.errors.message._errors[0]}
          </p>
        )}
      </div>

      {/* Turnstile */}
      <div className="flex justify-center">
        <TurnstileWidget
          siteKey={TURNSTILE_SITE_KEY}
          onVerify={setTurnstileToken}
          onExpire={() => setTurnstileToken(null)}
          onError={() => setTurnstileToken(null)}
          theme="dark"
        />
      </div>

      {/* Server error */}
      {state.serverError && (
        <div className="flex items-center gap-2 text-destructive text-sm animate-in fade-in duration-200">
          <AlertCircle className="h-4 w-4" />
          <span>{state.serverError}</span>
        </div>
      )}

      {/* Privacidade — noutro separador, para não perder o que já foi escrito. */}
      <p className="text-center text-sm text-muted-foreground">
        {dict.form.privacyNote}{" "}
        <a
          href={`/${lang}/privacy`}
          target="_blank"
          rel="noopener"
          className="underline underline-offset-4 hover:text-foreground transition-colors"
        >
          {dict.form.privacyLink}
        </a>
      </p>

      {/* Submit */}
      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={isPending || !turnstileToken || !reason}
      >
        {isPending ? (
          <>
            <Spinner className="mr-2" />
            {dict.form.sending}
          </>
        ) : (
          <>
            <Send className="mr-2 h-4 w-4" />
            {dict.form.send}
          </>
        )}
      </Button>
    </form>
  );
}