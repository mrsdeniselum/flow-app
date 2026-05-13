import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://tfvnzimjokgmosbrevkg.supabase.co'
const supabaseKey = 'sb_publishable_u_W5M4ZGPpcfRmLG2naATw_ap5d-uSZ'

export const supabase = createClient(supabaseUrl, supabaseKey)
