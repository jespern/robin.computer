# Product captures

These are captures of the actual Robin SPA at commit `4dd85346`, with its
unmodified production CSS and components. The menu, bottom phone navigation,
composer and cards are not HTML approximations. All conversation, weather,
reminder and proposal data is invented. The sample call uses a reserved
fictional US number. Vendor labels belong to the actual component; no vendor
was called to generate the example weather or call proposal.

`public_site_capture_test.go` is a purpose-built capture fixture, not a
product change. It creates a new store inside Robin's isolated test Postgres,
seeds synthetic data and runs the normal app API. A fake ready model is
never invoked; the test-local gate serves read-only synthetic renderings and
rejects every write. It has no provider, vendor login or actuator connection.
`capture.mjs` refuses non-loopback or non-fixture servers and checks that the
browser made no external requests and displayed no private identity or ids.

To reproduce with an existing checkout of Robin, an installed supported
Node/Chrome and its matching web dependencies (no upgrade required):

1. Make a detached topic worktree at the pinned app commit.
2. Copy `public_site_capture_test.go` into its `internal/api/` directory.
3. Build the actual SPA with `npm --prefix web run build`.
4. From that worktree, run this package-scoped fixture (use absolute paths
   for the environment variables):

```sh
ROBIN_TEST_CPUS=2 GOMAXPROCS=2 GOFLAGS='-mod=vendor -p=2' \
ROBIN_CHROME=/path/to/chrome \
ROBIN_SITE_CAPTURE_SCRIPT=/path/to/site/scripts/capture/capture.mjs \
ROBIN_SITE_CAPTURE_OUT=/tmp/robin-actual-ui \
ROBIN_SITE_SCENARIOS=/path/to/site/scripts/capture/scenarios.json \
nice -n 10 scripts/with-test-postgres.sh \
  go test -count=1 -v -run '^TestPublicSiteCapture$' ./internal/api
```

The fixture and browser terminate and the temporary Postgres is removed.
Do not point this script at the private app. The page screenshot includes no
browser address bar. Individual cards are clipped by Chrome from the actual
rendered page; no app stylesheet is overridden or screenshot content edited.

Use the full desktop/phone Chat views in the homepage picture. For card
examples, use the `detail` crops (760px layout) and the phone crops (393px)
so small text remains readable. Keep intrinsic image/source dimensions in
the HTML correct and copy the provenance record with the images. Review
every image visually before publishing; the programmatic privacy check is
only an additional guard.

The hero is an unsolicited travel notice, with no user turn and no tool
trace. The fixture asserts both. The Australia trip includes a hotel night
in Singapore, where the six-month passport rule applies; the public caption
marks the full flight-monitoring/research workflow as a planned preview.
Routes, traffic estimates, appointment and contact details are synthetic.
The normal notice actions and a proposed consulate call are used, with all
fixture gate writes refused.

The Graph view uses real source records and the real GraphService traversal,
with You as the existing owner node. Its captures use reduced motion to show
the settled layout. There are no fake graph responses or edited graph nodes.

The selected eight scenario cards are seeded from scenarios.json through
PutNotice, then captured from the real NoticeCard component at desktop and
phone widths. They illustrate workflows; no model, research, call or
external action executes to produce a sample. The initial unsolicited
travel card and graph captures remain separate from this scenario gallery.
