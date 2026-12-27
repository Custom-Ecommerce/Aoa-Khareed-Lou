/*
 * Draws a client component in Node and lets a check press, type and read, without a browser. react-test-renderer is not a dependency of the themes or of
 * this package (adding one would change the lockfile): it is taken from packages/web-query, which has it, like the themes take tsx from this package.
 */
import { createRequire } from "node:module";
import * as React from "react";

export interface TestNode {
  type: unknown;
  props: Record<string, any>;
  children: Array<TestNode | string>;
  findAll(match: (node: TestNode) => boolean): TestNode[];
}
interface Renderer {
  root: TestNode;
  unmount(): void;
}
const renderer = createRequire(new URL("../../../web-query/package.json", import.meta.url))("react-test-renderer") as {
  act(run: () => Promise<void> | void): Promise<void>;
  create(element: React.ReactElement, options: { createNodeMock(element: React.ReactElement): unknown }): Renderer;
};

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// A file outside this package's tsconfig may be compiled to React.createElement.
(globalThis as { React?: unknown }).React = React;
// next/link asks the browser for an idle moment.
(globalThis as { self?: unknown }).self ??= globalThis;

export const act = renderer.act;

export function textOf(node: TestNode | string): string {
  return typeof node === "string" ? node : node.children.map(textOf).join("");
}

export async function mount(element: React.ReactElement) {
  let view!: Renderer;
  /** What a component did to a real element through its ref: "focus h3", "show h3". */
  const moves: string[] = [];
  const createNodeMock = ({ type }: React.ReactElement) => ({ focus: () => moves.push("focus " + String(type)), scrollIntoView: () => moves.push("show " + String(type)) });
  await act(async () => {
    view = renderer.create(element, { createNodeMock });
  });
  const tags = (tag: string): TestNode[] => view.root.findAll((node) => node.type === tag);
  const one = (nodes: TestNode[], what: string): TestNode => {
    if (nodes.length !== 1) throw new Error(what + ": found " + nodes.length);
    return nodes[0]!;
  };
  return {
    moves,
    tags,
    text: () => textOf(view.root),
    buttons: (name: string) => tags("button").filter((node) => textOf(node) === name),
    button: (name: string) => one(tags("button").filter((node) => textOf(node) === name), "button " + name),
    /** The box a visible label belongs to: by its id, or because it stands inside the label. */
    field(label: string): TestNode {
      const boxes = (node: TestNode) => node.findAll((child) => child.type === "input" || child.type === "select" || child.type === "textarea");
      const named = one(tags("label").filter((node) => textOf(node).startsWith(label)), "label " + label);
      const inside = boxes(named);
      return inside.length > 0 ? one(inside, "box of " + label) : one(boxes(view.root).filter((node) => node.props.id === named.props.htmlFor), "box of " + label);
    },
    press: (node: TestNode) => act(async () => void node.props.onClick()),
    type: (node: TestNode, value: string) => act(async () => void node.props.onChange({ target: { value } })),
    submit: (node: TestNode) => act(async () => void node.props.onSubmit({ preventDefault() {} })),
    unmount: () => act(async () => view.unmount()),
  };
}
