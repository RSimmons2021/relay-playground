# Relay

**Live playground → [https://relay-playground-seven.vercel.app](https://relay-playground-seven.vercel.app/)**

[Open live demo](https://relay-playground-seven.vercel.app/) · [Policy violation (`#flagged`)](https://relay-playground-seven.vercel.app/#flagged) · [Timeout (`#timeout`)](https://relay-playground-seven.vercel.app/#timeout) · [Design notes](docs/design.md) · [Implementation review](docs/review.md)

A stream playground for exploring what a customer sees when an AI reply is checked in batches. An independent design engineering study of the [White Circle Python SDK](https://github.com/whitecircle/whitecircle-python). All data is synthetic. No credentials or API calls are required.

[![Relay showing a completed refund reply, scrubber event ticks, and the policy/SDK inspector](docs/relay.png)](https://relay-playground-seven.vercel.app/)

The liquid stream follows the same timeline as the transcript and CRT inspector. On first visit, a 4-step hand-drawn guided walkthrough steps through the checkpoint, withheld violation, timeout SDK check, and scrubber ticks (reopen anytime via **Tour**). Press `F` to expand the stream, `T` to switch themes, `M` to toggle opt-in sound, `1`–`3` to switch scenarios, `Space` to play/pause, or `?` for shortcuts. With reduced motion enabled, the playground opens on the settled result.

## Try it in 30 seconds

1. Open the [live playground](https://relay-playground-seven.vercel.app/) and step through the 4-step hand-drawn tour (or jump straight to [Timeout](https://relay-playground-seven.vercel.app/#timeout) and open the **SDK** tab to see `reply.result.outcome == "timeout"` highlighted live).
2. Switch to [Policy violation](https://relay-playground-seven.vercel.app/#flagged) (`2`). Expand **Personal information** or inspect the **Event log** — the stream halts at the flagged chunk boundary without ever releasing the withheld email address.
3. Scrub across the color-coded timeline ticks, click any event to pause there, or press `M` to hear the subtle tactile sound cues synced to the center shield.

The project began with [an SDK recipe that treated two outcomes alike](https://github.com/whitecircle/whitecircle-python/issues/9). The example uses the same passing prefix for both. Only the completion code can tell the interface whether to offer recovery.

## Run locally

Use Node 22.14 or later on the 22.x line and npm.

```sh
npm ci
npm run dev
```

- `npm run verify` runs the contract and player tests, type-checks and builds the static app.
- `npx playwright install chromium` followed by `npm run e2e` tests keyboard playback, recovery, clipboard, navigation, narrow layouts and axe checks. Use `CHROME_CHANNEL=chrome` to run installed Chrome instead. Set `BASE_URL` to check a deployed copy.
- `npm run storybook` shows the policy list in five states. `npm run build-storybook` produces a static catalog.

The timeline is illustrative. Policy checks come from fixed fixtures, and the 60-second idle period is compressed. Never send actual unchecked content to a browser using this pattern.
