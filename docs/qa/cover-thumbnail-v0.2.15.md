# Session Board cover thumbnail

## Result

The Orca Plugins detail page displays its cover in a frame close to 1.6:1. The previous cover was 1590×810 (1.96:1), so the page clipped its left and right edges. The replacement is 1600×1000 (1.6:1). It preserves the full original screenshot at native size and extends its matching background above and below, keeping all three board columns visible in the listing frame.

## Browser check

The Orca built-in Browser was used because it is the project’s preferred browser for web UI checks. The public Session Board detail page was captured at v0.2.14 to inspect the current frame and clipping. The replacement was then rendered in a local preview using the same 1.6:1 frame and `object-fit: cover`; all content at both horizontal edges remained visible.

| State | Capture |
| --- | --- |
| Before, public detail page | [cover-before-v0.2.14.png](cover-before-v0.2.14.png) |
| After, 1.6:1 preview | [cover-after-preview-v0.2.15.png](cover-after-preview-v0.2.15.png) |

The public site still showed v0.2.14 during this check. The new release and Community catalog propagation must be read back after publication.
