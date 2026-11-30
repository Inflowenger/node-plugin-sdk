import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { RendererFrame, RendererRemote } from "../src/models.js";
import { form, mustRendererFile, rendererURL } from "../src/formkit/index.js";
import { integrityOf, text } from "../src/formkit/index.js";
import {
  elements,
  exposeSettings,
  frame,
  framework,
  height,
  integrity,
  timeout,
} from "../src/formkit/renderer.js";

const bundlePath = join(import.meta.dirname, "testdata/query-builder.vue.js");

describe("formkit renderer", () => {
  it("inlines a bundle from disk", () => {
    const renderer = mustRendererFile(bundlePath);
    assert.equal(renderer.type, RendererRemote);
    assert.match(renderer.code ?? "", /export default function mount/);
    assert.equal(renderer.module, undefined);
    assert.equal(renderer.framework, "vue");
  });

  it("drops integrity for inline modules", () => {
    const renderer = mustRendererFile(bundlePath, integrity("sha384-nonsense"));
    assert.equal(renderer.integrity, undefined);
  });

  it("applies renderer options", () => {
    const renderer = mustRendererFile(
      bundlePath,
      frame(),
      framework("react"),
      height(420),
      timeout(8000),
      elements("div", "button"),
      exposeSettings(),
    );
    assert.equal(renderer.type, RendererFrame);
    assert.equal(renderer.framework, "react");
    assert.equal(renderer.height, 420);
    assert.equal(renderer.timeout, 8000);
    assert.deepEqual(renderer.elements, ["div", "button"]);
    assert.equal(renderer.exposeSettings, true);
  });

  it("builds URL renderers with integrity", () => {
    const hash = integrityOf(bundlePath);
    assert.match(hash, /^sha384-/);
    const renderer = rendererURL("https://plugin.example/ui.js", integrity(hash));
    assert.equal(renderer.module, "https://plugin.example/ui.js");
    assert.equal(renderer.integrity, hash);
    assert.equal(renderer.code, undefined);
  });

  it("omits renderer from JSON when unset", () => {
    const built = form("Plain").add(text("name", "Name")).build();
    const encoded = JSON.stringify(built);
    assert.doesNotMatch(encoded, /"renderer"/);
  });

  it("ships schema and renderer together", () => {
    const built = form("Run query")
      .add(text("query", "Query"))
      .renderer(mustRendererFile(bundlePath))
      .build();
    assert.match(built.jsonschema ?? "", /"query"/);
    assert.match(built.jsonui ?? "", /Control/);
    assert.ok(built.renderer?.code);
  });
});