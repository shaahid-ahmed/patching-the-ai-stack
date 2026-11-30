/** A small Markdown reader for advisory descriptions.
 *
 * GitHub advisory text is Markdown: headings, lists, fenced code, a few tables
 * and links. This turns it into a tree the page renders as ordinary elements,
 * so nothing from the data is ever injected as HTML.
 *
 * The rule it follows when unsure is to leave the characters as they are.
 * These descriptions quote exploit payloads, and silently dropping a `<script>`
 * or an underscore would change what the advisory says.
 */

export type Inline =
  | { t: "text"; v: string }
  | { t: "code"; v: string }
  | { t: "strong"; c: Inline[] }
  | { t: "em"; c: Inline[] }
  | { t: "link"; href: string; c: Inline[] };

export type Block =
  | { t: "heading"; level: number; c: Inline[] }
  | { t: "p"; c: Inline[] }
  | { t: "code"; v: string }
  | { t: "list"; ordered: boolean; start: number; items: Block[][] }
  | { t: "quote"; c: Block[] }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] }
  | { t: "hr" };

type Refs = Map<string, string>;

const FENCE = /^(\s*)(`{3,}(?=[^`]*$)|~{3,})(.*)$/;
const ATX = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const QUOTE = /^ {0,3}>[ \t]?/;
const ITEM = /^( *)([-*+]|\d{1,9}[.)])([ \t]+|$)(.*)$/;
const TABLE_RULE = /^ *\|? *:?-+:? *(\| *:?-+:? *)*\|? *$/;
const SETEXT = /^ {0,3}(=+|-+)[ \t]*$/;
const REF_DEF = /^ {0,3}\[([^\]]+)\]:[ \t]+<?(https?:\/\/[^\s>]+)>?(?:[ \t]+["'(].*["')])?[ \t]*$/;

const blank = (line: string) => line.trim() === "";
const indentOf = (line: string) => line.length - line.trimStart().length;

/** Only web and mail links become links. Anything else stays text. */
const safeHref = (href: string) => /^(https?:\/\/|mailto:)/i.test(href);

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");

  // Reference definitions are collected first, skipping anything inside a fence.
  const refs: Refs = new Map();
  const kept: string[] = [];
  let fence: string | null = null;
  for (const line of lines) {
    const mark = FENCE.exec(line)?.[2];
    if (fence) {
      if (line.trim().startsWith(fence) && /^[`~]+$/.test(line.trim())) fence = null;
    } else if (mark) {
      fence = mark;
    } else {
      const def = REF_DEF.exec(line);
      if (def) {
        refs.set(def[1]!.toLowerCase(), def[2]!);
        continue;
      }
    }
    kept.push(line);
  }

  return parseBlocks(kept, refs);
}

const startsTable = (lines: string[], i: number) => {
  const next = lines[i + 1];
  return (
    lines[i]!.includes("|") &&
    next !== undefined &&
    next.includes("-") &&
    next.includes("|") &&
    TABLE_RULE.test(next)
  );
};

/** Does this line end the paragraph before it? */
function interrupts(lines: string[], i: number): boolean {
  const line = lines[i]!;
  if (FENCE.test(line) || ATX.test(line) || QUOTE.test(line) || RULE.test(line)) {
    return true;
  }
  const item = ITEM.exec(line);
  if (item && item[4] && (!/\d/.test(item[2]!) || parseInt(item[2]!, 10) === 1)) {
    return true;
  }
  return startsTable(lines, i);
}

function splitRow(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let inCode = false;
  const text = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]!;
    if (char === "\\" && text[i + 1] === "|") {
      cell += "|";
      i += 1;
    } else if (char === "|" && !inCode) {
      cells.push(cell.trim());
      cell = "";
    } else {
      if (char === "`") inCode = !inCode;
      cell += char;
    }
  }
  cells.push(cell.trim());
  return cells;
}

function parseBlocks(lines: string[], refs: Refs): Block[] {
  const blocks: Block[] = [];
  const inline = (text: string) => parseInline(text, refs);
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    if (blank(line)) {
      i += 1;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const [, pad = "", mark = "", info = ""] = fence;
      const body: string[] = [];
      // Text on the opening line that is not a language tag is content.
      if (info.trim() && !/^\s*[\w+#.-]*(\s*\{.*\})?\s*$/.test(info)) body.push(info.trim());
      const close = new RegExp(`^\\s*${mark[0]}{${mark.length},}\\s*$`);
      i += 1;
      while (i < lines.length && !close.test(lines[i]!)) {
        const raw = lines[i]!;
        body.push(raw.slice(Math.min(pad.length, indentOf(raw))));
        i += 1;
      }
      i += 1;
      blocks.push({ t: "code", v: body.join("\n") });
      continue;
    }

    const heading = ATX.exec(line);
    if (heading) {
      const text = (heading[2] ?? "").replace(/[ \t]+#+$/, "");
      if (text) blocks.push({ t: "heading", level: heading[1]!.length, c: inline(text) });
      i += 1;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ t: "hr" });
      i += 1;
      continue;
    }

    if (QUOTE.test(line)) {
      const body: string[] = [];
      while (i < lines.length && !blank(lines[i]!)) {
        if (!QUOTE.test(lines[i]!) && interrupts(lines, i)) break;
        body.push(lines[i]!.replace(QUOTE, ""));
        i += 1;
      }
      blocks.push({ t: "quote", c: parseBlocks(body, refs) });
      continue;
    }

    const first = ITEM.exec(line);
    if (first) {
      const ordered = /\d/.test(first[2]!);
      const base = first[1]!.length;
      const items: Block[][] = [];
      while (i < lines.length) {
        const item = ITEM.exec(lines[i]!);
        if (!item || item[1]!.length !== base || /\d/.test(item[2]!) !== ordered) break;
        const offset = base + item[2]!.length + 1;
        const body = [item[4] ?? ""];
        i += 1;
        while (i < lines.length) {
          const next = lines[i]!;
          if (blank(next)) {
            // A blank line stays in the item only if indented text follows.
            let j = i + 1;
            while (j < lines.length && blank(lines[j]!)) j += 1;
            if (j >= lines.length || indentOf(lines[j]!) <= base) break;
            body.push("");
            i += 1;
            continue;
          }
          if (indentOf(next) <= base && (ITEM.test(next) || interrupts(lines, i))) break;
          // After a blank line, unindented text belongs to what follows the list.
          if (indentOf(next) <= base && body[body.length - 1] === "") break;
          body.push(next.slice(Math.min(offset, indentOf(next))));
          i += 1;
        }
        items.push(parseBlocks(body, refs));
        // Blank lines between sibling items do not end the list.
        let j = i;
        while (j < lines.length && blank(lines[j]!)) j += 1;
        const sibling = j < lines.length ? ITEM.exec(lines[j]!) : null;
        if (sibling && sibling[1]!.length === base) i = j;
      }
      blocks.push({
        t: "list",
        ordered,
        start: ordered ? parseInt(first[2]!, 10) : 1,
        items,
      });
      continue;
    }

    if (startsTable(lines, i)) {
      const head = splitRow(line).map(inline);
      const rows: Inline[][][] = [];
      i += 2;
      while (i < lines.length && !blank(lines[i]!) && lines[i]!.includes("|")) {
        rows.push(splitRow(lines[i]!).map(inline));
        i += 1;
      }
      blocks.push({ t: "table", head, rows });
      continue;
    }

    if (indentOf(line) >= 4) {
      const body: string[] = [];
      while (i < lines.length && (blank(lines[i]!) || indentOf(lines[i]!) >= 4)) {
        body.push(lines[i]!.slice(4));
        i += 1;
      }
      blocks.push({ t: "code", v: body.join("\n").replace(/\n+$/, "") });
      continue;
    }

    const text = [line.trim()];
    i += 1;
    let level = 0;
    while (i < lines.length && !blank(lines[i]!)) {
      const setext = SETEXT.exec(lines[i]!);
      if (setext) {
        level = setext[1]![0] === "=" ? 1 : 2;
        i += 1;
        break;
      }
      if (interrupts(lines, i)) break;
      text.push(lines[i]!.trim());
      i += 1;
    }
    const content = inline(text.join("\n"));
    if (level) blocks.push({ t: "heading", level, c: content });
    else if (content.length) blocks.push({ t: "p", c: content });
  }

  return blocks;
}

/** Index of the bracket that closes the one at `open`, or -1. */
function closing(text: string, open: number, left: string, right: string): number {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === "\\") i += 1;
    else if (text[i] === left) depth += 1;
    else if (text[i] === right) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

const WORD = /[\p{L}\p{N}]/u;

function parseInline(text: string, refs: Refs): Inline[] {
  const out: Inline[] = [];
  let buffer = "";
  const flush = () => {
    if (buffer) out.push({ t: "text", v: buffer });
    buffer = "";
  };
  const push = (node: Inline) => {
    flush();
    out.push(node);
  };

  let i = 0;
  while (i < text.length) {
    const char = text[i]!;
    const rest = text.slice(i);

    if (char === "\\" && /[\\`*_{}[\]()<>#+\-.!|~]/.test(text[i + 1] ?? "")) {
      buffer += text[i + 1];
      i += 2;
      continue;
    }

    if (char === "`") {
      const ticks = /^`+/.exec(rest)![0];
      const end = new RegExp(`(?<!\`)${ticks}(?!\`)`).exec(text.slice(i + ticks.length));
      if (end) {
        let code = text.slice(i + ticks.length, i + ticks.length + end.index).replace(/\n/g, " ");
        if (code.startsWith(" ") && code.endsWith(" ") && code.trim()) code = code.slice(1, -1);
        push({ t: "code", v: code });
        i += ticks.length * 2 + end.index;
      } else {
        buffer += ticks;
        i += ticks.length;
      }
      continue;
    }

    // Images become links to the picture, so opening a record never loads a
    // third-party file on its own.
    const image = char === "!" && text[i + 1] === "[";
    if (char === "[" || image) {
      const open = image ? i + 1 : i;
      const close = closing(text, open, "[", "]");
      if (close > open) {
        const label = text.slice(open + 1, close);
        let href: string | undefined;
        let end = close;
        if (text[close + 1] === "(") {
          const paren = closing(text, close + 1, "(", ")");
          if (paren > 0) {
            href = text
              .slice(close + 2, paren)
              .trim()
              .replace(/\s+["'].*["']$/s, "")
              .replace(/^<|>$/g, "");
            end = paren;
          }
        } else if (text[close + 1] === "[") {
          const second = closing(text, close + 1, "[", "]");
          if (second > 0) {
            href = refs.get((text.slice(close + 2, second) || label).toLowerCase());
            if (href) end = second;
          }
        } else {
          href = refs.get(label.toLowerCase());
        }
        if (href && safeHref(href)) {
          const content = image
            ? [{ t: "text" as const, v: label || "Image" }]
            : parseInline(label, refs);
          push({ t: "link", href, c: content });
          i = end + 1;
          continue;
        }
      }
    }

    if (char === "<") {
      const auto = /^<(https?:\/\/[^\s<>]+)>/.exec(rest);
      if (auto) {
        push({ t: "link", href: auto[1]!, c: [{ t: "text", v: auto[1]! }] });
        i += auto[0].length;
        continue;
      }
      // Layout tags GitHub authors use. Every other tag is shown as written.
      const layout = /^<\/?(details|summary|br)\s*\/?>|^<!--[\s\S]*?-->/i.exec(rest);
      if (layout) {
        buffer += " ";
        i += layout[0].length;
        continue;
      }
      const picture = /^<img\s[^<>]*>/i.exec(rest);
      if (picture && !/\son\w+\s*=/i.test(picture[0])) {
        const src = /\ssrc\s*=\s*"(https:\/\/[^"]+)"/i.exec(picture[0])?.[1];
        if (src) {
          const alt = /\salt\s*=\s*"([^"]*)"/i.exec(picture[0])?.[1];
          push({ t: "link", href: src, c: [{ t: "text", v: alt || "Image" }] });
          i += picture[0].length;
          continue;
        }
      }
    }

    if (char === "*" || char === "_") {
      const double = text[i + 1] === char;
      const mark = double ? char + char : char;
      const before = text[i - 1] ?? " ";
      const after = text[i + mark.length] ?? " ";
      const opens = !/\s/.test(after) && (char === "*" || !WORD.test(before));
      if (opens && after !== char) {
        let from = i + mark.length + 1;
        let found = -1;
        while (from <= text.length) {
          const at = text.indexOf(mark, from);
          if (at < 0) break;
          const prev = text[at - 1]!;
          const next = text[at + mark.length] ?? " ";
          if (
            !/\s/.test(prev) &&
            prev !== char &&
            next !== char &&
            (char === "*" || !WORD.test(next))
          ) {
            found = at;
            break;
          }
          from = at + mark.length;
        }
        const body = found > 0 ? text.slice(i + mark.length, found) : "";
        // Emphasis never swallows a code span boundary.
        if (found > 0 && (body.match(/`/g)?.length ?? 0) % 2 === 0) {
          push({ t: double ? "strong" : "em", c: parseInline(body, refs) });
          i = found + mark.length;
          continue;
        }
      }
      buffer += mark;
      i += mark.length;
      continue;
    }

    buffer += char;
    i += 1;
  }

  flush();
  return out;
}
