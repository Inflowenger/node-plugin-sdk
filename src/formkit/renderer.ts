// Builds a FormBuilder.renderer value from a compiled front-end bundle.
// Mirrors go-plugin-sdk/formkit/renderer.go.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import {
  RendererFrame,
  RendererRemote,
  type Renderer,
} from "../models.js";

export type RendererOption = (r: Renderer) => void;

/** Ask for the iframe renderer instead of the default Worker one. */
export function frame(): RendererOption {
  return (r) => {
    r.type = RendererFrame;
  };
}

/** Record what the bundle was built from, for diagnostics. */
export function framework(name: string): RendererOption {
  return (r) => {
    r.framework = name;
  };
}

/** Fix the dialog height in pixels. */
export function height(pixels: number): RendererOption {
  return (r) => {
    r.height = pixels;
  };
}

/** Cap startup time before the host falls back to the declarative form. */
export function timeout(ms: number): RendererOption {
  return (r) => {
    r.timeout = ms;
  };
}

/** Narrow the element names this guest may create. */
export function elements(...names: string[]): RendererOption {
  return (r) => {
    r.elements = [...(r.elements ?? []), ...names];
  };
}

/** Hand the settings profile to the guest — use only when it must display credentials context. */
export function exposeSettings(): RendererOption {
  return (r) => {
    r.exposeSettings = true;
  };
}

/** Subresource-Integrity hash for a URL-served module. */
export function integrity(hash: string): RendererOption {
  return (r) => {
    r.integrity = hash;
  };
}

/** Read a bundle from disk and inline it on the form document. */
export function rendererFile(
  path: string,
  ...options: RendererOption[]
): Renderer {
  let source: Buffer;
  try {
    source = readFileSync(path);
  } catch (err) {
    throw new Error(`formkit: reading renderer ${JSON.stringify(path)}: ${String(err)}`);
  }
  return rendererFromSource(path, source, options);
}

/** Like rendererFile, but throws if the file is missing — for build-time constants. */
export function mustRendererFile(
  path: string,
  ...options: RendererOption[]
): Renderer {
  return rendererFile(path, ...options);
}

/** Point at a module the plugin serves. Pair with integrityOf + integrity(). */
export function rendererURL(url: string, ...options: RendererOption[]): Renderer {
  const renderer: Renderer = { type: RendererRemote, module: url };
  for (const option of options) option(renderer);
  return renderer;
}

/** Return a sha384-… hash of a file, for integrity(). */
export function integrityOf(path: string): string {
  let source: Buffer;
  try {
    source = readFileSync(path);
  } catch (err) {
    throw new Error(`formkit: hashing ${JSON.stringify(path)}: ${String(err)}`);
  }
  return integrityOfBytes(source);
}

export function integrityOfBytes(source: Buffer | Uint8Array): string {
  const sum = createHash("sha384").update(source).digest("base64");
  return `sha384-${sum}`;
}

function rendererFromSource(
  name: string,
  source: Buffer,
  options: RendererOption[],
): Renderer {
  if (source.length === 0) {
    throw new Error(`formkit: renderer ${JSON.stringify(name)} is empty`);
  }
  const renderer: Renderer = {
    type: RendererRemote,
    code: source.toString("utf8"),
    framework: guessFramework(name),
  };
  for (const option of options) option(renderer);
  // Inline bytes are what the host runs; integrity only matters for fetched URLs.
  renderer.integrity = undefined;
  return renderer;
}

function guessFramework(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("vue")) return "vue";
  if (lower.includes("react")) return "react";
  if (lower.includes("preact")) return "preact";
  if (lower.includes("svelte")) return "svelte";
  return "";
}