(function (global) {
  'use strict';

  const StudyTrack = (global.StudyTrack = global.StudyTrack || {});
  const Utils = StudyTrack.Utils;
  const Storage = StudyTrack.Storage;

  let noteModalReady = false;
  let searchFilter = '';
  let catFilter = 'All';

  function clearNoteErrors() {
    ['err-note-title', 'err-note-url', 'err-note-content'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = '';
    });
  }

  function initNoteModal() {
    if (noteModalReady) return;
    noteModalReady = true;

    const form = document.getElementById('note-form');
    if (!form) return;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      clearNoteErrors();

      const id = document.getElementById('note-id').value.trim();
      const title = document.getElementById('note-title').value.trim();
      const categoryName = document.getElementById('note-category').value;
      const urlRaw = document.getElementById('note-url').value.trim();
      const content = document.getElementById('note-content').value.trim();

      let valid = true;
      if (!title) {
        document.getElementById('err-note-title').textContent = 'Note title is required.';
        valid = false;
      }
      if (urlRaw && !Utils.sanitizeUrl(urlRaw)) {
        document.getElementById('err-note-url').textContent = 'Enter a valid http:// or https:// URL.';
        valid = false;
      }
      if (!content) {
        document.getElementById('err-note-content').textContent = 'Note content cannot be empty.';
        valid = false;
      }
      if (!valid) return;

      if (id) {
        Storage.updateNote(id, { title, categoryName, url: urlRaw, content });
        Utils.showToast('Note updated!');
      } else {
        Storage.addNote({ title, categoryName, url: urlRaw, content });
        Utils.showToast('Note saved!');
      }

      Utils.closeModal('note-modal');
    });
  }

  function openNoteModal(noteId) {
    initNoteModal();
    clearNoteErrors();
    const state = Storage.getState();
    const cats = Storage.getCategories(state);

    const catSelect = document.getElementById('note-category');
    catSelect.innerHTML =
      '<option value="General">General</option>' +
      cats.map((c) => `<option value="${Utils.escapeHtml(c.name)}">${Utils.escapeHtml(c.name)}</option>`).join('');

    if (noteId) {
      const note = state.personalNotes.find((n) => n.id === noteId);
      if (!note) return;
      document.getElementById('note-modal-title').textContent = 'Edit Note';
      document.getElementById('note-id').value = note.id;
      document.getElementById('note-title').value = note.title;
      catSelect.value = note.categoryName || 'General';
      document.getElementById('note-url').value = note.url || '';
      document.getElementById('note-content').value = note.content;
    } else {
      document.getElementById('note-modal-title').textContent = 'Add Note / Resource';
      document.getElementById('note-id').value = '';
      document.getElementById('note-title').value = '';
      catSelect.value = 'General';
      document.getElementById('note-url').value = '';
      document.getElementById('note-content').value = '';
    }

    Utils.openModal('note-modal');
  }

  function openNoteDetail(noteId) {
    const note = Storage.getState().personalNotes.find((n) => n.id === noteId);
    if (!note) return;
    const safeUrl = Utils.sanitizeUrl(note.url);

    document.getElementById('detail-modal-title').textContent = note.title;
    document.getElementById('detail-modal-subtitle').textContent = `${note.categoryName || 'General'} · Updated ${Utils.formatDisplayDate(note.updatedAt)}`;

    document.getElementById('detail-modal-body').innerHTML = `
      ${safeUrl ? `<div><a href="${Utils.escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Open Resource Link ↗</a></div>` : ''}
      <div style="white-space:pre-wrap;color:var(--text-primary);line-height:1.65;">${Utils.escapeHtml(note.content)}</div>
    `;

    const footer = document.getElementById('detail-modal-footer');
    footer.innerHTML = `
      <button type="button" class="btn btn-danger-outline btn-sm" id="note-det-del">Delete</button>
      <button type="button" class="btn btn-secondary btn-sm" id="note-det-edit">Edit</button>
      <button type="button" class="btn btn-primary btn-sm" id="note-det-close">Close</button>
    `;
    document.getElementById('note-det-close').addEventListener('click', () => Utils.closeModal('detail-modal'));
    document.getElementById('note-det-edit').addEventListener('click', () => {
      Utils.closeModal('detail-modal');
      openNoteModal(note.id);
    });
    document.getElementById('note-det-del').addEventListener('click', async () => {
      Utils.closeModal('detail-modal');
      await confirmDeleteNote(note.id);
    });

    Utils.openModal('detail-modal');
  }

  async function confirmDeleteNote(id) {
    const note = Storage.getState().personalNotes.find((n) => n.id === id);
    const ok = await Utils.confirmDialog({
      title: 'Delete Note',
      message: `Delete "${note ? note.title : 'this note'}" permanently?`,
      confirmText: 'Delete Note'
    });
    if (ok) {
      Storage.deleteNote(id);
      Utils.showToast('Note deleted.');
    }
  }

  function render(container) {
    const state = Storage.getState();
    const cats = Storage.getCategories(state);

    const filtered = state.personalNotes.filter((n) => {
      const cName = n.categoryName || 'General';
      if (catFilter !== 'All' && cName !== catFilter) return false;
      if (searchFilter.trim()) {
        const q = searchFilter.trim().toLowerCase();
        const hay = `${n.title} ${n.content} ${cName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const cardsHtml =
      filtered.length > 0
        ? `<div class="notes-grid">
            ${filtered
              .map((n) => {
                const cName = n.categoryName || 'General';
                const meta = cats.find((c) => c.name === cName);
                const safeUrl = Utils.sanitizeUrl(n.url);
                return `
                  <article class="card note-card">
                    <div>
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
                        <span class="badge badge-neutral">
                          <span class="cat-dot" style="background:${meta ? meta.color : '#A0A0A8'}"></span>
                          ${Utils.escapeHtml(meta ? meta.shortName : cName)}
                        </span>
                        <span class="text-sm text-muted mono">${Utils.escapeHtml(Utils.formatDisplayDate(n.updatedAt))}</span>
                      </div>
                      <h2 class="card-title" style="margin-bottom:8px;">${Utils.escapeHtml(n.title)}</h2>
                      <p class="note-content-preview">${Utils.escapeHtml(n.content)}</p>
                    </div>
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:10px;border-top:1px solid var(--border-subtle);">
                      <div>
                        ${safeUrl ? `<a href="${Utils.escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-xs">Resource ↗</a>` : ''}
                      </div>
                      <div class="row-actions">
                        <button type="button" class="btn btn-ghost btn-xs js-note-view" data-id="${n.id}">Read</button>
                        <button type="button" class="btn btn-ghost btn-xs js-note-edit" data-id="${n.id}">Edit</button>
                        <button type="button" class="btn btn-ghost btn-xs js-note-del" data-id="${n.id}" style="color:var(--danger);">Delete</button>
                      </div>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>`
        : `<div class="empty-state">
            <h3>${state.personalNotes.length === 0 ? 'No notes or resources yet' : 'No matching notes'}</h3>
            <p>Save cheat sheets, architecture summaries, and reference links across your study categories.</p>
            <button type="button" class="btn btn-primary btn-sm" id="btn-empty-add-note">+ Add Your First Note</button>
          </div>`;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Notes &amp; Resources</h1>
          <p class="page-subtitle">Personal study cheat sheets and helpful learning links.</p>
        </div>
        <div class="page-header-actions">
          <button type="button" class="btn btn-primary" id="btn-add-note">+ Add Note</button>
        </div>
      </div>

      <section class="card" style="margin-bottom:18px;">
        <div class="toolbar" style="margin-bottom:0;">
          <input type="search" id="notes-search" class="search-input" placeholder="Search notes by title or content..." value="${Utils.escapeHtml(searchFilter)}">
          <select id="notes-cat-filter" style="width:auto;min-width:190px;">
            <option value="All">All Categories</option>
            <option value="General" ${catFilter === 'General' ? 'selected' : ''}>General</option>
            ${cats.map((c) => `<option value="${Utils.escapeHtml(c.name)}" ${catFilter === c.name ? 'selected' : ''}>${Utils.escapeHtml(c.name)}</option>`).join('')}
          </select>
        </div>
      </section>

      ${cardsHtml}
    `;

    document.getElementById('btn-add-note').addEventListener('click', () => openNoteModal(null));
    const emptyBtn = document.getElementById('btn-empty-add-note');
    if (emptyBtn) emptyBtn.addEventListener('click', () => openNoteModal(null));

    const searchInput = document.getElementById('notes-search');
    searchInput.addEventListener('input', (e) => {
      searchFilter = e.target.value;
      render(container);
      const next = document.getElementById('notes-search');
      if (next) {
        next.focus();
        next.setSelectionRange(next.value.length, next.value.length);
      }
    });

    document.getElementById('notes-cat-filter').addEventListener('change', (e) => {
      catFilter = e.target.value;
      render(container);
    });

    container.querySelectorAll('.js-note-view').forEach((b) =>
      b.addEventListener('click', () => openNoteDetail(b.getAttribute('data-id')))
    );
    container.querySelectorAll('.js-note-edit').forEach((b) =>
      b.addEventListener('click', () => openNoteModal(b.getAttribute('data-id')))
    );
    container.querySelectorAll('.js-note-del').forEach((b) =>
      b.addEventListener('click', () => confirmDeleteNote(b.getAttribute('data-id')))
    );
  }

  StudyTrack.Notes = {
    openNoteModal,
    openNoteDetail,
    render
  };
})(window);
