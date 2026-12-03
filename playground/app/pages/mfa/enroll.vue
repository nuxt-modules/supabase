<!-- eslint-disable no-console -->
<script setup lang="ts">
const supabase = useSupabaseClient()
const redirectInfo = useSupabaseCookieRedirect()

const factorId = ref<string | null>(null)
const qrCode = ref<string | null>(null)
const code = ref('')
const error = ref<string | null>(null)

const enroll = async () => {
  error.value = null
  const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: 'totp' })
  if (enrollError) {
    error.value = enrollError.message
    return
  }
  factorId.value = data.id
  qrCode.value = data.totp.qr_code
}

const verify = async () => {
  if (!factorId.value) return
  error.value = null

  const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
    factorId: factorId.value,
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
    <h1>Enroll MFA</h1>
    <button
      v-if="!qrCode"
      @click="enroll"
    >
      Enroll TOTP factor
    </button>
    <template v-else>
      <img
        :src="qrCode"
        alt="TOTP QR code"
      >
      <input
        v-model="code"
        inputmode="numeric"
        autocomplete="one-time-code"
        placeholder="6-digit code"
      >
      <button @click="verify">
        Verify
      </button>
    </template>
    <p v-if="error">
      {{ error }}
    </p>
  </div>
</template>
