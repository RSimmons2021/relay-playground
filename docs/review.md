# Review the release boundary

Start with **Timeout**. The refund sentence looks complete. The status under it tells the customer the connection stopped. Choose the early timeout to see the recovery action with an empty transcript. Retry replaces the old run. For the opposite case, switch to **Policy violation** and expand Personal information. The log exposes a chunk index, never its withheld contents.

## Reviewer guide

1. [Trace projection](../src/stream.ts) is the only path from a simulated append to the transcript. A passing watermark drains the ordered pending map. An ignored chunk is dropped, and a flag or completion stops further releases. [Contract tests](../src/stream.test.ts) cover each boundary.
2. [Playback](../src/usePlayback.ts) separates the playhead from stream outcomes. A seek rebuilds state from the beginning. A generation counter invalidates old timer callbacks on pause or retry. See [clock tests](../src/usePlayback.test.ts).
3. [Inspector and conversation](../src/Details.tsx) consume the same projection. Only the inspector sees the event metadata. The [flow drawing](../src/Flow.tsx) is decorative and the stage also gives the result in words.
4. [Browser tests](../tests/playground.spec.ts) exercise replay, the clipboard, both timeout paths, policy details, navigation, keyboard controls and four viewport widths. They also check the initial themes with axe. Test with a screen reader before claiming conformance.

## Inspect the liquid scene

In the event log, select the first passing check. Expand the stream and use the arrow keys to step across the verdict. The right reservoir gains color only once the transcript receives text. Escape restores the log at the same position. Compare the two timeout paths. The first retains the released prefix and the second keeps the right reservoir dim.

[Motion tests](../src/flowState.test.ts) pin the verdict timing and reduced-motion behavior. The renderer takes only derived visual state. It has no access to the withheld strings. The fluted surface is a CSS overlay and the shield and labels remain readable independently of the drawing.

## Operating limits

Only the scripted scenarios are supported. Frame order, contiguous positive integer chunk IDs and the known policy set are fixture constraints. Because a browser can inspect every fixture, the sample address must remain synthetic. For real support data, enforce release and redact logs on a trusted server. Never ship raw output in the browser bundle.

A timeout is compressed for demonstration. Droplet sizes and travel times have no calibrated scale. The SDK provides flagged policies, while the illustrative list of active rules comes from this demo. No model runs, no actual policy classification takes place and no customer conversations are stored.

## Initial dependency review

Dependency-Reason: This new repository has no existing UI stack. React, TypeScript and Vite build the client. Radix handles keyboard and focus behavior for the dialog, tabs and speed picker. Tailwind provides layout utilities, Lucide provides icons, and Fontsource keeps fonts local. Vitest, Playwright, axe and Storybook exercise the protocol, accessibility and component states without a backend.

Scenario-Change-Reason: The initial release creates and locks the browser suite entry point. This is its first appearance in history. The script runs every Playwright spec, and its contents have been unchanged since the lock was created.
