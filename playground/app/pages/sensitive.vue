<script setup lang="ts">
definePageMeta({
  supabaseMfa: 'required',
})

const { currentLevel, isVerified } = useSupabaseMfa()
</script>

<template>
  <div>
    <p>This page requires an aal2 session regardless of the global MFA mode.</p>
    <p>Current level: {{ currentLevel }} (verified: {{ isVerified }})</p>
  </div>
</template>
