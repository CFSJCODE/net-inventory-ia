"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { SidebarMenuButton } from "@/components/ui/sidebar";

/** Alterna claro/escuro. Só lê `resolvedTheme` após montar: no servidor ele é sempre undefined, e
 * renderizar com o valor errado antes da hidratação faria o ícone trocar sozinho na tela. */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <SidebarMenuButton
      type="button"
      tooltip={isDark ? "Tema claro" : "Tema escuro"}
      className="text-muted-foreground"
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? <Sun size={16} className="shrink-0" /> : <Moon size={16} className="shrink-0" />}
      <span>{isDark ? "Tema claro" : "Tema escuro"}</span>
    </SidebarMenuButton>
  );
}
