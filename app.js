/* Perfect Tours: routing, authentication and existing Supabase persistence. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const model = window.ItineraryModel;
  const presentation = window.TripPresentation;
  const defaults = {
    business_name: 'Perfect Tours', contact_phone: '0583283262',
    whatsapp_phone: '972583283262', primary_color: '#0b4268',
    default_welcome: 'ברוכים הבאים לחופשה שלכם.'
  };
  let settings = { ...defaults };
  let trips = [];
  let db, editor, documentsEditor, toastTimer, activeUserId;
  let destinationPicker = null;
  let destinationAutoTimezone = '';
  let agentFeedback, agentFeedbackService, clientFeedback, clientFeedbackService;
  let saving = false;
  let tripDirty = false;
  let sessionGeneration = 0;
  let editingRevision = null;
  let editingPublicId = null;
  let draftRevision = null;
  let draftReady = true;
  let staleDraft = false;
  let editGeneration = 0;
  let coverSequence = 0;
  let coverBusy = false;
  let previewState = null;
  let publicClientDraw = null;
  let lang = 'he';

  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').style.display = 'block';
    toastTimer = setTimeout(() => { $('toast').style.display = 'none'; }, 4500);
  }

  function dateFmt(value) {
    if (!value) return '—';
    const date = new Date(value + 'T12:00:00');
    return Number.isNaN(date.valueOf()) ? String(value) : date.toLocaleDateString('he-IL');
  }

  function publicToken() {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  }

  function showTab(id) {
    if (saving) return;
    document.querySelectorAll('.tabpage').forEach(el => el.classList.toggle('hidden', el.id !== id));
    document.querySelectorAll('.tab').forEach(el => el.classList.toggle('active', el.dataset.tab === id));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function applyBrand() {
    const color = /^#[\da-f]{6}$/i.test(settings.primary_color || '') ? settings.primary_color : defaults.primary_color;
    document.documentElement.style.setProperty('--p', color);
    $('businessName').value = settings.business_name || defaults.business_name;
    $('contactPhone').value = settings.contact_phone || '';
    $('whatsappPhone').value = settings.whatsapp_phone || '';
    $('businessEmail').value = settings.email || '';
    $('businessWebsite').value = settings.website || '';
    $('primaryColor').value = color;
    $('defaultWelcome').value = settings.default_welcome || '';
    $('adminBrandName').textContent = settings.business_name || 'מערכת ניהול חופשות';
    const logo = String(settings.logo_data || '');
    const safeLogo = /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(logo) ? logo : model.safeUrl(logo);
    for (const id of ['adminLogo', 'logoPreview']) {
      const img = $(id);
      if (safeLogo) img.src = safeLogo;
      else img.removeAttribute('src');
      img.style.display = safeLogo ? 'block' : 'none';
    }
  }

  async function loadSettings(publicMode, generation = sessionGeneration) {
    const result = publicMode
      ? await db.rpc('get_public_settings')
      : await db.from('business_settings').select('*').maybeSingle();
    if (!publicMode && generation !== sessionGeneration) return;
    if (result.error) {
      toast('לא ניתן לטעון את הגדרות העסק. מוצגים פרטי ברירת המחדל.');
    } else if (result.data) {
      const row = Array.isArray(result.data) ? result.data[0] : result.data;
      if (row) settings = { ...defaults, ...row };
    }
    applyBrand();
  }

  async function loadTrips(generation = sessionGeneration) {
    const { data, error } = await db.from('trips').select('*').order('created_at', { ascending: false });
    if (generation !== sessionGeneration) return;
    if (error) throw new Error('טעינת החופשות נכשלה: ' + error.message);
    trips = data || [];
    renderTrips();
    agentFeedback?.loadTrips(trips);
  }

  function renderTrips() {
    const query = $('searchTrips').value.trim().toLocaleLowerCase();
    const filtered = trips.filter(t => `${t.client_name || ''} ${t.destination || ''}`.toLocaleLowerCase().includes(query));
    $('tripCount').textContent = trips.length;
    $('activeCount').textContent = trips.filter(t => t.status === 'active').length;
    $('customerCount').textContent = trips.length;
    $('documentCount').textContent = trips.reduce((n, t) => n + (Array.isArray(t.documents) ? t.documents.length : 0), 0);
    $('tripList').replaceChildren();
    if (!filtered.length) {
      $('tripList').textContent = 'לא נמצאו חופשות.';
      return;
    }
    const statuses = { active: 'פעילה', draft: 'טיוטה', done: 'הסתיימה' };
    for (const trip of filtered) {
      const card = document.createElement('article');
      card.className = 'trip';
      const info = document.createElement('div');
      const title = document.createElement('h3');
      title.textContent = `${trip.client_name || ''}${trip.partner_name ? ' ו' + trip.partner_name : ''} — ${trip.destination || ''} `;
      const status = document.createElement('span');
      status.className = 'status ' + (Object.hasOwn(statuses, trip.status) ? trip.status : 'draft');
      status.textContent = statuses[trip.status] || trip.status || 'טיוטה';
      title.append(status);
      const dates = document.createElement('p');
      dates.textContent = `${dateFmt(trip.start_date)} עד ${dateFmt(trip.end_date)}`;
      info.append(title, dates);
      const actions = document.createElement('div');
      actions.className = 'actions';
      const url = new URL('./', location.href);
      url.searchParams.set('trip', trip.public_id);
      const open = document.createElement('a');
      open.href = url.href; open.target = '_blank'; open.rel = 'noopener noreferrer';
      open.textContent = 'פתח';
      const copy = actionButton('העתק קישור', 'copy-trip', trip.id);
      copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(url.href); toast('הקישור הועתק'); }
        catch { toast('ההעתקה לא הצליחה. ניתן להעתיק את כתובת הקישור מכפתור פתח.'); }
      });
      const whatsapp = document.createElement('a');
      whatsapp.textContent = 'WhatsApp'; whatsapp.target = '_blank'; whatsapp.rel = 'noopener noreferrer';
      whatsapp.href = 'https://wa.me/?text=' + encodeURIComponent(`שלום ${trip.client_name || ''}, האפליקציה האישית לחופשה שלכם: ${url.href}`);
      const edit = actionButton('עריכה', 'edit-trip', trip.id);
      edit.addEventListener('click', () => editTrip(trip.id));
      const remove = actionButton('מחיקה', 'delete-trip', trip.id);
      remove.className = 'danger';
      remove.addEventListener('click', () => removeTrip(trip));
      if (trip.status === 'draft') actions.append(edit, remove);
      else actions.append(open, copy, whatsapp, edit, remove);
      card.append(info, actions);
      $('tripList').append(card);
    }
  }

  function actionButton(text, action, id) {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = text;
    button.dataset.action = action; button.dataset.id = id;
    return button;
  }

  const fields = [
    ['clientName', 'client_name'], ['partnerName', 'partner_name'], ['destination', 'destination'],
    ['bookingNumber', 'booking_number'], ['startDate', 'start_date'], ['endDate', 'end_date'],
    ['clientPhone', 'client_phone'], ['hotelName', 'hotel_name'], ['hotelMap', 'hotel_map'],
    ['outboundFlight', 'outbound_flight'], ['returnFlight', 'return_flight'],
    ['welcomeMessage', 'welcome_message'], ['tripLanguage', 'language'], ['tripStatus', 'status'],
    ['coverImageUrl', 'cover_image_url'], ['destinationTimezone', 'destination_timezone']
  ];

  function loadDocuments(value) { documentsEditor.load(value); }
  function getDocuments() { return documentsEditor.getValue(); }
  function hasUnsavedTrip() { return tripDirty || editor.isDirty() || documentsEditor.isDirty(); }

  function setDraftMessage(message, kind = '') {
    $('draftState').textContent = message;
    $('draftState').dataset.state = kind;
  }

  function rpcError(error) {
    if (error?.code === '40001') return new Error('החופשה או הטיוטה עודכנו במסך אחר. השינויים שלך נשארו כאן; פתחו מחדש את החופשה לפני ניסיון נוסף.');
    if (error?.code === '42501') return new Error('אין הרשאה לשמור את החופשה. התחברו מחדש ונסו שוב.');
    if (['PGRST202', '42883', '42703'].includes(error?.code)) return new Error('שמירת טיוטה ופרסום עדיין אינם זמינים בשרת. השינויים נשארים במסך; פנו למנהל המערכת.');
    return new Error('לא התקבל אישור שמירה מהשרת. השינויים נשארו במסך ואפשר לנסות שוב.');
  }

  async function draftRpc(name, args, publish = false) {
    const result = await db.rpc(name, args);
    if (result.error) throw rpcError(result.error);
    const data = result.data;
    if (!data || data.version !== 1 || !Object.hasOwn(data, 'draft')) throw rpcError();
    if (publish) {
      if (!data.trip || data.trip.id !== args.p_trip_id || typeof data.trip.public_id !== 'string' || !data.trip.public_id.trim() || revisionKey(data.trip.updated_at) === null || sameRevision(data.trip.updated_at, args.p_expected_updated_at) || !['active', 'done'].includes(data.trip.status) || data.draft !== null) throw rpcError();
    } else if (data.draft !== null && (!data.draft.data || typeof data.draft.data !== 'object' || Array.isArray(data.draft.data) || revisionKey(data.draft.updated_at) === null || !Object.hasOwn(data.draft, 'published_updated_at') || (data.draft.published_updated_at !== null && revisionKey(data.draft.published_updated_at) === null))) throw rpcError();
    if (name === 'pt_trip_save_draft' && (!data.draft || !sameRevision(data.draft.published_updated_at, args.p_expected_updated_at) || sameRevision(data.draft.updated_at, args.p_expected_draft_updated_at) || canonicalJson(data.draft.data) !== canonicalJson(args.p_data))) throw rpcError();
    if (name === 'pt_trip_discard_draft' && data.draft !== null) throw rpcError();
    return data;
  }

  function canonicalJson(value) {
    return JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
  }

  function revisionKey(value) {
    if (typeof value !== 'string') return null;
    const match = /^(.*:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:?\d{2})$/.exec(value);
    if (!match) return null;
    const seconds = Date.parse(match[1] + match[3]);
    return Number.isFinite(seconds) ? `${seconds}:${(match[2] || '').padEnd(6, '0')}` : null;
  }

  function sameRevision(a, b) {
    if (a == null || b == null) return a == null && b == null;
    const left = revisionKey(a);
    return left !== null && left === revisionKey(b);
  }

  function setTimezoneControl(value) {
    const zone = String(value || '');
    const choice = $('destinationTimezoneChoice');
    choice.value = [...choice.options].some(option => option.value === zone && option.value !== 'custom') ? zone : 'custom';
    $('destinationTimezoneCustom').hidden = choice.value !== 'custom';
    $('destinationTimezone').value = zone;
  }

  function fillTripForm(trip) {
    for (const [id, key] of fields) $(id).value = trip[key] ?? ({tripLanguage: 'he', tripStatus: 'draft'}[id] || '');
    $('coverFocusX').value = presentation.focus(trip.cover_focus_x);
    $('coverFocusY').value = presentation.focus(trip.cover_focus_y);
    $('coverImageLink').value = /^https?:/i.test(trip.cover_image_url || '') ? trip.cover_image_url : '';
    $('coverImageFile').value = '';
    setTimezoneControl(trip.destination_timezone);
    destinationPicker?.setValue(trip.destination);
    destinationAutoTimezone = '';
    editor.load(trip.itinerary);
    loadDocuments(trip.documents);
    updateCoverPreview();
    tripDirty = false;
  }

  async function editTrip(id) {
    if (saving) return;
    const trip = trips.find(item => item.id === id);
    if (!trip) return;
    if (hasUnsavedTrip() && !confirm('לעבור לחופשה אחרת ולוותר על השינויים שטרם נשמרו?')) return;
    closePreview();
    const editRun = ++editGeneration;
    const generation = sessionGeneration;
    ++coverSequence;
    coverBusy = false;
    fillTripForm(trip);
    $('editId').value = trip.id;
    editingPublicId = trip.public_id;
    editingRevision = trip.updated_at ?? null;
    draftRevision = null;
    draftReady = false;
    staleDraft = false;
    $('discardDraftBtn').hidden = true;
    $('retryDraftBtn').hidden = true;
    $('editorTitle').textContent = 'עריכת החופשה של ' + trip.client_name;
    $('cancelBtn').classList.remove('hidden');
    $('saveError').classList.add('hidden');
    setDraftMessage('טוען את הטיוטה השמורה…', 'loading');
    showTab('tripEditor');
    $('tripForm').inert = true;
    try {
      const result = await draftRpc('pt_trip_get_draft', {p_trip_id: id});
      if (generation !== sessionGeneration || editRun !== editGeneration || $('editId').value !== id) return;
      draftReady = true;
      if (result.draft) {
        draftRevision = result.draft.updated_at;
        staleDraft = !sameRevision(result.draft.published_updated_at, editingRevision);
        if (staleDraft) {
          setDraftMessage('קיימת טיוטה שנשמרה לפני עדכון המסלול הרשמי. מוצגת הגרסה העדכנית; כדי להמשיך יש להסיר את הטיוטה הישנה.', 'conflict');
          $('discardDraftBtn').hidden = false;
        } else {
          fillTripForm({...trip, ...result.draft.data});
          setDraftMessage('נטענה טיוטה שמורה. הלקוח עדיין רואה את הגרסה שפורסמה.', 'saved');
        }
      } else setDraftMessage(trip.status === 'draft' ? 'החופשה עדיין בטיוטה ואינה זמינה ללקוח.' : 'מוצגת הגרסה שפורסמה. אפשר לשמור שינויים בטיוטה לפני הפרסום.');
    } catch (error) {
      if (generation !== sessionGeneration || editRun !== editGeneration || $('editId').value !== id) return;
      setDraftMessage(error.message, 'error');
      $('retryDraftBtn').hidden = false;
    } finally {
      if (generation === sessionGeneration && editRun === editGeneration && $('editId').value === id) $('tripForm').inert = false;
    }
  }

  function resetForm() {
    ++editGeneration;
    ++coverSequence;
    coverBusy = false;
    $('tripForm').reset();
    destinationPicker?.setValue('');
    destinationAutoTimezone = '';
    $('tripForm').inert = false;
    $('editId').value = '';
    editingRevision = null;
    editingPublicId = null;
    draftRevision = null;
    draftReady = true;
    staleDraft = false;
    $('coverFocusX').value = '50';
    $('coverFocusY').value = '50';
    setTimezoneControl('');
    $('editorTitle').textContent = 'יצירת חופשה';
    $('saveBtn').textContent = 'פרסום ללקוח';
    $('saveDraftBtn').textContent = 'שמירת טיוטה';
    $('cancelBtn').classList.add('hidden');
    $('saveError').classList.add('hidden');
    $('discardDraftBtn').hidden = true;
    $('retryDraftBtn').hidden = true;
    editor.reset();
    loadDocuments([]);
    updateCoverPreview();
    setDraftMessage('שמירת טיוטה שומרת את העבודה שלך. פרסום מעדכן את מה שהלקוח רואה.');
    tripDirty = false;
  }

  function updateCoverPreview() {
    const image = $('coverPreviewImage');
    const url = presentation.safeCover($('coverImageUrl').value);
    image.hidden = !url;
    $('coverPreviewEmpty').hidden = Boolean(url);
    if (url) {
      image.onerror = () => { image.hidden = true; $('coverPreviewEmpty').hidden = false; };
      image.src = url;
      image.style.objectPosition = `${presentation.focus($('coverFocusX').value)}% ${presentation.focus($('coverFocusY').value)}%`;
    } else image.removeAttribute('src');
    $('coverFocusXValue').textContent = $('coverFocusX').value + '%';
    $('coverFocusYValue').textContent = $('coverFocusY').value + '%';
    $('coverSourceNote').textContent = /^data:image\//.test(url) ? 'התמונה מהמכשיר תישמר עם הטיוטה ותוצג ללקוח אחרי הפרסום.' : url ? 'התמונה מהקישור תוצג ללקוח אחרי הפרסום.' : 'אפשר לבחור תמונה מהמכשיר או להוסיף קישור. ללא תמונת שער ייעודית תוצג תמונת פעילות קיימת, אם ישנה.';
  }

  async function chooseCoverFile(file) {
    if (!file) return;
    const generation = sessionGeneration;
    const sequence = ++coverSequence;
    // A rejected replacement still cancels any earlier image preparation.
    // Its stale finally handler must not leave this editor permanently busy.
    coverBusy = false;
    if (file.size > 20000000 || !/^image\/(?:jpeg|png|webp)$/.test(file.type)) throw new Error('בחרו תמונת JPEG, PNG או WebP עד 20MB.');
    coverBusy = true;
    $('coverSourceNote').textContent = 'מכין את התמונה…';
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error('לא ניתן לפתוח את התמונה שנבחרה.')); image.src = url; });
      if (generation !== sessionGeneration || sequence !== coverSequence) return;
      const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('לא ניתן להכין תמונה במכשיר הזה. אפשר להשתמש בקישור לתמונה.');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      let quality = .84;
      let data = canvas.toDataURL('image/jpeg', quality);
      while (data.length > 650000 && quality > .25) { quality -= .1; data = canvas.toDataURL('image/jpeg', quality); }
      if (!presentation.safeCover(data)) throw new Error('התמונה גדולה מדי לאחר ההכנה. בחרו תמונה קטנה יותר.');
      if (generation !== sessionGeneration || sequence !== coverSequence) return;
      $('coverImageUrl').value = data;
      $('coverImageLink').value = '';
      tripDirty = true;
      updateCoverPreview();
    } finally {
      URL.revokeObjectURL(url);
      if (generation === sessionGeneration && sequence === coverSequence) coverBusy = false;
    }
  }

  function buildTripPayload(publish = false) {
    if (coverBusy) throw new Error('המתינו לסיום הכנת התמונה.');
    if (destinationPicker && !destinationPicker.validate()) return null;
    if (!$('tripForm').reportValidity()) return null;
    if ($('endDate').value < $('startDate').value) throw new Error('תאריך החזרה צריך להיות מאוחר מתאריך היציאה או זהה לו.');
    if ($('hotelMap').value.trim() && !model.safeUrl($('hotelMap').value.trim())) throw new Error('קישור המלון חייב להתחיל ב־HTTP או HTTPS.');
    const payload = {};
    for (const [field, key] of fields) payload[key] = $(field).value.trim() || null;
    if (payload.cover_image_url) {
      const cover = presentation.safeCover(payload.cover_image_url);
      if (!cover) throw new Error('בחרו תמונת שער תקינה או קישור HTTP או HTTPS לתמונה.');
      payload.cover_image_url = cover;
    }
    if (payload.destination_timezone && !presentation.validTimezone(payload.destination_timezone)) throw new Error('בחרו אזור זמן תקין של יעד החופשה.');
    if (payload.destination_timezone) payload.destination_timezone = new Intl.DateTimeFormat('en', {timeZone: payload.destination_timezone}).resolvedOptions().timeZone;
    payload.cover_focus_x = presentation.focus($('coverFocusX').value);
    payload.cover_focus_y = presentation.focus($('coverFocusY').value);
    payload.welcome_message ||= settings.default_welcome || defaults.default_welcome;
    const itinerary = editor.getValue();
    if (itinerary !== undefined) payload.itinerary = itinerary;
    const documents = getDocuments();
    if (documents !== undefined) payload.documents = documents;
    if (publish) payload.status = payload.status === 'done' ? 'done' : 'active';
    return payload;
  }

  function openPreview(existingTrip = null) {
    if (saving || coverBusy) return;
    try {
      let trip = existingTrip;
      if (!trip) {
        const payload = buildTripPayload();
        if (!payload) return;
        trip = {...payload, public_id: editingPublicId || 'agent-preview'};
      }
      if (!previewState) previewState = {url: location.href, scroll: window.scrollY, lang: document.documentElement.lang, dir: document.documentElement.dir, trigger: document.activeElement, trip, langView: trip.language === 'en' ? 'en' : 'he', generation: sessionGeneration};
      else { previewState.trip = trip; previewState.langView = trip.language === 'en' ? 'en' : 'he'; }
      $('adminPage').classList.add('hidden');
      $('clientPage').classList.remove('hidden');
      $('agentPreviewToolbar').hidden = false;
      document.body.classList.add('agent-preview');
      window.ClientView.render(trip, settings, previewState.langView, {feedback: null, preview: true, resetNavigation: true});
      window.scrollTo({top: 0, behavior: 'instant'});
      $('closePreviewBtn').focus({preventScroll: true});
    } catch (error) { $('saveError').textContent = error.message; $('saveError').classList.remove('hidden'); }
  }

  function closePreview() {
    if (!previewState) return;
    window.ClientView.deactivate?.();
    const previous = previewState;
    previewState = null;
    $('agentPreviewToolbar').hidden = true;
    $('clientPage').classList.add('hidden');
    $('adminPage').classList.remove('hidden');
    document.body.classList.remove('agent-preview');
    document.documentElement.lang = previous.lang;
    document.documentElement.dir = previous.dir;
    if (location.href !== previous.url) history.replaceState(null, '', previous.url);
    if (previous.generation === sessionGeneration) {
      window.scrollTo({top: previous.scroll, behavior: 'instant'});
      if (previous.trigger?.isConnected) previous.trigger.focus({preventScroll: true});
    }
  }

  async function discardDraft() {
    if (saving || !draftRevision || !$('editId').value) return;
    if (!confirm('למחוק את הטיוטה הישנה ולטעון את החופשה העדכנית? המסלול שהלקוח רואה לא ישתנה.')) return;
    const generation = sessionGeneration;
    const id = $('editId').value;
    const editRun = editGeneration;
    saving = true; $('adminPage').inert = true;
    try {
      await draftRpc('pt_trip_discard_draft', {p_trip_id: id, p_expected_draft_updated_at: draftRevision});
      if (generation !== sessionGeneration || editRun !== editGeneration || $('editId').value !== id) return;
      draftRevision = null;
      staleDraft = false;
      tripDirty = false;
      const trip = trips.find(row => row.id === id);
      if (trip) fillTripForm(trip);
      $('discardDraftBtn').hidden = true;
      setDraftMessage('הטיוטה הישנה הוסרה. מוצגת הגרסה העדכנית שפורסמה.');
    } catch (error) {
      if (generation === sessionGeneration && editRun === editGeneration) setDraftMessage(error.message, 'error');
    } finally {
      if (generation === sessionGeneration) { saving = false; $('adminPage').inert = false; }
    }
  }

  async function removeTrip(trip) {
    if (saving) return;
    const generation = sessionGeneration;
    if (!confirm(`למחוק את החופשה של ${trip.client_name}? הפעולה תמחק את רשומת החופשה.`)) return;
    try {
      const { error } = await db.from('trips').delete().eq('id', trip.id);
      if (generation !== sessionGeneration) return;
      if (error) throw error;
      if ($('editId').value === trip.id) resetForm();
      await loadTrips(); toast('החופשה נמחקה');
    } catch (error) { if (generation === sessionGeneration) toast('המחיקה נכשלה: ' + error.message); }
  }

  async function saveTrip(event) {
    event.preventDefault();
    if (saving) return;
    const publish = event.submitter?.id !== 'saveDraftBtn';
    const generation = sessionGeneration;
    const editRun = editGeneration;
    $('saveError').classList.add('hidden');
    try {
      if (!draftReady) throw new Error('לא ניתן לשמור לפני טעינת הטיוטה. נסו לטעון אותה מחדש.');
      if (staleDraft) throw new Error('הטיוטה מבוססת על גרסה ישנה. הסירו את הטיוטה הישנה לפני שמירה חדשה.');
      const payload = buildTripPayload(publish);
      if (!payload) return;
      saving = true;
      $('adminPage').inert = true;
      $('tripForm').setAttribute('aria-busy', 'true');
      $('saveBtn').disabled = true;
      $('saveDraftBtn').disabled = true;
      (publish ? $('saveBtn') : $('saveDraftBtn')).textContent = publish ? 'מפרסם…' : 'שומר טיוטה…';
      let id = $('editId').value;
      if (!id) {
        const created = await db.from('trips').insert({...payload, status: 'draft', public_id: publicToken()}).select('id,public_id,updated_at').single();
        if (generation !== sessionGeneration || editRun !== editGeneration) return;
        if (created.error) throw rpcError(created.error);
        const trip = created.data;
        if (!trip || typeof trip.id !== 'string' || typeof trip.public_id !== 'string') throw rpcError();
        id = trip.id;
        $('editId').value = id;
        editingPublicId = trip.public_id;
        editingRevision = trip.updated_at ?? null;
        $('cancelBtn').classList.remove('hidden');
      }
      const result = await draftRpc('pt_trip_save_draft', {p_trip_id: id, p_data: payload, p_expected_updated_at: editingRevision, p_expected_draft_updated_at: draftRevision});
      if (generation !== sessionGeneration || editRun !== editGeneration || $('editId').value !== id) return;
      if (!result.draft) throw rpcError();
      draftRevision = result.draft.updated_at;
      if (!sameRevision(result.draft.published_updated_at, editingRevision)) throw rpcError({code: '40001'});
      if (publish) {
        await draftRpc('pt_trip_publish_draft', {p_trip_id: id, p_expected_updated_at: editingRevision, p_expected_draft_updated_at: draftRevision}, true);
        if (generation !== sessionGeneration || editRun !== editGeneration || $('editId').value !== id) return;
        resetForm();
        saving = false;
        showTab('tripListCard');
        toast('החופשה פורסמה ללקוח.');
      } else {
        fillTripForm({...payload, ...result.draft.data});
        setDraftMessage('הטיוטה נשמרה. הגרסה שהלקוח רואה לא השתנתה.', 'saved');
        $('editorTitle').textContent = 'עריכת החופשה של ' + (payload.client_name || '');
        toast('הטיוטה נשמרה.');
      }
      try { await loadTrips(generation); }
      catch (_) { if (generation === sessionGeneration) toast(publish ? 'החופשה פורסמה. רשימת החופשות תתעדכן בטעינה הבאה.' : 'הטיוטה נשמרה. רשימת החופשות תתעדכן בטעינה הבאה.'); }
    } catch (error) {
      if (generation !== sessionGeneration || editRun !== editGeneration) return;
      $('saveError').textContent = error.message || 'השמירה לא אושרה. השינויים נשארו במסך.';
      $('saveError').classList.remove('hidden');
      $('saveError').scrollIntoView({block: 'center'});
    } finally {
      if (generation === sessionGeneration) {
        saving = false;
        $('saveBtn').disabled = false;
        $('saveDraftBtn').disabled = false;
        $('adminPage').inert = false;
        $('tripForm').removeAttribute('aria-busy');
        $('saveBtn').textContent = 'פרסום ללקוח';
        $('saveDraftBtn').textContent = 'שמירת טיוטה';
      }
    }
  }

  async function setSession(session) {
    if (session?.user?.id && session.user.id === activeUserId) return;
    closePreview();
    // A closed preview can still contain private working data in its hidden
    // nodes. Clear that presentation before another account takes over.
    const priorLanguage = document.documentElement.lang;
    const priorDirection = document.documentElement.dir;
    window.ClientView.render({public_id: 'cleared-agent-preview', itinerary: [], documents: []}, {}, priorLanguage === 'en' ? 'en' : 'he', {feedback: null, preview: true, resetNavigation: true});
    $('clientPage').classList.add('hidden');
    document.documentElement.lang = priorLanguage;
    document.documentElement.dir = priorDirection;
    saving = false; $('adminPage').inert = false;
    const on = !!session;
    $('loginCard').classList.toggle('hidden', on);
    $('dashboard').classList.toggle('hidden', !on);
    $('logoutBtn').classList.toggle('hidden', !on);
    if (!on) {
      sessionGeneration += 1;
      agentFeedback?.destroy(); agentFeedback = null;
      agentFeedbackService?.destroy(); agentFeedbackService = null;
      $('agentFeedback').replaceChildren();
      activeUserId = undefined; trips = []; resetForm(); renderTrips();
      settings = { ...defaults }; applyBrand(); return;
    }
    const userId = session.user?.id;
    if (userId && userId === activeUserId) return;
    sessionGeneration += 1;
    const generation = sessionGeneration;
    agentFeedback?.destroy();
    agentFeedbackService?.destroy();
    agentFeedbackService = new window.FeedbackService(db);
    agentFeedback = new window.AgentFeedback({
      host: $('agentFeedback'), service: agentFeedbackService, TripEditor: window.TripEditor,
      onEditTrip: id => editTrip(id),
      onTripUpdated: async () => { await loadTrips(generation); return trips; }
    });
    trips = []; resetForm(); renderTrips();
    settings = { ...defaults }; applyBrand();
    activeUserId = userId;
    try { await Promise.all([loadSettings(false, generation), loadTrips(generation)]); }
    catch (error) { if (generation === sessionGeneration) toast(error.message); }
  }

  async function loadClient(id) {
    let result = await db.rpc('pt_feedback_public_trip', {p_public_id: id});
    if (result.error && ['PGRST202', '42883'].includes(result.error.code)) {
      result = await db.rpc('get_public_trip', {lookup_public_id: id});
    }
    const {data, error} = result;
    const trip = Array.isArray(data) ? data[0] : data;
    if (error || !trip) {
      const networkFailure = error && (navigator.onLine === false ||
        /failed to fetch|fetch failed|networkerror|network request failed|connection refused|timeout/i.test(String(error.message || '')));
      if (networkFailure) {
        const offlineError = new Error('לא ניתן להגיע לשרת כעת.');
        offlineError.offlineNetwork = true;
        throw offlineError;
      }
      throw new Error('הקישור אינו זמין. פנו לסוכן הנסיעות לקבלת קישור תקין.');
    }
    // This controls presentation only. RPC/RLS must also restrict draft access.
    if (trip.status === 'draft') throw new Error('המסלול עדיין בהכנה. הסוכן יעדכן אתכם כשהוא יהיה מוכן.');
    lang = trip.language === 'en' ? 'en' : 'he';
    clientFeedback?.destroy(); clientFeedbackService?.destroy();
    clientFeedbackService = new window.FeedbackService(db, {trip, publicId: id});
    await clientFeedbackService.loadClient();
    clientFeedback = clientFeedbackService.available
      ? new window.ClientFeedback({service: clientFeedbackService, trip, lang, root: $('clientPage')}) : null;
    const draw = () => {
      clientFeedback?.setLanguage(lang);
      window.ClientView.render(trip, settings, lang, {feedback: clientFeedback});
    };
    publicClientDraw = draw;
    draw();
    window.PerfectToursAutoOffline?.mountOnline({
      trip, settings, token:id,
      onLegacySend:async entry => {
        const {data, error}=await db.rpc('pt_feedback_request_change', {
          p_public_id:id, p_activity_id:entry.activity_id, p_message:entry.message,
          p_client_request_id:entry.client_request_id
        });
        if (error) throw new Error('הבקשה לא אושרה בשרת. היא נשמרה במכשיר; בדקו את החיבור ונסו שוב.');
        return Array.isArray(data) ? data[0] : data;
      },
      onLegacySynced:async () => { await clientFeedbackService?.loadClient(); }
    });
  }

  function bindAdmin() {
    document.querySelectorAll('.tab:not([data-new-trip])').forEach(button => button.addEventListener('click', () => showTab(button.dataset.tab)));
    document.querySelectorAll('[data-new-trip]').forEach(button => button.addEventListener('click', () => {
      if (saving) return;
      if (hasUnsavedTrip() && !confirm('ליצור חופשה חדשה ולוותר על השינויים שטרם נשמרו?')) return;
      resetForm(); showTab('tripEditor');
    }));
    document.querySelectorAll('[data-open-tab]').forEach(button => button.addEventListener('click', () => showTab(button.dataset.openTab)));
    $('searchTrips').addEventListener('input', renderTrips);
    destinationPicker = window.DestinationPicker?.mount?.({
      input: $('destination'), list: $('destinationOptions'), hint: $('destinationHint'),
      catalog: window.DestinationCatalog,
      onSelect(choice) {
        // Keep a manually configured timezone on edited trips, but replace an
        // auto-selected timezone when the agent picks another destination.
        const current = $('destinationTimezone').value.trim();
        if (!current || current === destinationAutoTimezone) {
          setTimezoneControl(choice.timezone);
          destinationAutoTimezone = choice.timezone;
        }
      }
    }) || null;
    $('tripForm').addEventListener('submit', saveTrip);
    $('previewBtn').addEventListener('click', () => openPreview());
    $('closePreviewBtn').addEventListener('click', closePreview);
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && previewState) { event.preventDefault(); closePreview(); } });
    $('destinationTimezoneChoice').addEventListener('change', () => {
      destinationAutoTimezone = '';
      const choice = $('destinationTimezoneChoice').value;
      $('destinationTimezoneCustom').hidden = choice !== 'custom';
      if (choice !== 'custom') $('destinationTimezone').value = choice;
      else { $('destinationTimezone').value = ''; $('destinationTimezone').focus(); }
    });
    $('destinationTimezone').addEventListener('input', () => { destinationAutoTimezone = ''; });
    $('discardDraftBtn').addEventListener('click', () => { void discardDraft(); });
    $('retryDraftBtn').addEventListener('click', () => { if ($('editId').value) void editTrip($('editId').value); });
    $('langBtn').addEventListener('click', () => {
      if (previewState) {
        previewState.langView = previewState.langView === 'he' ? 'en' : 'he';
        window.ClientView.render(previewState.trip, settings, previewState.langView, {feedback: null, preview: true});
      } else { lang = lang === 'he' ? 'en' : 'he'; publicClientDraw?.(); }
    });
    $('coverImageLink').addEventListener('input', () => { ++coverSequence; coverBusy = false; $('coverImageUrl').value = $('coverImageLink').value.trim(); updateCoverPreview(); });
    for (const id of ['coverFocusX', 'coverFocusY']) $(id).addEventListener('input', updateCoverPreview);
    $('coverImageFile').addEventListener('change', event => { void chooseCoverFile(event.target.files[0]).catch(error => { toast(error.message); updateCoverPreview(); }); });
    $('removeCoverBtn').addEventListener('click', () => { ++coverSequence; coverBusy = false; $('coverImageUrl').value = ''; $('coverImageLink').value = ''; $('coverImageFile').value = ''; tripDirty = true; updateCoverPreview(); });
    $('tripForm').addEventListener('input', () => { tripDirty = true; });
    $('tripForm').addEventListener('change', () => { tripDirty = true; });
    $('cancelBtn').addEventListener('click', () => {
      if (saving) return;
      if (hasUnsavedTrip() && !confirm('לבטל את השינויים שטרם נשמרו?')) return;
      resetForm(); showTab('tripListCard');
    });
    $('loginForm').addEventListener('submit', async event => {
      event.preventDefault();
      const button = event.submitter; if (button) button.disabled = true;
      try {
        const { data, error } = await db.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
        if (error) throw error;
        $('password').value = '';
        if (data?.session) await setSession(data.session);
      } catch (error) { toast('ההתחברות נכשלה: ' + error.message); }
      finally { if (button) button.disabled = false; }
    });
    $('logoutBtn').addEventListener('click', async () => {
      try { const { error } = await db.auth.signOut(); if (error) throw error; await setSession(null); }
      catch (error) { toast('היציאה נכשלה: ' + error.message); }
    });
    $('logoInput').addEventListener('change', event => {
      const file = event.target.files[0];
      if (!file) return;
      if (file.size > 650000 || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
        toast('בחרו תמונת PNG, JPEG, WebP או GIF עד 650KB.'); event.target.value = ''; return;
      }
      const reader = new FileReader();
      reader.onload = () => { settings.logo_data = reader.result; applyBrand(); };
      reader.readAsDataURL(file);
    });
    $('removeLogo').addEventListener('click', () => { settings.logo_data = null; applyBrand(); });
    $('settingsForm').addEventListener('submit', async event => {
      event.preventDefault();
      const generation = sessionGeneration;
      const button = event.submitter; if (button) button.disabled = true;
      try {
        const { data: { user }, error: authError } = await db.auth.getUser();
        if (generation !== sessionGeneration) return;
        if (authError || !user) throw new Error('יש להתחבר מחדש.');
        const payload = {
          owner_id: user.id, business_name: $('businessName').value.trim() || defaults.business_name,
          contact_phone: $('contactPhone').value.trim(), whatsapp_phone: $('whatsappPhone').value.trim(),
          email: $('businessEmail').value.trim(), website: $('businessWebsite').value.trim(),
          primary_color: $('primaryColor').value, default_welcome: $('defaultWelcome').value.trim(),
          logo_data: settings.logo_data || null, updated_at: new Date().toISOString()
        };
        const { error } = await db.from('business_settings').upsert(payload, { onConflict: 'owner_id' });
        if (generation !== sessionGeneration) return;
        if (error) throw error;
        settings = { ...settings, ...payload }; applyBrand(); toast('ההגדרות נשמרו');
      } catch (error) { if (generation === sessionGeneration) toast('שמירת ההגדרות נכשלה: ' + error.message); }
      finally { if (button) button.disabled = false; }
    });
  }

  async function showFlightTrip(token) {
    if (!window.PerfectToursOffline || !window.ClientView || !model)
      throw new Error('לא ניתן להפעיל מצב טיסה. התחברו לאינטרנט והכינו את האפליקציה מראש.');
    // Default mode: no password, no preparation button. Only redacted
    // published knowledge is stored by the automatic device-local cache.
    const auto = window.PerfectToursAutoOffline;
    if (auto) {
      try {
        const {trip,settings:savedSettings} = await auto.open(token);
        lang = trip.language === 'en' ? 'en' : 'he';
        clientFeedback?.destroy(); clientFeedbackService?.destroy();
        clientFeedback = null; clientFeedbackService = null;
        const draw = () => window.ClientView.render(trip,savedSettings,lang,{feedback:null});
        publicClientDraw=draw;
        draw();
        $('clientPage').classList.remove('hidden');
        $('loading').classList.add('hidden');
        const banner=$('clientOfflineBanner');
        if(banner) {
          banner.hidden=false;
          const update=()=> { banner.textContent = lang === 'en'
            ? '✈️ Offline · Saved destination and itinerary. Documents and reports need internet.'
            : '✈️ מצב אופליין · היעד והמסלול שמורים. מסמכים ודיווחים דורשים אינטרנט.'; };
          update();
          $('langBtn').addEventListener('click',()=>{
            lang=lang==='he'?'en':'he'; draw(); update();
          });
        }
        return;
      } catch (error) {
        // A prior encrypted copy is deliberately not migrated without the
        // owner's old password. Keep that password-based recovery available
        // only to existing legacy customers, never for new automatic copies.
        let old=null;
        try { old=await window.PerfectToursOffline?.metadata(token); } catch(_) {}
        if (!old || old.expired) {
          const loading=$('loading');
          loading.replaceChildren();
          const panel=document.createElement('div');
          panel.className='pt-offline-unlock';
          const title=document.createElement('h2'); title.textContent='Perfect Tours · מצב אופליין';
          const note=document.createElement('p');
          note.textContent=error.message || 'פתחו את הטיול פעם אחת עם אינטרנט כדי לשמור את המידע אוטומטית.';
          panel.append(title,note);loading.append(panel);
          loading.classList.remove('hidden');
          return;
        }
      }
    }
    // Compatibility with previously encrypted copies and unsent old requests.
    await window.PerfectToursOffline.unlockScreen(token, async ({trip, settings: savedSettings, pending}, passphrase) => {
      lang = trip.language === 'en' ? 'en' : 'he';
      // Only requests with retry-safe UUIDs are queued offline, not reports.
      clientFeedback?.destroy(); clientFeedbackService?.destroy();
      const service = new window.FeedbackService(null, {trip,publicId:token});
      service.available = true;
      service.offlineOnly = true;
      service.state.requests = (pending || []).map(item => ({
        activity_id:item.activity_id, client_request_id:item.client_request_id,
        request_text:item.message, created_at:item.created_at, status:'queued'
      }));
      service.mutate = async (name, args) => {
        if (name !== 'request_change')
          throw Object.assign(new Error('פעולה זו דורשת אינטרנט.'), {code:'unavailable'});
        const request = {
          activity_id:args.p_activity_id, message:args.p_message,
          client_request_id:args.p_client_request_id
        };
        const queued = await window.PerfectToursOffline.queueRequest(token, passphrase, request);
        if (!service.state.requests.some(item => item.client_request_id === request.client_request_id)) {
          service.state.requests.push({
            activity_id:request.activity_id, request_text:request.message,
            client_request_id:request.client_request_id, status:'queued',
            created_at:new Date().toISOString()
          });
        }
        service.notify();
        return {...service.state, queued:queued.queued};
      };
      clientFeedbackService = service;
      clientFeedback = new window.ClientFeedback({service,trip,lang,root:$('clientPage')});
      const draw = () => {
        clientFeedback?.setLanguage(lang);
        window.ClientView.render(trip, savedSettings, lang, {feedback:clientFeedback});
      };
      publicClientDraw = draw;
      draw();
      $('clientPage').classList.remove('hidden');
      const banner = $('clientOfflineBanner');
      if (banner) {
        banner.hidden = false;
        banner.textContent = lang === 'en'
          ? '✈️ Flight mode · Change requests are saved on this device, pending sync; reports need internet.'
          : '✈️ מצב טיסה · בקשות שינוי נשמרות במכשיר וממתינות לשליחה; דיווחים דורשים אינטרנט.';
      }
      $('langBtn').addEventListener('click', () => {
        lang = lang === 'he' ? 'en' : 'he';
        draw();
        if (banner) banner.textContent = lang === 'en'
          ? '✈️ Flight mode · Change requests are saved on this device, pending sync; reports need internet.'
          : '✈️ מצב טיסה · בקשות שינוי נשמרות במכשיר וממתינות לשליחה; דיווחים דורשים אינטרנט.';
      });
    });
  }

  async function start() {
    try {
      const id = new URLSearchParams(location.search).get('trip');
      // Offline flight access is automatic after one successful online visit.
      // This path does not require the remote Supabase SDK or any API.
      if (id && (navigator.onLine === false || !window.supabase)) {
        await showFlightTrip(id);
        return;
      }
      if (!window.supabase || !model || !window.TripEditor || !window.ClientView || !window.DestinationPicker ||
          !window.FeedbackService || !window.ClientFeedback || !window.AgentFeedback || !presentation || !window.TripDocumentsEditor) throw new Error('לא ניתן לטעון את רכיבי המערכת. בדקו את חיבור האינטרנט ורעננו.');
      db = window.supabase.createClient('https://pcwosixpckdiodixmvhq.supabase.co', 'sb_publishable_fz6-acfY-axDH35LNKrwvA_3lC5iOKT');
      editor = new window.TripEditor($('itineraryEditor'));
      documentsEditor = new window.TripDocumentsEditor($('documentsEditor'), $('documents'));
      editor.reset(); resetForm(); bindAdmin();
      if (id) {
        try {
          await loadSettings(true);
          await loadClient(id);
          $('clientPage').classList.remove('hidden');
        } catch (error) {
          // Both public settings and the itinerary RPC can fail due to actual
          // network loss; a valid server rejection must NOT unlock stale data.
          const connectionLost = error?.offlineNetwork || (error &&
            /failed to fetch|fetch failed|networkerror|network request failed|connection refused|timeout/i.test(String(error.message || '')));
          if (!connectionLost) throw error;
          await showFlightTrip(id);
          return;
        }
      } else {
        $('adminPage').classList.remove('hidden');
        const { data: { session }, error } = await db.auth.getSession();
        if (error) throw error;
        await setSession(session);
        // Keep the auth callback synchronous; database calls run outside its lock.
        db.auth.onAuthStateChange((_event, session) => { setTimeout(() => { void setSession(session); }, 0); });
      }
      $('loading').classList.add('hidden');
    } catch (error) {
      $('loading').replaceChildren();
      const box = document.createElement('div');
      const title = document.createElement('h2'); title.textContent = 'Perfect Tours';
      const message = document.createElement('p'); message.textContent = error.message || 'לא ניתן לטעון את המערכת. נסו שוב.';
      box.append(title, message); $('loading').append(box);
      $('loading').classList.remove('hidden');
      $('clientPage').classList.add('hidden');
      $('adminPage').classList.add('hidden');
    }
  }

  void start();
})();
