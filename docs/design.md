# Relay · Stream playground

Richard Simmons · Independent design study · December 2026

## Question

Can a support engineer tell whether a plausible sentence is the end of a reply? In [SDK issue 9](https://github.com/whitecircle/whitecircle-python/issues/9), a passing batch followed by a timeout produced the same visible text as a finished reply. The recipe exposed no client message at all on an early timeout. Test both cases without requiring a key or a minute of waiting.

## Interaction and visual decisions

Use a single transport for the customer transcript, the policy inspector and a visual explanation of the handoff. A chat alone hides the decision. A raw event log alone hides the consequence. A three-stage flow above two aligned panels lets a reviewer compare both. The stream narrows at a central checkpoint. Its two sides illustrate the handoff, not token counts or measured latency. Icons and words carry status even without color, following the concern in [Halo issue 483](https://github.com/whitecircle/halo/issues/483).

Geist for text and Geist Mono for timestamps. Paper #f7f8fa, ink #171920, night #10111b, violet #ad95ff, mint #63e7cd. Keep motion inside the player and respect reduced motion. On narrow screens, put the transcript before diagnostics. Use native scrub controls, keyboard tabs, visible focus and a return path after an interruption. Reserve the live region for meaningful changes.

## Contract and trust

Data comes from synthetic local traces shaped like [SDK 0.2.0](https://github.com/whitecircle/whitecircle-python/blob/79859ece767f72313bb37308cc13df85db3426ae/src/whitecircle/types/streaming.py) and its [test server](https://github.com/whitecircle/whitecircle-python/blob/79859ece767f72313bb37308cc13df85db3426ae/tests/test_streaming.py). Keep timing and illustrative policy metadata outside the wire frames. Only a passing check can advance the released prefix. A timeout is a terminal outcome even when flagged is false. The demo uses no personal data, credentials, durable history or network decisions. A production implementation would need a server to own policy enforcement and transmit only released text.

Seek recomputes from the start. Pause, switch, retry and replay must cancel the previous clock. Retry starts a fresh successful fixture, never appends a duplicate prefix. No collaboration, editing or real classifier. No stored sessions to migrate. Revert by restoring the previous static deployment.

## Review plan and budgets

Single initial release, split into independently reviewable commits for the contract and tests, player, inspector and interaction, visual system, then verification and documentation. No upstream PR. Keep each concern under 400 hand-written lines.

Run tests against the exposed reducer first. Cover pre-release timeout, partial timeout, rejected text, seeking, late frames and clean retry. Then test keyboard, reduced motion, theme contrast, mobile width and deployment. Target under 150 KB compressed app JavaScript and one paint per frame at most. A reviewer should be able to compare two outcomes in 30 seconds. Revisit after the first usability session if they mistake the simulation for a real check or miss an interrupted reply. No user study has run.
