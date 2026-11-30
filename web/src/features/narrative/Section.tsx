import type { ReactNode } from "react";

import styles from "./Narrative.module.css";

interface Props {
  id: string;
  kicker: string;
  heading: string;
  children: ReactNode;
}

/**
 * One section of the argument. Its text is always visible; only the charts
 * inside it draw in, once.
 */
export function Section({ id, kicker, heading, children }: Props) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-heading`}>
      <div className={styles.column}>
        <p className={styles.kicker}>{kicker}</p>
        <h2 id={`${id}-heading`} className={styles.heading}>
          {heading}
        </h2>
      </div>
      {children}
    </section>
  );
}

export function Prose({ children }: { children: ReactNode }) {
  return (
    <div className={`${styles.column} ${styles.prose}`}>{children}</div>
  );
}

export function Wide({ children }: { children: ReactNode }) {
  return <div className={styles.wide}>{children}</div>;
}

export function Beat({ figure, children }: { figure: string; children: ReactNode }) {
  return (
    <div className={`${styles.column} ${styles.beat}`}>
      <span className={styles.beatFigure}>{figure}</span>
      <p className={styles.beatBody}>{children}</p>
    </div>
  );
}
