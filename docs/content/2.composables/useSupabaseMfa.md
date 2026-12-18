---
title: useSupabaseMfa
description: Reactive Authenticator Assurance Level (MFA) state of the current user
---

The `useSupabaseMfa` composable exposes the [Authenticator Assurance Level](/getting-started/mfa) of the current session. Use it to build the challenge page, step-up UI (only show sensitive actions on `aal2`) or a custom middleware.

```vue
<script setup>
const { currentLevel, nextLevel, failed, isVerified, needsChallenge, refresh } = useSupabaseMfa()
</script>
```

## Return Values

- `state`: the raw reactive [`MfaState`](#mfastate).
- `currentLevel`: AAL of the current access token (`'aal1'`, `'aal2'`, or `null` without session and before the state was resolved). On the server it is read from the verified `aal` JWT claim, on the client from the current session.
- `nextLevel`: the highest level the user can reach. `'aal2'` when a verified factor exists. `null` while the factors have not been resolved yet.
- `hasVerifiedFactors`: whether at least one verified factor is enrolled, `null` while unresolved.
- `failed`: `true` when the factors could not be resolved because of an error. The state then fails closed, `nextLevel` is `'aal2'`.
- `isVerified`: `true` when the session is `aal2`.
- `needsChallenge`: `true` when the session is `aal1` while a verified factor exists, the user has to complete the challenge.
- `refresh(options?)`: re-resolve the state from the current session and return it. On the client the factors are read locally, no network request is made. On the server `options.verifyFactors` (default: the [`mfa.verifyFactorsOnServer`](/getting-started/introduction#mfa) option) controls whether the user is fetched from Supabase Auth.

### `MfaState`

```ts
interface MfaState {
  currentLevel: 'aal1' | 'aal2' | null
  nextLevel: 'aal1' | 'aal2' | null
  hasVerifiedFactors: boolean | null
  failed: boolean
}
```

## Population

When the [`mfa`](/getting-started/introduction#mfa) option is enabled, the auth middleware populates the state on every navigation of a signed-in user, so the values are available right away in your pages:

- On enforced routes and on the `challenge` and `enroll` routes the state is complete.
- On routes where the level is not enforced (`supabaseMfa: false`, excluded routes) no request is made to Supabase Auth. During SSR of an `aal1` session only `currentLevel` is known there, `nextLevel` and `hasVerifiedFactors` are `null` until you call `refresh()`. After a client-side navigation the state is complete.

On the client the state follows the session: signing in or out, a token refresh and a verified challenge update it automatically, there is no need to call `refresh()` after `challengeAndVerify()`. Without a session it is reset.

When `mfa` is disabled, call `refresh()` first, as in the example below.

```vue [pages/settings.vue]
<script setup>
const { isVerified, needsChallenge, refresh } = useSupabaseMfa()

await refresh()
</script>

<template>
  <div>
    <NuxtLink
      v-if="needsChallenge"
      to="/mfa/challenge"
    >
      Verify your second factor to manage your account
    </NuxtLink>
    <DangerZone v-else-if="isVerified" />
  </div>
</template>
```

## Step-up per route

Require `aal2` on a single page, regardless of the global `mode`:

```vue [pages/billing.vue]
<script setup lang="ts">
definePageMeta({
  supabaseMfa: 'required',
})
</script>
```

Set `supabaseMfa: false` to exempt a page from the MFA check.
