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
   following the constraints below. Every character in it must be able to give a thumbs-up
   (see [Thumbs-up](#thumbs-up)).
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
  - `mount<Name>(container, { seed, cheer })` inserts `render<Name>()`'s HTML as the first child
    of `container` and returns `{ seed, element, remove, thumbsUp, thumbsDown }`. See
    [Thumbs-up](#thumbs-up) for what `thumbsUp()` and `thumbsDown()` must do.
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
  delays so the scene already looks alive on the first frame. The thumbs-up is the one
  exception: it is short, so it may be quicker and may also grow sizes (see below).

## Thumbs-up

Every background can cheer: on `thumbsUp()`, **every** character in the scene (people,
animals, even small ones) gives a thumbs-up with its own arm, paw or wing, then goes back to
what it was doing. Look at the three existing backgrounds for working examples:
`bike-park/` and `ski-slope/` for jointed figures, `jungle/` and the bears and squirrels in
`ski-slope/` for animals.

### Behavior (required)

- `thumbsUp()` adds the class `<prefix>-cheer` (for example `jb-cheer`) to the scene root and
  takes it away again after **2 seconds**. Calling it again while it is showing starts the
  2 seconds over. Keep the length in one constant (`CHEER_MS = 2000`).
- `thumbsDown()` removes the class right away and cancels the timer. `remove()` cancels it too.
- `render<Name>({ cheer: true })` returns the scene with the class already on the root.
  `mount<Name>(container, { cheer: true })` mounts it that way and still ends it after
  2 seconds.
- The class is the only switch. All the movement is in CSS: each limb has its calm pose and a
  `.<prefix>-scene.<prefix>-cheer …` pose, with transitions between them, so taking the class
  away brings everyone back smoothly.
- The demo page has a **Thumbs up** button (`id="cheer"`) that calls `thumbsUp()`.
- Under `prefers-reduced-motion: reduce`, turn transitions off as well as animations, so the
  pose just switches.

### How it should look

- **The hand is part of the character.** Never add a separate hand, emoji or icon floating
  above or beside a character. The character moves its own limb: a rider lets go of the bars,
  a skier puts the pole away, a sloth lets go of the branch, a bird raises a wing.
- **Draw a fist, not a finger.** A wide, rounded fist with a short, thick thumb on top, set
  toward one side of the fist and tilted a little. A thin digit in the middle of the fist reads
  as a middle finger or a pointing finger.
- **Keep the fist upright.** The fist sits at the end of a rotated limb, so turn it back by the
  limb's angle (a `--fist` custom property, or a fixed counter-rotation) so the thumb points
  straight up on screen.
- **Make it obvious at real size.** Check it in a normal laptop-sized window, not only zoomed
  in. Raise the hand high enough that the fist stands clear of the head against the
  background. Don't leave it in front of the face. Make the fist bigger while cheering, and
  give it a shade more contrast if it matches what is behind it. A quick double pump once the
  hand is up helps catch the eye.
- **Hidden characters come out.** A character that is normally hidden or peeking (the tiger in
  the bush) comes into view to cheer. A limb that isn't normally drawn can wait out of sight
  (behind the body, under a bush, scaled to 0) and appear as it rises.
- **Jointed figures:** work out the cheering angles in JavaScript next to the other poses, as a
  `--cheer` custom property on each arm bone, and switch to them in CSS
  (`transform: rotate(var(--cheer))`). Stop any trick animation on those bones while cheering.
  See `CHEER_ARM` in `bike-park/bike-park.js`.
- Stagger the characters a little (0.1–0.2 s apart) so the whole scene doesn't move as one.

### Tests

Add tests like the existing ones in `<name>.test.js`:

- the plain render has no `<prefix>-cheer`, and the `{ cheer: true }` render is the same HTML
  with the class added to the root;
- every character has the parts it cheers with (for example one fist per bear);
- `thumbsUp()` and `thumbsDown()` add and remove the class, and the 2-second timer ends it,
  starting over when it is called again. Use `t.mock.timers` so the test doesn't wait.
