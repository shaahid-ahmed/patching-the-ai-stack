import { Fragment, useMemo } from "react";

import { parseMarkdown, type Block, type Inline } from "./parseMarkdown";
import styles from "./Markdown.module.css";

function renderInline(nodes: Inline[]) {
  return nodes.map((node, index) => {
    switch (node.t) {
      case "text":
        return <Fragment key={index}>{node.v}</Fragment>;
      case "code":
        return <code key={index}>{node.v}</code>;
      case "strong":
        return <strong key={index}>{renderInline(node.c)}</strong>;
      case "em":
        return <em key={index}>{renderInline(node.c)}</em>;
      case "link":
        return (
          <a key={index} href={node.href} target="_blank" rel="noreferrer noopener">
            {renderInline(node.c)}
          </a>
        );
    }
  });
}

function renderBlocks(blocks: Block[]) {
  return blocks.map((block, index) => {
    switch (block.t) {
      case "heading": {
        // The page already has an h2 above the list, so a record starts at h3.
        const Tag = block.level <= 2 ? "h3" : "h4";
        return (
          <Tag key={index} className={styles.heading}>
            {renderInline(block.c)}
          </Tag>
        );
      }
      case "p":
        return <p key={index}>{renderInline(block.c)}</p>;
      case "code":
        return (
          // Focusable so a keyboard reader can scroll a long line.
          <pre key={index} className={styles.code} tabIndex={0}>
            <code>{block.v}</code>
          </pre>
        );
      case "list": {
        const items = block.items.map((item, i) => (
          <li key={i}>{renderBlocks(item)}</li>
        ));
        return block.ordered ? (
          <ol key={index} start={block.start}>
            {items}
          </ol>
        ) : (
          <ul key={index}>{items}</ul>
        );
      }
      case "quote":
        return <blockquote key={index}>{renderBlocks(block.c)}</blockquote>;
      case "table":
        return (
          <div key={index} className={styles.tableWrap} tabIndex={0}>
            <table>
              <thead>
                <tr>
                  {block.head.map((cell, i) => (
                    <th key={i} scope="col">
                      {renderInline(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, i) => (
                      <td key={i}>{renderInline(cell)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case "hr":
        return <hr key={index} />;
    }
  });
}

export function Markdown({ source }: { source: string }) {
  const blocks = useMemo(() => parseMarkdown(source), [source]);
  return <div className={styles.markdown}>{renderBlocks(blocks)}</div>;
}
