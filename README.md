# Vimeo Link

A vanilla web component that makes a time link seek the Vimeo player embedded on the same page.
Designed for use in WordPress and static sites.

A link such as `https://vimeo.com/1251374255/8718b6df53#t=167s` opens Vimeo. Wrapped in
`<vimeo-link>`, a click moves the page's embedded player for that video to 2:47, plays it and
scrolls it into view.

## Installation

Include the script in your HTML:

```html
<script src="https://your-site.netlify.app/vimeo-link.js"></script>
```

## Usage

Wrap a link to the video that carries a time:

```html
<vimeo-link
  ><a href="https://vimeo.com/1251374255/8718b6df53#t=167s">2:47</a></vimeo-link
>
```

In Markdown that keeps inline HTML:

```md
<vimeo-link>[2:47](https://vimeo.com/1251374255/8718b6df53#t=167s)</vimeo-link>
```

The link's address is `https://vimeo.com/<video id>` or `https://vimeo.com/<video id>/<hash>`,
followed by `#t=<seconds>s`.

## Behavior

- The element finds the `<iframe>` on the page whose address is
  `player.vimeo.com/video/<video id>`, including one whose address is still in `data-src` because
  it is lazy-loaded.
- It loads Vimeo's player script from `https://player.vimeo.com/api/player.js` on the first
  click, unless the page already has it.
- The link opens Vimeo as usual when the page has no player for that video, when the link carries
  no time, on a click with a modifier key or the middle button, and when this script is not
  loaded.

## Tests

```bash
npm test
```

The tests run the script in Node against a fake page and a fake Vimeo player. They need no
install.

## Publishing

`netlify.toml` publishes the repository root, so the script is served at `/vimeo-link.js`.
