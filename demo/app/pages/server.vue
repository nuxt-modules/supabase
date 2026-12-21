<script setup lang="ts">
const { data, status, refresh } = await useFetch('/api/tasks', { headers: useRequestHeaders(['cookie']) })
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="text-sm text-toned leading-relaxed">
      This page fetches your tasks from a Nitro server route that queries Postgres with
      <code class="font-mono text-highlighted">serverSupabaseClient(event)</code>, using the session from your cookies.
    </p>

    <div class="rounded-lg bg-night ring ring-default overflow-hidden">
      <div class="flex items-center justify-between gap-3 px-3 py-2 border-b border-white/10 font-mono text-xs">
        <span class="inline-flex items-center gap-2 text-white/80">
          <UBadge
            :label="status === 'error' ? 'ERROR' : '200 OK'"
            :color="status === 'error' ? 'error' : 'primary'"
            variant="subtle"
            size="sm"
          />
          GET /api/tasks
        </span>
        <span class="inline-flex items-center gap-2 text-white/50">
          {{ data?.length ?? 0 }} rows
          <UButton
            color="neutral"
            variant="link"
            size="xs"
            square
            icon="i-lucide-refresh-cw"
            class="text-white/60 hover:text-white"
            :loading="status === 'pending'"
            aria-label="Refetch"
            @click="refresh()"
          />
        </span>
      </div>
      <pre class="p-4 max-h-96 overflow-auto font-mono text-xs leading-relaxed text-white/85">{{ JSON.stringify(data, null, 2) }}</pre>
    </div>
  </div>
</template>
