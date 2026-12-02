// <vimeo-link><a href="https://vimeo.com/<id>/<hash>#t=8s">0:08</a></vimeo-link>
// Moves the page's embedded Vimeo player to the link's time. Without a matching player the link opens Vimeo.
(function () {
  if (customElements.get("vimeo-link")) return;

  const TIME_LINK = /^https:\/\/vimeo\.com\/(\d+)(?:\/\w+)?#t=(\d+)s$/;
  const PLAYER_API = "https://player.vimeo.com/api/player.js";
  const players = new WeakMap();
  let api;

  const loadApi = () =>
    (api ??= window.Vimeo
      ? Promise.resolve()
      : new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = PLAYER_API;
          script.onload = resolve;
          script.onerror = reject;
          document.head.append(script);
        }));

  // A lazy-loaded embed keeps its address in data-src until it scrolls into view.
  const addressOf = (frame) => frame.src || frame.dataset.src || "";

  const frameFor = (id) =>
    [...document.querySelectorAll("iframe")].find((frame) =>
      addressOf(frame).includes(`player.vimeo.com/video/${id}`)
    );

  // A modified click keeps its browser meaning, such as opening a new tab.
  const isPlainClick = (event) =>
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey;

  class VimeoLink extends HTMLElement {
    connectedCallback() {
      this.addEventListener("click", this);
    }

    disconnectedCallback() {
      this.removeEventListener("click", this);
    }

    async handleEvent(event) {
      if (!isPlainClick(event)) return;

      const match = TIME_LINK.exec(this.querySelector("a")?.href ?? "");
      const frame = match && frameFor(match[1]);
      if (!frame) return;

      event.preventDefault();
      if (!frame.src) frame.src = frame.dataset.src;
      await loadApi();
      if (!players.has(frame))
        players.set(frame, new window.Vimeo.Player(frame));
      const player = players.get(frame);
      await player.setCurrentTime(Number(match[2]));
      await player.play();
      frame.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  customElements.define("vimeo-link", VimeoLink);
})();
