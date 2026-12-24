import type { AuthError } from '@supabase/supabase-js'

// Only pass on client errors, everything else stays a 500 (an unreachable Auth server has the status 0)
export const authErrorStatus = ({ status }: Pick<AuthError, 'status'>) =>
  status && status >= 400 && status < 500 ? status : 500
