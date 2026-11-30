import styles from "./ErrorView.module.css";

/** Shown inside the shell while the first page's code and data arrive. */
export function Loading() {
  return (
    <div className={styles.loading} role="status">
      <div className={styles.wrap}>
        <p className={styles.body}>Loading the advisory data…</p>
      </div>
    </div>
  );
}
