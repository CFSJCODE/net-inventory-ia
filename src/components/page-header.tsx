"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { metaFor } from "@/components/page-title";

/**
 * Cabeçalho de página: título grande (o primeiro ponto que o olho procura) e uma frase de resumo logo
 * abaixo, na ordem de leitura. O título vem do mesmo mapa do cabeçalho fixo, para não divergir.
 */
export function PageHeader({ title, children, actions }: { title?: string; children?: ReactNode; actions?: ReactNode }) {
  const pathname = usePathname();
  const heading = title ?? metaFor(pathname).title;
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex max-w-3xl flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance">{heading}</h1>
        {children && <p className="text-base leading-relaxed text-pretty text-muted-foreground">{children}</p>}
      </div>
      {actions}
    </header>
  );
}
