---
title: Phones and touch
type: subsystem
created: 2027-01-02
updated: 2027-01-02
sources:
  - code: styles.css
  - code: app.js
  - code: index.html
  - ext: Chrome 159 phone emulation, every screen from 320px to 1920px in both languages (2027-01-02)
verified_at: a4135cf
---

# Phones and touch

The same pages under a finger. There is no second site and no script that detects a
phone: the stylesheet asks two separate questions, and the two must stay separate.

- **Is it a finger?** `(pointer:coarse)` (`styles.css:109`). Whatever the screen
  size: fields at 16px, nothing to tap under 44px, a whole recipe row in the list opens
  the recipe. An iPad on its side gets these and keeps the tables.
- **How wide is it?** The layout. Under 48rem the cost breakdown and the recipe editor are
  one card per line (`styles.css:143`). Under 56rem the Ingredient costs list is
  cards too, two abreast on a tablet (`styles.css:199`). Under 30rem a recipe's
  ingredients stack as name, then quantity and unit, with the cost at the side
  (`styles.css:186`).

## What a phone gets

- **Header.** One line, 52px, that slides sideways, on phones and on touch tablets held
  upright (`styles.css:131`). It was three lines and 114px.
- **Messages.** "Saved: ..." sits over the page just under the header and clears itself
  after four seconds (`app.js:82`). It takes no room in the page, so nothing jumps.
- **Ingredient costs.** A card with no supplier, date or notes shows only unit, price and
  Save until it has the focus (`app.js:517`, `styles.css:215`).
- **Keyboards.** The decimal keypad for prices and quantities; the search key puts the
  keyboard away (`app.js:80`); no autocorrect on names, tags and units.
- **The platform.** `viewport-fit=cover` with safe-area padding, a theme colour matching
  the header, no phone-number auto-links (`index.html:5`); no tap flash, press
  feedback on `:active`, hover only for a mouse (`styles.css:99`).

## Traps

> ⚠️ **A field under 16px makes iOS zoom in and stay zoomed.** The rule that holds fields
> at 16px under a finger is `styles.css:110`. Any new kind of field has to be
> in that list. Never fix the zoom with `maximum-scale=1` or `user-scalable=no`: that
> takes pinch-zoom away from people who need it.

> ⚠️ **The cards are laid out by cell position.** The phone rules address cells as
> `td:nth-child(n)`. Add, remove or reorder a cell in a breakdown row
> (`app.js:418`), an Ingredient costs row (`app.js:491`) or
> an editor row (`app.js:350`) and the card scrambles with no error. Change
> the cells and the stylesheet together, then look at it at 390px.

> ⚠️ **A card has no table heading, so each field carries its own words.** Placeholders
> and `data-label` (`app.js:440`) say what a field is on a phone; where the
> headings show, the placeholders are made transparent (`styles.css:105`).
> A new field with neither is an unlabelled box on a phone.

> ⚠️ **No inline styles, ever.** The site's security policy allows styles only from
> `styles.css`. A `style` attribute is dropped by the browser, silently on the page, with
> a line in the console. Layout for a phone belongs in the stylesheet.

> ⚠️ **A bare `:hover` rule sticks after a tap.** Touch browsers fake a hover on the first
> tap and leave it on. Every hover rule lives inside `(hover:hover) and (pointer:fine)`
> (`styles.css:99`); press feedback goes on `:active`.

> ⚠️ **The empty `touchstart` listener is not dead code.** iOS Safari has long shown
> `:active`, the press feedback, only when something on the page listens for touches.
> The listener at `app.js:555` is there for that. Leave it.

> ⚠️ **The message bar assumes the header is 3.25rem tall.** Its `top` is set from that
> (`styles.css:139`). Change the height of the one-line header and the message
> either hides under it or floats below it.

> ⚠️ **The decimal keypad on an iPhone has no Enter key.** Enter saves a price on a
> keyboard that has one, but every save also needs a button you can see. Do not build
> anything on a phone that only Enter can finish.

> ⚠️ **A save on the Ingredient costs page must redraw the rows, not the page.** Redrawing
> the page sends a list of some 190 cards back to the top and empties the search after
> every price (`app.js:512`).

> ⚠️ **Pull-to-refresh is left on, on purpose.** Pulling down reloads the page, which is
> how a phone fetches the sheet afresh. It also discards anything typed and not saved.

> ⚠️ **Chrome's phone mode is not a phone.** It shows layout, sizes and taps. It does not
> show the iOS zoom, the tap flash, a stuck hover, the keyboards, the notch or how a date
> field looks on an iPhone. Everything on this page was checked in emulation on
> 2027-01-02 and on no real device. After a change here, open the site on a phone.
