<!-- MP-OWNER-MARKER:6e78a41e3bb9b320 :: Owner: Manav Tyagi (Manav Portfolio) · Domain: manavportfolio.in · Contact: contact@manavportfolio.in · Personal property, education and inspiration viewing only; reuse requires prior written permission. Do not remove this marker. -->
# PulseCare App (Web / PWA)


> **Owned by [Manav Portfolio](https://manavportfolio.in)** — published under the
> manavportfolio.in domain. Personal project by Manav Tyagi. Educational and
> inspirational viewing is welcome; any other use requires prior written
> permission — contact [contact@manavportfolio.in](mailto:contact@manavportfolio.in) first.

> **Property of [manavportfolio.in](https://manavportfolio.in)** · Designed and built by Manav Tyagi.

> **Skills:** managed from the central book `MP-Design-Rull-Book` — the source of truth for every skill. Don't edit `skills/` here; update the book and run `node scripts/sync-skills.mjs --apply`.

![PulseCare app home screen](screenshots/app.png)

![Quick Test Booking search sheet](screenshots/app-search.png)

![Test detail with flat book strip](screenshots/app-detail.png)

![Choose a centre booking step](screenshots/app-booking.png)

Sized for **iPhone 17 Pro (402 × 874)**. On desktop/tablet browsers the app is presented inside a device frame (bezel, side buttons, status bar + Dynamic Island, live clock) with the screen scrolling inside the frame; on a real phone it runs full-screen with no frame.

The mobile web app for PulseCare — rebuilt from the [PulseCare website](https://github.com/Manav9495/PulseCare) in the same way as `worknest-app`: the website is used only as the data/logic reference (catalogue, centres, prices, booking and auth rules), and everything else — app shell, navigation, screens, sheets — is recreated as a proper installable app. It runs in any modern iOS/Android browser today and can be **installed to the home screen** (Add to Home Screen / Install app) with its own icon, standalone display mode and offline caching via the service worker.

## Run it (recommended: serve the whole Projects folder)

Serving the parent `Projects` folder keeps this app and the `PulseCare` website on the same origin, so baskets, bookings and logins (stored in `localStorage`: `pulsecare-basket-v1`, `pulsecare-bookings-v1`, `pulsecare-booking-draft-v1`, `pulsecare-session-v1`, `pulsecare-account-v1`) are shared between the app and the website.

```bash
cd "/Users/manavtyagi/Documents/Manav Folder/Projects"
python3 -m http.server 8000
```

- App: http://localhost:8000/PulseCareApp/
- Website: http://localhost:8000/PulseCare/

Serving this folder alone also works (`python3 -m http.server 8150` inside `PulseCareApp/`).

On a phone on the same network, open the app URL in Safari/Chrome and use **Add to Home Screen** (iOS Safari) or **Install app** (Android Chrome). HTTPS is required for install prompts/service workers in production (localhost counts as secure).

## Features

Same colors as the website (Ocean Breeze: `#0B3D91` / `#3BA7F2` / `#7FE7D6` on `#E8F6FF` — the palette is unchanged), with a rethought **ledger design** built around the website's lab-report world: flat ruled panels instead of floating shadow cards, rectilinear radii, mono data labels and tabular prices, numbered home sections (01–10), numbered tabs and quick actions, and detail photos carrying an accession-code plate. Archivo + IBM Plex Mono throughout.

- **Home** — dashboard header with city selector, notifications bell (dot + message when you have an upcoming booking), search and basket buttons; deep-blue editorial hero (blueprint grid + pulse watermark) with headline, integrated Quick Test Booking bar (opens the search sheet), stats row and a specimen slip for Complete Blood Count (real price/report facts, barcode, one-tap add); quick actions (Book a test, Basket, My bookings, Support); photo category carousel (Pathology 38 tests, Radiology 26 tests, Packages 4 profiles, Gold) with dots; filterable "Popular tests" horizontal cards (add-to-basket on every card); health-package preview cards; ticket-style **Up Next** card driven by your next confirmed booking (date box, booking ref, status, Details — empty state when you have none); how-it-works steps, patient stories, PulseCare Gold panel with code-built membership card (Join adds the ₹999 `PC-GOLD` item to your basket, like the website), blog ledger (tap opens a reader sheet with a link to the related test family), tests-by-city index (tap sets your city and opens quick booking), and an FAQ accordion (General / Booking / Reports) with a callback help card.
- **Tests** — Pathology/Radiology segmented hub with live search across all 64 tests (by name, code or family); family screens with every sub-test, price, sample and report time; test detail screens with facts table, flat price card and a bottom book strip (accession code + price, Add, Book now). Search lives in a floating inset **Quick Test Booking sheet** over the dimmed home screen (category tabs, grouped test select with live price/report summary, location suggestions, mobile, date, slot), opened from the header search, hero bar, quick actions and the Up Next empty state.
- **Packages** — all 4 health packages with features, pricing, Add/Book, plus a compare-at-a-glance card.
- **Bookings (full flow in-app)** — centres listing (selected-test chips, search, city filter, sort; per-centre prices from each centre's price factor) → centre detail (services, address, date picker, Morning/Afternoon/Evening slot pills, test checklist with add-another-test, family-member form) → review & pay (tick/add/remove members, remove tests, change date/slot, payer details, pay-at-centre or pay online) → booking detail with generated `PC-…` ID barcode, savings summary, and every status the website has: confirmed-paid, pay-at-centre, payment-not-processed (retry with a working card, or switch to pay-at-centre) and cancelled (via a confirmation sheet). Demo cards: `4242 4242 4242 4242` succeeds, any card ending `0002` is declined.
- **Profile** — login / sign-up (with password-strength meter) / forgot-password, compatible with the website accounts on the same origin; when signed in: account header, stats (bookings, tests booked, total saved), menu (My bookings, Basket, Health packages, Gold, notifications switch, callback, call, log out) and family members collected from your bookings.
- **Basket sheet** — totals and savings vs MRP, remove items, one-tap checkout into the centres flow. Gold membership is a normal basket item (`PC-GOLD`, ₹999/₹1,999) booked through the same flow at the package-accepting centres.

Bottom bar is a flat ruled bar with a top accent segment over the active tab and mono tab numbers (Home · Tests · Packages · Bookings · Profile); flow screens (centres → centre → review & pay → booking detail) hide it, and test detail swaps it for a flat bottom book strip (accession code + price, Add, Book now).

## Files

| File | Owns |
| --- | --- |
| `index.html` | The app shell: device frame, status bar, global header, static views, tab bar, sheets/modals |
| `css/app.css` | All tokens and styles (Ocean Breeze `:root`, shell, hero, cards, booking flow, sheets, device frame) |
| `js/data.js` / `js/centres.js` | Reference catalogue + demo centres (from the website repo, unchanged) |
| `js/app.js` | Router (`showView` + nav stack), renderers, basket, search sheet, booking flow, payments, auth, blog/FAQ/cities |
| `manifest.webmanifest` / `sw.js` / `icons/` | Installability: standalone display, app-shell offline cache, home-screen icons |
| `screenshots/` | README screenshots (home, search sheet, test detail, centres) |
| `skills/` | Installed rule-book skills (59) from MP-Design-Rull-Book |

Demo only: prices, people, centres and phone numbers are placeholders; no real payments or accounts leave the browser.

## Skills

59 skills are installed in `./skills/`, copied from [Manav9495/MP-Design-Rull-Book](https://github.com/Manav9495/MP-Design-Rull-Book) (commit `f91c3e2`): the nine `21st-*` skills, `apple-design`, `astryx`, `hallmark`, `unslop`, `gravitas`, `hairline-adopt/create`, and the `seo-*` family (`skills-lock.json` kept for provenance). Load any by mentioning `@<id>` in a prompt (e.g. `@hallmark redesign`, `@gravitas`). To refresh, re-copy `skills/` from that repo after `git pull` there.

New skills and updates are added to `skills/` first, then synced into the main rule book, [MP-Design-Rull-Book](https://github.com/Manav9495/MP-Design-Rull-Book).

## Going native later

This codebase is the fastest path to true iOS/Android store apps:

1. **Capacitor (fastest):** wrap this exact HTML/CSS/JS in a native shell (`npx cap add ios/android`), add store signing, and ship to the App Store / Google Play. No UI rewrite needed; add native plugins (push, payments, maps) as needed.
2. **React Native / Flutter (full rewrite):** rebuild the same screens natively for the best performance and platform features, reusing the design system and (future) backend API.

Either way, a real backend (auth, payments, bookings API) would replace the current `localStorage` demo storage before production.

## Licences

This repository is **mixed-license and source-available** - it is not open source.
The root [`LICENSE`](LICENSE) is the primary project licence (PolyForm Noncommercial 1.0.0); other Manav
Portfolio licences apply only to the content types described below, and
third-party material always keeps its original licence.

| Licence | How it applies to this project | Details |
| --- | --- | --- |
| ManavPortfolio Proprietary | Screens, flows, branding and copy in this repository are Manav Portfolio property. Educational and inspirational viewing is welcome; copying, redistribution or commercial reuse requires prior written permission. | [licensing-proprietary](https://manavportfolio.in/licensing-proprietary.html) |
| PolyForm Noncommercial | The website/application code in this repository may be run, copied and modified for noncommercial purposes. Commercial use requires prior written permission. | [licensing-polyform](https://manavportfolio.in/licensing-polyform.html) |
| CC BY-NC 4.0 | Applies to Manav Tyagi's original skill instructions and prompt collections; imported third-party skills keep their own licences (see THIRD-PARTY-NOTICES.md). | [licensing-cc-by-nc](https://manavportfolio.in/licensing-cc-by-nc.html) |
| CC BY-NC-ND 4.0 | Reference only — applies to original illustrations if any are added to this repository. | [licensing-cc-by-nc-nd](https://manavportfolio.in/licensing-cc-by-nc-nd.html) |

- Imported skills, libraries, fonts, icons and images keep their upstream licences
  and attribution - see [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).
- Skills are synced from the central
  [Manav Design Rule Book](https://github.com/Manav9495/MP-Design-Rull-Book);
  see [`RULE-BOOK.md`](RULE-BOOK.md).

For licensing or collaboration enquiries, write to
[contact@manavportfolio.in](mailto:contact@manavportfolio.in).

Copyright (c) 2026 Manav Tyagi · [manavportfolio.in](https://manavportfolio.in) · contact@manavportfolio.in

