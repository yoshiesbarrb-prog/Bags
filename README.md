# Fold-over Bag Pattern Generator

A local-first React app for generating adjustable SVG sewing patterns for a simple fabric book bag with a fold-over flap, side gusset strip, optional zipper seam, alignment notches, closure placement marks, A4/A3 print layouts, SVG download, and browser-side PDF export.

## Run Locally

```bash
npm install
npm run dev
```

The app runs entirely in the browser. There is no backend, database, or paid API dependency.

## Publish to GitHub Pages

This project includes a GitHub Actions workflow at `.github/workflows/deploy.yml`. After the repo is pushed to GitHub, enable Pages with **Settings > Pages > Source > GitHub Actions**. Every push to `main` will build the app and deploy the `dist` output.

For a custom domain, add it in **Settings > Pages > Custom domain** after the first deployment succeeds, then point your domain DNS at GitHub Pages.

## Geometry Logic

All pattern math is calculated in millimeters in `src/utils/geometry.js`. Inches are converted only at the input boundary.

- Body panel width: `book width + 2 * seam allowance`
- Body panel height: `book height + 2 * seam allowance`
- Front panel and back body area are symmetrical.
- Fold-over flap height: `book height * flap percentage`
- Flap design can be straight, angled in, rounded, or a full curve. The shape depth slider controls the angle inset or corner radius, angled-in flaps can also have adjustable curved edges, and the selected outline is used for SVG, print, and PDF output.
- Optional zipper allowance: a deterministic extra band under the flap, with dashed zipper seam lines shown in the SVG.
- Optional alignment notches mark center points, side matches, and gusset fold matches so printed pieces are easier to assemble.
- Closure marks can be hidden or shown as magnetic snap, button, or velcro placement guides on both the flap and front receiver position.
- Gusset strip depth: `book thickness * gusset multiplier + 2 * seam allowance`
- Gusset strip length: `front body height + back body height + bottom body width`
- The 50 mm scale check square is always included for print calibration.

`src/utils/layoutEngine.js` keeps pieces non-overlapping. Workspace mode flows pieces onto rows. Print-ready mode packs pieces inside the selected A4 or A3 portrait pages and creates more pages when needed. Fit-to-page scaling only scales down enough for oversized pieces to fit on a page.

## Project Structure

```text
src/
  components/
    ControlsPanel.jsx
    ExportTools.jsx
    PatternCanvas.jsx
  utils/
    geometry.js
    layoutEngine.js
  App.jsx
  main.jsx
```

## Extending Pattern Types

Add a pattern type by extending `DEFAULT_SETTINGS.patternType`, adding pieces in `calculatePattern`, and rendering any piece-specific annotations in `PatternCanvas`. The layout engine works from piece rectangles, so most new flat pattern pieces only need `width`, `height`, `name`, and metadata.
