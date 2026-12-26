import type { ReactNode } from "react";
import type { ContentTree, InlineNode } from "@markaz/platform-kit/content-markdown";
import { pictureSources } from "../domain/picture";

/**
 * Sprint 7 (S7-B3): renders the SAFE TREE of an article or a page as React elements. Every text is a React child, so React escapes it; there is no
 * dangerouslySetInnerHTML anywhere and no node that carries markup. The addresses of links and images were already checked twice (the parser, and the wire
 * schema of the transport); they are only ever put in href and src. This is a plain function (not a component with hooks), so a server page and a client
 * page can both call it, and a check can walk what it returns.
 */

export interface ContentClasses {
  h2?: string;
  h3?: string;
  h4?: string;
  paragraph?: string;
  ul?: string;
  ol?: string;
  li?: string;
  link?: string;
  image?: string;
}

function renderInline(nodes: InlineNode[], classes: ContentClasses): ReactNode[] {
  return nodes.map((node, index) => {
    switch (node.type) {
      case "text":
        return node.text;
      case "strong":
        return <strong key={index}>{renderInline(node.children, classes)}</strong>;
      case "em":
        return <em key={index}>{renderInline(node.children, classes)}</em>;
      case "link": {
        const external = node.href.startsWith("http://") || node.href.startsWith("https://");
        return (
          <a key={index} href={node.href} className={classes.link} rel="noopener noreferrer nofollow" {...(external ? { target: "_blank" } : {})}>
            {renderInline(node.children, classes)}
          </a>
        );
      }
      case "image":
        // eslint-disable-next-line @next/next/no-img-element
        return <img key={index} {...pictureSources(node.src, "(min-width: 1280px) 1200px, 100vw")} alt={node.alt} loading="lazy" className={classes.image} />;
    }
  });
}

/**
 * The tree as React nodes: h2 to h4 headings, paragraphs, lists, bold, italics, links and pictures. An empty tree is an empty list.
 * BUG-S16-105: the page's title is the h1, so a text that starts with a small heading, or jumps from h2 to h4, skipped a level for a screen reader. The TAG
 * counts how deep the heading sits under the larger ones before it, so equal headings stay equal; the LOOK (the class) stays the one the seller chose.
 */
export function renderContentTree(tree: ContentTree, classes: ContentClasses = {}): ReactNode[] {
  const above: number[] = [];
  return tree.map((block, index) => {
    if (block.type === "heading") {
      const children = renderInline(block.children, classes);
      const look = block.level === 2 ? classes.h2 : block.level === 3 ? classes.h3 : classes.h4;
      while (above.length > 0 && above[above.length - 1]! >= block.level) above.pop();
      above.push(block.level);
      const Heading = above.length === 1 ? "h2" : above.length === 2 ? "h3" : "h4";
      return <Heading key={index} className={look}>{children}</Heading>;
    }
    if (block.type === "paragraph") return <p key={index} className={classes.paragraph}>{renderInline(block.children, classes)}</p>;
    const items = block.items.map((item, i) => <li key={i} className={classes.li}>{renderInline(item, classes)}</li>);
    return block.ordered ? <ol key={index} className={classes.ol}>{items}</ol> : <ul key={index} className={classes.ul}>{items}</ul>;
  });
}
