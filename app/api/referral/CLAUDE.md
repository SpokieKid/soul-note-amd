# api/referral/
> L2 | Parent: /CLAUDE.md

Soul Letter (灵书) referral system — paid users generate personalized invitation cards for friends.

## Member List

- `generate/route.ts`: POST — create Soul Letter (poetic code + soul insight), 5/month limit, 72h expiry
- `codes/route.ts`: GET — list user's referral codes with status (active/redeemed/expired) + monthly usage

## Data Flow

```
POST /generate → auth check → paid plan gate → monthly limit check
  → generateSoulInsight() → generatePoeticCode()
  → INSERT invitation_codes (plan_type='referral_trial')
  → INSERT referral_events('generated')
  → return { code, insight, expiresAt }

GET /codes → auth check → SELECT invitation_codes WHERE generated_by
  → enrich with status (active/redeemed/expired) → return array
```

## Dependencies

- `lib/soul-insight.ts`: AI insight generation from diary mood patterns
- `lib/referral-code.ts`: Poetic code format generator (灵-XX-NN)
- `lib/supabase/server.ts`: Server-side Supabase client

[PROTOCOL]: Update this header on changes, then check CLAUDE.md
