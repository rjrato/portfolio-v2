"use client";

import { ExternalLink, Folder, ImageIcon } from "lucide-react";
import { GitHubIcon } from "@/components/ui/social-links";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Project } from "@/lib/data/projects";
import type { Locale } from "@/lib/i18n/config";
import type { Translations } from "@/lib/i18n/dictionaries";

interface ProjectCardProps {
  project: Project;
  dict: Translations["projects"];
  lang: Locale;
}

/** Os links para o próprio site ficam no mesmo separador, para o "voltar" funcionar. */
function linkTarget(url: string) {
  return url.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" };
}

export function ProjectCard({ project, dict, lang }: ProjectCardProps) {
  const title = dict.titles[project.id];
  const liveUrl =
    typeof project.liveUrl === "function" ? project.liveUrl(lang) : project.liveUrl;
  const image = typeof project.image === "function" ? project.image(lang) : project.image;
  const mainUrl = liveUrl ?? project.githubUrl;

  return (
    <Card className="group relative bg-card/50 border-border hover:border-primary/50 transition-all duration-300 flex flex-col">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between">
          <Folder className="h-10 w-10 text-primary" />
          {/* Por cima do link que cobre o cartão */}
          <div className="relative z-10 flex gap-3">
            {project.githubUrl && (
              <a
                href={project.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-primary transition-colors"
                aria-label={`${dict.viewCode}: ${title}`}
              >
                <GitHubIcon className="h-5 w-5" />
              </a>
            )}
            {liveUrl && (
              <a
                href={liveUrl}
                {...linkTarget(liveUrl)}
                className="text-muted-foreground hover:text-primary transition-colors"
                aria-label={`${dict.viewProject}: ${title}`}
              >
                <ExternalLink className="h-5 w-5" />
              </a>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="grow space-y-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="text-2xl font-semibold text-foreground group-hover:text-primary transition-colors">
              {mainUrl ? (
                <a
                  href={mainUrl}
                  {...linkTarget(mainUrl)}
                  className="outline-none after:absolute after:inset-0 after:z-1 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                >
                  {title}
                </a>
              ) : (
                title
              )}
            </h3>
            {project.label && <Badge variant="outline">{dict.labels[project.label]}</Badge>}
          </div>
          <p className="text-muted-foreground text-base leading-relaxed">
            {dict.descriptions[project.id]}
          </p>
        </div>

        {/* Image / animation zone */}
        <div className="w-full rounded-lg overflow-hidden border border-solid border-border bg-card flex items-center justify-center min-h-16">
          {image ? (
            image.endsWith(".mp4") || image.endsWith(".webm") ? (
              <video
                src={image}
                width={project.imageSize?.width}
                height={project.imageSize?.height}
                autoPlay
                loop
                muted
                playsInline
                className="w-full h-auto scale-[1.02]"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image}
                width={project.imageSize?.width}
                height={project.imageSize?.height}
                alt=""
                loading="lazy"
                className="w-full h-auto scale-[1.01]"
              />
            )
          ) : (
            <div className="w-full aspect-video flex flex-col items-center justify-center gap-2 text-muted-foreground/40">
              <ImageIcon className="h-10 w-10" />
              <span className="text-sm font-mono">preview</span>
            </div>
          )}
        </div>
      </CardContent>

      <CardFooter className="pt-4">
        <div className="flex flex-wrap gap-2">
          {project.stack.map((tech) => (
            <Badge
              key={tech}
              variant="secondary"
              className="text-xs font-mono bg-secondary/50 hover:bg-secondary"
            >
              {tech}
            </Badge>
          ))}
        </div>
      </CardFooter>
    </Card>
  );
}
