# Jyotish Kundali Calculator

Static, mobile-friendly Vedic astrology calculator. Computes lagna kundali (D1),
navamsa (D9) and 14 other divisional charts, planetary positions, panchanga at birth,
Vimshottari dasha to three levels, current transits and Sade Sati dates from birth date,
time, and place. A second page (`match.html`) scores 36-guna matching, shows the textual
exceptions as notes, and checks Manglik. Calculations only, no predictions.

People can be saved in the browser (localStorage) and moved with an exported JSON file.
Saved details are never uploaded. Exported files hold birth details: do not commit them.

Everything runs in the browser; the only network call is city lookup
(Open-Meteo geocoding). With manual coordinates it works fully offline.

## Conventions

- Ayanamsa: Lahiri (Chitrapaksha), Swiss Ephemeris version by default. A dropdown offers
  DrikPanchang's version (Swiss mode 44, Lahiri VP285, plus nutation), up to about 45" lower
- Paya: Moon's house from the lagna (1/6/11 gold, 2/5/9 silver, 3/7/10 copper, 4/8/12 iron)
- Houses: whole sign, North Indian chart style
- Rahu: mean node; Ketu = Rahu + 180
- Dasha dates: 365.25-day years by default, or calendar years/months/days (selectable);
  shown in birth-place time
- Boundary notes: Moon and planets within 90" of a pada boundary, Lagna within 60 s of birth time
- Vara: Vedic day, sunrise to sunrise (upper limb with refraction); calendar day if the
  Sun does not rise
- Dignity: exalted, debilitated, own, else natural friendship with the sign lord; not given for Rahu/Ketu
- Divisional charts: Parashari rules (D2 uses only Leo and Cancer)
- Sade Sati: Saturn in the 12th, 1st and 2nd sidereal signs from the Moon
- Varna (Moon sign), Yoni, Gana and Nadi (Moon nakshatra): as in Muhurta Chintamani 6.22, 6.25-26, 6.29, 6.34
- Matching: Vashya and Yoni points from the Maitreya tables, Gana points from the Kedar Datt Joshi
  edition of Muhurta Chintamani (p. 340), Graha Maitri 5/4/3/1/0.5/0; tables vary between sources
- Exceptions for Nadi, Gana and Bhakoot (Muhurta Chintamani 6.32, 6.33, 6.37) are notes only and
  never change the total. The Tara and Vashya route in 6.32 is not checked
- Manglik: Mars in 1, 4, 7, 8 or 12 from the lagna, also shown from the Moon and Venus
- Combust within (degrees from Sun): Moon 12, Mars 17, Mercury 14 (12 retrograde), Jupiter 11,
  Venus 10 (8 retrograde), Saturn 15

## Run locally

```
python -m http.server 8000
```

Open http://localhost:8000 (WASM does not load over file://). To check the
mobile layout, open http://YOUR-LAN-IP:8000 from a phone on the same network.

## Verify calculations

```
node test/verify.mjs
```

Checks ephemeris anchors (equinox, ayanamsa, Mesha Sankranti), a published
reference chart (India independence 1947), published charts of 11 well-known people
(DrikPanchang and AstroSage, in test/reference-charts.json), historical time zones,
and navamsa/dasha/panchanga/divisional/Sade Sati/matching math.
See test/expected.md.

## Deploy

Push to GitHub, enable Pages (Settings > Pages > Deploy from branch, root).
No build step.

## Licensing

Planetary calculations use the [Swiss Ephemeris](https://www.astro.com/swisseph/)
(Astrodienst AG), vendored as a WASM build from the `swisseph-wasm` npm package
(GPL-3.0). This project is therefore GPL/AGPL-licensed; commercial use of Swiss
Ephemeris requires a license from Astrodienst.
