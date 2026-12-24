// Runs before the middleware of modules, and Nuxt forwards the cookies of the request to the error page
export default defineEventHandler((event) => {
  if (event.path.endsWith('/unknown-tenant')) {
    throw createError({ statusCode: 404, statusMessage: 'Unknown tenant' })
  }
})
