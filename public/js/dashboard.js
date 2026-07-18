/* Dashboard logic */

const CATEGORIES = ['Identity', 'Education', 'Financial', 'Property', 'Insurance', 'Medical', 'Vehicle', 'Other'];

const state = {
  documents: [],
  activeCategory: 'All',
  activeType: 'all', // 'all' | 'starred'
  query: '',
  selectedFile: null,
  previewDoc: null,
};

document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;

  hydrateUser();
  bindTopbar();
  bindUploadModal();
  bindPreviewModal();
  bindFilters();

  await Promise.all([loadDocuments(), loadStats()]);
});

/* ---------- User / sidebar ---------- */

function hydrateUser() {
  const user = getStoredUser();
  if (!user) return;

  document.getElementById('user-name').textContent = user.fullName;
  document.getElementById('user-vault-id').textContent = user.accountId;
  document.getElementById('greeting').textContent = `Welcome back, ${user.fullName.split(' ')[0]}`;

  const avatar = document.getElementById('user-avatar');
  avatar.textContent = initials(user.fullName);
  avatar.style.background = user.avatarColor || '#38BDF8';

  // Verify session is actually still valid server-side
  API.get('/auth/me').catch(() => {
    clearSession();
    window.location.href = '/login.html';
  });
}

function bindTopbar() {
  document.getElementById('logout-btn').addEventListener('click', async () => {
    try {
      await API.post('/auth/logout', {});
    } catch (e) {
      /* ignore */
    }
    clearSession();
    window.location.href = '/login.html';
  });

  let debounceTimer;
  document.getElementById('search-input').addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      state.query = e.target.value.trim();
      loadDocuments();
    }, 300);
  });
}

/* ---------- Sidebar categories & filters ---------- */

function bindFilters() {
  document.querySelectorAll('.side-link').forEach((link) => {
    link.addEventListener('click', () => {
      document.querySelectorAll('.side-link').forEach((l) => l.classList.remove('active'));
      link.classList.add('active');
      state.activeType = link.dataset.filterType;
      loadDocuments();
    });
  });

  const catNav = document.getElementById('category-nav');
  CATEGORIES.forEach((cat) => {
    const el = document.createElement('div');
    el.className = 'side-link';
    el.dataset.category = cat;
    el.innerHTML = `${categoryIcon(cat)} ${cat} <span class="count" data-cat-count="${cat}">0</span>`;
    el.addEventListener('click', () => {
      state.activeCategory = cat;
      syncChips();
      loadDocuments();
    });
    catNav.appendChild(el);
  });

  document.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.activeCategory = chip.dataset.category;
      syncChips();
      loadDocuments();
    });
  });
}

function syncChips() {
  document.querySelectorAll('.chip').forEach((c) => {
    c.classList.toggle('active', c.dataset.category === state.activeCategory);
  });
}

function categoryIcon() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="16" height="16"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 16h6"/></svg>`;
}

/* ---------- Load & render documents ---------- */

async function loadDocuments() {
  const grid = document.getElementById('doc-grid');
  grid.innerHTML = Array.from({ length: 6 })
    .map(() => `<div class="skeleton" style="height:150px;"></div>`)
    .join('');

  try {
    const params = new URLSearchParams();
    if (state.query) params.set('q', state.query);
    if (state.activeCategory !== 'All') params.set('category', state.activeCategory);
    if (state.activeType === 'starred') params.set('starred', 'true');

    const data = await API.get(`/documents?${params.toString()}`);
    state.documents = data.documents;
    renderGrid();
    renderSidebarCounts();
  } catch (err) {
    toast(err.message, 'error');
    grid.innerHTML = `<div class="empty-state"><p>${err.message}</p></div>`;
  }
}

function renderGrid() {
  const grid = document.getElementById('doc-grid');

  if (!state.documents.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/></svg>
        <h3>No documents yet</h3>
        <p>Upload your first document — an ID, certificate, or policy — and it'll appear here, sealed and ready.</p>
        <button class="btn btn-primary btn-sm" onclick="document.getElementById('open-upload-modal').click()">Upload document</button>
      </div>`;
    return;
  }

  grid.innerHTML = state.documents.map(docCardHtml).join('');

  grid.querySelectorAll('[data-star-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleStar(btn.dataset.starId);
    });
  });

  grid.querySelectorAll('.doc-card').forEach((card) => {
    card.addEventListener('click', () => openPreview(card.dataset.docId));
  });
}

function docCardHtml(doc) {
  return `
    <div class="doc-card" data-doc-id="${doc._id}" tabindex="0" role="button" aria-label="Open ${escapeHtml(doc.title)}">
      <div class="doc-card-top">
        <div style="display:flex; gap:10px; align-items:flex-start;">
          <div class="seal-mini" title="Sealed &amp; verified">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2 4 5v6c0 5 3.4 8.7 8 9 4.6-.3 8-4 8-9V5l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg>
          </div>
          <div>
            <div class="doc-card-title">${escapeHtml(doc.title)}</div>
            <div class="doc-card-meta">
              <span class="pill">${doc.category}</span>
              <span>${formatBytes(doc.size)}</span>
            </div>
          </div>
        </div>
        <button class="star-btn ${doc.starred ? 'active' : ''}" data-star-id="${doc._id}" aria-label="Star document">
          <svg viewBox="0 0 24 24" fill="${doc.starred ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8"><path d="M12 17.3 6.2 21l1.6-6.9L2 9.2l7-.6L12 2l3 6.6 7 .6-5.8 4.9 1.6 6.9Z"/></svg>
        </button>
      </div>
      <div class="doc-card-hash" title="SHA-256 integrity hash">${doc.fileHash ? doc.fileHash.slice(0, 24) + '…' : ''}</div>
      <div class="doc-card-footer">
        <span style="font-size:12.5px; color:var(--text-faint);">${timeAgo(doc.createdAt)}</span>
        <span style="font-size:12.5px; color:var(--text-faint);">${escapeHtml(doc.issuer || '')}</span>
      </div>
    </div>`;
}

function renderSidebarCounts() {
  // These reflect the currently loaded (filtered) set for the active view;
  // for a simple demo, refresh unfiltered counts from stats endpoint instead.
}

/* ---------- Stats ---------- */

async function loadStats() {
  try {
    const stats = await API.get('/documents/stats');
    document.getElementById('stat-total').textContent = stats.total;
    document.getElementById('stat-verified').textContent = stats.total;
    document.getElementById('stat-categories').textContent = stats.byCategory.length;
    document.getElementById('stat-storage').textContent = formatBytes(stats.totalBytes);

    document.getElementById('count-all').textContent = stats.total;
    document.getElementById('storage-text').textContent = formatBytes(stats.totalBytes);

    const capBytes = 200 * 1024 * 1024; // 200MB demo cap, purely visual
    const pct = Math.min(100, Math.max(2, (stats.totalBytes / capBytes) * 100));
    document.getElementById('storage-bar-fill').style.width = pct + '%';

    CATEGORIES.forEach((cat) => {
      const found = stats.byCategory.find((c) => c._id === cat);
      const el = document.querySelector(`[data-cat-count="${cat}"]`);
      if (el) el.textContent = found ? found.count : 0;
    });

    const starredCount = state.documents.filter((d) => d.starred).length;
    document.getElementById('count-starred').textContent = starredCount;
  } catch (err) {
    /* non-fatal */
  }
}

/* ---------- Star ---------- */

async function toggleStar(id) {
  try {
    await API.patch(`/documents/${id}/star`);
    await Promise.all([loadDocuments(), loadStats()]);
  } catch (err) {
    toast(err.message, 'error');
  }
}

/* ---------- Upload modal ---------- */

function bindUploadModal() {
  const modal = document.getElementById('upload-modal');
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('file-input');
  const form = document.getElementById('upload-form');

  document.getElementById('open-upload-modal').addEventListener('click', () => {
    resetUploadForm();
    modal.style.display = 'flex';
  });
  document.getElementById('close-upload-modal').addEventListener('click', () => (modal.style.display = 'none'));
  document.getElementById('cancel-upload').addEventListener('click', () => (modal.style.display = 'none'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.style.display = 'none';
  });

  dropzone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    if (fileInput.files[0]) setSelectedFile(fileInput.files[0]);
  });

  ['dragover', 'dragenter'].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    })
  );
  ['dragleave', 'drop'].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
    })
  );
  dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files[0];
    if (file) setSelectedFile(file);
  });

  form.addEventListener('submit', handleUploadSubmit);
}

function setSelectedFile(file) {
  const maxBytes = 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    toast('File is larger than 10MB.', 'error');
    return;
  }
  state.selectedFile = file;
  const dropzone = document.getElementById('dropzone');
  dropzone.classList.add('has-file');
  dropzone.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 6 9 17l-5-5"/></svg>
    <div class="dz-title">Ready to seal</div>
    <div class="dz-filename">${escapeHtml(file.name)} · ${formatBytes(file.size)}</div>
  `;

  const titleInput = document.getElementById('doc-title');
  if (!titleInput.value) {
    titleInput.value = file.name.replace(/\.[^/.]+$/, '');
  }
}

function resetUploadForm() {
  state.selectedFile = null;
  document.getElementById('upload-form').reset();
  document.getElementById('file-input').value = '';
  const dropzone = document.getElementById('dropzone');
  dropzone.classList.remove('has-file');
  dropzone.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>
    <div class="dz-title">Click to choose a file, or drag it here</div>
    <div class="dz-sub">PDF, JPG, PNG, WEBP, or DOCX — up to 10MB</div>
    <input type="file" id="file-input" accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx" hidden />
  `;
  document.getElementById('file-input').addEventListener('change', (e) => {
    if (e.target.files[0]) setSelectedFile(e.target.files[0]);
  });
  document.getElementById('field-title').classList.remove('has-error');
}

async function handleUploadSubmit(e) {
  e.preventDefault();

  const title = document.getElementById('doc-title').value.trim();
  if (!title) {
    document.getElementById('field-title').classList.add('has-error');
    return;
  }
  if (!state.selectedFile) {
    toast('Choose a file to upload.', 'error');
    return;
  }

  const btn = document.getElementById('upload-submit-btn');
  btn.disabled = true;
  btn.textContent = 'Sealing…';

  const formData = new FormData();
  formData.append('file', state.selectedFile);
  formData.append('title', title);
  formData.append('category', document.getElementById('doc-category').value);
  formData.append('issuer', document.getElementById('doc-issuer').value.trim());
  formData.append('notes', document.getElementById('doc-notes').value.trim());

  try {
    await API.post('/documents', formData);
    toast('Document sealed and saved.', 'success');
    document.getElementById('upload-modal').style.display = 'none';
    await Promise.all([loadDocuments(), loadStats()]);
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Seal & save';
  }
}

/* ---------- Preview modal ---------- */

function bindPreviewModal() {
  const modal = document.getElementById('preview-modal');
  document.getElementById('close-preview-modal').addEventListener('click', () => (modal.style.display = 'none'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.style.display = 'none';
  });

  document.getElementById('preview-download-btn').addEventListener('click', () => {
    if (state.previewDoc) window.open(`/api/documents/${state.previewDoc._id}/download`, '_blank');
  });

  document.getElementById('preview-delete-btn').addEventListener('click', async () => {
    if (!state.previewDoc) return;
    if (!confirm(`Delete "${state.previewDoc.title}"? This can't be undone.`)) return;

    try {
      await API.delete(`/documents/${state.previewDoc._id}`);
      toast('Document deleted.', 'success');
      modal.style.display = 'none';
      await Promise.all([loadDocuments(), loadStats()]);
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}

function openPreview(id) {
  const doc = state.documents.find((d) => d._id === id);
  if (!doc) return;
  state.previewDoc = doc;

  document.getElementById('preview-title').textContent = doc.title;

  const frame = document.getElementById('preview-frame');
  if (doc.mimeType && doc.mimeType.startsWith('image/')) {
    frame.innerHTML = `<img src="/api/documents/${doc._id}/preview" alt="${escapeHtml(doc.title)}" />`;
  } else if (doc.mimeType === 'application/pdf') {
    frame.innerHTML = `<iframe src="/api/documents/${doc._id}/preview" title="${escapeHtml(doc.title)}"></iframe>`;
  } else {
    frame.innerHTML = `
      <div style="text-align:center; color:var(--text-faint); padding:20px;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="40" height="40" style="margin:0 auto 10px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>
        <div>Preview not available for this file type.</div>
        <div style="font-size:12.5px; margin-top:4px;">Download to view it.</div>
      </div>`;
  }

  document.getElementById('preview-details').innerHTML = `
    <div class="preview-detail-row"><span class="k">Category</span><span class="v">${doc.category}</span></div>
    <div class="preview-detail-row"><span class="k">Issuer</span><span class="v">${escapeHtml(doc.issuer) || '—'}</span></div>
    <div class="preview-detail-row"><span class="k">Uploaded</span><span class="v">${new Date(doc.createdAt).toLocaleString()}</span></div>
    <div class="preview-detail-row"><span class="k">Size</span><span class="v">${formatBytes(doc.size)}</span></div>
    <div class="preview-detail-row"><span class="k">SHA-256 seal</span><span class="v mono" style="font-size:11.5px;">${doc.fileHash}</span></div>
    ${doc.notes ? `<div class="preview-detail-row"><span class="k">Notes</span><span class="v">${escapeHtml(doc.notes)}</span></div>` : ''}
  `;

  document.getElementById('preview-modal').style.display = 'flex';
}

/* ---------- Helpers ---------- */

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
