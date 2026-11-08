/* Accessible country/city autocomplete for the travel editor.
   Selection stores a human-readable destination, never a guessed country. */
(function(root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DestinationPicker = api;
})(typeof globalThis === 'object' ? globalThis : this, function() {
  'use strict';

  const normalize = value => typeof value === 'string'
    ? value.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ')
    : '';
  const uniq = items => [...new Set(items.filter(v => typeof v === 'string' && v.trim()))];
  const optionsFrom = catalog => {
    const choices = [];
    for (const country of (catalog?.list?.() || [])) {
      if (!country?.code || !country?.names) continue;
      const name = country.names.he || country.names.en;
      const codes = uniq([country.names.he, country.names.en, country.nativeName,
        ...(country.aliases || []), country.code]);
      choices.push({
        id: 'country-' + country.code, kind: 'country', countryCode: country.code,
        value: name, title: name, subtitle: country.names.en,
        flag: country.flag || '🌍', timezone: country.timezone || '',
        keywords: codes.map(normalize), exact: codes.map(normalize)
      });
      for (const [index, city] of (country.cities || []).entries()) {
        if (!city?.names?.he && !city?.names?.en) continue;
        const cityName = city.names.he || city.names.en;
        const aliases = uniq([city.names.he, city.names.en, ...(city.aliases || [])]);
        choices.push({
          id: 'city-' + country.code + '-' + index, kind: 'city', countryCode: country.code,
          value: cityName + ', ' + name, title: cityName, subtitle: name,
          flag: country.flag || '🌍', timezone: city.timezone || '',
          keywords: uniq([...aliases, ...aliases.flatMap(alias=>codes.map(code=>alias+', '+code)),
            cityName+', '+name]).map(normalize),
          exact: uniq([...aliases,cityName+', '+name]).map(normalize)
        });
      }
    }
    return choices;
  };
  function suggest(choices, query, limit = 8) {
    const value = normalize(query);
    if (!value) return [];
    const matches = [];
    for (const item of choices || []) {
      const keys = item.keywords || [];
      let rank = 9;
      if (keys.some(k => k === value)) rank = 0;
      else if (keys.some(k => k.startsWith(value))) rank = 1;
      else if (keys.some(k => k.split(' ').some(word => word.startsWith(value)))) rank = 2;
      else if (keys.some(k => k.includes(value))) rank = 3;
      if (rank < 9) matches.push({item, rank});
    }
    matches.sort((a,b) => a.rank-b.rank || (a.item.kind === 'country' ? -1 : 1)
      - (b.item.kind === 'country' ? -1 : 1) || a.item.title.localeCompare(b.item.title, 'he'));
    return matches.slice(0, Math.max(1, Math.min(15, limit))).map(x=>x.item);
  }

  function mount({input, list, hint, catalog, onSelect} = {}) {
    if (!input || !list) return {setValue(){}, validate(){return true;}};
    const choices = optionsFrom(catalog);
    let selected = null, original = '', current = [], active = -1;
    const defaultHint = hint?.textContent || '';
    const message = text => { if (hint) {hint.textContent=text; hint.classList.toggle('destination-picker-error', Boolean(text && text !== defaultHint));} };
    const clearError = () => {input.setCustomValidity(''); message(defaultHint);};
    const close = () => {
      current = []; active = -1; list.replaceChildren(); list.hidden=true;
      input.setAttribute('aria-expanded','false');
      input.removeAttribute('aria-activedescendant');
    };
    const activate = index => {
      active = index;
      for (const [i, el] of [...list.children].entries()) {
        el.setAttribute('aria-selected', String(i===active));
      }
      if (active >= 0 && list.children[active]) {
        input.setAttribute('aria-activedescendant', list.children[active].id);
        list.children[active].scrollIntoView?.({block:'nearest'});
      } else input.removeAttribute('aria-activedescendant');
    };
    const choose = (choice, notify = true) => {
      input.value = choice.value;
      selected = choice;
      original = '';
      clearError();
      close();
      if (notify) {
        input.dispatchEvent(new Event('input',{bubbles:true}));
        input.dispatchEvent(new Event('change',{bubbles:true}));
        onSelect?.(choice);
      }
    };
    const render = () => {
      const q = input.value.trim();
      if (!q || !choices.length) {close(); return;}
      current = suggest(choices, q);
      list.replaceChildren();
      if (!current.length) {close(); return;}
      for (const [i, choice] of current.entries()) {
        const row = input.ownerDocument.createElement('li');
        row.id = 'destination-option-' + i;
        row.setAttribute('role','option');
        row.setAttribute('aria-selected','false');
        row.className = 'destination-option';
        const flag = input.ownerDocument.createElement('span');
        flag.className = 'destination-option-flag';
        flag.textContent = choice.flag;
        const info = input.ownerDocument.createElement('span');
        info.className = 'destination-option-text';
        const title = input.ownerDocument.createElement('strong');
        title.textContent=choice.title;
        const subtitle=input.ownerDocument.createElement('small');
        subtitle.textContent=choice.kind==='city' ? choice.subtitle+' · עיר' : choice.subtitle+' · מדינה';
        info.append(title,subtitle);
        row.append(flag,info);
        row.addEventListener('pointerdown', event => {
          // Prevent blur before we commit the selected option, including on touch.
          event.preventDefault(); choose(choice); input.focus();
        });
        row.addEventListener('click', () => { if (input.value!==choice.value) choose(choice); });
        list.append(row);
      }
      list.hidden = false;
      input.setAttribute('aria-expanded','true');
      activate(-1);
    };
    const exactChoice = () => {
      const key = normalize(input.value);
      if (!key) return null;
      const matches = choices.filter(item => item.exact.includes(key) || normalize(item.value)===key);
      return matches.length === 1 ? matches[0] : null;
    };
    const validate = () => {
      if (!input.value.trim()) return false;
      if (selected && selected.value === input.value) {clearError(); return true;}
      const exact = exactChoice();
      if (exact) {choose(exact);return true;}
      // Legacy trips created before autocomplete may keep their unchanged original text.
      if (original && input.value.trim() === original) {clearError();close();return true;}
      const error = 'בחרו מדינה או עיר מתוך הרשימה כדי שנוכל להציג מדריך יעד מתאים.';
      input.setCustomValidity(error);
      message(error);
      close();
      input.reportValidity();
      return false;
    };
    input.setAttribute('role','combobox');
    input.setAttribute('aria-autocomplete','list');
    input.setAttribute('aria-expanded','false');
    input.setAttribute('aria-controls',list.id);
    input.addEventListener('input', () => {if (selected?.value === input.value) return; selected=null; clearError(); render();});
    input.addEventListener('focus', () => { if (input.value.trim()) render(); });
    input.addEventListener('keydown', event => {
      if (event.key === 'Escape') {close();return;}
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (list.hidden) render();
        if (!current.length) return;
        event.preventDefault();
        activate(event.key === 'ArrowDown' ? (active + 1) % current.length :
          (active <= 0 ? current.length - 1 : active - 1));
      } else if (event.key === 'Enter' && !list.hidden && active >= 0) {
        event.preventDefault();
        choose(current[active]);
      }
    });
    input.addEventListener('blur', () => {
      close();
      const exact = exactChoice();
      if (exact && (!selected || input.value !== selected.value)) choose(exact);
    });
    input.closest('form')?.addEventListener('reset', () => {
      selected=null;original='';clearError();close();
    });
    return Object.freeze({
      validate,
      setValue(value) {
        input.value = typeof value === 'string' ? value : '';
        selected = exactChoice();
        original = input.value.trim();
        clearError();close();
      },
      close,
      selected: () => selected
    });
  }
  return Object.freeze({optionsFrom, suggest, normalize, mount});
});
