"use client";

import { getAllProjects } from "@/lib/data/projects";
import { ProjectCard } from "@/components/sections/project-card";
import type { Locale } from "@/lib/i18n/config";
import type { Translations } from "@/lib/i18n/dictionaries";

interface ProjectsSectionProps {
  dict: Translations["projects"];
  lang: Locale;
}

export function ProjectsSection({ dict, lang }: ProjectsSectionProps) {
  const projects = getAllProjects();

  return (
    <section id="projects" className="py-20 md:py-32">
      <div className="container px-6 md:px-12 xl:px-16">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-start">
          {/* Left column - Title */}
          <div className="relative lg:sticky lg:top-32">
            <p className="text-primary font-mono text-sm mb-2">{dict.title}</p>
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4">
              {dict.heading}
            </h2>
            <div className="w-20 h-1 bg-primary rounded-full" />
          </div>

          {/* Right column - Projects */}
          <div className="space-y-6">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} dict={dict} lang={lang} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
