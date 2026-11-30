import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";

import { packageNames } from "@/data/client";
import { canonicalPackage } from "@/lib/packageName";

import styles from "./PackageJump.module.css";

/**
 * The ending is a door, not a summary. A reader who maintains or depends on one
 * of these libraries should be able to leave the argument and go straight to
 * their own package.
 */
export function PackageJump() {
  const [query, setQuery] = useState("");

  const navigate = useNavigate();

  const needle = canonicalPackage(query);
  const matches = useMemo(() => {
    if (!needle) return packageNames;
    return packageNames.filter((name) => name.includes(needle));
  }, [needle]);

  // Enter opens the exact name, or the only match.
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const target = matches.includes(needle)
      ? needle
      : needle && matches.length === 1
        ? matches[0]
        : undefined;
    if (target) navigate(`/package/${target}`);
  };

  return (
    <form className={styles.wrap} onSubmit={onSubmit} role="search">
      <label className={styles.label} htmlFor="package-jump">
        Look up a library
      </label>
      <input
        id="package-jump"
        className={styles.input}
        type="search"
        autoComplete="off"
        enterKeyHint="go"
        spellCheck={false}
        placeholder="transformers, langchain, vllm…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {matches.length > 0 ? (
        <ul className={styles.list}>
          {matches.map((name) => (
            <li key={name}>
              <Link className={styles.chip} to={`/package/${name}`}>
                {name}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>
          No library here by that name. The study covers {packageNames.length}{" "}
          packages; a dependency of yours not on the list simply was not
          collected.
        </p>
      )}
    </form>
  );
}
