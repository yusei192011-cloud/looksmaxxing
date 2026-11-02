import { createClient } from '@supabase/supabase-js'
import { IS_DEMO } from './demo'
import { createDemoClient } from './demoClient'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = IS_DEMO ? createDemoClient() : createClient(supabaseUrl, supabaseKey)
