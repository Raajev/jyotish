# Reference values

Automated: `node test/verify.mjs` (must print 0 failed after any calculation change).

## Reference chart: India independence

15 Aug 1947, 00:00 IST (= 14 Aug 1947 18:30 UT), Delhi 28.6667 N, 77.2167 E, Lahiri, mean node.

Computed by this app (matches published charts and Jagannatha Hora):

| Body | Longitude | Sign | Nakshatra |
|------|-----------|------|-----------|
| Lagna | 37.77 (7 46 Taurus) | Taurus | Krittika |
| Sun | 117.99 (27 59 Cancer) | Cancer | Ashlesha |
| Moon | 93.98 (3 59 Cancer) | Cancer | Pushya |
| Rahu | 35.07 (5 04 Taurus) | Taurus | Krittika |

Birth mahadasha: Saturn.

## Anchors

- Tropical Sun = 0.000 deg at 2000-03-20 07:35 UT (equinox)
- Lahiri ayanamsa at J2000 = 23.857 deg (23 51')
- Sidereal Sun ~0 deg Aries on Mesha Sankranti (14 Apr)

## Published charts of well-known people

`reference-charts.json` holds the inputs, source links and positions read on 2026-12-30.
They test the calculation, not whether the birth time is true.

- DrikPanchang (5 charts): planets within 60", all D9 signs equal. The gap is the same for
  every planet in a chart (7-42"), so it comes from the ayanamsa: Swiss Ephemeris mode 44
  (Lahiri VP285) plus nutation reproduces DrikPanchang to about 2".
- AstroSage (9 charts): lagna within 60". Its planets are less exact (Saturn is 6' off for
  Indira Gandhi), so they are not tested.
- DrikPanchang's lagna is 10-18' higher than this app. This app agrees with AstroSage and
  with the textbook formula (3"). The cause of the DrikPanchang gap is not known.
- Time zones: this app and DrikPanchang use the historical offset (India was +6:30 in
  1942-45). AstroSage's celebrity pages use +5:30, which moves the lagna.

## Manual cross-check procedure

Pick any birth data, compute on the site, compare with DrikPanchang
(settings: Lahiri ayanamsa, mean Rahu) or Jagannatha Hora:
planet signs and degrees (within 1'), lagna (within 20'), navamsa placements,
mahadasha start dates (within a day; small differences come from the
365.25-day dasha year convention).
