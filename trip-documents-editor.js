/* Document editing preserves legacy values and metadata until explicitly changed. */
(() => {
  'use strict';
  const clone = value => value === undefined ? undefined : structuredClone(value);
  const M = window.ItineraryModel;
  const esc = M.escapeHtml;
  const categories = {other: 'מסמכים נוספים', flights: 'טיסות', hotel: 'מלון', tickets: 'כרטיסים לאטרקציות'};
  const documentText = value => typeof value === 'string' ? value : '';
  const editableDocument = doc => doc && typeof doc === 'object' && !Array.isArray(doc)
    && ['name', 'url', 'category'].every(key => doc[key] == null || typeof doc[key] === 'string');

  class TripDocumentsEditor {
    constructor(host, legacyInput) {
      this.host = host;
      this.legacyInput = legacyInput;
      host.addEventListener('input', event => this.update(event));
      host.addEventListener('change', event => this.update(event));
      host.addEventListener('click', event => {
        const button = event.target.closest('[data-document-action]');
        if (!button) return;
        if (button.dataset.documentAction === 'add') this.rows.push({name: '', url: '', category: 'other'});
        else if (button.dataset.documentAction === 'remove') this.rows.splice(Number(button.dataset.documentIndex), 1);
        else return;
        this.dirty = true;
        this.syncLegacy();
        this.render();
        this.host.dispatchEvent(new Event('input', {bubbles: true}));
      });
      this.load([]);
    }

    load(value) {
      this.original = clone(value);
      this.dirty = false;
      this.rows = Array.isArray(value) ? value.map(clone) : [];
      this.legacyText = Array.isArray(value)
        ? value.map(doc => `${documentText(doc?.name)} | ${documentText(doc?.url)}`).join('\n')
        : typeof value === 'string' ? value : JSON.stringify(value, null, 2) || '';
      this.legacyInput.value = this.legacyText;
      this.legacyInput.readOnly = value != null && !Array.isArray(value);
      this.render();
    }

    isDirty() { return this.dirty || this.legacyInput.value !== this.legacyText; }

    update(event) {
      const input = event.target.closest('[data-document-field]');
      if (!input) return;
      const row = this.rows[Number(input.dataset.documentIndex)];
      if (!editableDocument(row)) return;
      row[input.dataset.documentField] = input.value;
      this.dirty = true;
      this.syncLegacy();
    }

    syncLegacy() {
      this.legacyText = this.rows.map(doc => `${documentText(doc?.name)} | ${documentText(doc?.url)}`).join('\n');
      this.legacyInput.value = this.legacyText;
    }

    getValue() {
      if (this.legacyInput.value !== this.legacyText) return this.parseLegacy();
      if (!this.dirty) return clone(this.original);
      return this.rows.map((doc, index) => {
        if (!editableDocument(doc)) return clone(doc);
        if (!documentText(doc.name).trim() || !M.safeUrl(doc.url)) throw new Error(`מסמך ${index + 1}: יש למלא שם וקישור HTTP או HTTPS תקין.`);
        return {...clone(doc), name: documentText(doc.name).trim(), url: M.safeUrl(doc.url)};
      });
    }

    parseLegacy() {
      const originals = this.dirty ? this.rows : (Array.isArray(this.original) ? this.original : []);
      const matched = new Set();
      return this.legacyInput.value.split(/\r?\n/).filter(line => line.trim()).map((line, index) => {
        const parts = line.split('|').map(part => part.trim());
        if (parts.length !== 2 || !parts[0] || !M.safeUrl(parts[1])) throw new Error(`מסמך בשורה ${index + 1}: יש להזין שם וקישור HTTP או HTTPS בלבד.`);
        let source = originals.findIndex((doc, i) => !matched.has(i) && doc?.name === parts[0] && doc?.url === parts[1]);
        if (source < 0) {
          for (const [key, value] of [['url', parts[1]], ['name', parts[0]]]) {
            const candidates = originals.map((doc, i) => ({doc, i})).filter(({doc, i}) => !matched.has(i) && doc?.[key] === value);
            if (candidates.length === 1) { source = candidates[0].i; break; }
          }
        }
        if (source >= 0) matched.add(source);
        return {...(source >= 0 ? clone(originals[source]) : {}), name: parts[0], url: parts[1]};
      });
    }

    render() {
      if (this.original != null && !Array.isArray(this.original)) {
        this.host.innerHTML = '<p class="hint">המסמכים נשמרו בפורמט קודם ונשמרים ללא שינוי. אפשר לעיין בהם בשדה המקורי למטה.</p>';
        return;
      }
      this.host.innerHTML = `<div class="document-editor-heading"><h3>מסמכי החופשה</h3><button type="button" class="btn soft" data-document-action="add">הוספת מסמך</button></div>${this.rows.map((doc, index) => {
        if (!editableDocument(doc)) return `<p class="hint">מסמך ${index + 1} נשמר בפורמט קודם ויישמר ללא שינוי.</p>`;
        const selected = typeof doc.category === 'string' && Object.hasOwn(categories, doc.category) ? doc.category : 'other';
        return `<div class="document-editor-row" data-document-row="${index}"><label>שם המסמך<input data-document-index="${index}" data-document-field="name" value="${esc(doc.name || '')}" placeholder="למשל: כרטיס טיסת הלוך"></label><label>סוג המסמך<select data-document-index="${index}" data-document-field="category">${Object.entries(categories).map(([value, label]) => `<option value="${value}"${selected === value ? ' selected' : ''}>${label}</option>`).join('')}</select></label><label class="document-editor-url">קישור למסמך<input type="text" inputmode="url" dir="ltr" data-document-index="${index}" data-document-field="url" value="${esc(doc.url || '')}" placeholder="https://…"></label><button type="button" class="btn danger" data-document-action="remove" data-document-index="${index}" aria-label="הסרת מסמך ${index + 1}">הסרה</button></div>`;
      }).join('')}${this.rows.length ? '' : '<p class="hint">הוסיפו כרטיסי טיסה, שובר מלון ואישורים באמצעות קישורים מאובטחים.</p>'}`;
    }
  }

  window.TripDocumentsEditor = TripDocumentsEditor;
})();
