<script setup lang="ts">
import type { AuthFormField, FormSubmitEvent } from '@nuxt/ui'

const supabase = useSupabaseClient()
const user = useSupabaseUser()
const toast = useToast()
const { play } = useSupabaseSounds()
const { origin } = useRequestURL()

const mode = ref<'in' | 'up'>('in')

watchEffect(() => {
  if (user.value) navigateTo('/')
})

const fields: AuthFormField[] = [{
  name: 'email',
  type: 'email',
  label: 'Email',
  placeholder: 'you@example.com',
  required: true,
}, {
  name: 'password',
  type: 'password',
  label: 'Password',
  placeholder: '••••••••',
  required: true,
}]

const providers = [{
  label: 'Continue with GitHub',
  icon: 'i-simple-icons-github',
  onClick: async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: { redirectTo: `${origin}/confirm` },
    })
    if (error) fail(error.message)
  },
}]

function fail(message: string) {
  play('error')
  toast.add({ title: 'Authentication failed', description: message, color: 'error', icon: 'i-lucide-circle-x' })
}

async function onSubmit({ data: credentials }: FormSubmitEvent<{ email: string, password: string }>) {
  if (mode.value === 'in') {
    const { error } = await supabase.auth.signInWithPassword(credentials)
    if (error) fail(error.message)
    return
  }

  const { data, error } = await supabase.auth.signUp(credentials)
  if (error) return fail(error.message)
  // Projects with email confirmation return no session until the link is clicked.
  if (!data.session) {
    toast.add({ title: 'Check your inbox', description: 'Confirm your email to sign in.', color: 'success', icon: 'i-lucide-mail-check' })
  }
}
</script>

<template>
  <div class="mx-auto max-w-sm py-4 sm:py-6">
    <UAuthForm
      :key="mode"
      :title="mode === 'in' ? 'Welcome back' : 'Get started'"
      :description="mode === 'in' ? 'Sign in to your todo list' : 'Create an account to start your todo list'"
      :fields="fields"
      :providers="providers"
      :submit="{ label: mode === 'in' ? 'Sign in' : 'Sign up' }"
      @submit="onSubmit"
    >
      <template #leading>
        <SupabaseLogo class="size-9 mx-auto" />
      </template>

      <template #footer>
        {{ mode === 'in' ? 'Don\'t have an account?' : 'Have an account?' }}
        <UButton
          variant="link"
          color="neutral"
          class="p-0 font-medium text-highlighted underline underline-offset-4"
          :label="mode === 'in' ? 'Sign up' : 'Sign in'"
          @click="mode = mode === 'in' ? 'up' : 'in'"
        />
      </template>
    </UAuthForm>
  </div>
</template>
