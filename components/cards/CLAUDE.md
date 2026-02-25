# components/cards/
> L2 | Parent: /CLAUDE.md

Shareable card components rendered as DOM for html-to-image capture.
All visual styles use **inline `style={{}}`** with hardcoded hex values — html-to-image cannot resolve CSS custom properties.

## Member List

- `soul-portrait.tsx`: SoulPortraitCard (375x500, 3:4) — AI-generated persona card from diary analysis
- `diary-share-card.tsx`: DiaryShareCard (375x560, ~2:3) — single diary entry share card with light/dark theme
- `soul-letter-card.tsx`: SoulLetterCard (375x500, 3:4) — referral invitation card with soul insight + poetic code

## Conventions

- Fixed pixel dimensions (no responsive scaling) — consumer is html-to-image at 3x pixelRatio
- Tailwind for layout only (`flex`, `items-center`), all colors/fonts/sizes inline
- Paper texture SVG overlay for brand warmth
- Font: LXGW WenKai primary, PingFang SC fallback

[PROTOCOL]: Update this header on changes, then check CLAUDE.md
