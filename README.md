# Relay

A stream playground for exploring what a customer sees when an AI reply is checked in batches. An independent design engineering study of the [White Circle Python SDK](https://github.com/whitecircle/whitecircle-python). All data is synthetic. No credentials or API calls are required.

**[Open the playground](https://relay-playground-seven.vercel.app/)** · [Design notes](docs/design.md) · [Review the implementation](docs/review.md)

![Relay showing a completed refund reply and the three policy checks](docs/relay.png)

The liquid stream follows the same timeline as the transcript. Use **Expand stream** to fill the window, then **Escape** to restore the conversation and inspector. With reduced motion enabled, the playground opens on the result.

## Try it in 30 seconds

1. Open [Timeout](https://relay-playground-seven.vercel.app/#timeout). The first sentence sounds complete, but the stream stopped before the return instructions arrived. Try the early timeout, then retry to see a fresh reply.
2. Switch to [Policy violation](https://relay-playground-seven.vercel.app/#flagged). Expand **Personal information**. The event log gives the reason and chunk boundary without reproducing the withheld address.
3. Select an earlier event to pause there. Move the timeline with the arrow keys, or press Space outside a control to toggle playback.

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
