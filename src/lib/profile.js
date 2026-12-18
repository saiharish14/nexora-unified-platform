import { supabase } from './supabase.js'

const AVATAR_BUCKET = 'avatars'
const SIGNED_URL_EXPIRY_SECONDS = 60 * 60
const ALLOWED_IMAGE_TYPES = new Map([
  ['image/png', 'png'],
  ['image/jpeg', 'jpg'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
])
const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024
const PHONE_PATTERN = /^[+\d\s().-]{7,20}$/

export const EMPTY_PROFILE = {
  fullName: '',
  phone: '',
  bio: '',
  avatarPath: '',
  avatarUrl: '',
  updatedAt: '',
}

export function getInitials(name = '') {
  const trimmed = name.trim()
  if (!trimmed) return ''
  const parts = trimmed.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function validateProfileInput({ fullName = '', phone = '', bio = '' }) {
  const normalized = {
    fullName: fullName.trim(),
    phone: phone.trim(),
    bio: bio.trim(),
  }

  if (normalized.fullName.length > 80) {
    return {
      error: 'Full name must be 80 characters or fewer.',
      normalized,
    }
  }

  if (normalized.phone.length > 30) {
    return {
      error: 'Phone number must be 30 characters or fewer.',
      normalized,
    }
  }

  if (normalized.phone && !PHONE_PATTERN.test(normalized.phone)) {
    return {
      error:
        'Enter a valid phone number (7–20 digits, spaces, +, -, or parentheses).',
      normalized,
    }
  }

  if (normalized.bio.length > 240) {
    return {
      error: 'Short bio must be 240 characters or fewer.',
      normalized,
    }
  }

  return { error: '', normalized }
}

export function validateAvatarFile(file) {
  if (!file) return 'Please select an image file.'
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return 'Please choose a PNG, JPG, WebP, or GIF image.'
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return 'Image must be 2 MB or smaller.'
  }
  return ''
}

function isMissingSetupError(error) {
  const code = error?.code || ''
  const message = error?.message || ''
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    /could not find the table/i.test(message) ||
    /bucket not found/i.test(message)
  )
}

function createProfileError(error, fallbackMessage) {
  const setupMissing = isMissingSetupError(error)
  const message = setupMissing
    ? 'Profile database or Storage bucket is not set up in Supabase yet. Run supabase/profile_setup.sql in the Supabase SQL Editor.'
    : error?.message || fallbackMessage
  const wrapped = new Error(message)
  wrapped.isSetupMissing = setupMissing
  return wrapped
}

async function createSignedAvatarUrl(avatarPath) {
  if (!avatarPath) return ''
  const { data, error } = await supabase.storage
    .from(AVATAR_BUCKET)
    .createSignedUrl(avatarPath, SIGNED_URL_EXPIRY_SECONDS)

  if (error || !data?.signedUrl) return ''
  return data.signedUrl
}

async function mapProfileRow(row) {
  if (!row) return { ...EMPTY_PROFILE }
  const avatarPath = row.avatar_path || ''
  const avatarUrl = await createSignedAvatarUrl(avatarPath)
  return {
    fullName: row.full_name || '',
    phone: row.phone || '',
    bio: row.bio || '',
    avatarPath,
    avatarUrl,
    updatedAt: row.updated_at || '',
  }
}

export async function fetchUserProfile(user) {
  if (!user?.id) return { ...EMPTY_PROFILE }

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, bio, avatar_path, updated_at')
    .eq('id', user.id)
    .maybeSingle()

  if (error) {
    throw createProfileError(error, 'Unable to load your profile.')
  }

  return mapProfileRow(data)
}

export async function saveUserProfile(user, { fullName, phone, bio }) {
  if (!user?.id) {
    throw new Error('Sign in before saving your profile.')
  }

  const { error: validationError, normalized } = validateProfileInput({
    fullName,
    phone,
    bio,
  })
  if (validationError) {
    throw new Error(validationError)
  }

  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        full_name: normalized.fullName,
        phone: normalized.phone,
        bio: normalized.bio,
      },
      { onConflict: 'id' },
    )
    .select('id, full_name, phone, bio, avatar_path, updated_at')
    .single()

  if (error) {
    throw createProfileError(error, 'Unable to save your profile.')
  }

  return mapProfileRow(data)
}

export async function uploadUserAvatar(user, file, currentProfile) {
  if (!user?.id) {
    throw new Error('Sign in before uploading a profile photo.')
  }

  const validationError = validateAvatarFile(file)
  if (validationError) {
    throw new Error(validationError)
  }

  const extension = ALLOWED_IMAGE_TYPES.get(file.type)
  const nextPath = `${user.id}/avatar-${Date.now()}.${extension}`

  const { error: uploadError } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(nextPath, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    })

  if (uploadError) {
    throw createProfileError(uploadError, 'Unable to upload profile photo.')
  }

  const { data, error: updateError } = await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        full_name: currentProfile?.fullName || '',
        phone: currentProfile?.phone || '',
        bio: currentProfile?.bio || '',
        avatar_path: nextPath,
      },
      { onConflict: 'id' },
    )
    .select('id, full_name, phone, bio, avatar_path, updated_at')
    .single()

  if (updateError) {
    await supabase.storage.from(AVATAR_BUCKET).remove([nextPath])
    throw createProfileError(
      updateError,
      'Photo uploaded, but your profile could not be updated.',
    )
  }

  const oldPath = currentProfile?.avatarPath
  if (oldPath && oldPath !== nextPath) {
    await supabase.storage.from(AVATAR_BUCKET).remove([oldPath])
  }

  return mapProfileRow(data)
}

export async function removeUserAvatar(user, currentProfile) {
  if (!user?.id) {
    throw new Error('Sign in before removing your profile photo.')
  }

  const oldPath = currentProfile?.avatarPath
  if (!oldPath) return { ...currentProfile, avatarPath: '', avatarUrl: '' }

  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        full_name: currentProfile?.fullName || '',
        phone: currentProfile?.phone || '',
        bio: currentProfile?.bio || '',
        avatar_path: '',
      },
      { onConflict: 'id' },
    )
    .select('id, full_name, phone, bio, avatar_path, updated_at')
    .single()

  if (error) {
    throw createProfileError(error, 'Unable to remove profile photo.')
  }

  await supabase.storage.from(AVATAR_BUCKET).remove([oldPath])

  return mapProfileRow(data)
}
