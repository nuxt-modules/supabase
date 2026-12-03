<!-- eslint-disable no-console -->
<script setup lang="ts">
const supabase = useSupabaseClient()
const { currentLevel, nextLevel, needsChallenge, failed } = useSupabaseMfa()
const redirectInfo = useSupabaseCookieRedirect()

const code = ref('')
const error = ref<string | null>(null)

const verify = async () => {
  error.value = null

  const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors()
  if (factorsError) {
    error.value = factorsError.message
    return
  }

  const factor = factors.totp[0]
  if (!factor) {
    error.value = 'No TOTP factor enrolled'
    return
  }

  const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
    factorId: factor.id,
    code: code.value,
  })
  if (verifyError) {
    error.value = verifyError.message
    return
  }

  return navigateTo(redirectInfo.pluck() || '/')
}
</script>

<template>
  <div
    style="
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      height: 100vh;
      gap: 20px;
    "
  >
    <h1>MFA Challenge</h1>
    <div>Current level: {{ currentLevel }} / next level: {{ nextLevel }}</div>
    <div v-if="failed">
      Your session could not be verified. Reload the page or sign in again.
    </div>
    <div v-else-if="!needsChallenge">
      No challenge required.
      <NuxtLink to="/">Go to home page</NuxtLink>
    </div>
    <template v-else>
      <input
        v-model="code"
        inputmode="numeric"
        autocomplete="one-time-code"
        placeholder="6-digit code"
      >
      <button @click="verify">
        Verify
      </button>
      <p v-if="error">
        {{ error }}
      </p>
    </template>
  </div>
</template>
