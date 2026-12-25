# mandy-background

Calm, slowly moving pastel backgrounds, drawn entirely with CSS. Open `index.html` in a
browser to pick one. No install or build step is needed.

## Structure

Every background has its own folder with the same files:

```
index.html            gallery: one card per background
<name>/
  index.html          full-screen demo, with a link back to the gallery
  <name>.css          all the drawing and animation
  <name>.js           layout and mount<Name>()
  <name>.test.js      layout tests
```

`<name>` is lowercase, one word or hyphenated (`jungle`, `deep-sea`).

## Adding a background

1. Fork the repo and create a branch.
2. Copy `jungle/` to `<name>/`, rename the files, and replace the content with your background,
   following the constraints below.
3. Add a card for it to the root `index.html`. Copy the jungle `<li>`, keep the cards in
   alphabetical order, and set `--sky` and `--ground` to your background's colors.
4. Check that `node --test` (Node 20 or newer) passes and that both pages work when opened from disk.
5. Open a pull request with a desktop and a phone screenshot. Change only your folder and your card.

## Technical constraints

- **Plain browser code:** CSS and JavaScript only. No framework, build step, dependencies,
  images, fonts or network requests.
- **Works from a file:** `<name>.js` is a classic script, not a module, so the demo works
  when opened from disk.
- **Two entry points**, both on `window`:
  - `render<Name>({ seed })` returns the scene as an HTML string. It must not touch `document`
    or `window`, so a server can render the scene into the page and it shows from the first paint.
    Pass `{ cheer: true }` to render it already giving a thumbs-up.
  - `mount<Name>(container, { seed })` inserts `render<Name>()`'s HTML as the first child of
    `container` and returns `{ seed, element, remove, thumbsUp, thumbsDown }`. Calling the
    returned `thumbsUp()` makes every animal/character raise an arm (or paw, or wing) and give
    a thumbs-up with its own hand for 2 seconds (calling it again starts the 2 seconds over),
    and `thumbsDown()` puts it back early.
- **Unique prefix:** start every class and `@keyframes` name with a prefix of its own
  (the jungle uses `jb-`).
- **Stays behind the page:** the scene root is `position: fixed; inset: 0; z-index: 0;
  pointer-events: none;` and `aria-hidden="true"`.
- **Seeded layout:** a pure layout function, like `makeLayout(seed)` and `mulberry32` in `jungle/jungle.js`.
  The same seed always gives the same scene. Without a seed, each load is different.
- **Testable in Node:** also export the layout and render functions through `module.exports`, so
  tests can run with `node --test` without a browser.
- **Relative links only:** the demo loads `./<name>.css` and `./<name>.js` and links back to
  `../index.html`, so everything works when opened from disk.
- **Respects reduced motion:** all animation stops under `prefers-reduced-motion: reduce`.

## Design constraints

- **Colors:** soft, light and low in saturation. Use no pure black and no large areas of white.
  Use dark tones only for small details such as eyes. Jungle palette for reference:

  | Role | Colors |
  | --- | --- |
  | Sky (top → bottom) | `#e3eee6` → `#ecf2e6` → `#f3efe2` |
  | Foliage (far → near) | `#cfe1d5`, `#bdd6c6`, `#aac8b4`, leaves `#9bbca4`–`#bcd6c0` |
  | Wood | `#cdc3b2` |
  | Accents | sand `#cbbda9`, slate `#8f9aa5`, peach `#e8b993`, lilac `#e6dcf1` |
  | Details | `#3f464e`, `#4f4740` |

- **Positioning:**
  - The middle of the screen is for page content. Keep characters and busy shapes outside
    28–72% of the width, and put a soft haze over the center.
  - Keep the top-left corner calm, because a logo sits there.
  - Put large foreground pieces in the bottom corners.
  - On phones (`max-width: 640px`), shrink everything so the content stays readable.
- **Motion:** slow and quiet. Large movements loop over 9 s or longer, and small ones (a blink,
  a wing flap) happen only now and then. Animate only `transform` and `opacity`. Use negative
  delays so the scene already looks alive on the first frame.
