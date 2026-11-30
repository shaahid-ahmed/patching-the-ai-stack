import { useEffect } from "react";

const SITE = "Patching the AI stack";

/** Name the tab after the page, so history, bookmarks and a screen reader can
 *  tell the routes apart. With no argument, the site name alone. */
export function useDocumentTitle(page?: string) {
  useEffect(() => {
    document.title = page ? `${page} · ${SITE}` : SITE;
  }, [page]);
}
