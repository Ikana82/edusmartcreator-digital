import { supabase, configured } from './supabase.js';
let activeWorkspace = null;
export function getWorkspace() { return activeWorkspace; }
export function escapeHTML(value = '') { return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])); }
export function setPageMessage(message = '', type = '') { const el = document.querySelector('#page-message'); if (!el) return; el.textContent = message; el.dataset.type = type; }
export async function initWorkspacePage() {
  const year = document.querySelector('#current-year'); if (year) year.textContent = new Date().getFullYear();
  if (!configured || !supabase) { setPageMessage('Konfigurasi Supabase belum terbaca.', 'error'); return; }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { location.href = '../index.html'; return; }
  const { data, error } = await supabase.from('workspaces').select('id,name,slug,description,status,created_at').order('created_at', { ascending: false });
  if (error) { setPageMessage(error.message, 'error'); return; }
  if (!data?.length) { setPageMessage('Belum ada workspace. Buat workspace terlebih dahulu.', 'error'); return; }
  const saved = localStorage.getItem('ikanuraisma_active_workspace');
  activeWorkspace = data.find(x => x.id === saved) || data[0];
  localStorage.setItem('ikanuraisma_active_workspace', activeWorkspace.id);
}
