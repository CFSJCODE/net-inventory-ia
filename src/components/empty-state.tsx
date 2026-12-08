import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Mensagem de "nada aqui ainda" para listas e tabelas vazias; use `action` para oferecer o próximo passo. */
export function EmptyState({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-md border border-dashed p-6 text-sm text-muted-foreground",
        action ? "flex flex-col items-start gap-3" : "text-center",
        className,
      )}
    >
      {children}
      {action}
    </div>
  );
}
