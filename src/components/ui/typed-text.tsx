import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

interface TypedTextProps {
  text: string;
  className?: string;
}

/**
 * Revela uma linha como se fosse escrita. É só CSS (ver .typed-text em globals.css):
 * o texto está inteiro no HTML, por isso nada salta e os leitores de ecrã leem-no uma vez.
 */
export function TypedText({ text, className }: TypedTextProps) {
  return (
    <span
      className={cn("typed-text", className)}
      style={{ "--typed-steps": text.length } as CSSProperties}
    >
      {text}
    </span>
  );
}
