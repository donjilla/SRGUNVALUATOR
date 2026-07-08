# SurvivalReady Firearm Valuation Desk

An internal tool for staff to log a market value estimate on a used firearm, with
AI-assisted research via Claude.ai (no API billing required) and a shared ledger.

## What it does

- Staff enter make/model/caliber/condition/etc., and optionally attach a photo for
  their own reference.
- **"Build research prompt"** generates a ready-to-use research prompt from those
  details. Copy it (one click) and paste it into a normal Claude.ai chat — free
  or whatever plan you're already on. Attach the photo there too if you want a
  condition read.
- Paste Claude's answer back into the "Log what Claude found" fields (low/high
  estimate, confidence, notes) and hit **Save to ledger**.
- Every saved valuation lands in a shared ledger table (visible to everyone using
  the app), so you build a running history over time.
- There's also an optional "Other reference value" field, in case someone wants
  to log a Blue Book (or any other) number alongside the AI estimate.

## Why it works this way

This app does **not** call the Anthropic API on its own — there's no ANTHROPIC_API_KEY
to configure, and nothing to fund. Anthropic's API is metered pay-per-token with no
ongoing free tier, and a Claude.ai subscription doesn't cover or discount API usage
(they're billed separately). Routing the research step through a regular Claude.ai
chat instead means it rides on a plan you may already have (or the free chat tier),
at the cost of one manual copy/paste per lookup instead of a single click.

If that trade-off ever stops being worth it — say, if you want the whole flow to be
one click again — I can wire the automatic version back in; it just needs an
Anthropic API key added as an environment variable and billing enabled on that account.

## About Blue Book of Gun Values

Blue Book of Gun Values is a closed, subscription-based database — there's no
public API for pulling their pricing into a third-party app, and their data is
copyrighted, so this tool can't scrape or reproduce it. (Their one official
integration is with Three Circle Software's "Gun StoreMaster" FFL software, a
separate paid product.) The "Other reference value" field is there if staff want
to log a Blue Book number they looked up separately.

## One-time setup

### Deploy to Netlify

**Option A — drag and drop (fastest):**
1. Go to [app.netlify.com/drop](https://app.netlify.com/drop)
2. Drag the whole `gun-valuator` folder onto the page (make sure `npm install`
   has been run first — see note below — so `node_modules` is included)
3. Netlify gives you a live URL immediately

**Option B — via Git (recommended for ongoing edits):**
1. Push this folder to a GitHub repo
2. In Netlify: **Add new site → Import an existing project** → pick the repo
3. Build settings are already defined in `netlify.toml` — no changes needed, and
   Netlify will run `npm install` automatically

That's it — **no environment variables to add.** The only dependency is
`@netlify/blobs`, which powers the shared ledger and works automatically on any
Netlify-hosted site at no extra cost for normal usage volumes.

### (Recommended) Restrict access

This app has no login system — anyone with the URL can use it and see the ledger.
Fine for a private link internally; for a real gate, Netlify's **Site
configuration → Visitor access → Password protection** (paid plans) is the
easiest option, or ask me to add Netlify Identity for per-employee logins.

## Local development

```bash
npm install -g netlify-cli
cd gun-valuator
npm install
netlify dev
```

Runs the site and the ledger function together at `http://localhost:8888`.

## Notes / limits

- Photos are stored inline with each ledger record (resized client-side), which
  keeps things simple for normal use. If the ledger grows very large with lots of
  photos, it's worth moving photos to their own Blob store — ask me if you want
  that upgrade later.
- The logged estimate is only as good as what gets pasted back in — it's a
  research aid and a record-keeping tool, not a legal or insurance appraisal.
