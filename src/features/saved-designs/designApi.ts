
import type { DesignState } from '../../types/design'
import { supabase } from '../../lib/supabase'

export const isBackendEnabled = supabase !== null

export interface DesignVersion {
  id: number
  code: string
  version_number: number
  data: DesignState
  created_at: string
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function makeCode(length = 10): string {
  let code = ''

  const values = new Uint8Array(length)
  crypto.getRandomValues(values)

  for (let i = 0; i < length; i++) {
    code += ALPHABET[values[i] % ALPHABET.length]
  }

  return code
}

/** Saves a new design and returns its share code. */
export async function saveDesign(design: DesignState): Promise<string> {
  if (!supabase) throw new Error('Backend is not configured')

  const code = makeCode()

  const { error } = await supabase
    .from('designs')
    .insert({ code, data: design })

  if (error) throw error

  return code
}

/** Loads the latest version of a shared design. */
export async function loadDesign(code: string): Promise<DesignState | null> {
  if (!supabase) return null

  const { data, error } = await supabase
    .from('designs')
    .select('data')
    .eq('code', code.toUpperCase())
    .maybeSingle()

  if (error) throw error

  return data ? (data.data as DesignState) : null
}

/** Updates an existing shared design using the same share code. */
export async function updateDesign(
  code: string,
  design: DesignState,
): Promise<void> {
  if (!supabase) throw new Error('Backend is not configured')

  const { data, error } = await supabase
    .from('designs')
    .update({ data: design })
    .eq('code', code.toUpperCase())
    .select('code')
    .maybeSingle()

  if (error) throw error

  if (!data) throw new Error('Shared design not found.')
}

/** Loads all saved versions of a design. */
export async function loadDesignVersions(
  code: string,
): Promise<DesignVersion[]> {
  if (!supabase) throw new Error('Backend is not configured')

  const { data, error } = await supabase
    .from('design_versions')
    .select('id, code, version_number, data, created_at')
    .eq('code', code.toUpperCase())
    .order('version_number', { ascending: false })

  if (error) throw error

  return (data ?? []) as DesignVersion[]
}

/** Restores an old version by saving its data as a new latest version. */
export async function restoreDesignVersion(
  code: string,
  versionId: number,
): Promise<void> {
  if (!supabase) throw new Error('Backend is not configured')

  const { data: version, error: fetchError } = await supabase
    .from('design_versions')
    .select('data')
    .eq('code', code.toUpperCase())
    .eq('id', versionId)
    .maybeSingle()

  if (fetchError) throw fetchError

  if (!version) throw new Error('Design version not found.')

  await updateDesign(code, version.data as DesignState)
}
