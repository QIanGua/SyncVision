# SyncVision UI Spec (Industrial 2.0)

## Design Direction
- Industrial instrumentation look
- High information density with clear hierarchy
- Reduced global glow; focused accent highlights only

## Layout
1. Top bar: product identity, integrity badge, language switch
2. Left column:
   - Path control panel (source/destination/actions)
   - Stats cards (found/copied/skipped/errors)
3. Right column:
   - Transfer dashboard (ring + segmented bar + current file/speed)
   - Virtualized telemetry log console
4. Footer:
   - Runtime profile and session diagnostics

## Motion System
- Motion is meaningful, not decorative
- Spinner only for active transfer indicators
- `prefers-reduced-motion` branch disables animation/transitions

## Typography
- UI: `Space Grotesk` fallback stack
- Numeric/telemetry: `JetBrains Mono` fallback stack

## Color Tokens
- Brand: orange family for active transfer
- Success: green
- Warning: amber
- Error: red
- Neutral telemetry: blue/gray

## Interaction Rules
- Start disabled unless source and destination are valid
- Pause/Resume/Stop availability follows backend `backup-state`
- Source auto-selects detected card when current source becomes invalid
- Log timestamps are fixed at insertion time (no rerender drift)

## Responsiveness
- >=1180px: dual-column workstation layout
- <1180px: stacked layout with preserved control priority
- <840px: compact mode with wrapped footer diagnostics
