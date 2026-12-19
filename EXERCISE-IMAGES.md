# Exercise image implementation – 19 December 2026

Scope: five exercise programs, five exercises each. Each exercise has an original AI-generated photorealistic start and movement/end position (50 views). No user photos, avatars or external image servers. The five 1000 × 1500 WebP files contain a 2-column × 5-row grid of 500 × 300 views. CSS clips each view into a separate labeled frame, stacked on narrow screens. The workout timer selects the corresponding row; during a rest interval the next exercise is shown. No misleading next-exercise image on the final rest. A versioned service-worker cache lists all the images.

The original chest-stretch and tandem-stance pictures were visually ambiguous and were replaced. The chest stretch was changed to a seated chest stretch to match its new image. The pelvic-tilt movement is small; use the accompanying text. The images are visually inspected AI-generated illustrations, **not an anatomical or physiotherapist-certified reference**. A visible warning remains in the app. No formal anatomical validation has been completed.

Technique references consulted (descriptions synthesized; no third-party images copied):
- https://www.cuh.nhs.uk/patient-information/back-mobility-exercises/
- https://www.nhs.uk/live-well/exercise/strength-exercises/
- https://www.nhs.uk/live-well/exercise/sitting-exercises/

## Executed locally
`node tests/exercise-photos-logic.cjs` (Node + sharp)
- 50/50 actual WebP tile decodes; all 25 sets contain two pixel-distinct views.
- 25/25 exercise pairs and 50/50 start/end mapping checks in simulated DOM using actual workout script.
- 20/20 rest previews for the first four transitions in each program.
- Final-rest and end hide conditions pass.
- Simulated service-worker install lists 8 existing local resources including all 5 photo sheets.

The real browser test `tests/exercise-photos.cjs` is included but **not passed/executed**: the environment's Chromium launcher points to a missing executable (`/usr/lib/chromium/chromium`). A genuine browser / Safari / iPhone offline test and formal anatomical review are outstanding. Those are release gates, not silently counted as success.

No old repository used. No personal data in tests.
