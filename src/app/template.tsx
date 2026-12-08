"use client";

import { motion, useReducedMotion } from "motion/react";

/**
 * Transição entre páginas: o template remonta a cada navegação, então cada página nova entra com
 * fade de 200 ms (e 4 px de subida). A saída (esmaecer a página atual enquanto a próxima carrega) fica
 * em globals.css via html[data-navigating], marcado pela barra de progresso. Com "reduzir movimento"
 * ligado no sistema, só aparece.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <div data-page>{children}</div>
    </motion.div>
  );
}
