# robin.computer

The public product site for Robin: https://robin.computer/.

Static HTML, CSS and a small browser-only screenshot gallery. No dependencies,
analytics, external fonts, backend or connection to a private Robin instance.
The current product app icon and locally stored provider marks are reused.

## Content

- `/`: current product, an unsolicited travel-workflow preview in the actual Chat interface, a
  real Graph view centred on You, a gallery
  of real eight advanced scenario cards with synthetic data, sources,
  follow-through, permissions and explicit implementation status.
- `/architecture/`: processes, Postgres state/graph/search, model boundaries,
  approvals, event-driven work, recovery and external services.
- `/addons/`: presentation of the existing signed catalog snapshot.
- `/privacy/` and `/terms/`: public policies for Robin, including the Google connector.
  See [OAuth submission notes](docs/google-oauth.md) before submitting to Google.

The reference date is 2 December 2026. See [content review](docs/content-review.md)
for checked claims and important restrictions: mail execution remains dry-run,
order/speaker matching is shadow, semantic search is off and live flight
tracking is parked. Do not silently turn a planned capability into a claim.
All product examples use made-up names and messages. Captures use the real
SPA against a fresh throwaway database, never the owner's running instance.
Never use private account details or private app addresses on this site.
See [capture instructions](scripts/capture/README.md) and
`assets/screens/provenance.json` for the pinned app version and method.

The gallery advances every eight seconds while visible. Hover pauses it;
choosing a tab, swiping, using Previous/Next or focusing a control stops it
until Play. Reduced motion disables automatic playback. Without JavaScript,
all examples remain visible. Screenshots preserve UI fidelity without
pretending the public site is connected to a working assistant.

## Signed add-on catalog

`addons/index.json` and `index.json.sig` are one signed release artifact.
Do not edit either by hand or read/copy signing keys for a web design change.
The current snapshot is dated 21 November 2026, labelled on the page.

A separate authorized catalog release is built from the Robin repository:

```
robind addons index build deploy/addons-directory.json ../robin.computer/addons
```

Then render its HTML in this site's design:

```
node scripts/catalog-page.mjs
```

That renderer reads the published JSON only, never signs it, and does not
change its bytes or signature. `scripts/site-chrome.json` supplies the shared
header/footer; keep the static pages' chrome consistent with it.
Provider source credits/digests are under `assets/providers/`.

## Preview and checks

Use an installed Node 26+ and Chrome; no package installation is needed:

```
node --check assets/site.js
node scripts/catalog-page.mjs --check
node scripts/content-check.mjs
node scripts/browser-check.mjs
git diff --check
```

The browser check owns and stops a local fixture server and an isolated
headless browser. It checks phone/desktop widths, keyboard/touch interactions,
contrast, local assets, section links, swipe and gallery playback, reduced
motion, no-JS readability,
protected file digests and absence of external page requests. Set
`ROBIN_CHROME` for a different installed Chrome and `ROBIN_SCREENSHOTS` for
an artifact directory.

For an owner-requested interactive preview, serve the repo temporarily:

```
python3 -m http.server 8787 --bind 0.0.0.0
```

Open the serving host's port; over SSH use a port forward. Stop it afterwards.

## Publishing

GitHub Pages serves the root of `main`, over HTTPS with the custom domain in
`CNAME`. A push to `main` publishes: keep review changes on a topic branch until
the owner approves publication. After approval, validate, integrate current
`main`, push, wait for Pages and verify deployed HTML/assets.

Preserve `oauth/fastmail.json`, `link/fastmail/index.html`, `CNAME` and
`.nojekyll`. Sign-in infrastructure is independent of the product site.
The owner-private Sites preview (sibling `robin-landing-preview`) is optional;
retain its existing identity if explicitly used. Do not copy sign-in files
or CNAME to it. This repository remains the source of truth.
