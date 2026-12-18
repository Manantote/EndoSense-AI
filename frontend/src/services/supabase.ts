import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const projectUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

function isValidProjectUrl(value: string | undefined): value is string {
  if (!value || value === 'YOUR_PROJECT_URL') return false

  try {
    const url = new URL(value)
    return (
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      Boolean(url.hostname) &&
      (url.protocol === 'https:' || url.hostname === 'localhost' || url.hostname === '127.0.0.1')
    )
  } catch {
    return false
  }
}

function isConfiguredKey(value: string | undefined): value is string {
  if (!value || value === 'YOUR_PUBLISHABLE_KEY') return false
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(value)) return true

  const parts = value.split('.')
  if (parts.length !== 3) return false
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))
    return payload.role === 'anon'
  } catch {
    return false
  }
}

export const isSupabaseConfigured =
  isValidProjectUrl(projectUrl) && isConfiguredKey(publishableKey)

export const supabase: SupabaseClient | null =
  isValidProjectUrl(projectUrl) && isConfiguredKey(publishableKey)
    ? createClient(projectUrl, publishableKey)
  : null
