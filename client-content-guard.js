/* Copy deterrence for published client views. This is not access control or DRM. */
(() => {
  'use strict';

  const controllers = new WeakMap();
  const eventNames = ['copy', 'cut', 'contextmenu', 'dragstart', 'selectstart', 'keydown'];
  const shortcuts = new Set(['a', 'c', 'x', 's', 'p']);
  const asElement = node => node?.nodeType === 1 ? node : node?.parentElement || null;
  const editable = node => {
    const element = asElement(node);
    return Boolean(element && (element.isContentEditable || element.closest('input, textarea, select')));
  };

  function create(page) {
    const doc = page.ownerDocument;
    let enabled = false;
    let notice = null;

    function active() {
      return enabled && page.isConnected && !page.hidden && !page.classList.contains('hidden') &&
        !doc.body?.classList.contains('agent-preview') && page.getClientRects().length > 0 &&
        doc.defaultView.getComputedStyle(page).visibility === 'visible';
    }

    function selectedContent() {
      const selection = doc.getSelection?.();
      if (!selection || selection.isCollapsed) return false;
      if (page.contains(selection.anchorNode) || page.contains(selection.focusNode)) return true;
      for (let index = 0; index < selection.rangeCount; index += 1) {
        try { if (selection.getRangeAt(index).intersectsNode(page)) return true; }
        catch (_) { /* A detached range cannot grant access to another view. */ }
      }
      return false;
    }

    function onEvent(event) {
      if (!active()) return;
      const target = asElement(event.target);
      const inside = Boolean(target && page.contains(target));
      // Native editing stays available for feedback, change requests and forms.
      if (editable(target)) return;
      const keyboardOrClipboard = ['keydown', 'copy', 'cut'].includes(event.type);
      if (keyboardOrClipboard && editable(doc.activeElement) && (!inside || target === page)) return;

      if (event.type === 'keydown') {
        if (!(event.ctrlKey || event.metaKey) || event.altKey || !shortcuts.has(String(event.key).toLowerCase())) return;
        const key = String(event.key).toLowerCase();
        const pageCommand = ['a', 's', 'p'].includes(key) &&
          (!target || target === doc.body || target === doc.documentElement);
        if (inside || selectedContent() || pageCommand || page.contains(doc.activeElement)) event.preventDefault();
        return;
      }
      if (event.type === 'copy' || event.type === 'cut') {
        if (inside || selectedContent() || (page.contains(doc.activeElement) && !editable(doc.activeElement))) event.preventDefault();
        return;
      }
      if (inside) event.preventDefault();
    }

    function updateNotice() {
      if (!notice) {
        notice = doc.createElement('p');
        notice.className = 'pt-content-print-notice';
        notice.setAttribute('aria-hidden', 'true');
        page.append(notice);
      }
      notice.textContent = doc.documentElement.lang === 'en'
        ? 'This content is available in the Perfect Tours app.'
        : 'התוכן זמין לצפייה באפליקציית Perfect Tours.';
    }

    return {
      setEnabled(value) {
        const next = Boolean(value);
        if (next) updateNotice();
        if (enabled !== next) {
          enabled = next;
          for (const name of eventNames) {
            if (enabled) doc.addEventListener(name, onEvent, true);
            else doc.removeEventListener(name, onEvent, true);
          }
        }
        if (enabled) page.dataset.contentProtected = 'true';
        else delete page.dataset.contentProtected;
      }
    };
  }

  function setEnabled(page, enabled) {
    if (!page || page.nodeType !== 1 || page.id !== 'clientPage' || !page.ownerDocument) return;
    let controller = controllers.get(page);
    if (!controller) { controller = create(page); controllers.set(page, controller); }
    controller.setEnabled(enabled);
  }

  window.ClientContentGuard = Object.freeze({setEnabled});
})();
