// db/js/supabase.js
export const SUPABASE_URL = 'https://gswvzqldiublpphnvtgt.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_lByaQbbuaD7ANucsaGTD1g_7-PFtQNa';

// Inisialisasi client Supabase (menggunakan library CDN window.supabase)
export const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);