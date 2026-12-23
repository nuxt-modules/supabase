export default defineAppConfig({
  ui: {
    colors: {
      primary: 'brand',
      neutral: 'neutral',
    },
    button: {
      compoundVariants: [{
        // Supabase puts near-black text on its emerald buttons, in both modes.
        color: 'primary',
        variant: 'solid',
        class: 'text-neutral-900 ring ring-inset ring-primary-600 hover:bg-primary-600 active:bg-primary-600 disabled:bg-primary aria-disabled:bg-primary',
      }],
    },
    authForm: {
      slots: {
        title: 'font-medium tracking-tight',
      },
    },
    card: {
      slots: {
        root: 'rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.08)]',
        header: 'p-0 sm:px-0',
        body: 'p-5 sm:p-6',
      },
    },
  },
})
