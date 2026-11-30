/** Every URL in the application is visible here.
 *
 * Four routes, no nesting beyond the shell, no tabs. The narrative argues in a
 * fixed order; the explorer lets a reader wander; a package gets a real URL so
 * it can be sent to the person who maintains it; methods holds the caveats.
 */
import { createBrowserRouter, redirect } from "react-router";

import { Layout } from "@/app/Layout";
import { ErrorView } from "@/app/ErrorView";
import { Loading } from "@/app/Loading";
import { loadAdvisories, loadFigure, loadMethods, loadPackage } from "@/data/client";
import { canonicalPackage } from "@/lib/packageName";

export const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <ErrorView />,
    children: [
      {
        // Errors and the first load stay inside the shell, so a reader never
        // loses the navigation.
        errorElement: <ErrorView />,
        HydrateFallback: Loading,
        children: [
          {
            path: "/",
            lazy: async () => ({
              Component: (await import("@/features/narrative/Narrative")).Narrative,
            }),
            loader: async () => {
              const [q1, q2, q3, q4, q5] = await Promise.all([
                loadFigure("q1"),
                loadFigure("q2"),
                loadFigure("q3"),
                loadFigure("q4"),
                loadFigure("q5"),
              ]);
              return { q1, q2, q3, q4, q5 };
            },
          },
          {
            path: "/explore",
            lazy: async () => ({
              Component: (await import("@/features/explorer/Explorer")).Explorer,
            }),
            loader: () => loadAdvisories(),
          },
          {
            path: "/package/:name",
            lazy: async () => ({
              Component: (await import("@/features/package-detail/PackageDetail"))
                .PackageDetail,
            }),
            loader: ({ params }) => {
              const name = params.name as string;
              // "LiteLLM" and "llama_index" are the same packages on PyPI.
              const canonical = canonicalPackage(name);
              if (canonical !== name) return redirect(`/package/${canonical}`);
              return loadPackage(name);
            },
          },
          {
            path: "/methods",
            lazy: async () => ({
              Component: (await import("@/features/methods/MethodsPage")).MethodsPage,
            }),
            loader: () => loadMethods(),
          },
          {
            path: "*",
            loader: () => {
              throw new Response("No such page", { status: 404 });
            },
            element: null,
          },
        ],
      },
    ],
  },
]);
