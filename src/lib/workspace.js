import { supabase } from './supabase.js'
import { createSetupAwareError } from './supabaseErrors.js'

const ACTIVITY_LIMIT = 30
const WORKSPACE_SETUP_MESSAGE =
  'Activity & Favourites tables are not set up in Supabase yet. Run supabase/phase3_activity_favorites.sql in the Supabase SQL Editor.'

function createWorkspaceError(error, fallbackMessage) {
  return createSetupAwareError(error, fallbackMessage, WORKSPACE_SETUP_MESSAGE)
}

function mapActivityRow(row) {
  return {
    id: row.id,
    moduleId: row.module_id,
    moduleName: row.module_name,
    accessedAt: row.accessed_at,
  }
}

function mapFavoriteRow(row) {
  return {
    id: row.id,
    moduleId: row.module_id,
    moduleName: row.module_name,
    createdAt: row.created_at,
  }
}

export async function fetchModuleActivity(user) {
  if (!user?.id) return []

  const { data, error } = await supabase
    .from('module_activity')
    .select('id, module_id, module_name, accessed_at')
    .eq('user_id', user.id)
    .order('accessed_at', { ascending: false })
    .limit(ACTIVITY_LIMIT)

  if (error) {
    throw createWorkspaceError(error, 'Unable to load recent activity.')
  }

  return (data || []).map(mapActivityRow)
}

export async function recordModuleActivity(user, module) {
  if (!user?.id || !module?.id || !module?.name || !module?.url) {
    return null
  }

  const { data, error } = await supabase
    .from('module_activity')
    .insert({
      user_id: user.id,
      module_id: module.id,
      module_name: module.name,
    })
    .select('id, module_id, module_name, accessed_at')
    .single()

  if (error) {
    throw createWorkspaceError(error, 'Unable to record module activity.')
  }

  return mapActivityRow(data)
}

export async function clearModuleActivity(user) {
  if (!user?.id) {
    throw new Error('Sign in before clearing activity history.')
  }

  const { error } = await supabase
    .from('module_activity')
    .delete()
    .eq('user_id', user.id)

  if (error) {
    throw createWorkspaceError(error, 'Unable to clear activity history.')
  }
}

export async function fetchFavoriteModules(user) {
  if (!user?.id) return []

  const { data, error } = await supabase
    .from('favorite_modules')
    .select('id, module_id, module_name, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) {
    throw createWorkspaceError(error, 'Unable to load favourite modules.')
  }

  return (data || []).map(mapFavoriteRow)
}

export async function addFavoriteModule(user, module) {
  if (!user?.id) {
    throw new Error('Sign in to save favourite modules.')
  }
  if (!module?.id || !module?.name) {
    throw new Error('Invalid module selection.')
  }

  const { data, error } = await supabase
    .from('favorite_modules')
    .upsert(
      {
        user_id: user.id,
        module_id: module.id,
        module_name: module.name,
      },
      { onConflict: 'user_id,module_id' },
    )
    .select('id, module_id, module_name, created_at')
    .single()

  if (error) {
    throw createWorkspaceError(error, 'Unable to save favourite module.')
  }

  return mapFavoriteRow(data)
}

export async function removeFavoriteModule(user, moduleId) {
  if (!user?.id) {
    throw new Error('Sign in to update favourite modules.')
  }

  const { error } = await supabase
    .from('favorite_modules')
    .delete()
    .eq('user_id', user.id)
    .eq('module_id', moduleId)

  if (error) {
    throw createWorkspaceError(error, 'Unable to remove favourite module.')
  }
}
