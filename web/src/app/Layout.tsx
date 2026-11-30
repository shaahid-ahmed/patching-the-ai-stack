import { useEffect, useRef } from "react";
import {
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
  useNavigation,
} from "react-router";

import styles from "./Layout.module.css";

const NAV = [
  { to: "/", label: "The argument", end: true },
  { to: "/explore", label: "Explore" },
  { to: "/methods", label: "Methods" },
];

export function Layout() {
  const { pathname, hash } = useLocation();
  const navigation = useNavigation();
  const main = useRef<HTMLElement>(null);
  const previous = useRef(pathname);

  // A change of filters on the explorer is not a change of page.
  const loading =
    navigation.state === "loading" && navigation.location.pathname !== pathname;

  // After moving to another page, put focus at its start (or at the linked
  // section), as a full page load would. Not on the first load.
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    const node = target ?? main.current;
    if (!node) return;
    if (!node.hasAttribute("tabindex")) node.setAttribute("tabindex", "-1");
    node.focus({ preventScroll: true });
  }, [pathname, hash]);

  return (
    <div className={styles.shell}>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>

      <header className={styles.header}>
        <NavLink to="/" className={styles.wordmark}>
          Patching the AI stack
        </NavLink>
        <nav className={styles.nav} aria-label="Sections">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={styles.link}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className={styles.progress} role="status">
          {loading ? (
            <span className={styles.bar}>
              <span className={styles.srOnly}>Loading page</span>
            </span>
          ) : null}
        </div>
      </header>

      <main id="main" ref={main} tabIndex={-1} className={styles.main}>
        <Outlet />
      </main>

      <footer className={styles.footer}>
        <span>
          Data from the GitHub Global Security Advisories API and the PyPI JSON
          API.
        </span>
        <span>
          Final data project · Dealing with Data · NYU
        </span>
      </footer>

      {/* The first entry of every full load shares one key by default, which
          carried one page's scroll position over to another. */}
      <ScrollRestoration
        getKey={(location) =>
          location.key === "default"
            ? `${location.pathname}${location.search}`
            : location.key
        }
      />
    </div>
  );
}
