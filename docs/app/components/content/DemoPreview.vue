<template>
  <div class="not-prose">
    <div class="relative rounded-xl bg-elevated/40 p-1 shadow-xs ring ring-default">
      <div class="flex h-9 items-center justify-center gap-1.5 font-mono text-xs text-muted">
        <UIcon
          name="i-lucide-lock"
          class="size-3"
        />
        supabase-demo-gamma.vercel.app
        <UIcon
          name="i-lucide-arrow-up-right"
          class="absolute right-3 size-4"
        />
      </div>

      <div class="grid overflow-hidden rounded-lg bg-default ring ring-default">
        <UColorModeImage
          light="/demo-light.png"
          dark="/demo.png"
          alt="Supabase table editor with two of three tasks completed"
          width="1420"
          height="926"
          class="col-start-1 row-start-1 mb-10 w-full mask-b-from-90% sm:mb-5"
        />
        <div class="z-1 col-start-1 row-start-1 flex justify-center self-end bg-linear-to-t from-black/30 pt-16 pb-4 sm:pb-6">
          <UButton
            to="https://supabase-demo-gamma.vercel.app"
            target="_blank"
            icon="i-lucide-play"
            label="Try it live"
            size="lg"
            class="rounded-full px-4 shadow-lg ring-4 ring-default/80 after:absolute after:inset-0"
          />
        </div>
      </div>
    </div>

    <div class="mt-4 flex items-center justify-center gap-5">
      <UButton
        to="https://github.com/nuxt-modules/supabase/tree/main/demo"
        target="_blank"
        icon="i-simple-icons-github"
        label="View source"
        variant="link"
        color="neutral"
      />
      <UButton
        to="https://github.com/nuxt-modules/supabase/blob/main/demo/README.md#setup"
        target="_blank"
        icon="i-lucide-terminal"
        label="Run locally"
        variant="link"
        color="neutral"
      />
    </div>
  </div>
</template>
