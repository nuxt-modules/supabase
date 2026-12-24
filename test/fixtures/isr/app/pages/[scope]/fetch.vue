<script setup lang="ts">
// The API route has no `isr` rule of its own, Nuxt forwards the cookies of the page request to it
const { data: email } = await useFetch('/api/me')
</script>

<template>
  <p>{{ email }}</p>
</template>
