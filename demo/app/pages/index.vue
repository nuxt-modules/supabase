<script setup lang="ts">
import type { Tables } from '~/types/database.types'

const client = useSupabaseClient()
const user = useSupabaseUser()
const toast = useToast()
const { play } = useSupabaseSounds()

const title = ref('')
const inserting = ref(false)

const { data: tasks, refresh } = await useAsyncData('tasks', async () => {
  const { data } = await client.from('tasks').select('*').eq('user', user.value!.sub).order('created_at')
  return data ?? []
}, { default: () => [], deep: true })

const completed = computed(() => tasks.value.filter(task => task.completed).length)

function fail(message: string) {
  play('error')
  toast.add({ title: 'Query failed', description: message, color: 'error', icon: 'i-lucide-circle-x' })
}

async function insertTask() {
  if (!title.value.trim()) return

  inserting.value = true
  const { data, error } = await client.from('tasks')
    .insert({ user: user.value!.sub, title: title.value.trim() })
    .select()
    .single()
  inserting.value = false

  if (error) return fail(error.message)
  tasks.value = [...tasks.value, data]
  title.value = ''
  play('insert')
}

async function toggleTask(task: Tables<'tasks'>, value: boolean) {
  task.completed = value
  const { error } = await client.from('tasks').update({ completed: value }).eq('id', task.id)

  if (error) {
    task.completed = !value
    return fail(error.message)
  }
  if (!value) play('uncheck')
  else play(completed.value === tasks.value.length ? 'allDone' : 'complete')
}

async function deleteTask(id: number) {
  tasks.value = tasks.value.filter(t => t.id !== id)
  play('delete')

  const { error } = await client.from('tasks').delete().eq('id', id)
  if (error) {
    fail(error.message)
    await refresh()
  }
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex items-center justify-between gap-2">
      <p class="inline-flex items-center gap-1.5 font-mono text-xs text-muted">
        <UIcon
          name="i-lucide-table-2"
          class="size-3.5"
        />
        public.tasks
      </p>
      <UBadge
        :label="`${completed}/${tasks.length} completed`"
        :color="tasks.length && completed === tasks.length ? 'primary' : 'neutral'"
        variant="subtle"
        class="font-mono tabular-nums"
      />
    </div>

    <form
      class="flex gap-2"
      @submit.prevent="insertTask"
    >
      <UInput
        v-model="title"
        size="lg"
        class="flex-1"
        placeholder="Make a coffee"
        aria-label="Task title"
        autocomplete="off"
        autofocus
      />
      <!-- @mousedown.prevent keeps focus in the input for the next task -->
      <UButton
        type="submit"
        size="lg"
        icon="i-lucide-plus"
        label="Insert row"
        :loading="inserting"
        @mousedown.prevent
      />
    </form>

    <div
      v-if="tasks.length"
      class="rounded-lg ring ring-default overflow-hidden"
    >
      <div class="grid grid-cols-[2.5rem_1fr_7.5rem] gap-3 px-3 py-2 bg-muted border-b border-default font-mono text-xs text-muted">
        <span>id</span>
        <span>title <span class="text-dimmed">text</span></span>
        <span>completed <span class="text-dimmed">bool</span></span>
      </div>

      <TransitionGroup
        tag="ul"
        name="row"
        class="divide-y divide-default"
      >
        <li
          v-for="task in tasks"
          :key="task.id"
          class="grid grid-cols-[2.5rem_1fr_7.5rem] items-center gap-3 px-3 py-2.5 hover:bg-muted/60 transition-colors"
        >
          <span class="font-mono text-xs text-dimmed tabular-nums">{{ task.id }}</span>
          <span
            class="break-words min-w-0 transition-colors"
            :class="task.completed ? 'line-through text-dimmed' : 'text-highlighted'"
          >{{ task.title }}</span>
          <div class="flex items-center justify-between">
            <USwitch
              :model-value="!!task.completed"
              :aria-label="`Mark ${task.title} as ${task.completed ? 'not completed' : 'completed'}`"
              @update:model-value="toggleTask(task, $event)"
            />
            <UButton
              color="neutral"
              variant="ghost"
              size="xs"
              square
              icon="i-lucide-trash-2"
              class="text-dimmed hover:text-error"
              :aria-label="`Delete ${task.title}`"
              @click="deleteTask(task.id)"
            />
          </div>
        </li>
      </TransitionGroup>
    </div>

    <UEmpty
      v-else
      icon="i-lucide-table-2"
      title="This table is empty"
      description="Insert your first row to see it here."
      variant="outline"
    />
  </div>
</template>
