export const escapeHTML = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const cite=ids=>ids.map(i=>`<a class="citation" aria-label="出典 ${i}" href="#source-${i}">[${i}]</a>`).join('');
