# goal-tycoon-site

The website for **Goal Tycoon: Football Club**, an idle football club game for iPhone
([App Store](https://apps.apple.com/app/id6827319259)). GitHub Pages serves it at https://goaltycoon.app (the `CNAME`
file) and still at https://jascoooo.github.io/goal-tycoon-site/, so every link and asset path is relative (except in `404.html`, which GitHub Pages also serves for nested
missing paths such as `/a/b`: it uses root-relative paths, which work because the old address redirects to the domain).

Plain HTML, one stylesheet and two small scripts of our own: no build step, no libraries, no cookies, no analytics,
nothing loaded from other sites except Apple's App Store badge. The page reads in full without JavaScript.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The landing page: hero, the strip of grounds, the features, fair play, a final call to action. |
| `support.html` | Contact (support@goaltycoon.app), restoring purchases and a short FAQ. The App Store support URL. |
| `privacy.html` | The privacy policy. The App Store privacy policy URL; keep it in step with the App Privacy answers. |
| `404.html` | GitHub Pages shows it for any missing page. |
| `site.css` | The one stylesheet, in the game's style (navy panels, Lilita One, Nunito, gold). |
| `mini.js` | "Build your stadium", the mini-game in the hero (see below). |
| `site.js` | Slides sections, grounds and cards in as they scroll into view (off with reduced motion; a scroll check and a 2.5 s timer bring them in if the browser's observer never answers, and print shows everything). |
| `fonts/` | The game's fonts (Lilita One, Nunito) as WOFF2 with the TTF as a fallback, not subset, with their OFL licences. |
| `img/` | Screenshots, the icon and the social preview image. |
| `favicon.ico`, `favicon-32.png`, `apple-touch-icon.png` | Made from the app icon (`mobile/assets/icon.png` in the game repo). |
| `app-ads.txt` | AdMob's file. Do not edit it here. AdMob also needs a copy at the root of the developer website's host. |
| `CNAME` | The custom domain. Do not edit. |

## Replacing the screenshots

The screenshots are from the game's headless test runs. To swap in sharper ones (for example the raw App Store shots,
`test-output/store/raw` in the game repo), replace a file in `img/` with one of the **same name** and the same phone
portrait shape (about 1 : 2.16, width : height; 1206 x 2622 is fine). Make them JPEGs about 540 px wide (600 for
`shot-home.jpg`) at quality 75 to 80 so the page stays light; the pages need no other change. If the new size has a
different shape, update the `width` and `height` on its `<img>` in `index.html`.

| File | Scene it should show |
| --- | --- |
| `shot-home.jpg` | The hero: on fire at Castlegate Arena with a screamer and coin pops, home end behind, TAP button. Also in `og.jpg`. |
| `shot-park.jpg` | Millbrook Rec, the first ground: park pitch, bandstand, kite, blue sky (Look around). |
| `shot-kiln.jpg` | Kiln Road: terraced houses and the viaduct with its train (Look around). |
| `shot-harbour.jpg` | Harbourside Park at dusk: cranes and containers on the harbour (Look around). |
| `shot-castle.jpg` | Castlegate Arena at twilight: the stadium with the castle on its hill (Look around). |
| `shot-neon.jpg` | Sovereign Park at night: the stadium and the neon big wheel (Look around). |
| `shot-pantheon.jpg` | The Pantheon: the home end in front of the golden dome (Look around). |
| `shot-tap.jpg` | Tap to shoot: The Pantheon on fire at ×10 with a screamer and coin pops. |
| `shot-club.jpg` | The Create your club card: name, two colours, crests. |
| `shot-freekick.jpg` | A free kick with the wall and the keeper, the dotted flight curling round the wall. |
| `shot-matchday.jpg` | A league match result card (Victory!) with the eight-club table. |
| `shot-room.jpg` | A close-up of rooms in the home end with their seats full of fans. |
| `shot-promoted.jpg` | The Legacy sheet with the stadium complete: Legacy Stars and the promotion panel. |
| `og.jpg` | The 1200 x 630 social preview: the icon, the name and the hero shot in a phone. Its URL in `index.html` is absolute. |
| `icon-128.jpg`, `icon-256.jpg` | The app icon for the page headers. |

Keep every caption and alt text true to the scene: if a shot changes, check its `alt` in `index.html`. Shoot from the
build players have (or the one in review), with believable numbers and no red dots, so nothing on the page is ahead of
the game.

## Rules

- British English, plain and specific; every claim true of the game. No crowd sound claims (it was removed).
- Only what the shipped (or in-review) version has: the stadium facilities and the Game Center leaderboard are not on
  the page until a version with them is approved.
- Fictional world only: no real clubs, players, leagues, competitions or other games.
- Contact address: support@goaltycoon.app everywhere.
- The App Store badge is Apple's own image, hotlinked unaltered.

## The mini-game ("Build your stadium")

`mini.js` draws a small stage on a canvas: tap the pitch (or the TAP! button, Space or Enter) to score, fill Form to go
on fire (×3, then ×5 Blazing at about 3.3 taps a second), the odd screamer pays ×4, and coins buy Boots and four rooms
(Ticket Office, Snack Bar, Club Shop, Fan Café) that earn by themselves; each doubles at levels 10, 20, 30 … (the bar
under each row fills towards the next one). On the focused pitch, keys 1 to 5 buy Boots and the rooms. When all four
rooms are open and they earn 3,000 coins a second the stadium is upgraded: the pitch stops at once (FULL TIME on the
canvas, TAP! and the rows greyed), the new stand, floodlights and fireworks show, and after about 3 s a card slides up
with the time, the App Store badge, Challenge a friend (the share sheet, or a copied line) and Play again. The card
takes no taps until the tapping has stopped for 0.6 s, so a thumb still tapping can't hit the badge or Play again.

- Its numbers are in the `ECON-BEGIN` to `ECON-END` block, which runs on its own in Node for a pacing model. Measured
  with real touch taps in headless Chromium at 390 x 844: 59 s at 7 taps a second buying any lit upgrade at once,
  1:36 at 3 taps a second buying every lit upgrade every 2 s. The model gives about 1:15 at 5 taps a second, 2:15 at
  1, and 2:20 for someone who taps 20 times and then only buys every 10 s. Every route builds the Fan Café.
- The clock starts on a tap lifted where it landed, a key, a second kick or a purchase, so a finger that scrolls the
  page from the pitch scores one goal and starts nothing. Hold a lit buy button to keep buying (after 0.38 s with a
  mouse, 0.52 s on touch); a finger that moves more than 8 px cancels the hold.
- On phones (under 700 px) the hero is compact and the stage is shorter (less sky: the canvas is cropped at the top),
  with the upgrades as tiles in three columns, so the coins, the pitch, TAP! and every buy button fit in about 660 px.
- It makes no sound unless the visitor turns sound on (the speaker button; tiny synthesised blips, no files).
- It stores one thing, the best time (`localStorage` key `gt-mini-best`), and sends nothing anywhere.
- It runs only while it is on screen and the tab is visible, at a third of the frame rate before the first tap and
  after 20 s without input, with the canvas at no more than 2x pixel density. If the browser never reports whether it
  is on screen, it runs anyway after 1 s. With reduced motion it plays without flying effects.
- Without JavaScript it is hidden and the hero shows the screenshot in `<noscript>` instead. In print it is left out.
- `?minidebug` exposes `window.GTMini` for scripted checks.
- Keep it true to the app: nothing on the stage that the shipped version doesn't have.

