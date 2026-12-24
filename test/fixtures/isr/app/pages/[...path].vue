<script setup lang="ts">
// A page that reads the user with the client, not only from the session state
const client = useSupabaseClient()
const { data: email } = await useAsyncData('email', async () => (await client.auth.getUser()).data.user?.email ?? 'signed out')
</script>

<template>
  <p>{{ email }}</p>
</template>
