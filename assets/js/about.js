import { supabase } from './supabase.js';
import { initWorkspacePage, getWorkspace, setPageMessage } from './workspace-pages.js';
import { syncWorkspaceSlug } from './slug.js';

await initWorkspacePage();
const workspace = getWorkspace();
if (workspace) {
  document.querySelector('#about-name').value = workspace.name || '';
  document.querySelector('#about-description').value = workspace.description || '';
  document.querySelector('#about-form').addEventListener('submit', async event => {
    event.preventDefault();
    const name = document.querySelector('#about-name').value.trim();
    const description = document.querySelector('#about-description').value.trim();
    const { error } = await supabase.from('workspaces').update({ name, description }).eq('id', workspace.id);
    if (error) return setPageMessage(error.message, 'error');
    workspace.name = name;
    workspace.description = description;
    const updatedSlug = await syncWorkspaceSlug(supabase, workspace.id, name);
    if (updatedSlug) workspace.slug = updatedSlug;
    setPageMessage(
      updatedSlug
        ? `Profil toko berhasil diperbarui. URL toko: /store/${updatedSlug}`
        : 'Profil toko berhasil diperbarui.',
      'success'
    );
  });
}
