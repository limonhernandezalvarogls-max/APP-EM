const SUPABASE_URL = 'https://pdmazqefktsrbnvejtoq.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable__Q1N-HFDdM2CWbwwOUKPAg_BNL3Mgs0';

const { createClient } = window.supabase;
const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'emo-auth' }
});
window.sb = sb;

const ok = r => { if (r.error) throw r.error; return r.data; };

const DB = {
  perfil: async id => {
    const r = await sb.from('profiles').select('*, divisiones(id,nombre,codigo,color)').eq('id', id).maybeSingle();
    return r.error ? null : r.data;
  },
  divisiones: () => sb.from('divisiones').select('*').order('nombre').then(ok),
  agencias: () => sb.from('v_agencias').select('*').order('nombre').then(ok),
  gestiones: () => sb.from('v_gestiones').select('*').order('created_at', { ascending: false }).then(ok),
  pendientes: () => sb.from('pendientes').select('*').order('created_at', { ascending: false }).then(ok),
  eventos: () => sb.from('eventos').select('*').order('inicio').then(ok),
  documentos: () => sb.from('documentos').select('*').order('created_at', { ascending: false }).then(ok),
  usuarios: () => sb.from('profiles').select('*, divisiones(nombre,codigo)').order('nombre').then(ok),
  dashboard: () => sb.rpc('fn_dashboard').then(ok),
  notificaciones: () => sb.from('notificaciones').select('*').order('created_at', { ascending: false }).limit(12).then(ok),
  login: (email, password) => sb.auth.signInWithPassword({ email, password }).then(ok),
  logout: () => sb.auth.signOut(),
  reset: email => sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname.replace('login.html', 'configuracion.html') })
};
window.DB = DB;
