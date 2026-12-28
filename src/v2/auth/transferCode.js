// 引継ぎコード: made on the phone, shown to the user, and only its SHA-256 hash
// is sent to Supabase (see supabase/migrations/0003). No email anywhere.
import { supabase } from '../../lib/supabase'
import { storageKey } from '../../lib/demo'

// No I/L/O/0/1, so the code can be read off a screenshot without mix-ups.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // 31 chars
const LENGTH = 12 // ~59 bits: guessing over the network is hopeless
const LOCAL_KEY = storageKey('lmx_transfer_code')

export function generateCode() {
  let out = ''
  while (out.length < LENGTH) {
    const bytes = crypto.getRandomValues(new Uint8Array(LENGTH * 2))
    for (const b of bytes) {
      if (b < 248 && out.length < LENGTH) out += ALPHABET[b % ALPHABET.length] // 248 = 31*8, no bias
    }
  }
  return out
}

// What the user typed -> canonical 12 chars, or null if it can't be a code.
export function normalizeCode(input) {
  const s = input.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (s.length !== LENGTH) return null
  if ([...s].some(ch => !ALPHABET.includes(ch))) return null
  return s
}

export const formatCode = (code) => code.match(/.{1,4}/g).join('-')

async function hashCode(code) {
  const data = new TextEncoder().encode(`lmx:${code}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export function getSavedCode() {
  try { return localStorage.getItem(LOCAL_KEY) } catch { return null }
}

// Makes a new code for the signed-in account (replacing any old one) and
// keeps it on this phone so Settings can show it again.
export async function issueTransferCode() {
  const code = generateCode()
  const { error } = await supabase.rpc('set_transfer_code', { p_hash: await hashCode(code) })
  if (error) throw error
  try { localStorage.setItem(LOCAL_KEY, code) } catch { /* still shown once on screen */ }
  return code
}

// true = this phone's account now holds the data that belonged to the code.
export async function redeemTransferCode(code) {
  const { data, error } = await supabase.rpc('redeem_transfer_code', { p_hash: await hashCode(code) })
  if (error) throw error
  return data === true
}

export async function ensureSignedIn() {
  const { data: { session } } = await supabase.auth.getSession()
  if (session) return
  const { error } = await supabase.auth.signInAnonymously()
  if (error) throw error
}
