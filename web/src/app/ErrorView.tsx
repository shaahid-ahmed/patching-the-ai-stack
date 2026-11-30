import { isRouteErrorResponse, Link, useRouteError } from "react-router";

import { useDocumentTitle } from "./useDocumentTitle";
import styles from "./ErrorView.module.css";

export function ErrorView() {
  const error = useRouteError();
  const missing = isRouteErrorResponse(error) && error.status === 404;

  const { heading, body } = (() => {
    if (isRouteErrorResponse(error)) {
      if (error.status === 404) {
        return {
          heading: "No such page",
          body: "That address does not match anything here. The sixteen packages in the study are listed in the explorer.",
        };
      }
      return {
        heading: `Something failed to load (${error.status})`,
        body: "A data file could not be fetched. Reloading usually fixes it.",
      };
    }
    return {
      heading: "Something went wrong",
      body: "This page could not load. Check your connection, then try again.",
    };
  })();

  useDocumentTitle(heading);

  return (
    <div className={styles.wrap}>
      <h1 className={styles.heading}>{heading}</h1>
      <p className={styles.body}>{body}</p>
      <div className={styles.actions}>
        {missing ? null : (
          <button
            type="button"
            className={styles.retry}
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        )}
        <Link to="/explore">Explore all advisories</Link>
        <Link to="/">Back to the beginning</Link>
      </div>
    </div>
  );
}
