// Tests for the vimeo-link web component. Run with: node --test
// vimeo-link.js is a browser script, so it runs in a vm context with a fake page and a fake Vimeo player.

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import vm from "node:vm";

const here = path.dirname(url.fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(here, "vimeo-link.js"), "utf8");

const VIDEO = "1251374255";
const LINK = `https://vimeo.com/${VIDEO}/8718b6df53#t=167s`;
const EMBED = `https://player.vimeo.com/video/${VIDEO}?h=8718b6df53&dnt=1`;

function page({ frames = [], apiLoaded = false } = {}) {
  const calls = [];
  const scripts = [];
  const registry = new Map();

  class Player {
    constructor(frame) {
      calls.push(["player", frame.src]);
    }
    async setCurrentTime(seconds) {
      calls.push(["seek", seconds]);
    }
    async play() {
      calls.push(["play"]);
    }
  }

  class HTMLElement {
    listeners = new Map();
    addEventListener(type, listener) {
      this.listeners.set(type, listener);
    }
    removeEventListener(type) {
      this.listeners.delete(type);
    }
  }

  const context = {
    HTMLElement,
    customElements: {
      get: (name) => registry.get(name),
      define: (name, ctor) => registry.set(name, ctor),
    },
    document: {
      querySelectorAll: (selector) => (selector === "iframe" ? frames : []),
      createElement: () => ({}),
      head: {
        // The player script arrives, defines Vimeo.Player and fires onload.
        append(script) {
          scripts.push(script.src);
          context.Vimeo = { Player };
          script.onload();
        },
      },
    },
  };
  context.window = context;
  if (apiLoaded) context.Vimeo = { Player };
  vm.runInNewContext(source, context);

  function link(href) {
    const element = new (registry.get("vimeo-link"))();
    element.querySelector = (selector) =>
      selector === "a" && href ? { href } : null;
    element.connectedCallback();
    return element;
  }

  async function click(element, modifiers = {}) {
    const event = {
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      prevented: false,
      preventDefault() {
        this.prevented = true;
      },
      ...modifiers,
    };
    await element.listeners.get("click")?.handleEvent(event);
    return event;
  }

  return { calls, scripts, registry, link, click };
}

function frame(attributes) {
  return {
    src: "",
    dataset: {},
    scrolled: 0,
    scrollIntoView() {
      this.scrolled += 1;
    },
    ...attributes,
  };
}

test("defines the vimeo-link element", () => {
  assert.ok(page().registry.get("vimeo-link"));
});

test("loading the script twice keeps the first definition", () => {
  const { registry } = page();
  const first = registry.get("vimeo-link");
  const context = {
    HTMLElement: class {},
    customElements: {
      get: () => first,
      define: () => assert.fail("defined twice"),
    },
  };
  context.window = context;
  vm.runInNewContext(source, context);
});

test("a click seeks the embedded player, plays it and stays on the page", async () => {
  const player = frame({ src: EMBED });
  const { calls, scripts, link, click } = page({ frames: [player] });

  const event = await click(link(LINK));

  assert.equal(event.prevented, true);
  assert.deepEqual(scripts, ["https://player.vimeo.com/api/player.js"]);
  assert.deepEqual(calls, [["player", EMBED], ["seek", 167], ["play"]]);
  assert.equal(player.scrolled, 1);
});

test("a lazy-loaded embed gets its address before the player is made", async () => {
  const player = frame({ dataset: { src: EMBED } });
  const { calls, link, click } = page({ frames: [player] });

  await click(link(LINK));

  assert.equal(player.src, EMBED);
  assert.deepEqual(calls[0], ["player", EMBED]);
});

test("a link without the hash segment matches the same video", async () => {
  const { calls, link, click } = page({ frames: [frame({ src: EMBED })] });

  const event = await click(link(`https://vimeo.com/${VIDEO}#t=5s`));

  assert.equal(event.prevented, true);
  assert.deepEqual(calls[1], ["seek", 5]);
});

test("the player script loads once and each embed gets one player", async () => {
  const { calls, scripts, link, click } = page({
    frames: [frame({ src: EMBED })],
  });

  await click(link(LINK));
  await click(link(`https://vimeo.com/${VIDEO}/8718b6df53#t=8s`));

  assert.equal(scripts.length, 1);
  assert.deepEqual(calls, [
    ["player", EMBED],
    ["seek", 167],
    ["play"],
    ["seek", 8],
    ["play"],
  ]);
});

test("a page that already has the player script does not load it again", async () => {
  const { scripts, calls, link, click } = page({
    frames: [frame({ src: EMBED })],
    apiLoaded: true,
  });

  await click(link(LINK));

  assert.deepEqual(scripts, []);
  assert.deepEqual(calls[1], ["seek", 167]);
});

test("the link is left alone when the page embeds a different video", async () => {
  const other = frame({ src: "https://player.vimeo.com/video/999?h=abc" });
  const { calls, link, click } = page({ frames: [other] });

  const event = await click(link(LINK));

  assert.equal(event.prevented, false);
  assert.deepEqual(calls, []);
});

test("the link is left alone when the page has no player", async () => {
  const { calls, link, click } = page();

  assert.equal((await click(link(LINK))).prevented, false);
  assert.deepEqual(calls, []);
});

test("a link that carries no time is left alone", async () => {
  const { calls, link, click } = page({ frames: [frame({ src: EMBED })] });

  assert.equal(
    (await click(link(`https://vimeo.com/${VIDEO}/8718b6df53`))).prevented,
    false
  );
  assert.equal(
    (await click(link("https://example.com/#t=5s"))).prevented,
    false
  );
  assert.equal((await click(link(null))).prevented, false);
  assert.deepEqual(calls, []);
});

test("a modified click keeps its browser meaning", async () => {
  const { calls, link, click } = page({ frames: [frame({ src: EMBED })] });
  const element = link(LINK);

  for (const modifier of [
    { metaKey: true },
    { ctrlKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
  ]) {
    assert.equal((await click(element, modifier)).prevented, false);
  }
  assert.deepEqual(calls, []);
});

test("a removed element stops handling clicks", async () => {
  const { calls, link, click } = page({ frames: [frame({ src: EMBED })] });
  const element = link(LINK);

  element.disconnectedCallback();

  assert.equal((await click(element)).prevented, false);
  assert.deepEqual(calls, []);
});
