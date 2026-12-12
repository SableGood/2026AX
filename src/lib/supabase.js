import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// 키가 없으면 null: 앱은 Supabase 없이도 3D 테스트가 됩니다.
export const supabase = url && anonKey ? createClient(url, anonKey) : null
