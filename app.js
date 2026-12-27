/* ==========================================================================
   FB BULK POSTER & GROUP SCHEDULER - CORE JAVASCRIPT ENGINE
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  // Default Khmer Buddhist Temple Thank-You Caption Template (editable & persisted)
  const DEFAULT_THANK_YOU_TEMPLATE = [
    'សូមថ្លែងអំណរគុណ',
    '============',
    '{donors}',
    ' ដែលបានចូលរួមបច្ច័យកសាងពិដាន សាលាធម្មសភា។',
    'សូមប្រគេនពរព្រះអង្គគ្រូ ភិក្ខុសង្ឃ អាចារ្យ គណៈកម្មការ និងពុទ្ធបរិស័ទទាំងអស់ចំណុះជើងវត្តកោះរកាទាំងអស់ឱ្យជួបតែពុទ្ធពរទាំងឡាយ ៤ប្រការ អាយុ វណ្ណៈ សុខៈ ពលៈ កុំបីឃ្លៀងឃ្លាត ៕',
    '     វត្តខេមវ័ន (បឹងស្នាយ)',
    '{date_full}'
  ].join('\n');

  // Global Application State
  const state = {
    posts: [],
    destinations: [],
    settings: {
      appId: '1133687009486708',
      token: '',
      userToken: '',
      pageId: '',
      tokenDiagnostics: null,
      captionTemplate: DEFAULT_THANK_YOU_TEMPLATE,
      captionAutoApply: true,
      captionDateMode: 'schedule',    // 'schedule' | 'today' | 'custom'
      captionDateModeVersion: 2,
      captionCustomDate: '',          // 'YYYY-MM-DD'
      captionDonorScope: 'per_post',  // 'per_post' | 'batch_all'
      captionNameCol: '',             // '' = auto
      captionAmountCol: '',           // '' = auto | '__none__' = hide money
      scheduleInterval: '30',
      scheduleMode: 'smart',          // 'smart' | 'interval'
      smartPostsPerDay: 3,
      smartStartDate: '',             // 'YYYY-MM-DD'
      smartWindowStart: '07:30',
      smartWindowEnd: '20:30',
      smartDeadlineDate: '',
      smartGapFillFb: true,
      albumGroupSize: 4
    },
    savedPages: [],
    activeFilter: 'all',
    activePreviewPostId: null,
    targetPostForExtraMedia: null,
    schedulerRunning: false,
    schedulerIntervalId: null,
    schedulerTickBusy: false,
    cloudUnlockAvailable: false,
    cloudUnlockConfigured: false,
    cloudUnlockMissing: [],
    cloudQueueAvailable: false,
    cloudQueueConfigured: false,
    cloudQueueBlobConfigured: false,
    cloudQueueMissing: [],
    cloudWakeup: null
  };

  // Legacy fake destination IDs to auto-purge from old localStorage sessions
  const LEGACY_DEMO_DEST_IDS = new Set(['g_101', 'g_102', 'p_201', 'p_202', 'p_203']);

  // DOM Elements Cache
  const DOM = {
    // Header Stats
    statTotalPosts: document.getElementById('statTotalPosts'),
    statScheduled: document.getElementById('statScheduled'),
    statPublished: document.getElementById('statPublished'),
    statActiveGroups: document.getElementById('statActiveGroups'),

    // Top Header Buttons
    btnManageGroups: document.getElementById('btnManageGroups'),
    btnSettings: document.getElementById('btnSettings'),
    btnExportCampaign: document.getElementById('btnExportCampaign'),
    btnImportCampaign: document.getElementById('btnImportCampaign'),
    importCampaignFileInput: document.getElementById('importCampaignFileInput'),
    btnClearAllData: document.getElementById('btnClearAllData'),
    btnStartScheduler: document.getElementById('btnStartScheduler'),
    btnToggleTheme: document.getElementById('btnToggleTheme'),

    // Sidebar Controls
    bulkDropzone: document.getElementById('bulkDropzone'),
    bulkFileInput: document.getElementById('bulkFileInput'),
    btnCreateTextPost: document.getElementById('btnCreateTextPost'),
    autoSplitCheckbox: document.getElementById('autoSplitCheckbox'),
    scheduleStartTime: document.getElementById('scheduleStartTime'),
    scheduleInterval: document.getElementById('scheduleInterval'),
    btnScheduleModeSmart: document.getElementById('btnScheduleModeSmart'),
    btnScheduleModeInterval: document.getElementById('btnScheduleModeInterval'),
    smartSchedulePanel: document.getElementById('smartSchedulePanel'),
    classicIntervalPanel: document.getElementById('classicIntervalPanel'),
    smartPostsPerDay: document.getElementById('smartPostsPerDay'),
    smartStartDate: document.getElementById('smartStartDate'),
    smartWindowStart: document.getElementById('smartWindowStart'),
    smartWindowEnd: document.getElementById('smartWindowEnd'),
    smartDeadlineDate: document.getElementById('smartDeadlineDate'),
    smartSpamBadge: document.getElementById('smartSpamBadge'),
    smartGapFillFbCheckbox: document.getElementById('smartGapFillFbCheckbox'),
    smartFbSyncNote: document.getElementById('smartFbSyncNote'),
    btnApplyAutoSchedule: document.getElementById('btnApplyAutoSchedule'),
    btnSyncAllToCloud: document.getElementById('btnSyncAllToCloud'),
    btnPushAllNativeSchedule: document.getElementById('btnPushAllNativeSchedule'),
    cloudQueuePanel: document.getElementById('cloudQueuePanel'),
    cloudQueueStatusText: document.getElementById('cloudQueueStatusText'),
    btnPullCloudQueue: document.getElementById('btnPullCloudQueue'),
    btnRunCloudDueNow: document.getElementById('btnRunCloudDueNow'),
    targetDestinationsList: document.getElementById('targetDestinationsList'),
    selectedPagesCountBadge: document.getElementById('selectedPagesCountBadge'),
    btnSelectAllPages: document.getElementById('btnSelectAllPages'),
    btnDeselectAllPages: document.getElementById('btnDeselectAllPages'),
    btnRefreshPagesList: document.getElementById('btnRefreshPagesList'),
    btnAddCustomGroupBtn: document.getElementById('btnAddCustomGroupBtn'),
    globalCaptionInput: document.getElementById('globalCaptionInput'),
    btnApplyGlobalCaption: document.getElementById('btnApplyGlobalCaption'),
    btnOpenAiCaptionModal: document.getElementById('btnOpenAiCaptionModal'),
    btnLoadThankYouTemplate: document.getElementById('btnLoadThankYouTemplate'),
    autoApplyTemplateCheckbox: document.getElementById('autoApplyTemplateCheckbox'),
    captionDateModeSelect: document.getElementById('captionDateModeSelect'),
    captionCustomDateRow: document.getElementById('captionCustomDateRow'),
    captionCustomDateInput: document.getElementById('captionCustomDateInput'),
    captionDonorScopeSelect: document.getElementById('captionDonorScopeSelect'),
    captionColMapBox: document.getElementById('captionColMapBox'),
    captionNameColSelect: document.getElementById('captionNameColSelect'),
    captionAmountColSelect: document.getElementById('captionAmountColSelect'),
    captionApplyProgressWrap: document.getElementById('captionApplyProgressWrap'),
    captionApplyProgressLabel: document.getElementById('captionApplyProgressLabel'),
    captionApplyProgressPct: document.getElementById('captionApplyProgressPct'),
    captionApplyProgressFill: document.getElementById('captionApplyProgressFill'),
    studioProgressBarBox: document.getElementById('studioProgressBarBox'),
    studioProgressTitle: document.getElementById('studioProgressTitle'),
    studioProgressPct: document.getElementById('studioProgressPct'),
    studioProgressFill: document.getElementById('studioProgressFill'),
    studioProgressSub: document.getElementById('studioProgressSub'),

    // Workspace Center & Toolbar
    selectAllCheckbox: document.getElementById('selectAllCheckbox'),
    selectedCountText: document.getElementById('selectedCountText'),
    postSearchInput: document.getElementById('postSearchInput'),
    postSortSelect: document.getElementById('postSortSelect'),
    btnDeleteSelected: document.getElementById('btnDeleteSelected'),
    albumGroupSizeSelect: document.getElementById('albumGroupSizeSelect'),
    btnMergeAlbumPosts: document.getElementById('btnMergeAlbumPosts'),
    btnSplitAlbumPosts: document.getElementById('btnSplitAlbumPosts'),
    btnAddExtraMediaBulk: document.getElementById('btnAddExtraMediaBulk'),
    btnDraftSelected: document.getElementById('btnDraftSelected'),
    btnScheduleSelected: document.getElementById('btnScheduleSelected'),
    btnPublishSelected: document.getElementById('btnPublishSelected'),
    postsContainer: document.getElementById('postsContainer'),

    // Filters
    filterTabs: document.querySelectorAll('.filter-tabs .tab-btn'),
    filterCountAll: document.getElementById('filterCountAll'),
    filterCountDraft: document.getElementById('filterCountDraft'),
    filterCountScheduled: document.getElementById('filterCountScheduled'),
    filterCountPublished: document.getElementById('filterCountPublished'),

    // Right Preview & Controls
    previewTabs: document.querySelectorAll('.preview-tab'),
    tabContentPreview: document.getElementById('tabContentPreview'),
    tabContentScheduler: document.getElementById('tabContentScheduler'),
    tabContentLogs: document.getElementById('tabContentLogs'),
    previewPostNumberBadge: document.getElementById('previewPostNumberBadge'),
    fbPreviewAvatar: document.getElementById('fbPreviewAvatar'),
    fbPreviewPageName: document.getElementById('fbPreviewPageName'),
    fbPreviewTime: document.getElementById('fbPreviewTime'),
    fbPreviewCaption: document.getElementById('fbPreviewCaption'),
    fbPreviewPhotoGrid: document.getElementById('fbPreviewPhotoGrid'),
    fbPreviewGroupBadge: document.getElementById('fbPreviewGroupBadge'),

    // Engine Controls
    countdownTimer: document.getElementById('countdownTimer'),
    btnToggleEngine: document.getElementById('btnToggleEngine'),
    btnTriggerNow: document.getElementById('btnTriggerNow'),
    logConsole: document.getElementById('logConsole'),
    btnClearLogs: document.getElementById('btnClearLogs'),

    // Extra File Inputs
    extraFileInput: document.getElementById('extraFileInput'),
    bulkExtraFileInput: document.getElementById('bulkExtraFileInput'),

    // Modals
    settingsModal: document.getElementById('settingsModal'),
    fbAppIdInput: document.getElementById('fbAppIdInput'),
    tokenInput: document.getElementById('tokenInput'),
    pageIdInput: document.getElementById('pageIdInput'),
    fbAppSecretInput: document.getElementById('fbAppSecretInput'),
    btnExchangePermanentToken: document.getElementById('btnExchangePermanentToken'),
    btnVerifyToken: document.getElementById('btnVerifyToken'),
    fbDiagnosticsBox: document.getElementById('fbDiagnosticsBox'),
    tokenStatusText: document.getElementById('tokenStatusText'),
    btnSaveSettings: document.getElementById('btnSaveSettings'),

    groupManagerModal: document.getElementById('groupManagerModal'),
    newGroupNameInput: document.getElementById('newGroupNameInput'),
    newGroupIdInput: document.getElementById('newGroupIdInput'),
    newGroupTypeInput: document.getElementById('newGroupTypeInput'),
    btnAddGroupModalSubmit: document.getElementById('btnAddGroupModalSubmit'),
    modalGroupsList: document.getElementById('modalGroupsList'),

    // AI Caption Modal
    aiCaptionModal: document.getElementById('aiCaptionModal'),
    aiToneSelect: document.getElementById('aiToneSelect'),
    aiProductName: document.getElementById('aiProductName'),
    aiProductPrice: document.getElementById('aiProductPrice'),
    aiContactInfo: document.getElementById('aiContactInfo'),
    aiGeneratedOutput: document.getElementById('aiGeneratedOutput'),
    btnGenerateAiCaption: document.getElementById('btnGenerateAiCaption'),
    btnApplyAiToGlobal: document.getElementById('btnApplyAiToGlobal'),
    btnApplyAiToAllPosts: document.getElementById('btnApplyAiToAllPosts'),

    // Preview Card, Confirm Modal & Studio Toast Container
    fbPreviewCard: document.getElementById('fbPreviewCard'),
    studioToastContainer: document.getElementById('studioToastContainer'),
    studioConfirmModal: document.getElementById('studioConfirmModal'),
    studioConfirmTitle: document.getElementById('studioConfirmTitle'),
    studioConfirmMessage: document.getElementById('studioConfirmMessage'),
    studioConfirmMeta: document.getElementById('studioConfirmMeta'),
    btnStudioConfirmClose: document.getElementById('btnStudioConfirmClose'),
    btnStudioConfirmCancel: document.getElementById('btnStudioConfirmCancel'),
    btnStudioConfirmOk: document.getElementById('btnStudioConfirmOk'),

    // Cloud PIN Unlock (Vercel Serverless Env)
    cloudUnlockBanner: document.getElementById('cloudUnlockBanner'),
    cloudUnlockBannerHint: document.getElementById('cloudUnlockBannerHint'),
    btnOpenCloudUnlock: document.getElementById('btnOpenCloudUnlock'),
    btnSettingsCloudUnlock: document.getElementById('btnSettingsCloudUnlock'),
    cloudUnlockModal: document.getElementById('cloudUnlockModal'),
    cloudPinInput: document.getElementById('cloudPinInput'),
    cloudUnlockStatus: document.getElementById('cloudUnlockStatus'),
    btnSubmitCloudUnlock: document.getElementById('btnSubmitCloudUnlock')
  };

  const FB_GRAPH_BASE = 'https://graph.facebook.com/v20.0';

  // Safe HTML Escaping Helper
  const escapeHtml = (str) => String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  // Initialize Default Time Value (+15 mins to satisfy Facebook's >= 10 min scheduling rule)
  const initDefaultTime = () => {
    const now = new Date();
    now.setMinutes(now.getMinutes() + 15);
    const isoString = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
    DOM.scheduleStartTime.value = isoString;
  };

  // Initialize Lucide Icons
  const refreshIcons = () => {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  };

  // Logging System Helper
  const logMessage = (msg, type = 'info') => {
    const entry = document.createElement('div');
    entry.className = `log-entry`;
    const timeStr = new Date().toLocaleTimeString();
    
    let colorClass = 'log-info';
    if (type === 'success') colorClass = 'log-success';
    if (type === 'error') colorClass = 'log-error';
    if (type === 'warning') colorClass = 'log-warning';

    entry.innerHTML = `<span class="log-time">[${timeStr}]</span> <span class="${colorClass}">${escapeHtml(msg)}</span>`;
    DOM.logConsole.appendChild(entry);
    DOM.logConsole.scrollTop = DOM.logConsole.scrollHeight;
  };

  // Non-blocking Floating Studio Toast Notification
  const showToast = (message, type = 'info', durationMs = 3400) => {
    const container = DOM.studioToastContainer;
    if (!container || !message) return;

    // Limit visible stack to at most 4 toasts
    while (container.children.length >= 4) {
      if (container.firstChild && typeof container.firstChild.remove === 'function') {
        container.firstChild.remove();
      } else {
        container.children.shift();
      }
    }

    const iconMap = {
      success: '✅',
      info: 'ℹ️',
      warning: '⚠️',
      error: '❌'
    };

    const toast = document.createElement('div');
    toast.className = `studio-toast toast-${type}`;
    toast.innerHTML = `<span class="studio-toast-icon">${iconMap[type] || 'ℹ️'}</span><span class="studio-toast-text">${escapeHtml(message)}</span>`;

    const dismiss = () => {
      if (toast.dataset.dismissed === '1') return;
      toast.dataset.dismissed = '1';
      toast.classList.add('is-hiding');
      setTimeout(() => toast.remove(), 220);
    };

    toast.addEventListener('click', dismiss);
    container.appendChild(toast);

    if (durationMs > 0) {
      setTimeout(dismiss, durationMs);
    }
  };

  // Async Button Loading Spinner Guard (prevents double-click & shows clear live progress)
  const withButtonLoading = async (btnEl, loadingLabel, asyncFn) => {
    if (!btnEl) return await asyncFn();
    if (btnEl.dataset && btnEl.dataset.busy === '1') return null;

    const origHtml = btnEl.innerHTML;
    const origDisabled = !!btnEl.disabled;
    if (btnEl.dataset) btnEl.dataset.busy = '1';
    btnEl.disabled = true;
    btnEl.classList.add('studio-btn-loading');
    btnEl.innerHTML = `<span class="studio-spin-dot"></span> <span>${escapeHtml(loadingLabel)}</span>`;

    try {
      return await asyncFn();
    } finally {
      if (btnEl.dataset) btnEl.dataset.busy = '';
      btnEl.disabled = origDisabled;
      btnEl.classList.remove('studio-btn-loading');
      btnEl.innerHTML = origHtml;
      refreshIcons();
    }
  };

  // In-App Studio Confirm Modal (replaces native window.confirm so Chrome can never silently suppress it!)
  let activeConfirmResolver = null;

  const resolveStudioConfirm = (accepted) => {
    if (DOM.studioConfirmModal) DOM.studioConfirmModal.classList.remove('active');
    const resolver = activeConfirmResolver;
    activeConfirmResolver = null;
    if (typeof resolver === 'function') resolver(!!accepted);
  };

  const showStudioConfirm = ({
    title = 'បញ្ជាក់សកម្មភាព',
    message = '',
    metaLines = [],
    confirmText = 'យល់ព្រម',
    cancelText = 'បោះបង់',
    confirmVariant = 'primary'
  } = {}) => {
    // Fallback if modal element is absent
    if (!DOM.studioConfirmModal || !DOM.btnStudioConfirmOk) {
      return Promise.resolve(confirm(message));
    }

    // Cancel any previous pending confirm dialog safely
    if (activeConfirmResolver) resolveStudioConfirm(false);

    if (DOM.studioConfirmTitle) DOM.studioConfirmTitle.textContent = title;
    if (DOM.studioConfirmMessage) DOM.studioConfirmMessage.textContent = message;

    if (DOM.studioConfirmMeta) {
      const validLines = (metaLines || []).filter(Boolean);
      if (validLines.length > 0) {
        DOM.studioConfirmMeta.style.display = 'flex';
        DOM.studioConfirmMeta.innerHTML = validLines
          .map(line => `<div class="studio-confirm-meta-line">${escapeHtml(line)}</div>`)
          .join('');
      } else {
        DOM.studioConfirmMeta.style.display = 'none';
        DOM.studioConfirmMeta.innerHTML = '';
      }
    }

    if (DOM.btnStudioConfirmCancel) DOM.btnStudioConfirmCancel.textContent = cancelText;
    DOM.btnStudioConfirmOk.textContent = confirmText;
    DOM.btnStudioConfirmOk.className = `btn btn-${confirmVariant}`;

    DOM.studioConfirmModal.classList.add('active');
    return new Promise((resolve) => {
      activeConfirmResolver = resolve;
    });
  };

  // Helper: detect and bump past/stale schedule times (>= +15 mins) for Facebook Native Schedule
  const isScheduleTimeStale = (isoStr) => {
    if (!isoStr) return true;
    const ms = new Date(isoStr).getTime();
    return Number.isNaN(ms) || ms < Date.now() + (11 * 60000);
  };

  const bumpStaleScheduleTimes = (postsList) => {
    const intervalMins = parseInt(DOM.scheduleInterval.value) || 30;
    const startMs = Date.now() + (15 * 60000);
    let bumpedCount = 0;

    postsList.forEach((post) => {
      if (isScheduleTimeStale(post.scheduledTime)) {
        const nextDate = new Date(startMs + (bumpedCount * intervalMins * 60000));
        const isoLocal = new Date(nextDate.getTime() - (nextDate.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
        post.scheduledTime = isoLocal;
        if (post.status === 'draft' || post.status === 'failed') post.status = 'scheduled';
        post.lastError = null;
        syncPostAutoDateOnScheduleChange(post);
        bumpedCount++;
      }
    });

    if (bumpedCount > 0) {
      const firstDate = new Date(startMs);
      const firstIso = new Date(firstDate.getTime() - (firstDate.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
      if (DOM.scheduleStartTime) DOM.scheduleStartTime.value = firstIso;
      mutateState(null, { renderPosts: true, renderPreview: true });
    }
    return bumpedCount;
  };

  // IndexedDB Backup Mirror — localStorage only holds ~5MB, so many/large Poster images
  // are mirrored into IndexedDB and restored on reload when the IDB snapshot is newer.
  const PERSIST_LS_KEY = 'FB_AUTOPOSTER_PERSIST_STATE';
  const PERSIST_IDB_NAME = 'FB_AUTOPOSTER_DB';
  const PERSIST_IDB_STORE = 'kv';
  const PERSIST_IDB_KEY = 'persistState';
  let persistIdbPromise = null;
  let persistIdbTimer = null;
  let persistIdbPending = null;
  let persistIdbRestoreDone = false;
  let persistLoadedSavedAt = 0;
  let lsQuotaWarned = false;

  const openPersistIdb = () => {
    if (persistIdbPromise) return persistIdbPromise;
    persistIdbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('IndexedDB not supported')); return; }
      const req = window.indexedDB.open(PERSIST_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(PERSIST_IDB_STORE)) db.createObjectStore(PERSIST_IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).catch(err => {
      persistIdbPromise = null;
      throw err;
    });
    return persistIdbPromise;
  };

  const writePersistIdb = async (data) => {
    const db = await openPersistIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(PERSIST_IDB_STORE, 'readwrite');
      tx.objectStore(PERSIST_IDB_STORE).put(data, PERSIST_IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  };

  const readPersistIdb = async () => {
    const db = await openPersistIdb();
    return new Promise((resolve, reject) => {
      const req = db.transaction(PERSIST_IDB_STORE, 'readonly').objectStore(PERSIST_IDB_STORE).get(PERSIST_IDB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  };

  const flushPersistIdbBackup = () => {
    // Never overwrite the IDB backup before we have checked whether it holds newer data
    if (!persistIdbRestoreDone) return;
    const snapshot = persistIdbPending;
    persistIdbPending = null;
    if (!snapshot) return;
    writePersistIdb(snapshot).catch(err => console.warn('IndexedDB backup failed:', err));
  };

  const schedulePersistIdbBackup = (data) => {
    persistIdbPending = data;
    clearTimeout(persistIdbTimer);
    persistIdbTimer = setTimeout(flushPersistIdbBackup, 300);
  };

  // LocalStorage State Persistence (+ IndexedDB mirror)
  const saveStateToLocalStorage = () => {
    const dataToSave = {
      posts: state.posts,
      destinations: state.destinations,
      settings: state.settings,
      savedPages: state.savedPages,
      savedAt: Date.now()
    };
    schedulePersistIdbBackup(dataToSave);
    try {
      localStorage.setItem(PERSIST_LS_KEY, JSON.stringify(dataToSave));
      lsQuotaWarned = false;
    } catch (err) {
      console.warn('LocalStorage save failed:', err);
      if (err && err.name === 'QuotaExceededError' && !lsQuotaWarned) {
        lsQuotaWarned = true;
        logMessage(window.indexedDB
          ? 'ℹ️ រូបភាពច្រើនលើសទំហំ LocalStorage — ប្រព័ន្ធបានរក្សាទុកក្នុង IndexedDB ជំនួសដោយស្វ័យប្រវត្តិ (មិនបាត់ពេល Refresh)'
          : '⚠️ LocalStorage ពេញដោយសាររូបភាពធំពេក — ទិន្នន័យនៅប្រើបានក្នុង Session នេះ តែអាចមិនរក្សាទុកពេល Refresh', window.indexedDB ? 'info' : 'warning');
      }
    }
  };

  // Central State Mutator (Single State Mutator Guard)
  const mutateState = (updater, options = {}) => {
    if (typeof updater === 'function') {
      updater(state);
    }
    if (options.save !== false) saveStateToLocalStorage();
    if (options.renderDestinations) renderDestinations();
    if (options.renderPosts) renderPosts();
    else if (options.updateStats) updateStats();
    if (options.renderPreview) renderFBPreview(options.previewPostId || state.activePreviewPostId);
    if (options.renderSavedPages) renderSavedPages();
  };

  const renderSavedPages = () => {
    const container = document.getElementById('savedPagesContainer');
    const countBadge = document.getElementById('savedPagesCount');
    if (!container) return;

    if (countBadge) countBadge.textContent = `(${state.savedPages.length} Pages)`;
    container.innerHTML = '';

    if (state.savedPages.length === 0) {
      container.innerHTML = `<div style="font-size:0.75rem; color:var(--text-muted); text-align:center; padding:8px 0;">គ្មាន Page ដែលបាន Save នៅឡើយទេ</div>`;
      return;
    }

    state.savedPages.forEach((page, index) => {
      const isCurrentActive = state.settings.pageId === page.pageId;
      const card = document.createElement('div');
      card.style.cssText = `display:flex; justify-content:space-between; align-items:center; background:var(--bg-card); padding:8px 10px; border-radius:6px; border:1px solid ${isCurrentActive ? 'var(--fb-secondary)' : 'var(--border-color)'}; font-size:0.8rem;`;

      card.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:2px; overflow:hidden;">
          <div style="font-weight:700; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:180px;">
            ${escapeHtml(page.name)} ${isCurrentActive ? '<span style="color:var(--fb-secondary); font-size:0.7rem;">(Active)</span>' : ''}
          </div>
          <div style="font-size:0.7rem; color:var(--text-muted);">ID: ${escapeHtml(page.pageId)}</div>
        </div>
        <div style="display:flex; gap:6px; align-items:center;">
          <button class="btn btn-sm ${isCurrentActive ? 'btn-success' : 'btn-secondary'}" data-action="switch-page" data-index="${index}" style="font-size:0.72rem; padding:3px 8px;">
            ${isCurrentActive ? '✓ សកម្ម' : '⚡ ប្រើ Page នេះ'}
          </button>
          <button class="btn btn-sm btn-danger" data-action="delete-page" data-index="${index}" style="font-size:0.72rem; padding:3px 6px;">
            🗑️
          </button>
        </div>
      `;

      card.querySelector('[data-action="switch-page"]').addEventListener('click', () => {
        state.settings.token = page.token;
        state.settings.pageId = page.pageId;
        state.settings.tokenDiagnostics = null;
        if (DOM.tokenInput) DOM.tokenInput.value = page.token;
        if (DOM.pageIdInput) DOM.pageIdInput.value = page.pageId;

        const customUser = { id: page.pageId, name: page.name, email: 'Page Token Active' };
        updateFBLoginUI(customUser, [{ id: page.pageId, name: page.name, access_token: page.token }], { selectedPageId: page.pageId });
        renderDiagnosticsBox(null);
        saveStateToLocalStorage();
        renderSavedPages();
        logMessage(`⚡ បានផ្លាស់ប្តូរទៅកាន់ Page: ${page.name} ដោយជោគជ័យ!`, 'success');
      });

      card.querySelector('[data-action="delete-page"]').addEventListener('click', () => {
        if (confirm(`តើអ្នកប្រាកដថាចង់លុប Page ${page.name} ចេញពីបញ្ជី?`)) {
          state.savedPages.splice(index, 1);
          saveStateToLocalStorage();
          renderSavedPages();
          logMessage(`បានលុប Page ${page.name} ចេញពីបញ្ជី Save`, 'info');
        }
      });

      container.appendChild(card);
    });
  };

  const loadStateFromLocalStorage = () => {
    try {
      const saved = localStorage.getItem(PERSIST_LS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        applyPersistedState(parsed);
        persistLoadedSavedAt = Number(parsed.savedAt) || 0;
        return true;
      }
    } catch (err) {
      console.warn('LocalStorage load failed:', err);
    }
    return false;
  };

  // Restore from IndexedDB when its snapshot is newer than localStorage (e.g. LS quota was exceeded)
  const restoreFromIdbBackupIfNewer = async () => {
    try {
      const snap = await readPersistIdb();
      if (snap && Number(snap.savedAt) > persistLoadedSavedAt) {
        applyPersistedState(snap);
        persistLoadedSavedAt = Number(snap.savedAt) || 0;
        persistIdbRestoreDone = true;
        renderDestinations();
        renderPosts();
        renderFBPreview();
        syncCaptionTemplateUI();
        syncSmartScheduleUI();
        refreshIcons();
        logMessage(`💾 បានស្តារ ${state.posts.length} Posts ពី IndexedDB Backup ដោយជោគជ័យ!`, 'success');
      }
    } catch (err) {
      console.warn('IndexedDB restore skipped:', err);
    } finally {
      persistIdbRestoreDone = true;
      if (persistIdbPending) schedulePersistIdbBackup(persistIdbPending);
    }
  };

  // Apply a persisted snapshot (from localStorage or IndexedDB) onto state + UI inputs
  const applyPersistedState = (parsed) => {
      if (parsed) {
        if (parsed.posts && Array.isArray(parsed.posts)) state.posts = parsed.posts;
        if (parsed.destinations && Array.isArray(parsed.destinations)) {
          // Auto-purge any legacy fake demo targets from previous sessions
          state.destinations = parsed.destinations.filter(d => !LEGACY_DEMO_DEST_IDS.has(String(d.id)));
        }
        if (parsed.settings) state.settings = { ...state.settings, ...parsed.settings };
        if (parsed.savedPages && Array.isArray(parsed.savedPages)) state.savedPages = parsed.savedPages;

        // Purge any legacy fake demo token/user if present
        if (state.settings.token && String(state.settings.token).startsWith('EAAG_DEMO_')) {
          state.settings.token = '';
          state.settings.pageId = '';
          state.settings.userData = null;
          state.settings.pagesData = null;
        }

        // Auto-migrate legacy broken App ID (854470550953066) to the new Pages App ID (1133687009486708)
        const defaultAppId = (window.LOCAL_FB_CONFIG && window.LOCAL_FB_CONFIG.appId) ? window.LOCAL_FB_CONFIG.appId : '1133687009486708';
        if (!state.settings.appId || state.settings.appId === '854470550953066') {
          state.settings.appId = defaultAppId;
        }

        // Migrate legacy v1 default ('today') to 'schedule' once so 1-day schedules auto-advance Khmer dates
        if (!parsed.settings || !parsed.settings.captionDateModeVersion || parsed.settings.captionDateModeVersion < 2) {
          if (state.settings.captionDateMode === 'today') {
            state.settings.captionDateMode = 'schedule';
          }
          state.settings.captionDateModeVersion = 2;
        }

        // Sync DOM inputs from loaded settings
        if (DOM.fbAppIdInput) DOM.fbAppIdInput.value = state.settings.appId || defaultAppId;
        if (DOM.tokenInput) DOM.tokenInput.value = state.settings.token || '';
        if (DOM.pageIdInput) DOM.pageIdInput.value = state.settings.pageId || '';
        if (DOM.scheduleInterval && state.settings.scheduleInterval) {
          DOM.scheduleInterval.value = String(state.settings.scheduleInterval);
        }

        // Restore active user login state if token or userData exists
        if (state.settings.userData || state.settings.token) {
          const userObj = state.settings.userData || { id: state.settings.pageId || 'usr_token', name: 'Connected Page', email: 'Page Token Active' };
          const pagesArr = state.settings.pagesData && state.settings.pagesData.length > 0
            ? state.settings.pagesData
            : (state.settings.pageId ? [{ id: state.settings.pageId, name: userObj.name || 'Connected Page', access_token: state.settings.token }] : []);
          updateFBLoginUI(userObj, pagesArr, { silent: true });
          if (DOM.tokenInput) DOM.tokenInput.value = state.settings.token || '';
          if (DOM.pageIdInput) DOM.pageIdInput.value = state.settings.pageId || '';
          if (state.settings.tokenDiagnostics) {
            renderDiagnosticsBox(state.settings.tokenDiagnostics);
          }
        }

        renderSavedPages();
        syncCaptionTemplateUI();
        syncSmartScheduleUI();
      }
  };

  // Update Header & Counter Stats
  const updateStats = () => {
    const draftCount = state.posts.filter(p => p.status === 'draft' || p.status === 'fb_draft').length;
    const scheduledCount = state.posts.filter(p => p.status === 'scheduled' || p.status === 'fb_scheduled' || p.status === 'cloud_queued').length;
    const publishedCount = state.posts.filter(p => p.status === 'published').length;

    DOM.statTotalPosts.textContent = state.posts.length;
    DOM.statScheduled.textContent = scheduledCount;
    DOM.statPublished.textContent = publishedCount;
    const pageDestinations = state.destinations.filter(d => d.type === 'page');
    const selectedPagesCount = pageDestinations.filter(d => d.selected).length;
    DOM.statActiveGroups.textContent = selectedPagesCount;
    if (DOM.selectedPagesCountBadge) {
      DOM.selectedPagesCountBadge.textContent = `(${selectedPagesCount}/${pageDestinations.length})`;
    }

    // Filter counters
    DOM.filterCountAll.textContent = state.posts.length;
    DOM.filterCountDraft.textContent = draftCount;
    DOM.filterCountScheduled.textContent = scheduledCount;
    DOM.filterCountPublished.textContent = publishedCount;

    // Selected items counter + live labels on the 4 Bulk Toolbar buttons
    const selectedCount = state.posts.filter(p => p.selected).length;
    DOM.selectedCountText.textContent = selectedCount;
    DOM.selectAllCheckbox.checked = state.posts.length > 0 && selectedCount === state.posts.length;

    const syncBulkBtnLabel = (btn, baseLabel) => {
      if (!btn || (btn.dataset && btn.dataset.busy === '1')) return;
      const span = btn.querySelector('span');
      if (span) span.textContent = selectedCount > 0 ? `${baseLabel} (${selectedCount})` : baseLabel;
    };
    syncBulkBtnLabel(DOM.btnMergeAlbumPosts, 'បង្រួម Album');
    syncBulkBtnLabel(DOM.btnAddExtraMediaBulk, '+ រូបទី២,៣');
    syncBulkBtnLabel(DOM.btnDeleteSelected, 'លុប');
    syncBulkBtnLabel(DOM.btnDraftSelected, 'ផ្ញើ FB Draft');
    syncBulkBtnLabel(DOM.btnScheduleSelected, 'ផ្ញើ FB Schedule');
    syncBulkBtnLabel(DOM.btnPublishSelected, 'ផុស Public ភ្លាមៗ');

    // Toggle "↩️ បំបែកវិញ" button visibility when merged album posts exist
    if (DOM.btnSplitAlbumPosts) {
      const hasMergedAlbums = state.posts.some(p =>
        p && p.status !== 'published' && Array.isArray(p.mergedAlbumItems) && p.mergedAlbumItems.length > 1
      );
      DOM.btnSplitAlbumPosts.classList.toggle('fb-tb-hidden', !hasMergedAlbums);
    }

    updateSmartSpamBadge();

    // Auto save state
    saveStateToLocalStorage();
  };

  // Sync Real Connected Facebook Pages into Section 1 Multi-Page Selector
  const syncRealPagesToDestinations = (pagesList) => {
    if (!Array.isArray(pagesList) || pagesList.length === 0) return;

    const prevSelectionMap = new Map(
      state.destinations.map(d => [String(d.id), !!d.selected])
    );

    const realPageDestinations = pagesList.map(page => {
      const idStr = String(page.id);
      const hasPrev = prevSelectionMap.has(idStr);
      return {
        id: idStr,
        name: page.name || `Page ${idStr}`,
        type: 'page',
        selected: hasPrev ? prevSelectionMap.get(idStr) : true,
        access_token: page.access_token || '',
        tasks: Array.isArray(page.tasks) ? page.tasks : []
      };
    });

    // Preserve any user-added custom non-demo targets that aren't in the fetched list
    const fetchedIds = new Set(realPageDestinations.map(p => p.id));
    const customNonDemo = state.destinations.filter(
      d => !LEGACY_DEMO_DEST_IDS.has(String(d.id)) && !fetchedIds.has(String(d.id))
    );

    state.destinations = [...realPageDestinations, ...customNonDemo];
    renderDestinations();
    renderFBPreview();
    if (typeof updateCloudUnlockBannerVisibility === 'function') updateCloudUnlockBannerVisibility();
  };

  // Render Target Pages in Sidebar & Modal
  const renderDestinations = () => {
    DOM.targetDestinationsList.innerHTML = '';
    DOM.modalGroupsList.innerHTML = '';

    if (state.destinations.length === 0) {
      DOM.targetDestinationsList.innerHTML = `<div style="font-size:0.78rem; color:var(--text-muted); text-align:center; padding:12px;">មិនទាន់មាន Facebook Page ទេ — សូមភ្ជាប់ Token ឬចុច "🔄 ទាញ Pages"</div>`;
    }

    state.destinations.forEach((dest, index) => {
      const hasRealToken = Boolean(dest.access_token && !String(dest.access_token).startsWith('EAAG_DEMO_'));
      const badgeClass = dest.type === 'page'
        ? (hasRealToken ? 'mp-token-ready' : 'badge-page')
        : 'badge-group';
      const badgeText = dest.type === 'page'
        ? (hasRealToken ? '✓ Ready' : 'page')
        : 'group';

      // Sidebar Item
      const item = document.createElement('div');
      item.className = 'destination-item';
      item.innerHTML = `
        <div class="destination-info" style="min-width:0; flex:1;">
          <input type="checkbox" id="dest_cb_${index}" data-index="${index}" ${dest.selected ? 'checked' : ''} class="dest-checkbox" />
          <label for="dest_cb_${index}" class="mp-page-label">
            <span class="mp-page-name" title="${escapeHtml(dest.name)}">${escapeHtml(dest.name)}</span>
            <span class="mp-page-id">ID: ${escapeHtml(dest.id)}</span>
          </label>
        </div>
        <span class="destination-badge ${badgeClass}">${badgeText}</span>
      `;
      DOM.targetDestinationsList.appendChild(item);

      // Modal Item
      const modalItem = document.createElement('div');
      modalItem.className = 'destination-item';
      modalItem.innerHTML = `
        <div class="destination-info">
          <span style="font-weight:600;">${escapeHtml(dest.name)}</span>
          <span style="font-size:0.75rem; color: var(--text-muted);">(${escapeHtml(dest.id)})</span>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="destination-badge ${badgeClass}">${badgeText}</span>
          <button class="btn btn-sm btn-danger btn-delete-dest" data-index="${index}">&times;</button>
        </div>
      `;
      DOM.modalGroupsList.appendChild(modalItem);
    });

    // Sidebar Checkbox Listeners
    document.querySelectorAll('.dest-checkbox').forEach(cb => {
      cb.addEventListener('change', (e) => {
        const idx = parseInt(e.currentTarget.dataset.index);
        if (state.destinations[idx]) {
          state.destinations[idx].selected = e.currentTarget.checked;
        }
        updateStats();
        renderFBPreview();
      });
    });

    // Delete Target Group Listener
    document.querySelectorAll('.btn-delete-dest').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(e.currentTarget.dataset.index);
        const removed = state.destinations[idx];
        mutateState(s => {
          s.destinations.splice(idx, 1);
        }, { renderDestinations: true, renderPreview: true });
        if (removed) showToast(`បានលុប Target: ${removed.name}`, 'info');
      });
    });

    updateStats();
    if (state.posts.length === 0) {
      const heroPill = DOM.postsContainer ? DOM.postsContainer.querySelector('.hero-feature-pill') : null;
      if (heroPill) {
        const activeCount = state.destinations.filter(d => d.type === 'page' && d.selected).length;
        heroPill.textContent = `🚩 បានជ្រើស ${activeCount} Page(s)`;
      }
    }
  };

  // ==========================================================================
  // 🙏 Khmer Thank-You Caption Template, Donor Column Auto-Detector & Auto Date
  // ==========================================================================
  const parseLocalDateYMD = (ymd) => {
    if (!ymd || typeof ymd !== 'string') return null;
    const m = ymd.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  };

  const getEffectiveDateForPost = (post = null) => {
    const mode = state.settings.captionDateMode || 'schedule';
    if (mode === 'custom') {
      const custom = parseLocalDateYMD(state.settings.captionCustomDate);
      if (custom) return custom;
    } else if (mode === 'schedule' && post && post.scheduledTime) {
      const sched = new Date(post.scheduledTime);
      if (!Number.isNaN(sched.getTime())) return sched;
    }
    return new Date();
  };

  const formatShortPostDates = (date) => {
    const d = (date instanceof Date && !Number.isNaN(date.getTime())) ? date : new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const ddmmyyyy = `${dd}/${mm}/${yyyy}`;
    if (window.KhmerLunar && typeof window.KhmerLunar.fromDate === 'function') {
      try {
        const k = window.KhmerLunar.fromDate(d);
        const toKh = window.KhmerLunar.toKhmerNum;
        const lunarShort = `${k.moonDay} ខែ${k.lunarMonth} • ថ្ងៃទី${toKh(k.solarDay)} ខែ${k.solarMonth}`;
        const combinedShort = `${ddmmyyyy} • ${k.moonDay} ខែ${k.lunarMonth}`;
        const full = window.KhmerLunar.formatFull(d);
        return { ddmmyyyy, lunarShort, combinedShort, full };
      } catch (err) {
        console.warn('[KhmerLunar] short format failed:', err);
      }
    }
    return { ddmmyyyy, lunarShort: ddmmyyyy, combinedShort: ddmmyyyy, full: ddmmyyyy };
  };

  const formatKhmerDates = (date) => {
    const d = (date instanceof Date && !Number.isNaN(date.getTime())) ? date : new Date();
    if (window.KhmerLunar && typeof window.KhmerLunar.formatFull === 'function') {
      try {
        const lunar = window.KhmerLunar.formatLunar(d);
        const solar = window.KhmerLunar.formatSolar(d);
        return { lunar, solar, full: `${lunar} ត្រូវនឹង${solar}` };
      } catch (err) {
        console.warn('[KhmerLunar] format failed:', err);
      }
    }
    const fallbackSolar = `ថ្ងៃទី${d.getDate()} ខែ${d.getMonth() + 1} ឆ្នាំ${d.getFullYear()}`;
    return { lunar: fallbackSolar, solar: fallbackSolar, full: fallbackSolar };
  };

  const extractNameFromFilename = (fileName) => {
    if (!fileName) return '';
    let base = String(fileName).replace(/\.[^.]+$/, '').trim();
    if (/^(?:poster(?:_template|_\d+)?|img[_-]?\d+|image[_-]?\d*|photo[_-]?\d*|dsc[_-]?\d+|pxl[_-]?\d+|screenshot[\s_-]*.*|whatsapp[\s_-]*.*|zalo[\s_-]*.*|\d+)$/i.test(base)) {
      return '';
    }
    base = base.replace(/^(?:poster[_-])?(?:\d+|[០-៩]+)[_\-\s]+/i, '').trim();
    if (!base || /^(?:\d+|[០-៩]+)$/.test(base)) return '';
    return base.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
  };

  const sanitizeBridgeFields = (rawFields) => {
    if (!rawFields || typeof rawFields !== 'object' || Array.isArray(rawFields)) return {};
    const out = {};
    let count = 0;
    for (const [k, v] of Object.entries(rawFields)) {
      if (count >= 40) break;
      const key = String(k || '').trim().slice(0, 120);
      if (!key) continue;
      if (v === undefined || v === null || typeof v === 'object') continue;
      out[key] = String(v).trim().slice(0, 500);
      count++;
    }
    return out;
  };

  const isNonMoneyHeader = (h) => /លេខទូរស័ព្ទ|ទូរស័ព្ទ|phone|tel|mobile|ល\.រ|លេខរៀង|ស្លាក|ឆ្នោត|ព្រះសង្ឃ|monk|date|ថ្ងៃ|កាលបរិច្ឆេទ|អាសយដ្ឋាន|address|ភូមិ|ឃុំ|ស្រុក|ខេត្ត|note|កំណត់|^id$|^code$|^no\.?$/i.test(String(h || '').trim());

  const collectPosterHeadersAndSamples = (postsList = state.posts) => {
    const headerSet = new Set();
    const fieldsList = [];
    let preferredNameHeader = '';
    const ingestMeta = (meta) => {
      if (!meta) return;
      if (!preferredNameHeader && meta.nameHeader) preferredNameHeader = meta.nameHeader;
      if (Array.isArray(meta.headers)) {
        meta.headers.forEach(h => { if (h) headerSet.add(String(h)); });
      }
      if (meta.fields && typeof meta.fields === 'object') {
        Object.keys(meta.fields).forEach(k => { if (k) headerSet.add(String(k)); });
        fieldsList.push(meta.fields);
      }
      if (Array.isArray(meta.mergedDonors)) {
        meta.mergedDonors.forEach(child => ingestMeta(child));
      }
    };
    (postsList || []).forEach(p => ingestMeta(p && p.posterMeta));
    return { headers: Array.from(headerSet), fieldsList, preferredNameHeader };
  };

  const detectPosterColumns = (headers, fieldsList = [], preferredNameHeader = '', options = {}) => {
    const list = Array.isArray(headers) ? headers.filter(Boolean) : [];
    if (list.length === 0) return { nameCol: '', amountCol: '' };
    const ignoreOverrides = !!options.ignoreOverrides;

    // 1. Name column (user override > Bulk Poster nameHeader > regex > col 2/1)
    let nameCol = '';
    if (!ignoreOverrides && state.settings.captionNameCol && list.includes(state.settings.captionNameCol)) {
      nameCol = state.settings.captionNameCol;
    } else if (preferredNameHeader && list.includes(preferredNameHeader)) {
      nameCol = preferredNameHeader;
    } else {
      nameCol = list.find(h => /ឈ្មោះ|គោត្តនាម|សប្បុរសជន|ម្ចាស់|បេក្ខភាព|donor|name|owner/i.test(h)) || list[1] || list[0];
    }

    // 2. Amount column (user override > explicit header > explicit currency value)
    let amountCol = '';
    if (!ignoreOverrides && state.settings.captionAmountCol === '__none__') {
      amountCol = '';
    } else if (!ignoreOverrides && state.settings.captionAmountCol && list.includes(state.settings.captionAmountCol)) {
      amountCol = state.settings.captionAmountCol;
    } else {
      amountCol = list.find(h =>
        h !== nameCol &&
        !isNonMoneyHeader(h) &&
        /បច្ច័យ|ថវិកា|ទឹកប្រាក់|ប្រាក់|លុយ|ចំនួន|បរិច្ចាគ|តម្លៃ|សរុប|វត្ថុ|សម្ភារ|ទេយ្យ|អំណោយ|amount|money|donation|cash|price|total|riel|usd|khr|fund|item|gift|goods|offering/i.test(h)
      ) || '';

      if (!amountCol && fieldsList.length > 0) {
        amountCol = list.find(h =>
          h !== nameCol &&
          !isNonMoneyHeader(h) &&
          fieldsList.some(f => {
            const val = String((f && f[h]) || '').trim();
            if (!val || /អង្គ|នាក់|សន្លឹក/.test(val)) return false;
            return /(?:រៀល|ដុល្លារ|ដុល្លា|ម៉ឺន|មុឺន|ពាន់|រយ|លាន|៛|\$|usd|khr)/i.test(val);
          })
        ) || '';
      }
    }

    return { nameCol, amountCol };
  };

  const formatAmountText = (raw) => {
    const clean = String(raw == null ? '' : raw).trim();
    if (!clean) return '';
    if (/^[-–—_./]+$/.test(clean)) return '';
    if (/^(?:គ្មាន|none|n\/a|null|undefined)$/i.test(clean)) return '';
    if (/^(?:0+(?:[.,]0+)?|០+(?:[.,]០+)?)\s*(?:រៀល|៛|\$|usd|khr)?$/i.test(clean)) return '';
    if (/^ចំនួន/.test(clean)) return clean;
    // Money/numeric values get "ចំនួន" prefix; donated items (e.g. "អង្ករ ២បាវ") stay natural as-is
    if (/^[0-9$]/.test(clean)) return `ចំនួន ${clean}`;
    if (/^[០-៩]/.test(clean)) return `ចំនួន${clean}`;
    return clean;
  };

  const extractDonorFromMetaObj = (meta, batchContext = null) => {
    if (!meta) return { name: '', amount: '', lines: [], donorCount: 0, firstName: '' };

    // Merged Album Post: combine every donor inside the album cleanly!
    if (Array.isArray(meta.mergedDonors) && meta.mergedDonors.length > 0) {
      const children = meta.mergedDonors
        .map(child => extractDonorFromMetaObj(child, batchContext))
        .filter(c => c.lines.length > 0 || c.name);
      if (children.length === 0) return { name: '', amount: '', lines: [], donorCount: 0, firstName: '' };
      const lines = children.flatMap(c => c.lines);
      const names = children.map(c => c.name).filter(Boolean);
      const amounts = children.map(c => c.amount).filter(Boolean);
      return {
        name: names.length > 1 ? names.map(n => `-${n}`).join('\n') : (names[0] || ''),
        amount: amounts.join(', '),
        lines,
        donorCount: names.length,
        firstName: names[0] || ''
      };
    }

    const fields = meta.fields && typeof meta.fields === 'object' ? meta.fields : {};
    const postHeaders = Array.isArray(meta.headers) && meta.headers.length > 0
      ? meta.headers
      : Object.keys(fields);
    const headers = (batchContext && batchContext.headers && batchContext.headers.length > 0)
      ? batchContext.headers
      : postHeaders;
    const fieldsList = (batchContext && batchContext.fieldsList && batchContext.fieldsList.length > 0)
      ? batchContext.fieldsList
      : (Object.keys(fields).length > 0 ? [fields] : []);
    const { nameCol, amountCol } = detectPosterColumns(headers, fieldsList, meta.nameHeader || (batchContext && batchContext.preferredNameHeader) || '');

    let rawName = (nameCol && fields[nameCol] !== undefined) ? String(fields[nameCol]).trim() : '';
    if (!rawName && meta.sourceFileName) {
      rawName = extractNameFromFilename(meta.sourceFileName);
    }
    const rawAmount = (amountCol && fields[amountCol] !== undefined) ? String(fields[amountCol]).trim() : '';

    const nameLines = rawName
      .split(/\r?\n/)
      .map(s => s.replace(/^\s*[-–—•*]+\s*/, '').trim())
      .filter(Boolean);
    const amountLines = rawAmount
      .split(/\r?\n/)
      .map(s => formatAmountText(s))
      .filter(Boolean);

    if (nameLines.length === 0) {
      return { name: '', amount: amountLines[0] || '', lines: [], donorCount: 0, firstName: '' };
    }

    const lines = nameLines.map((line, i) => {
      let amt = '';
      if (amountLines.length === nameLines.length) {
        amt = amountLines[i];
      } else if (amountLines.length === 1 && i === nameLines.length - 1) {
        amt = amountLines[0];
      }
      return amt ? `-${line} ${amt}` : `-${line}`;
    });

    const joinedName = nameLines.join(' ');
    return {
      name: joinedName,
      amount: amountLines.join(', '),
      lines,
      donorCount: nameLines.length,
      firstName: nameLines[0] || joinedName
    };
  };

  const extractDonorFromPost = (post, batchContext = null) => {
    return extractDonorFromMetaObj(post && post.posterMeta, batchContext);
  };

  const formatDonorsForPost = (post, allPosts = state.posts, batchContext = null) => {
    const scope = state.settings.captionDonorScope || 'per_post';
    if (scope === 'batch_all') {
      const collected = [];
      (allPosts || []).forEach(p => {
        const info = extractDonorFromPost(p, batchContext);
        if (info.lines.length > 0) collected.push(...info.lines);
      });
      if (collected.length > 0) return collected.join('\n');
    }
    const single = extractDonorFromPost(post, batchContext);
    if (single.lines.length > 0) return single.lines.join('\n');
    return '-...';
  };

  const renderCaptionFromTemplate = (templateText, post, postIndex, allPosts = state.posts, batchContext = null) => {
    const tpl = String(templateText || '');
    const hasDatePlaceholder = /\{date_(?:full|lunar|solar)\}/i.test(tpl);
    const dates = formatKhmerDates(getEffectiveDateForPost(post));
    const ctx = batchContext || collectPosterHeadersAndSamples(allPosts);
    const donorInfo = extractDonorFromPost(post, ctx);
    const donorsBlock = formatDonorsForPost(post, allPosts, ctx);

    let out = tpl
      .replace(/\{donors\}/gi, donorsBlock)
      .replace(/\{name\}/gi, donorInfo.name || '...')
      .replace(/\{amount\}/gi, donorInfo.amount || '')
      .replace(/\{date_full\}/gi, dates.full)
      .replace(/\{date_lunar\}/gi, dates.lunar)
      .replace(/\{date_solar\}/gi, dates.solar)
      .replace(/\{index\}/gi, String(postIndex + 1));

    // Trim dangling spaces on lines where optional {amount} resolved to empty
    out = out.replace(/[ \t]+\n/g, '\n').replace(/[ \t]+$/g, '');
    return { text: out, dates: hasDatePlaceholder ? dates : null, hasDatePlaceholder };
  };

  const KHMER_FULL_DATE_LINE_RE = /ថ្ងៃ(?:អាទិត្យ|ចន្ទ|អង្គារ|ពុធ|ព្រហស្បតិ៍|សុក្រ|សៅរ៍)\s+[០-៩]+(?:កើត|រោច)\s+ខែ[^\n]+?ពុទ្ធសករាជ\s+[០-៩]+\s+ត្រូវនឹងថ្ងៃទី[០-៩]+\s+ខែ[^\n]+?ឆ្នាំ[០-៩]+/g;
  const KHMER_LUNAR_ONLY_RE = /ថ្ងៃ(?:អាទិត្យ|ចន្ទ|អង្គារ|ពុធ|ព្រហស្បតិ៍|សុក្រ|សៅរ៍)\s+[០-៩]+(?:កើត|រោច)\s+ខែ[^\n]+?ពុទ្ធសករាជ\s+[០-៩]+/g;
  const KHMER_SOLAR_ONLY_RE = /ថ្ងៃទី[០-៩]+\s+ខែ(?:មករា|កុម្ភៈ|មីនា|មេសា|ឧសភា|មិថុនា|កក្កដា|សីហា|កញ្ញា|តុលា|វិច្ឆិកា|ធ្នូ)\s+ឆ្នាំ[០-៩]+/g;

  const syncPostAutoDate = (post) => {
    if (!post || post.status === 'published' || !post.caption) return false;
    // Never overwrite hardcoded ceremony dates when the template has no {date_*} placeholder
    if (post.hasAutoDatePlaceholder === false) return false;

    const nextDates = formatKhmerDates(getEffectiveDateForPost(post));
    let updated = post.caption;
    let matched = false;

    if (post.lastAutoDates) {
      if (post.lastAutoDates.full && updated.includes(post.lastAutoDates.full)) {
        updated = updated.split(post.lastAutoDates.full).join(nextDates.full);
        matched = true;
      } else {
        if (post.lastAutoDates.lunar && updated.includes(post.lastAutoDates.lunar)) {
          updated = updated.split(post.lastAutoDates.lunar).join(nextDates.lunar);
          matched = true;
        }
        if (post.lastAutoDates.solar && updated.includes(post.lastAutoDates.solar)) {
          updated = updated.split(post.lastAutoDates.solar).join(nextDates.solar);
          matched = true;
        }
      }
    }

    if (!matched) {
      KHMER_FULL_DATE_LINE_RE.lastIndex = 0;
      if (KHMER_FULL_DATE_LINE_RE.test(updated)) {
        KHMER_FULL_DATE_LINE_RE.lastIndex = 0;
        updated = updated.replace(KHMER_FULL_DATE_LINE_RE, nextDates.full);
        matched = true;
      } else {
        KHMER_LUNAR_ONLY_RE.lastIndex = 0;
        if (KHMER_LUNAR_ONLY_RE.test(updated)) {
          KHMER_LUNAR_ONLY_RE.lastIndex = 0;
          updated = updated.replace(KHMER_LUNAR_ONLY_RE, nextDates.lunar);
          matched = true;
        }
        KHMER_SOLAR_ONLY_RE.lastIndex = 0;
        if (KHMER_SOLAR_ONLY_RE.test(updated)) {
          KHMER_SOLAR_ONLY_RE.lastIndex = 0;
          updated = updated.replace(KHMER_SOLAR_ONLY_RE, nextDates.solar);
          matched = true;
        }
      }
    }

    if (matched) {
      const changed = updated !== post.caption;
      post.caption = updated;
      post.lastAutoDates = nextDates;
      return changed;
    }
    return false;
  };

  const syncPostAutoDateOnScheduleChange = (post) => {
    if ((state.settings.captionDateMode || 'schedule') !== 'schedule') return false;
    return syncPostAutoDate(post);
  };

  const refreshKhmerDatePreview = () => {
    // Removed preview box from Card 4 per user's clean UI preference
  };

  const syncCaptionTemplateUI = () => {
    const tpl = typeof state.settings.captionTemplate === 'string'
      ? state.settings.captionTemplate
      : DEFAULT_THANK_YOU_TEMPLATE;
    if (DOM.globalCaptionInput && DOM.globalCaptionInput.value !== tpl) {
      DOM.globalCaptionInput.value = tpl;
    }
    if (DOM.autoApplyTemplateCheckbox) {
      DOM.autoApplyTemplateCheckbox.checked = state.settings.captionAutoApply !== false;
    }
    const dateMode = state.settings.captionDateMode || 'schedule';
    if (DOM.captionDateModeSelect) DOM.captionDateModeSelect.value = dateMode;
    if (DOM.captionCustomDateRow) {
      DOM.captionCustomDateRow.classList.toggle('ty-hidden', dateMode !== 'custom');
    }
    if (DOM.captionCustomDateInput) {
      if (!state.settings.captionCustomDate) {
        const now = new Date();
        const ymd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        DOM.captionCustomDateInput.value = ymd;
      } else {
        DOM.captionCustomDateInput.value = state.settings.captionCustomDate;
      }
    }
    if (DOM.captionDonorScopeSelect) {
      DOM.captionDonorScopeSelect.value = state.settings.captionDonorScope || 'per_post';
    }

    // Column mapping selects (shown automatically when Bulk Poster Excel columns exist)
    syncCaptionColMapUI();
    refreshKhmerDatePreview();
  };

  let lastColMapSignature = '';
  const syncCaptionColMapUI = () => {
    const { headers, fieldsList, preferredNameHeader } = collectPosterHeadersAndSamples(state.posts);
    if (!DOM.captionColMapBox || !DOM.captionNameColSelect || !DOM.captionAmountColSelect) return;

    if (headers.length === 0) {
      DOM.captionColMapBox.classList.add('ty-hidden');
      lastColMapSignature = '';
      return;
    }

    DOM.captionColMapBox.classList.remove('ty-hidden');
    const detected = detectPosterColumns(headers, fieldsList, preferredNameHeader, { ignoreOverrides: true });
    const sig = JSON.stringify([headers, detected.nameCol, detected.amountCol, state.settings.captionNameCol || '', state.settings.captionAmountCol || '']);
    if (sig === lastColMapSignature) return;
    lastColMapSignature = sig;

    const prevNameSetting = state.settings.captionNameCol || '';
    DOM.captionNameColSelect.innerHTML =
      `<option value="">ស្វ័យប្រវត្តិ (${escapeHtml(detected.nameCol || 'Auto')})</option>` +
      headers.map(h => `<option value="${escapeHtml(h)}">${escapeHtml(h)}</option>`).join('');
    DOM.captionNameColSelect.value = headers.includes(prevNameSetting) ? prevNameSetting : '';

    const prevAmtSetting = state.settings.captionAmountCol || '';
    const autoAmtLabel = detected.amountCol ? detected.amountCol : 'គ្មានលុយ/វត្ថុ';
    DOM.captionAmountColSelect.innerHTML =
      `<option value="">ស្វ័យប្រវត្តិ (${escapeHtml(autoAmtLabel)})</option>` +
      `<option value="__none__">គ្មាន (បង្ហាញតែឈ្មោះ)</option>` +
      headers.map(h => `<option value="${escapeHtml(h)}">${escapeHtml(h)}</option>`).join('');
    DOM.captionAmountColSelect.value = (prevAmtSetting === '__none__' || headers.includes(prevAmtSetting)) ? prevAmtSetting : '';
  };

  const applyTemplateToTargetPosts = (targetPosts, templateText = null, options = {}) => {
    const tpl = (templateText !== null ? templateText : (DOM.globalCaptionInput ? DOM.globalCaptionInput.value : state.settings.captionTemplate)) || '';
    if (!tpl.trim() || !Array.isArray(targetPosts) || targetPosts.length === 0) return 0;
    const respectManualEdits = !!options.respectManualEdits;
    const ctx = collectPosterHeadersAndSamples(state.posts);
    let updated = 0;
    targetPosts.forEach((post) => {
      if (!post || post.status === 'published') return;
      if (respectManualEdits && post.captionManuallyEdited) return;
      const idx = state.posts.indexOf(post);
      const rendered = renderCaptionFromTemplate(tpl, post, idx >= 0 ? idx : updated, state.posts, ctx);
      post.caption = rendered.text;
      post.lastAutoDates = rendered.dates;
      post.hasAutoDatePlaceholder = rendered.hasDatePlaceholder;
      if (!respectManualEdits) post.captionManuallyEdited = false;
      updated++;
    });
    return updated;
  };

  // Live % Progress Helpers (Card 4 Apply + Studio-Wide Batch Progress Banner)
  let captionProgressHideTimer = null;
  const setCaptionApplyProgress = (pct, label) => {
    if (!DOM.captionApplyProgressWrap) return;
    clearTimeout(captionProgressHideTimer);
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    DOM.captionApplyProgressWrap.classList.remove('ty-hidden');
    if (DOM.captionApplyProgressFill) DOM.captionApplyProgressFill.style.width = `${clamped}%`;
    if (DOM.captionApplyProgressPct) DOM.captionApplyProgressPct.textContent = `${clamped}%`;
    if (DOM.captionApplyProgressLabel && label) DOM.captionApplyProgressLabel.textContent = label;
  };

  const hideCaptionApplyProgress = (delayMs = 0) => {
    if (!DOM.captionApplyProgressWrap) return;
    clearTimeout(captionProgressHideTimer);
    if (delayMs > 0) {
      captionProgressHideTimer = setTimeout(() => {
        DOM.captionApplyProgressWrap.classList.add('ty-hidden');
      }, delayMs);
    } else {
      DOM.captionApplyProgressWrap.classList.add('ty-hidden');
    }
  };

  let studioProgressHideTimer = null;
  const setStudioProgress = (pct, title, sub = '') => {
    if (!DOM.studioProgressBarBox) return;
    clearTimeout(studioProgressHideTimer);
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    DOM.studioProgressBarBox.classList.remove('sp-hidden');
    if (DOM.studioProgressFill) DOM.studioProgressFill.style.width = `${clamped}%`;
    if (DOM.studioProgressPct) DOM.studioProgressPct.textContent = `${clamped}%`;
    if (DOM.studioProgressTitle && title) DOM.studioProgressTitle.textContent = title;
    if (DOM.studioProgressSub) DOM.studioProgressSub.textContent = sub;
  };

  const hideStudioProgress = (delayMs = 0) => {
    if (!DOM.studioProgressBarBox) return;
    clearTimeout(studioProgressHideTimer);
    if (delayMs > 0) {
      studioProgressHideTimer = setTimeout(() => {
        DOM.studioProgressBarBox.classList.add('sp-hidden');
      }, delayMs);
    } else {
      DOM.studioProgressBarBox.classList.add('sp-hidden');
    }
  };

  const nextUiFrame = () => new Promise(resolve => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 0);
  });

  // Chunked Async Apply with real-time % Progress (smooth even for 100-300+ Posters!)
  let isApplyingGlobalCaption = false;
  const applyTemplateToAllPostsWithProgress = async (templateText, { force = true } = {}) => {
    if (isApplyingGlobalCaption) return 0;
    const raw = String(templateText == null ? '' : templateText);
    const trimmed = raw.trim();
    if (!trimmed || state.posts.length === 0) return 0;

    isApplyingGlobalCaption = true;
    const btn = DOM.btnApplyGlobalCaption;
    const btnSpan = btn ? btn.querySelector('span') : null;
    const origLabel = btnSpan ? btnSpan.textContent : 'ដាក់ទម្រង់លើ Posts ទាំងអស់';
    if (btn) btn.disabled = true;

    try {
      const targets = state.posts.filter(p => p && p.status !== 'published');
      const total = targets.length;
      if (total === 0) {
        mutateState(s => { s.settings.captionTemplate = raw; }, { save: true });
        return 0;
      }

      const ctx = collectPosterHeadersAndSamples(state.posts);
      const CHUNK_SIZE = total > 60 ? 15 : 10;
      const showStudioBanner = total >= 20;
      let processed = 0;

      setCaptionApplyProgress(0, `កំពុងដាក់ទម្រង់... (0/${total})`);
      if (showStudioBanner) {
        setStudioProgress(0, `⚡ កំពុងដាក់ទម្រង់លើ Posts ទាំង ${total}...`, `0 / ${total} Posts`);
      }

      for (let i = 0; i < total; i += CHUNK_SIZE) {
        const end = Math.min(total, i + CHUNK_SIZE);
        for (let j = i; j < end; j++) {
          const post = targets[j];
          const globalIdx = state.posts.indexOf(post);
          const rendered = renderCaptionFromTemplate(trimmed, post, globalIdx >= 0 ? globalIdx : j, state.posts, ctx);
          post.caption = rendered.text;
          post.lastAutoDates = rendered.dates;
          post.hasAutoDatePlaceholder = rendered.hasDatePlaceholder;
          if (force) post.captionManuallyEdited = false;

          const ta = document.querySelector(`.post-caption-input[data-id="${post.id}"]`);
          if (ta && ta.value !== post.caption) {
            ta.value = post.caption;
            ta.rows = Math.min(9, Math.max(4, String(post.caption || '').split('\n').length + 1));
          }
          processed++;
        }

        const pct = Math.round((processed / total) * 100);
        setCaptionApplyProgress(pct, `កំពុងដាក់ទម្រង់... (${processed}/${total})`);
        if (btnSpan) btnSpan.textContent = `កំពុងដាក់ទម្រង់... ${pct}%`;
        if (showStudioBanner) {
          setStudioProgress(pct, `⚡ កំពុងដាក់ទម្រង់លើ Posts (${processed}/${total})`, `${pct}% រួចរាល់`);
        }
        await nextUiFrame();
      }

      mutateState(s => {
        s.settings.captionTemplate = raw;
      }, { save: true, renderPreview: true });

      setCaptionApplyProgress(100, `✅ រួចរាល់ (${processed}/${total} Posts)`);
      hideCaptionApplyProgress(2000);
      if (showStudioBanner) {
        setStudioProgress(100, `✅ បានដាក់ទម្រង់លើ ${processed} Posts រួចរាល់!`, '100%');
        hideStudioProgress(2000);
      }
      return processed;
    } finally {
      if (btn) btn.disabled = false;
      if (btnSpan) btnSpan.textContent = origLabel;
      isApplyingGlobalCaption = false;
    }
  };

  // Create a Blank Text-Only Post (with optional ability to attach images later)
  const createBlankTextPost = () => {
    const newPost = createPostObject(null, [], '');
    mutateState(s => {
      s.posts.push(newPost);
      if (s.settings.captionAutoApply !== false) {
        const tpl = (DOM.globalCaptionInput ? DOM.globalCaptionInput.value : s.settings.captionTemplate) || '';
        if (tpl.trim()) {
          const rendered = renderCaptionFromTemplate(tpl, newPost, s.posts.length - 1, s.posts);
          newPost.caption = rendered.text;
          newPost.lastAutoDates = rendered.dates;
          newPost.hasAutoDatePlaceholder = rendered.hasDatePlaceholder;
        }
      }
    }, { renderPosts: true, renderPreview: true, previewPostId: newPost.id });
    logMessage(`✍️ បានបង្កើត Text Post #${state.posts.length} ថ្មី!`, 'success');
    showToast(`✍️ បានបង្កើត Text Post #${state.posts.length} ថ្មី!`, 'success');
  };

  // Create a New Post Object
  const createPostObject = (primaryImageUrl, extraImages = [], caption = '', scheduledTime = null, posterMeta = null) => {
    const postCount = state.posts.length + 1;
    const selectedGroupIds = state.destinations.filter(d => d.selected).map(d => d.id);

    return {
      id: 'post_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      caption: caption || `Post #${postCount} - ស្វាគមន៍មកកាន់ទំព័ររបស់យើង! #promotion #khmershop`,
      images: primaryImageUrl ? [primaryImageUrl, ...extraImages] : [...extraImages],
      scheduledTime: scheduledTime || DOM.scheduleStartTime.value,
      status: 'draft',
      targetGroups: selectedGroupIds,
      selected: false,
      publishedId: null,
      fbPermalink: null,
      fbPostMode: null,
      fbIsPublished: null,
      pageResults: [],
      isSimulated: false,
      lastError: null,
      posterMeta: posterMeta || null,
      lastAutoDates: null
    };
  };

  // ==========================================================================
  // 📦 1-Click Album Pack (Merge 2–5 Posters ➜ 1 Album Post) & Lossless Split
  // ==========================================================================
  const mergePostsIntoAlbums = () => {
    const groupSize = Math.max(2, Math.min(10, parseInt(DOM.albumGroupSizeSelect ? DOM.albumGroupSizeSelect.value : state.settings.albumGroupSize, 10) || 4));
    const isMergeable = (p) => p && p.status !== 'published' && p.status !== 'fb_scheduled' && p.status !== 'fb_draft';
    const hasSelected = state.posts.some(p => p.selected);
    const targets = hasSelected
      ? state.posts.filter(p => p.selected && isMergeable(p))
      : state.posts.filter(isMergeable);

    // Flatten any previously merged albums inside targets so user can freely repack (e.g. 4/post -> 3/post)
    const unitPosts = [];
    targets.forEach(p => {
      if (Array.isArray(p.mergedAlbumItems) && p.mergedAlbumItems.length > 0) {
        p.mergedAlbumItems.forEach(item => unitPosts.push(item));
      } else {
        unitPosts.push({
          images: Array.isArray(p.images) ? [...p.images] : [],
          posterMeta: p.posterMeta ? JSON.parse(JSON.stringify(p.posterMeta)) : null,
          caption: p.caption || '',
          scheduledTime: p.scheduledTime || null,
          status: p.status || 'draft'
        });
      }
    });

    if (unitPosts.length < 2) {
      showToast('ត្រូវការយ៉ាងតិច ២ Posts (មិនទាន់ Publish/FB Schedule) ដើម្បីបង្រួមជា Album!', 'warning', 3400);
      return;
    }

    const templateText = ((DOM.globalCaptionInput ? DOM.globalCaptionInput.value : state.settings.captionTemplate) || '').trim();
    const tplHasDonorVar = /\{(?:donors|name)\}/i.test(templateText);
    const batchCtx = collectPosterHeadersAndSamples(state.posts);

    const targetIdSet = new Set(targets.map(p => p.id));
    const replacedCloudIds = targets.filter(p => p.status === 'cloud_queued').map(p => p.id);
    const firstTargetIdx = state.posts.findIndex(p => targetIdSet.has(p.id));
    const mergedAlbums = [];

    for (let i = 0; i < unitPosts.length; i += groupSize) {
      const chunk = unitPosts.slice(i, i + groupSize);

      // Put every donor's primary certificate FIRST, then unique shared extra banners at the end (no duplicate banners!)
      const primaryImgs = [];
      const extraImgs = [];
      chunk.forEach(u => {
        const imgs = Array.isArray(u.images) ? u.images : [];
        if (imgs[0] && !primaryImgs.includes(imgs[0])) primaryImgs.push(imgs[0]);
        imgs.slice(1).forEach(extra => {
          if (extra && !primaryImgs.includes(extra) && !extraImgs.includes(extra)) extraImgs.push(extra);
        });
      });
      const combinedImages = [...primaryImgs, ...extraImgs].slice(0, MAX_IMAGES_PER_POST);

      const mergedDonors = chunk
        .map(u => u.posterMeta)
        .filter(Boolean);
      const mergedMeta = mergedDonors.length > 0
        ? {
            mergedDonors,
            headers: batchCtx.headers,
            nameHeader: batchCtx.preferredNameHeader || ''
          }
        : null;

      const albumPost = createPostObject(
        combinedImages[0] || null,
        combinedImages.slice(1),
        '',
        chunk[0].scheduledTime || null,
        mergedMeta
      );
      albumPost.mergedAlbumItems = chunk.map(u => JSON.parse(JSON.stringify(u)));
      albumPost.status = chunk[0].status === 'scheduled' ? 'scheduled' : 'draft';

      if (templateText && (tplHasDonorVar || mergedDonors.length > 0)) {
        const rendered = renderCaptionFromTemplate(templateText, albumPost, mergedAlbums.length, state.posts, batchCtx);
        albumPost.caption = rendered.text;
        albumPost.lastAutoDates = rendered.dates;
        albumPost.hasAutoDatePlaceholder = rendered.hasDatePlaceholder;
      } else {
        const uniqueCaps = Array.from(new Set(chunk.map(u => String(u.caption || '').trim()).filter(Boolean)));
        albumPost.caption = uniqueCaps.join('\n\n') || albumPost.caption;
      }

      mergedAlbums.push(albumPost);
    }

    mutateState(s => {
      s.settings.albumGroupSize = groupSize;
      const remaining = [];
      let inserted = false;
      s.posts.forEach((p, idx) => {
        if (idx === firstTargetIdx && !inserted) {
          remaining.push(...mergedAlbums);
          inserted = true;
        }
        if (!targetIdSet.has(p.id)) {
          remaining.push(p);
        }
      });
      if (!inserted) remaining.push(...mergedAlbums);
      s.posts = remaining;
    }, { renderPosts: true, renderPreview: true, previewPostId: mergedAlbums[0].id });

    syncCaptionColMapUI();
    if (replacedCloudIds.length > 0) {
      deleteCloudPostIdsSilently(replacedCloudIds);
    }
    const khNum = (n) => (window.KhmerLunar && typeof window.KhmerLunar.toKhmerNum === 'function') ? window.KhmerLunar.toKhmerNum(n) : String(n);
    const cloudHint = replacedCloudIds.length > 0 ? ' (ចុច "☁️ ទុកលើ Vercel Cloud" ដើម្បី Sync Album ថ្មី!)' : '';
    const msg = `📦 បានបង្រួម ${unitPosts.length} Posters ➜ ${mergedAlbums.length} Album Posts (${khNum(groupSize)} រូប/Post)${cloudHint}`;
    logMessage(msg, 'success');
    showToast(msg, 'success', 4800);
  };

  const splitMergedAlbumPosts = () => {
    const isSplittable = (p) => p && p.status !== 'published' && p.status !== 'fb_scheduled' && p.status !== 'fb_draft' && Array.isArray(p.mergedAlbumItems) && p.mergedAlbumItems.length > 1;
    const hasSelectedSplittable = state.posts.some(p => p.selected && isSplittable(p));
    const targets = hasSelectedSplittable
      ? state.posts.filter(p => p.selected && isSplittable(p))
      : state.posts.filter(isSplittable);

    if (targets.length === 0) {
      showToast('មិនមាន Album Post ដែលអាចបំបែកវិញបានទេ!', 'info');
      return;
    }

    const targetIds = new Set(targets.map(p => p.id));
    const replacedCloudIds = targets.filter(p => p.status === 'cloud_queued').map(p => p.id);
    let restoredCount = 0;

    mutateState(s => {
      const nextPosts = [];
      s.posts.forEach(p => {
        if (!targetIds.has(p.id)) {
          nextPosts.push(p);
          return;
        }
        p.mergedAlbumItems.forEach(item => {
          const imgs = Array.isArray(item.images) ? item.images : [];
          const restored = createPostObject(
            imgs[0] || null,
            imgs.slice(1),
            item.caption || '',
            item.scheduledTime || p.scheduledTime || null,
            item.posterMeta ? JSON.parse(JSON.stringify(item.posterMeta)) : null
          );
          restored.status = item.status === 'scheduled' ? 'scheduled' : 'draft';
          nextPosts.push(restored);
          restoredCount++;
        });
      });
      s.posts = nextPosts;
    }, { renderPosts: true, renderPreview: true });

    syncCaptionColMapUI();
    if (replacedCloudIds.length > 0) {
      deleteCloudPostIdsSilently(replacedCloudIds);
    }
    const msg = `↩️ បានបំបែក ${targets.length} Album Posts ត្រឡប់ជា ${restoredCount} Posts ដាច់ដោយឡែកវិញរួចរាល់!`;
    logMessage(msg, 'info');
    showToast(msg, 'success', 3600);
  };

  // ==========================================================================
  // 🧠 Smart Auto-Schedule Engine (Daily Quota + Active Window + FB Gap-Fill)
  // ==========================================================================
  const formatLocalYMD = (date) => {
    const d = date instanceof Date ? date : new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const formatLocalIsoDatetime = (date) => {
    const d = date instanceof Date ? date : new Date(date);
    return new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
  };

  const parseTimeHHMM = (hhmm, fallbackMins) => {
    const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return fallbackMins;
    const h = Math.max(0, Math.min(23, Number(m[1])));
    const min = Math.max(0, Math.min(59, Number(m[2])));
    return h * 60 + min;
  };

  const updateSmartSpamBadge = () => {
    if (!DOM.smartSpamBadge) return;
    const perDay = Math.max(1, Math.min(20, parseInt((DOM.smartPostsPerDay && DOM.smartPostsPerDay.value) || state.settings.smartPostsPerDay, 10) || 3));
    const pendingCount = state.posts.filter(p => p && p.status !== 'published' && p.status !== 'fb_scheduled' && p.status !== 'fb_draft').length;
    const daysNeeded = pendingCount > 0 ? Math.ceil(pendingCount / perDay) : 0;
    const khNum = (n) => (window.KhmerLunar && typeof window.KhmerLunar.toKhmerNum === 'function') ? window.KhmerLunar.toKhmerNum(n) : String(n);
    const daysNote = daysNeeded > 0 ? ` • ${khNum(pendingCount)} Posts ≈ ${khNum(daysNeeded)} ថ្ងៃចប់` : '';

    DOM.smartSpamBadge.classList.remove('is-safe', 'is-warn', 'is-danger');
    if (perDay <= 6) {
      DOM.smartSpamBadge.classList.add('is-safe');
      DOM.smartSpamBadge.textContent = `🟢 សុវត្ថិភាពល្អ • ${khNum(perDay)} Post/ថ្ងៃ${daysNote}`;
    } else if (perDay <= 10) {
      DOM.smartSpamBadge.classList.add('is-warn');
      DOM.smartSpamBadge.textContent = `🟡 មធ្យម (ជិតថ្ងៃបុណ្យ) • ${khNum(perDay)} Post/ថ្ងៃ${daysNote}`;
    } else {
      DOM.smartSpamBadge.classList.add('is-danger');
      DOM.smartSpamBadge.textContent = `🔴 ហានិភ័យ Spam (${khNum(perDay)}/ថ្ងៃ)! ណែនាំចុច «📦 បង្រួម Album»${daysNote}`;
    }
  };

  const syncSmartScheduleUI = () => {
    const mode = state.settings.scheduleMode === 'interval' ? 'interval' : 'smart';
    if (DOM.btnScheduleModeSmart) DOM.btnScheduleModeSmart.classList.toggle('active', mode === 'smart');
    if (DOM.btnScheduleModeInterval) DOM.btnScheduleModeInterval.classList.toggle('active', mode === 'interval');
    if (DOM.smartSchedulePanel) DOM.smartSchedulePanel.classList.toggle('ss-hidden', mode !== 'smart');
    if (DOM.classicIntervalPanel) DOM.classicIntervalPanel.classList.toggle('ss-hidden', mode === 'smart');

    if (DOM.smartPostsPerDay) {
      DOM.smartPostsPerDay.value = String(Math.max(1, Math.min(20, Number(state.settings.smartPostsPerDay) || 3)));
    }
    if (DOM.smartStartDate) {
      DOM.smartStartDate.value = state.settings.smartStartDate || formatLocalYMD(new Date());
    }
    if (DOM.smartWindowStart) {
      DOM.smartWindowStart.value = state.settings.smartWindowStart || '07:30';
    }
    if (DOM.smartWindowEnd) {
      DOM.smartWindowEnd.value = state.settings.smartWindowEnd || '20:30';
    }
    if (DOM.smartDeadlineDate) {
      DOM.smartDeadlineDate.value = state.settings.smartDeadlineDate || '';
    }
    if (DOM.smartGapFillFbCheckbox) {
      DOM.smartGapFillFbCheckbox.checked = state.settings.smartGapFillFb !== false;
    }
    if (DOM.albumGroupSizeSelect && state.settings.albumGroupSize) {
      DOM.albumGroupSizeSelect.value = String(state.settings.albumGroupSize);
    }
    updateSmartSpamBadge();
  };

  const applyDeadlineToPostsPerDay = () => {
    const deadlineYmd = DOM.smartDeadlineDate ? DOM.smartDeadlineDate.value : '';
    if (!deadlineYmd) return;
    const deadlineDate = parseLocalDateYMD(deadlineYmd);
    if (!deadlineDate) return;
    const startYmd = (DOM.smartStartDate && DOM.smartStartDate.value) || formatLocalYMD(new Date());
    const startDate = parseLocalDateYMD(startYmd) || new Date();
    const todayMidnight = new Date();
    todayMidnight.setHours(0, 0, 0, 0);
    const effStart = startDate.getTime() < todayMidnight.getTime() ? todayMidnight : startDate;

    const diffDays = Math.floor((deadlineDate.getTime() - effStart.getTime()) / 86400000) + 1;
    if (diffDays <= 0) {
      showToast('ថ្ងៃផុតកំណត់ត្រូវតែស្មើ ឬក្រោយថ្ងៃចាប់ផ្តើម!', 'warning', 3000);
      return;
    }
    const pendingCount = state.posts.filter(p => p && p.status !== 'published' && p.status !== 'fb_scheduled' && p.status !== 'fb_draft').length;
    if (pendingCount === 0) return;

    const neededPerDay = Math.max(1, Math.min(20, Math.ceil(pendingCount / diffDays)));
    if (DOM.smartPostsPerDay) DOM.smartPostsPerDay.value = String(neededPerDay);
    mutateState(s => {
      s.settings.smartPostsPerDay = neededPerDay;
      s.settings.smartDeadlineDate = deadlineYmd;
    }, { save: true });
    updateSmartSpamBadge();
    const extraHint = neededPerDay > 10 ? ' (ច្រើនពេក — ណែនាំចុច «📦 បង្រួម Album» ជាមុន!)' : '';
    showToast(`🧮 គណនា Auto: ${pendingCount} Posts ÷ ${diffDays} ថ្ងៃ = ${neededPerDay} Posts/ថ្ងៃ${extraHint}`, neededPerDay > 10 ? 'warning' : 'info', 3800);
  };

  // Pure Smart Slot Calculator (Daily Quota + Active Hours + Largest-Gap FB Gap-Fill)
  const computeSmartSlotTimestamps = ({
    count,
    postsPerDay = 3,
    startDateYmd = '',
    windowStartHHMM = '07:30',
    windowEndHHMM = '20:30',
    busyTimestampsMs = [],
    nowMs = Date.now()
  }) => {
    const kPerDay = Math.max(1, Math.min(20, parseInt(postsPerDay, 10) || 3));
    const winStartMins = parseTimeHHMM(windowStartHHMM, 7 * 60 + 30);
    let winEndMins = parseTimeHHMM(windowEndHHMM, 20 * 60 + 30);
    if (winEndMins <= winStartMins + 30) {
      winEndMins = Math.min(23 * 60 + 45, winStartMins + 180);
    }

    const nowDate = new Date(nowMs);
    const todayMidnight = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
    const parsedStart = parseLocalDateYMD(startDateYmd);
    const startBase = (parsedStart && parsedStart.getTime() >= todayMidnight.getTime()) ? parsedStart : todayMidnight;

    const minValidMs = nowMs + (14 * 60000);       // Facebook >= 10m future (+4m buffer)
    const maxValidMs = nowMs + (29 * 86400000);    // Facebook <= 30d window
    const MIN_GAP_MS = 18 * 60000;                 // >= 18 mins between posts (anti-spam)

    // Group existing busy timestamps by local YYYY-MM-DD
    const busyByDay = new Map();
    (busyTimestampsMs || []).forEach(ts => {
      const ms = Number(ts);
      if (!Number.isFinite(ms) || ms < todayMidnight.getTime()) return;
      const key = formatLocalYMD(new Date(ms));
      if (!busyByDay.has(key)) busyByDay.set(key, []);
      busyByDay.get(key).push(ms);
    });

    const assigned = [];
    const usedDays = new Set();
    let fbBusyDaysHit = 0;

    for (let dayOffset = 0; dayOffset < 60 && assigned.length < count; dayOffset++) {
      const dayDate = new Date(startBase.getFullYear(), startBase.getMonth(), startBase.getDate() + dayOffset);
      const dayKey = formatLocalYMD(dayDate);
      const winStartMs = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), Math.floor(winStartMins / 60), winStartMins % 60).getTime();
      const winEndMs = new Date(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate(), Math.floor(winEndMins / 60), winEndMins % 60).getTime();

      const effStartMs = Math.max(winStartMs, minValidMs);
      if (effStartMs > winEndMs) continue; // today's active window already passed -> move cleanly to next morning

      const busyOnDay = (busyByDay.get(dayKey) || []).slice().sort((a, b) => a - b);
      if (busyOnDay.length > 0) fbBusyDaysHit++;

      const slotsLeft = Math.max(0, kPerDay - busyOnDay.length);
      const toPlace = Math.min(slotsLeft, count - assigned.length);
      if (toPlace <= 0) continue;

      const daySlots = [];
      if (busyOnDay.length === 0) {
        if (toPlace === 1) {
          daySlots.push(Math.ceil(effStartMs / 60000) * 60000);
        } else {
          const span = winEndMs - effStartMs;
          const step = span / (toPlace - 1);
          for (let i = 0; i < toPlace; i++) {
            let ts = effStartMs + (i * step);
            // Gentle natural human-like minute offset (+2..7m on interior slots when spacing allows)
            if (i > 0 && i < toPlace - 1 && step >= 60 * 60000) {
              const gentleOffsetMins = (((dayOffset * 7 + i * 5) % 9) - 4); // -4..+4 mins deterministic
              ts = Math.max(effStartMs + 60000, Math.min(winEndMs - 60000, ts + gentleOffsetMins * 60000));
            }
            ts = Math.round(ts / 60000) * 60000;
            if (daySlots.length > 0 && ts - daySlots[daySlots.length - 1] < 10 * 60000) {
              ts = daySlots[daySlots.length - 1] + 10 * 60000;
            }
            if (ts <= winEndMs) daySlots.push(ts);
          }
        }
      } else {
        // Greedy Largest-Gap Midpoint Placement: slots new posts right into widest gaps between existing FB scheduled posts!
        const anchors = [effStartMs];
        busyOnDay.forEach(ts => {
          if (ts > effStartMs && ts < winEndMs) anchors.push(ts);
        });
        anchors.push(winEndMs);
        anchors.sort((a, b) => a - b);

        for (let p = 0; p < toPlace; p++) {
          let bestIdx = -1;
          let bestGap = 0;
          for (let i = 0; i < anchors.length - 1; i++) {
            const gap = anchors[i + 1] - anchors[i];
            if (gap > bestGap) {
              bestGap = gap;
              bestIdx = i;
            }
          }
          if (bestIdx < 0 || bestGap < MIN_GAP_MS) break;
          const mid = Math.round(((anchors[bestIdx] + anchors[bestIdx + 1]) / 2) / 60000) * 60000;
          if (mid < minValidMs) break;
          anchors.splice(bestIdx + 1, 0, mid);
          daySlots.push(mid);
        }
        daySlots.sort((a, b) => a - b);
      }

      if (daySlots.length > 0) {
        usedDays.add(dayKey);
        assigned.push(...daySlots);
      }
    }

    return {
      timestamps: assigned,
      daysUsed: usedDays.size,
      fbBusyDaysHit,
      overflowBeyond30Days: assigned.some(t => t > maxValidMs)
    };
  };

  // Query Real Existing Scheduled Posts from Selected Facebook Page(s) for Gap-Fill
  const fetchExistingFbScheduledTimestamps = async () => {
    const busyMs = [];
    // Always include local posts already synced as fb_scheduled
    state.posts.forEach(p => {
      if (p && p.status === 'fb_scheduled' && p.scheduledTime) {
        const ms = new Date(p.scheduledTime).getTime();
        if (!Number.isNaN(ms)) busyMs.push(ms);
      }
    });

    const selectedPages = state.destinations.filter(d => d.type === 'page' && d.selected && d.token && !String(d.token).startsWith('EAAG_DEMO_'));
    const fallbackPages = selectedPages.length > 0
      ? selectedPages
      : state.destinations.filter(d => d.type === 'page' && d.token && !String(d.token).startsWith('EAAG_DEMO_')).slice(0, 1);

    if (fallbackPages.length === 0) {
      return { busyMs, remoteCount: 0, fetchedPages: 0, error: null };
    }

    let remoteCount = 0;
    let fetchedPages = 0;
    let lastError = null;

    await Promise.all(fallbackPages.map(async (page) => {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 4000) : null;
      try {
        const url = `https://graph.facebook.com/v20.0/${encodeURIComponent(page.id)}/scheduled_posts?fields=id,scheduled_publish_time&limit=100&access_token=${encodeURIComponent(page.token)}`;
        const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
        const json = await res.json();
        if (json && Array.isArray(json.data)) {
          fetchedPages++;
          json.data.forEach(item => {
            const sec = Number(item && item.scheduled_publish_time);
            if (Number.isFinite(sec) && sec > 0) {
              busyMs.push(sec * 1000);
              remoteCount++;
            }
          });
        } else if (json && json.error) {
          lastError = json.error.message || 'Graph API error';
        }
      } catch (err) {
        lastError = (err && err.name === 'AbortError') ? 'Timeout' : (err && err.message ? err.message : 'Network error');
      } finally {
        if (timer) clearTimeout(timer);
      }
    }));

    return { busyMs, remoteCount, fetchedPages, error: lastError };
  };

  // Run Smart Schedule (Async because it can check existing FB scheduled posts for Gap-Fill!)
  const calculateSmartSchedules = async ({ skipRemoteFetch = false } = {}) => {
    const pendingPosts = state.posts.filter(p => p && p.status !== 'published' && p.status !== 'fb_scheduled' && p.status !== 'fb_draft');
    if (pendingPosts.length === 0) {
      showToast('Posts ទាំងអស់ត្រូវបាន Publish ឬកំណត់ម៉ោងលើ Facebook រួចរាល់ហើយ!', 'info');
      return;
    }

    const postsPerDay = Math.max(1, Math.min(20, parseInt((DOM.smartPostsPerDay && DOM.smartPostsPerDay.value) || state.settings.smartPostsPerDay, 10) || 3));
    const startDateYmd = (DOM.smartStartDate && DOM.smartStartDate.value) || formatLocalYMD(new Date());
    const windowStartHHMM = (DOM.smartWindowStart && DOM.smartWindowStart.value) || '07:30';
    const windowEndHHMM = (DOM.smartWindowEnd && DOM.smartWindowEnd.value) || '20:30';
    const useGapFill = DOM.smartGapFillFbCheckbox ? DOM.smartGapFillFbCheckbox.checked : (state.settings.smartGapFillFb !== false);

    let busyTimestampsMs = [];
    let fbSyncSummary = '';

    if (useGapFill && !skipRemoteFetch) {
      if (DOM.smartFbSyncNote) {
        DOM.smartFbSyncNote.classList.remove('ss-hidden');
        DOM.smartFbSyncNote.textContent = '🔄 កំពុងឆែកម៉ោង Scheduled Posts លើ Facebook Page...';
      }
      const fbRes = await fetchExistingFbScheduledTimestamps();
      busyTimestampsMs = fbRes.busyMs;
      if (DOM.smartFbSyncNote) {
        if (fbRes.remoteCount > 0) {
          fbSyncSummary = `📡 រកឃើញ ${fbRes.remoteCount} Posts ជាប់ស្រាប់លើ FB ➜ បានដាក់ Post ថ្មីចូលចន្លោះម៉ោងទំនេរស្វ័យប្រវត្តិ!`;
          DOM.smartFbSyncNote.textContent = fbSyncSummary;
        } else if (fbRes.fetchedPages > 0) {
          fbSyncSummary = '✅ បានឆែក FB Page ហើយ (គ្មាន Post ជាប់ម៉ោងស្រាប់ទេ)';
          DOM.smartFbSyncNote.textContent = fbSyncSummary;
        } else if (fbRes.error) {
          DOM.smartFbSyncNote.textContent = `ℹ️ ប្រើម៉ោងក្នុង App (មិនអាចឆែក FB: ${fbRes.error})`;
        } else {
          DOM.smartFbSyncNote.classList.add('ss-hidden');
        }
      }
    } else if (useGapFill) {
      // Even when skipping remote fetch, respect local fb_scheduled posts
      state.posts.forEach(p => {
        if (p && p.status === 'fb_scheduled' && p.scheduledTime) {
          const ms = new Date(p.scheduledTime).getTime();
          if (!Number.isNaN(ms)) busyTimestampsMs.push(ms);
        }
      });
    } else if (DOM.smartFbSyncNote) {
      DOM.smartFbSyncNote.classList.add('ss-hidden');
    }

    const plan = computeSmartSlotTimestamps({
      count: pendingPosts.length,
      postsPerDay,
      startDateYmd,
      windowStartHHMM,
      windowEndHHMM,
      busyTimestampsMs
    });

    if (plan.timestamps.length === 0) {
      showToast('មិនអាចរៀបម៉ោងបានទេ — សូមពិនិត្យម៉ោងចាប់ផ្តើម ដល់ម៉ោងបញ្ចប់ ឬបន្ថែម Post/ថ្ងៃ!', 'warning', 4200);
      return;
    }

    let updatedCount = 0;
    mutateState(s => {
      s.settings.scheduleMode = 'smart';
      s.settings.smartPostsPerDay = postsPerDay;
      s.settings.smartStartDate = startDateYmd;
      s.settings.smartWindowStart = windowStartHHMM;
      s.settings.smartWindowEnd = windowEndHHMM;
      s.settings.smartGapFillFb = useGapFill;

      pendingPosts.forEach((post, i) => {
        const ts = plan.timestamps[i];
        if (!ts) return;
        post.scheduledTime = formatLocalIsoDatetime(new Date(ts));
        post.status = 'scheduled';
        post.lastError = null;
        syncPostAutoDateOnScheduleChange(post);
        updatedCount++;
      });
    }, { renderPosts: true, renderPreview: true });

    updateSmartSpamBadge();

    const gapNote = plan.fbBusyDaysHit > 0 ? ' (រំលងម៉ោងជាប់លើ FB & បំពេញចន្លោះទំនេរ)' : '';
    const overflowNote = plan.overflowBeyond30Days ? ' ⚠️ លើស 30 ថ្ងៃ FB Limit — ណែនាំចុច «📦 បង្រួម Album»!' : '';
    const msg = `🧠 Smart Schedule: រៀបម៉ោងជូន ${updatedCount} Posts (${postsPerDay}/ថ្ងៃ • ${plan.daysUsed} ថ្ងៃ • ${windowStartHHMM}–${windowEndHHMM})${gapNote}${overflowNote}`;
    logMessage(msg, plan.overflowBeyond30Days ? 'warning' : 'success');
    showToast(msg, plan.overflowBeyond30Days ? 'warning' : 'success', 4800);
  };

  // Auto-Calculate Schedules across Posts (Dispatches Smart Daily Mode vs Classic Interval Mode)
  const calculateAutoSchedules = async (options = {}) => {
    if (state.posts.length === 0) {
      showToast('មិនទាន់មាន Post ទេ! សូម Upload រូបភាព ឬបង្កើត Text Post ជាមុនសិន។', 'warning');
      return;
    }

    if ((state.settings.scheduleMode || 'smart') === 'smart' && !options.forceInterval) {
      await calculateSmartSchedules(options);
      return;
    }

    if (!DOM.scheduleStartTime.value) {
      initDefaultTime();
    }

    const intervalMins = parseInt(DOM.scheduleInterval.value) || 30;
    let baseTime = new Date(DOM.scheduleStartTime.value).getTime();
    let wasBumped = false;

    // Guard against stale/past start times (Facebook Native Schedule requires >= 10 mins in the future)
    const minValidMs = Date.now() + (12 * 60000);
    if (Number.isNaN(baseTime) || baseTime < minValidMs) {
      const bumpedDate = new Date(Date.now() + (15 * 60000));
      baseTime = bumpedDate.getTime();
      const bumpedIso = new Date(bumpedDate.getTime() - (bumpedDate.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
      DOM.scheduleStartTime.value = bumpedIso;
      wasBumped = true;
    }

    let updatedCount = 0;

    state.posts.forEach((post) => {
      // Do not overwrite posts already published or synced to Facebook (Published / FB Draft / FB Scheduled)
      if (post.status === 'published' || post.status === 'fb_scheduled' || post.status === 'fb_draft') return;
      const scheduledDate = new Date(baseTime + (updatedCount * intervalMins * 60000));
      const isoLocal = new Date(scheduledDate.getTime() - (scheduledDate.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);

      post.scheduledTime = isoLocal;
      post.status = 'scheduled';
      post.lastError = null;
      syncPostAutoDateOnScheduleChange(post);
      updatedCount++;
    });

    if (updatedCount === 0) {
      showToast('Posts ទាំងអស់ត្រូវបាន Publish ឬកំណត់ម៉ោងលើ Facebook រួចរាល់ហើយ!', 'info');
      return;
    }

    mutateState(null, { renderPosts: true, renderPreview: true });
    refreshKhmerDatePreview();
    const intervalLabel = intervalMins >= 1440
      ? `${intervalMins / 1440} ថ្ងៃ`
      : (intervalMins >= 60 ? `${intervalMins / 60} ម៉ោង` : `${intervalMins} នាទី`);
    const toastMsg = wasBumped
      ? `ម៉ោងចាស់ហួសពេល ➜ កែទៅ +១៥ នាទី និងកំណត់ម៉ោងជូន ${updatedCount} Posts (ចន្លោះ ${intervalLabel})!`
      : `បានកំណត់ម៉ោង & កាលបរិច្ឆេទជូន ${updatedCount} Posts (ចន្លោះ ${intervalLabel})!`;
    logMessage(`បានកំណត់ម៉ោង Schedule ជូន Posts ចំនួន ${updatedCount} (ចន្លោះ ${intervalLabel}) ដោយជោគជ័យ!${wasBumped ? ' (បានរំកិលម៉ោងចាប់ផ្តើមទៅ +15 នាទីស្វ័យប្រវត្តិ)' : ''}`, 'success');
    showToast(toastMsg, 'success');
  };

  // Render Realistic Facebook Feed Live Preview Card
  const renderFBPreview = (postId = null) => {
    // Always sync active selected real Page Name & Multi-Page target badge (even when 0 posts!)
    const selectedPages = state.destinations.filter(d => d.type === 'page' && d.selected);
    const activePage = selectedPages[0] || state.destinations.find(d => d.type === 'page');
    DOM.fbPreviewPageName.textContent = activePage ? activePage.name : 'Facebook Page';
    DOM.fbPreviewAvatar.textContent = activePage ? activePage.name.charAt(0).toUpperCase() : 'FB';

    if (selectedPages.length > 0) {
      const previewNames = selectedPages.slice(0, 3).map(p => p.name).join(', ');
      const moreText = selectedPages.length > 3 ? ` +${selectedPages.length - 3} ទៀត` : '';
      DOM.fbPreviewGroupBadge.style.display = 'flex';
      DOM.fbPreviewGroupBadge.querySelector('span').textContent = `📢 នឹងផុសចូល ${selectedPages.length} Page(s): ${previewNames}${moreText}`;
    } else {
      DOM.fbPreviewGroupBadge.style.display = 'none';
    }

    let post = null;
    if (postId) {
      post = state.posts.find(p => p.id === postId);
    }
    if (!post && state.posts.length > 0) {
      post = state.posts[0];
    }

    if (!post) {
      DOM.previewPostNumberBadge.textContent = 'Ready';
      DOM.fbPreviewTime.textContent = 'Just now';
      DOM.fbPreviewCaption.textContent = 'សូមទម្លាក់រូបភាព ឬបង្កើត Post នៅផ្ទាំងកណ្តាល ដើម្បីមើលគំរូ Facebook Feed ពិតៗនៅទីនេះ...';
      DOM.fbPreviewPhotoGrid.style.display = 'grid';
      DOM.fbPreviewPhotoGrid.className = 'fb-photo-grid grid-1';
      DOM.fbPreviewPhotoGrid.innerHTML = `<div class="fb-preview-empty-media"><i data-lucide="image" style="width: 28px; height: 28px;"></i><span>រូបភាព Post នឹងបង្ហាញនៅទីនេះ</span></div>`;
      refreshIcons();
      return;
    }

    state.activePreviewPostId = post.id;
    const postIdx = state.posts.findIndex(p => p.id === post.id) + 1;
    DOM.previewPostNumberBadge.textContent = `Post #${postIdx}`;

    // Formatted Schedule Time
    if (post.scheduledTime) {
      const d = new Date(post.scheduledTime);
      DOM.fbPreviewTime.textContent = d.toLocaleString('km-KH', { dateStyle: 'short', timeStyle: 'short' });
    } else {
      DOM.fbPreviewTime.textContent = 'Just now';
    }

    // Caption
    DOM.fbPreviewCaption.textContent = post.caption || '';

    // Photo Grid Rendering Algorithm
    const images = (post.images || []).filter(Boolean);
    const count = images.length;
    DOM.fbPreviewPhotoGrid.innerHTML = '';

    if (count === 0) {
      DOM.fbPreviewPhotoGrid.style.display = 'none';
    } else {
      DOM.fbPreviewPhotoGrid.style.display = 'grid';
      if (count === 1) {
        DOM.fbPreviewPhotoGrid.className = 'fb-photo-grid grid-1';
        DOM.fbPreviewPhotoGrid.innerHTML = `<img src="${images[0]}" alt="Post Image" />`;
      } else if (count === 2) {
        DOM.fbPreviewPhotoGrid.className = 'fb-photo-grid grid-2';
        DOM.fbPreviewPhotoGrid.innerHTML = `
          <img src="${images[0]}" alt="Post Image 1" />
          <img src="${images[1]}" alt="Post Image 2" />
        `;
      } else if (count === 3) {
        DOM.fbPreviewPhotoGrid.className = 'fb-photo-grid grid-3';
        DOM.fbPreviewPhotoGrid.innerHTML = `
          <img src="${images[0]}" alt="Post Image 1" />
          <img src="${images[1]}" alt="Post Image 2" />
          <img src="${images[2]}" alt="Post Image 3" />
        `;
      } else if (count >= 4) {
        DOM.fbPreviewPhotoGrid.className = 'fb-photo-grid grid-4';
        const extraCount = count - 4;
        DOM.fbPreviewPhotoGrid.innerHTML = `
          <div class="grid-item"><img src="${images[0]}" alt="Img 1" /></div>
          <div class="grid-item"><img src="${images[1]}" alt="Img 2" /></div>
          <div class="grid-item"><img src="${images[2]}" alt="Img 3" /></div>
          <div class="grid-item">
            <img src="${images[3]}" alt="Img 4" />
            ${extraCount > 0 ? `<div class="more-photos-overlay">+${extraCount}</div>` : ''}
          </div>
        `;
      }
    }

    refreshIcons();
  };

  // Format Post Status Label
  const getPostStatusLabel = (status) => {
    switch (status) {
      case 'draft': return 'LOCAL DRAFT';
      case 'fb_draft': return 'FB DRAFT ✓';
      case 'scheduled': return 'LOCAL SCHEDULE';
      case 'cloud_queued': return 'CLOUD AUTO ☁️';
      case 'fb_scheduled': return 'FB SCHEDULED ✓';
      case 'publishing': return 'SENDING...';
      case 'published': return 'PUBLISHED ✓';
      case 'failed': return 'FAILED';
      default: return String(status || 'DRAFT').toUpperCase();
    }
  };

  // Render Verified Facebook Result / Error Bar on Post Card (supports Single & Multi-Page!)
  const renderPostResultBar = (post) => {
    const pageResults = Array.isArray(post.pageResults) ? post.pageResults : [];

    // Multi-Page (or structured per-Page) results display
    if (pageResults.length > 0) {
      const okCount = pageResults.filter(r => r.ok).length;
      const allSim = pageResults.every(r => r.isSimulated);
      const barClass = allSim
        ? 'is-sim'
        : (okCount === 0
          ? 'is-error'
          : (post.status === 'fb_draft'
            ? 'is-draft'
            : (post.status === 'fb_scheduled' ? 'is-scheduled' : 'is-success')));

      const rowsHtml = pageResults.map(r => {
        if (r.isSimulated) {
          const modeName = r.mode === 'fb_draft' ? 'FB Draft' : (r.mode === 'fb_scheduled' ? 'FB Schedule' : 'Public');
          return `
            <div class="fb-page-result-row">
              <span>🧪 <strong>${escapeHtml(r.pageName)}</strong> (${modeName} Simulation) • ID: ${escapeHtml(r.id)}</span>
            </div>
          `;
        }
        if (r.ok) {
          const icon = r.mode === 'fb_draft' ? '📝' : (r.mode === 'fb_scheduled' ? '⏰' : '✅');
          const modeTxt = r.mode === 'fb_draft' ? 'FB Draft' : (r.mode === 'fb_scheduled' ? 'FB Scheduled' : 'Public');
          const linkLabel = r.mode === 'public' ? 'បើកមើលលើ FB' : 'បើក Meta Suite';
          const warnTxt = (r.mode === 'public' && r.is_published === false) ? ' ⚠️(is_published=false)' : '';
          const linkHtml = r.permalink
            ? `<a class="fb-open-link" href="${escapeHtml(r.permalink)}" target="_blank" rel="noopener noreferrer">🔗 ${linkLabel}</a>`
            : '';
          return `
            <div class="fb-page-result-row">
              <span>${icon} <strong>${escapeHtml(r.pageName)}</strong> (${modeTxt}${warnTxt}) • ID: ${escapeHtml(r.id)}</span>
              ${linkHtml}
            </div>
          `;
        }
        return `
          <div class="fb-page-result-row" style="color:#f87171;">
            <span>❌ <strong>${escapeHtml(r.pageName)}</strong>: ${escapeHtml(r.error || 'បរាជ័យ')}</span>
          </div>
        `;
      }).join('');

      return `
        <div class="fb-post-result-bar ${barClass}">
          <div class="fb-page-results-list" style="width:100%;">
            ${pageResults.length > 1 ? `<div style="font-weight:700; margin-bottom:2px;">📢 លទ្ធផល Multi-Page៖ ជោគជ័យ ${okCount} / ${pageResults.length} Pages</div>` : ''}
            ${rowsHtml}
          </div>
        </div>
      `;
    }

    if (post.lastError) {
      return `
        <div class="fb-post-result-bar is-error">
          <span>❌ ${escapeHtml(post.lastError)}</span>
        </div>
      `;
    }
    if (!post.publishedId) return '';

    if (post.isSimulated) {
      const modeName = post.fbPostMode === 'fb_draft'
        ? 'FB Draft'
        : (post.fbPostMode === 'fb_scheduled' ? 'FB Schedule' : 'Public');
      return `
        <div class="fb-post-result-bar is-sim">
          <span>🧪 Simulation (${modeName}) • ID ក្លែងក្លាយ: ${escapeHtml(post.publishedId)} (មិនបានផ្ញើទៅ Facebook ពិត)</span>
        </div>
      `;
    }

    const linkHtml = post.fbPermalink
      ? `<a class="fb-open-link" href="${escapeHtml(post.fbPermalink)}" target="_blank" rel="noopener noreferrer">🔗 ${post.status === 'published' ? 'បើកមើលលើ Facebook' : 'បើក Meta Business Suite'}</a>`
      : '';

    if (post.status === 'fb_draft') {
      return `
        <div class="fb-post-result-bar is-draft">
          <span>📝 បានផ្ញើចូល Facebook Drafts រួចរាល់ • ID: ${escapeHtml(post.publishedId)}</span>
          ${linkHtml}
        </div>
      `;
    }

    if (post.status === 'fb_scheduled') {
      const schedLabel = post.scheduledTime ? new Date(post.scheduledTime).toLocaleString('km-KH', { dateStyle: 'short', timeStyle: 'short' }) : '';
      return `
        <div class="fb-post-result-bar is-scheduled">
          <span>⏰ បានកំណត់ម៉ោងលើ Facebook (${escapeHtml(schedLabel)}) • ID: ${escapeHtml(post.publishedId)}</span>
          ${linkHtml}
        </div>
      `;
    }

    if (post.status === 'published') {
      const hiddenWarn = post.fbIsPublished === false
        ? ' (⚠️ FB រាយការណ៍ is_published=false — សូមពិនិត្យ Meta Business Suite)'
        : '';
      return `
        <div class="fb-post-result-bar is-success">
          <span>✅ ផុស Public លើ Facebook ជោគជ័យ${hiddenWarn} • ID: ${escapeHtml(post.publishedId)}</span>
          ${linkHtml}
        </div>
      `;
    }

    return '';
  };

  // Render Posts Cards List in Center Workspace
  const renderPosts = () => {
    DOM.postsContainer.innerHTML = '';

    // Filter Logic by Status
    let filteredPosts = [...state.posts];
    if (state.activeFilter === 'draft') {
      filteredPosts = filteredPosts.filter(p => p.status === 'draft' || p.status === 'fb_draft');
    } else if (state.activeFilter === 'scheduled') {
      filteredPosts = filteredPosts.filter(p => p.status === 'scheduled' || p.status === 'fb_scheduled' || p.status === 'cloud_queued');
    } else if (state.activeFilter !== 'all') {
      filteredPosts = filteredPosts.filter(p => p.status === state.activeFilter);
    }

    // Filter Logic by Search Keyword
    if (DOM.postSearchInput && DOM.postSearchInput.value.trim()) {
      const q = DOM.postSearchInput.value.toLowerCase().trim();
      filteredPosts = filteredPosts.filter(p => (p.caption || '').toLowerCase().includes(q));
    }

    // Sorting Logic
    if (DOM.postSortSelect) {
      const sortVal = DOM.postSortSelect.value;
      if (sortVal === 'time_asc') {
        filteredPosts.sort((a, b) => new Date(a.scheduledTime || 0) - new Date(b.scheduledTime || 0));
      } else if (sortVal === 'time_desc') {
        filteredPosts.sort((a, b) => new Date(b.scheduledTime || 0) - new Date(a.scheduledTime || 0));
      } else if (sortVal === 'status') {
        filteredPosts.sort((a, b) => a.status.localeCompare(b.status));
      }
    }

    // Interactive Studio Welcome / Hero Dropzone when 0 posts
    if (state.posts.length === 0) {
      const activePagesCount = state.destinations.filter(d => d.type === 'page' && d.selected).length;
      DOM.postsContainer.innerHTML = `
        <div class="empty-posts-state">
          <div class="hero-empty-card" id="heroDropzoneCard">
            <div class="hero-empty-orb">
              <i data-lucide="upload-cloud"></i>
            </div>
            <h3>ទម្លាក់រូបភាពច្រើនចូលទីនេះ ដើម្បីចាប់ផ្តើម</h3>
            <p>បង្កើត Bulk Posts រហ័ស ហើយជ្រើសរើសផុសជា <strong>Public</strong>, <strong>FB Draft</strong> ឬ <strong>FB Native Schedule</strong> ចូលគ្រប់ Facebook Pages ដែលបានធីក។</p>
            <div class="hero-empty-actions">
              <button class="btn btn-primary btn-glow" id="heroBtnUpload">
                <i data-lucide="image-plus"></i> ជ្រើសរូបភាពពីកុំព្យូទ័រ
              </button>
              <button class="btn btn-secondary" id="heroBtnCreateText">
                <i data-lucide="file-text"></i> បង្កើត Text Post
              </button>
            </div>
            <div class="hero-empty-pills">
              <span class="hero-feature-pill">🚩 បានជ្រើស ${activePagesCount} Page(s)</span>
              <span class="hero-feature-pill">🌐 Public Feed</span>
              <span class="hero-feature-pill">📝 Meta Drafts</span>
              <span class="hero-feature-pill">⏰ Native Schedule</span>
            </div>
          </div>
        </div>
      `;

      const heroCard = document.getElementById('heroDropzoneCard');
      if (heroCard) {
        heroCard.addEventListener('dragover', (e) => { e.preventDefault(); heroCard.classList.add('drag-over'); });
        heroCard.addEventListener('dragleave', () => heroCard.classList.remove('drag-over'));
        heroCard.addEventListener('drop', (e) => {
          e.preventDefault();
          heroCard.classList.remove('drag-over');
          handleBulkUploadFiles(e.dataTransfer.files);
        });
      }
      const heroBtnUpload = document.getElementById('heroBtnUpload');
      if (heroBtnUpload) heroBtnUpload.addEventListener('click', () => DOM.bulkFileInput.click());
      const heroBtnCreateText = document.getElementById('heroBtnCreateText');
      if (heroBtnCreateText) heroBtnCreateText.addEventListener('click', createBlankTextPost);

      refreshIcons();
      updateStats();
      syncCaptionColMapUI();
      return;
    }

    if (filteredPosts.length === 0 && state.posts.length > 0) {
      DOM.postsContainer.innerHTML = `
        <div class="empty-posts-state">
          <i data-lucide="filter-x" style="width:64px;height:64px;"></i>
          <h3>មិនមាន Post ក្នុង Filter នេះឡើយ</h3>
        </div>
      `;
      refreshIcons();
      return;
    }

    const batchDonorCtx = collectPosterHeadersAndSamples(state.posts);

    filteredPosts.forEach((post, index) => {
      const globalIndex = state.posts.findIndex(p => p.id === post.id) + 1;
      const card = document.createElement('div');
      card.className = `post-card ${post.selected ? 'selected' : ''}`;
      card.dataset.id = post.id;

      // Primary & Extra Images Thumbnails
      const mainImg = post.images[0] || '';
      const extraImgs = post.images.slice(1);
      const donorInfo = post.posterMeta ? extractDonorFromPost(post, batchDonorCtx) : null;
      const isMergedAlbum = Array.isArray(post.mergedAlbumItems) && post.mergedAlbumItems.length > 1;
      const donorChipHtml = (donorInfo && donorInfo.name)
        ? (donorInfo.donorCount > 1
            ? `<span class="post-donor-chip" title="${escapeHtml(donorInfo.lines.join(' | '))}">👥 ${donorInfo.donorCount} សប្បុរសជន (${escapeHtml(donorInfo.firstName)} +${donorInfo.donorCount - 1})</span>`
            : `<span class="post-donor-chip" title="${escapeHtml(donorInfo.lines.join(' | '))}">👤 ${escapeHtml(donorInfo.name)}${donorInfo.amount ? ` • ${escapeHtml(donorInfo.amount)}` : ''}</span>`)
        : (isMergedAlbum ? `<span class="post-donor-chip">📦 Album ${post.mergedAlbumItems.length} រូប</span>` : '');
      const shortDates = formatShortPostDates(getEffectiveDateForPost(post));
      const khNum = (n) => (window.KhmerLunar && typeof window.KhmerLunar.toKhmerNum === 'function') ? window.KhmerLunar.toKhmerNum(n) : String(n);
      const syncExtraLabel = extraImgs.length === 1
        ? 'ដាក់រូបទី២ ទៅ Posts ផ្សេង'
        : `ដាក់រូបទី២-${khNum(extraImgs.length + 1)} ទៅ Posts ផ្សេង`;
      const syncExtraBtnHtml = (extraImgs.length > 0 && !isMergedAlbum)
        ? `<button type="button" class="btn-sync-extra-media" data-post-id="${post.id}" title="ចម្លងរូបបន្ថែម (${extraImgs.length} សន្លឹក) ពី Post នេះទៅដាក់លើ Posts ផ្សេងទៀត (ឬ Posts ដែលបានធីកជ្រើស) ដោយ 1 Click"><i data-lucide="copy-plus"></i><span>${syncExtraLabel}</span></button>`
        : '';
      const captionRows = Math.min(9, Math.max(4, String(post.caption || '').split('\n').length + 1));

      card.innerHTML = `
        <!-- Left: Media Section -->
        <div class="post-media-section">
          <div class="main-media-preview" data-id="${post.id}" title="ចុចដើម្បីមើល Preview Post #${globalIndex}">
            ${mainImg
              ? `<img src="${mainImg}" alt="Primary Image" />`
              : `<div class="main-media-placeholder"><i data-lucide="file-text" style="width:28px;height:28px;"></i><span>Text Post (គ្មានរូបភាព)</span></div>`}
            <span class="media-count-badge">${post.images.length} រូបភាព</span>
          </div>

          <!-- Extra Thumbnails List & Add Button -->
          <div class="extra-media-list">
            ${extraImgs.map((imgUrl, extraIdx) => `
              <div class="thumb-item">
                <img src="${imgUrl}" alt="Extra photo" />
                <button class="thumb-remove" data-post-id="${post.id}" data-extra-idx="${extraIdx + 1}">&times;</button>
              </div>
            `).join('')}

            <button class="btn-add-extra-media" data-post-id="${post.id}" title="បន្ថែមរូបភាពចូលក្នុង Post នេះ">+<i data-lucide="image"></i></button>
          </div>
          ${syncExtraBtnHtml}
        </div>

        <!-- Right: Details Section -->
        <div class="post-details-section">
          <div class="post-card-header">
            <div class="post-number">
              <input type="checkbox" class="post-select-cb" data-id="${post.id}" ${post.selected ? 'checked' : ''} />
              <span class="post-title-label" data-id="${post.id}" title="ចុចដើម្បីមើល Preview">Post #${globalIndex}</span>
              <span class="post-date-combined-chip" data-id="${post.id}" title="${escapeHtml(shortDates.full)}">📅 ${escapeHtml(shortDates.combinedShort)}</span>
              ${donorChipHtml}
            </div>
            <span class="status-badge ${escapeHtml(post.status)}">● ${getPostStatusLabel(post.status)}</span>
          </div>

          <!-- Caption Text Area -->
          <textarea class="form-control post-caption-input" data-id="${post.id}" rows="${captionRows}" placeholder="បញ្ចូល Caption សម្រាប់ Post នេះ...">${escapeHtml(post.caption || '')}</textarea>

          <!-- Verified Facebook API Result / Error Bar -->
          ${renderPostResultBar(post)}

          <!-- Footer Actions & Time Selector -->
          <div class="post-card-footer">
            <div class="post-schedule-info">
              <i data-lucide="clock" style="width: 16px; height: 16px; color: var(--text-muted);"></i>
              <input type="datetime-local" class="form-control schedule-input post-time-input" data-id="${post.id}" value="${post.scheduledTime || ''}" />
            </div>

            <div class="post-card-actions">
              <button class="btn btn-sm btn-secondary btn-preview-post" data-id="${post.id}" title="មើល Preview លើ Facebook Feed">
                <i data-lucide="eye"></i>
              </button>
              <button class="btn btn-sm btn-secondary btn-duplicate-post" data-id="${post.id}" title="ចម្លង Post នេះ">
                <i data-lucide="copy"></i>
              </button>
              <button class="btn btn-sm btn-danger btn-delete-post" data-id="${post.id}" title="លុប Post នេះ">
                <i data-lucide="trash-2"></i>
              </button>
              <div class="fb-action-mode-group">
                <button class="btn btn-sm btn-draft-single" data-id="${post.id}" title="ផ្ញើចូល Facebook Draft (Meta Business Suite)">
                  <i data-lucide="file-edit"></i> Draft
                </button>
                <button class="btn btn-sm btn-schedule-single" data-id="${post.id}" title="កំណត់ម៉ោងលើ Facebook ផ្ទាល់ (10នាទី - 30ថ្ងៃ)">
                  <i data-lucide="calendar-clock"></i> Schedule
                </button>
                <button class="btn btn-sm btn-primary btn-publish-single" data-id="${post.id}" title="ផុសជា Public លើ Facebook ភ្លាមៗ">
                  <i data-lucide="send"></i> Public
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      DOM.postsContainer.appendChild(card);
    });

    attachPostCardEvents();
    updateStats();
    refreshIcons();
  };

  // Attach Post Cards Interaction Event Listeners
  const attachPostCardEvents = () => {
    // Select Checkbox
    document.querySelectorAll('.post-select-cb').forEach(cb => {
      cb.addEventListener('change', (e) => {
        const id = e.currentTarget.dataset.id;
        const post = state.posts.find(p => p.id === id);
        if (post) post.selected = e.currentTarget.checked;
        updateStats();
        renderPosts();
      });
    });

    // Click Card Media or Title -> Instant Live Facebook Preview
    document.querySelectorAll('.main-media-preview, .post-title-label').forEach(el => {
      el.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        if (id) {
          renderFBPreview(id);
          switchPreviewTab('preview');
        }
      });
    });

    // Caption Input Change (debounced persist via mutateState)
    let postCaptionSaveTimer = null;
    document.querySelectorAll('.post-caption-input').forEach(ta => {
      ta.addEventListener('input', (e) => {
        const id = e.currentTarget.dataset.id;
        const val = e.currentTarget.value;
        const post = state.posts.find(p => p.id === id);
        if (post) {
          post.caption = val;
          post.captionManuallyEdited = true;
          if (state.activePreviewPostId === post.id) renderFBPreview(post.id);
          clearTimeout(postCaptionSaveTimer);
          postCaptionSaveTimer = setTimeout(() => {
            mutateState(null, { save: true });
          }, 300);
        }
      });
    });

    // Time Input Change
    document.querySelectorAll('.post-time-input').forEach(ti => {
      ti.addEventListener('change', (e) => {
        const id = e.currentTarget.dataset.id;
        const val = e.currentTarget.value;
        const post = state.posts.find(p => p.id === id);
        if (post) {
          const prevCaption = post.caption;
          mutateState(() => {
            post.scheduledTime = val;
            post.status = 'scheduled';
            syncPostAutoDateOnScheduleChange(post);
          }, { updateStats: true, renderPreview: state.activePreviewPostId === post.id, previewPostId: post.id });
          if (post.caption !== prevCaption) {
            const ta = document.querySelector(`.post-caption-input[data-id="${post.id}"]`);
            if (ta) ta.value = post.caption;
          }
          // Live update unified date chip on this card header
          const updatedShort = formatShortPostDates(getEffectiveDateForPost(post));
          const combinedChip = document.querySelector(`.post-date-combined-chip[data-id="${post.id}"]`);
          if (combinedChip) {
            combinedChip.textContent = `📅 ${updatedShort.combinedShort}`;
            combinedChip.title = updatedShort.full;
          }
          refreshKhmerDatePreview();
        }
      });
    });

    // Add Extra Media Button
    document.querySelectorAll('.btn-add-extra-media').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.postId;
        state.targetPostForExtraMedia = id;
        DOM.extraFileInput.click();
      });
    });

    // 1-Click Copy Extra Media (Photo #2, #3...) to Other Posts
    document.querySelectorAll('.btn-sync-extra-media').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.postId;
        copyPostExtraMediaToOtherPosts(id);
      });
    });

    // Remove Thumbnail Button
    document.querySelectorAll('.thumb-remove').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.postId;
        const idx = parseInt(e.currentTarget.dataset.extraIdx);
        const post = state.posts.find(p => p.id === id);
        if (post && post.images[idx]) {
          mutateState(() => post.images.splice(idx, 1), { renderPosts: true, renderPreview: true, previewPostId: post.id });
          showToast('បានដករូបភាពបន្ថែម ១ ចេញពី Post', 'info');
        }
      });
    });

    // Preview Button
    document.querySelectorAll('.btn-preview-post').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        const idx = state.posts.findIndex(p => p.id === id) + 1;
        renderFBPreview(id);
        switchPreviewTab('preview');
        showToast(`កំពុងបង្ហាញ Preview សម្រាប់ Post #${idx}`, 'info', 2000);
      });
    });

    // Duplicate Button
    document.querySelectorAll('.btn-duplicate-post').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        const post = state.posts.find(p => p.id === id);
        if (post) {
          const newPost = JSON.parse(JSON.stringify(post));
          newPost.id = 'post_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
          newPost.status = 'draft';
          newPost.publishedId = null;
          newPost.fbPermalink = null;
          newPost.fbPostMode = null;
          newPost.fbIsPublished = null;
          newPost.pageResults = [];
          newPost.isSimulated = false;
          newPost.lastError = null;
          mutateState(s => s.posts.push(newPost), { renderPosts: true, renderPreview: true, previewPostId: newPost.id });
          logMessage(`បានចម្លង Post #${state.posts.length} ដោយជោគជ័យ!`, 'info');
          showToast(`បានចម្លងបង្កើត Post #${state.posts.length} ថ្មី!`, 'success');
        }
      });
    });

    // Delete Button (also cleans up Cloud Queue if post was synced to Vercel Cloud!)
    document.querySelectorAll('.btn-delete-post').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        const target = state.posts.find(p => p.id === id);
        const wasCloud = target && (target.status === 'cloud_queued' || target.cloudSyncedAt);
        mutateState(s => {
          s.posts = s.posts.filter(p => p.id !== id);
        }, { renderPosts: true, renderPreview: true });
        if (wasCloud) deleteCloudPostIdsSilently([id]);
        logMessage(`បានលុប Post ដោយជោគជ័យ`, 'info');
        showToast('បានលុប Post រួចរាល់', 'info');
      });
    });

    // Send Single Post as Facebook Draft
    document.querySelectorAll('.btn-draft-single').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const triggerBtn = e.currentTarget;
        const id = triggerBtn.dataset.id;
        const post = state.posts.find(p => p.id === id);
        if (post) withButtonLoading(triggerBtn, 'កំពុងផ្ញើ...', () => executePublishPost(post, 'fb_draft'));
      });
    });

    // Send Single Post as Facebook Native Scheduled Post
    document.querySelectorAll('.btn-schedule-single').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const triggerBtn = e.currentTarget;
        const id = triggerBtn.dataset.id;
        const post = state.posts.find(p => p.id === id);
        if (post) withButtonLoading(triggerBtn, 'កំពុងផ្ញើ...', () => executePublishPost(post, 'fb_scheduled'));
      });
    });

    // Publish Single Post Public Immediately
    document.querySelectorAll('.btn-publish-single').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const triggerBtn = e.currentTarget;
        const id = triggerBtn.dataset.id;
        const post = state.posts.find(p => p.id === id);
        if (post) withButtonLoading(triggerBtn, 'កំពុងផុស...', () => executePublishPost(post, 'public'));
      });
    });
  };

  // Handle Bulk Uploading Files
  const handleBulkUploadFiles = (files) => {
    if (!files || files.length === 0) return;

    // Only count image files
    const imageFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      showToast('សូមជ្រើសរើសឯកសាររូបភាព (JPG / PNG / WebP)!', 'warning');
      return;
    }

    let loadedCount = 0;
    const totalImages = imageFiles.length;
    const newlyCreatedPosts = new Array(totalImages);
    if (totalImages > 1) {
      setStudioProgress(0, `📤 កំពុង Upload រូបភាព ${totalImages} សន្លឹក...`, `0 / ${totalImages}`);
    }

    imageFiles.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const imgUrl = e.target.result;
        const extracted = extractNameFromFilename(file.name);
        const meta = extracted ? { fields: {}, headers: [], nameHeader: '', sourceFileName: file.name } : null;
        newlyCreatedPosts[idx] = createPostObject(imgUrl, [], '', null, meta);
        loadedCount++;
        if (totalImages > 1) {
          const pct = Math.round((loadedCount / totalImages) * 100);
          setStudioProgress(pct, `📤 កំពុង Upload រូបភាព (${loadedCount}/${totalImages})...`, `${pct}%`);
        }

        if (loadedCount === totalImages) {
          const ordered = newlyCreatedPosts.filter(Boolean);
          const autoSplit = !!(DOM.autoSplitCheckbox && DOM.autoSplitCheckbox.checked);
          mutateState(s => {
            ordered.forEach(p => s.posts.push(p));
          }, { save: false });
          if (autoSplit) {
            await calculateAutoSchedules();
          }
          if (state.settings.captionAutoApply !== false) {
            applyTemplateToTargetPosts(ordered);
          }
          mutateState(null, { renderPosts: true, renderPreview: true, previewPostId: ordered[ordered.length - 1].id });
          syncCaptionTemplateUI();
          if (totalImages > 1) {
            setStudioProgress(100, `✅ បានបញ្ចូលរូបភាព ${totalImages} សន្លឹក រួចរាល់!`, '100%');
            hideStudioProgress(1800);
          }
          logMessage(`✅ បានបញ្ចូលរូបភាព Bulk ចំនួន ${totalImages} ➜ Posts ${totalImages} ត្រូវបានបង្កើតដោយជោគជ័យ!`, 'success');
          showToast(`បានបន្ថែមរូបភាព ${totalImages} ➜ បង្កើត ${totalImages} Posts!`, 'success');
          DOM.bulkFileInput.value = '';
        }
      };
      reader.readAsDataURL(file);
    });
  };

  // Compress & normalize extra media file (Facebook max 2048px JPEG 0.9, safe fallback to FileReader)
  const MAX_IMAGES_PER_POST = 20;

  const readFileAsDataUrl = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => resolve(ev.target.result);
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsDataURL(file);
  });

  const compressImageFileToDataUrl = async (file) => {
    try {
      return await posterBlobToJpegDataUrl(file);
    } catch (_) {
      return await readFileAsDataUrl(file);
    }
  };

  const getBulkExtraMediaTargets = (excludePostId = null) => {
    const anyOtherSelected = state.posts.some(p => p.selected && p.id !== excludePostId);
    if (anyOtherSelected) {
      return {
        mode: 'selected',
        targets: state.posts.filter(p => p.selected && p.id !== excludePostId && p.status !== 'published')
      };
    }
    return {
      mode: 'all',
      targets: state.posts.filter(p => p.id !== excludePostId && p.status !== 'published')
    };
  };

  const appendExtraImagesToPosts = (targetPosts, extraImages) => {
    let updatedPostsCount = 0;
    let totalAddedImages = 0;
    let cappedPostsCount = 0;

    mutateState(() => {
      targetPosts.forEach(post => {
        if (!post || !Array.isArray(post.images)) return;
        let addedHere = 0;
        let hitCap = false;
        extraImages.forEach(imgUrl => {
          if (!imgUrl) return;
          if (post.images.includes(imgUrl)) return; // deduplicate
          if (post.images.length >= MAX_IMAGES_PER_POST) {
            hitCap = true;
            return;
          }
          post.images.push(imgUrl);
          addedHere++;
          totalAddedImages++;
        });
        if (addedHere > 0) updatedPostsCount++;
        if (hitCap) cappedPostsCount++;
      });
    }, { renderPosts: true, renderPreview: true });

    return { updatedPostsCount, totalAddedImages, cappedPostsCount };
  };

  const copyPostExtraMediaToOtherPosts = (sourcePostId) => {
    const sourcePost = state.posts.find(p => p.id === sourcePostId);
    const extraImages = (sourcePost && Array.isArray(sourcePost.images)) ? sourcePost.images.slice(1) : [];
    if (extraImages.length === 0) {
      showToast('Post នេះមិនទាន់មានរូបទី ២, ៣ ទេ!', 'warning');
      return;
    }

    const { mode, targets } = getBulkExtraMediaTargets(sourcePostId);
    if (targets.length === 0) {
      showToast(
        mode === 'selected'
          ? 'Posts ដែលបានជ្រើសត្រូវបាន Publish រួចហើយ (មិនអាចបន្ថែមរូបទៀតទេ)!'
          : 'មិនមាន Post ផ្សេងទៀតសម្រាប់ដាក់រូបបន្ថែមទេ!',
        'warning'
      );
      return;
    }

    const { updatedPostsCount, cappedPostsCount } = appendExtraImagesToPosts(targets, extraImages);
    if (updatedPostsCount === 0) {
      showToast('Posts គោលដៅទាំងអស់មានរូបបន្ថែមទាំងនេះរួចហើយ (មិនបន្ថែមស្ទួន)!', 'info', 3000);
      return;
    }

    const scopeLabel = mode === 'selected' ? 'ដែលបានជ្រើស' : 'ផ្សេងទៀត';
    const capNote = cappedPostsCount > 0 ? ` (${cappedPostsCount} Post ពេញ ${MAX_IMAGES_PER_POST} រូប)` : '';
    const msg = `✅ បានដាក់រូបបន្ថែម ${extraImages.length} សន្លឹក ទៅលើ ${updatedPostsCount} Posts ${scopeLabel}ដោយ 1 Click${capNote}!`;
    logMessage(msg, 'success');
    showToast(msg, 'success', 3800);
  };

  // Handle Adding Extra Media to a Single Post (compressed + ordered + persisted via mutateState)
  DOM.extraFileInput.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []).filter(f => f.type.startsWith('image/'));
    const postId = state.targetPostForExtraMedia;
    const post = state.posts.find(p => p.id === postId);
    DOM.extraFileInput.value = '';

    if (!post || files.length === 0) return;

    const encodedList = [];
    for (const file of files) {
      try {
        encodedList.push(await compressImageFileToDataUrl(file));
      } catch (err) {
        console.warn('[ExtraMedia] failed to read file:', file.name, err);
      }
    }
    if (encodedList.length === 0) {
      showToast('មិនអាចអានឯកសាររូបភាពបានទេ!', 'error');
      return;
    }

    let addedCount = 0;
    mutateState(() => {
      encodedList.forEach(imgUrl => {
        if (!post.images.includes(imgUrl) && post.images.length < MAX_IMAGES_PER_POST) {
          post.images.push(imgUrl);
          addedCount++;
        }
      });
    }, { renderPosts: true, renderPreview: true, previewPostId: post.id });

    if (addedCount > 0) {
      logMessage(`បានបន្ថែមរូបភាព ${addedCount} សន្លឹកចូលក្នុង Post (សរុប ${post.images.length} រូប)`, 'success');
      showToast(`✅ បានបន្ថែមរូបទី ${post.images.length} ចូល Post នេះ! (អាចចុច "ដាក់រូបទី២ ទៅ Posts ផ្សេង" បាន)`, 'success', 3500);
    } else {
      showToast('រូបភាពនេះមាននៅក្នុង Post រួចហើយ!', 'info');
    }
  });

  // Toolbar 1-Click Bulk Extra Media (+ រូបទី២,៣ -> attach selected images to All or Selected Posts)
  if (DOM.btnAddExtraMediaBulk && DOM.bulkExtraFileInput) {
    DOM.btnAddExtraMediaBulk.addEventListener('click', () => {
      if (state.posts.length === 0) {
        showToast('មិនទាន់មាន Post ទេ! សូម Upload រូបភាព ឬបង្កើត Post ជាមុនសិន។', 'warning');
        return;
      }
      const { mode, targets } = getBulkExtraMediaTargets(null);
      if (targets.length === 0) {
        showToast(
          mode === 'selected'
            ? 'Posts ដែលបានជ្រើសត្រូវបាន Publish រួចហើយ!'
            : 'Posts ទាំងអស់ត្រូវបាន Publish រួចហើយ (មិនអាចបន្ថែមរូបទៀតទេ)!',
          'warning'
        );
        return;
      }
      DOM.bulkExtraFileInput.click();
    });

    DOM.bulkExtraFileInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []).filter(f => f.type.startsWith('image/'));
      DOM.bulkExtraFileInput.value = '';
      if (files.length === 0) {
        showToast('សូមជ្រើសរើសឯកសាររូបភាព (JPG / PNG / WebP)!', 'warning');
        return;
      }

      const { mode, targets } = getBulkExtraMediaTargets(null);
      if (targets.length === 0) {
        showToast('មិនមាន Post សម្រាប់បន្ថែមរូបទេ!', 'warning');
        return;
      }

      const encodedList = [];
      for (const file of files) {
        try {
          encodedList.push(await compressImageFileToDataUrl(file));
        } catch (err) {
          console.warn('[BulkExtraMedia] failed to read file:', file.name, err);
        }
      }
      if (encodedList.length === 0) {
        showToast('មិនអាចអានឯកសាររូបភាពបានទេ!', 'error');
        return;
      }

      const { updatedPostsCount, cappedPostsCount } = appendExtraImagesToPosts(targets, encodedList);
      if (updatedPostsCount === 0) {
        showToast('Posts គោលដៅទាំងអស់មានរូបទាំងនេះរួចហើយ (មិនបន្ថែមស្ទួន)!', 'info', 3000);
        return;
      }

      const scopeLabel = mode === 'selected' ? 'ដែលបានជ្រើស' : 'ទាំងអស់';
      const capNote = cappedPostsCount > 0 ? ` (${cappedPostsCount} Post ពេញ ${MAX_IMAGES_PER_POST} រូប)` : '';
      const msg = `✅ បានបន្ថែមរូបទី២+ ចំនួន ${encodedList.length} សន្លឹក ទៅលើ ${updatedPostsCount} Posts ${scopeLabel}${capNote}!`;
      logMessage(msg, 'success');
      showToast(msg, 'success', 4000);
    });
  }

  // Helper to convert base64 Data URI to binary Blob for Facebook Photo API
  const dataURItoBlob = (dataURI) => {
    try {
      const byteString = atob(dataURI.split(',')[1]);
      const mimeString = dataURI.split(',')[0].split(':')[1].split(';')[0];
      const ab = new ArrayBuffer(byteString.length);
      const ia = new Uint8Array(ab);
      for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i);
      }
      return new Blob([ab], { type: mimeString });
    } catch (e) {
      return null;
    }
  };

  // Helper: map MIME type to image filename extension
  const getExtensionFromMime = (mime) => {
    if (mime === 'image/png') return 'png';
    if (mime === 'image/webp') return 'webp';
    if (mime === 'image/gif') return 'gif';
    return 'jpg';
  };

  // Helper: translate Facebook Graph API errors to clear Khmer explanations
  const formatFbApiError = (errorObj) => {
    const code = errorObj && errorObj.code ? errorObj.code : '';
    const subcode = errorObj && errorObj.error_subcode ? `/${errorObj.error_subcode}` : '';
    const rawMsg = (errorObj && errorObj.message) ? errorObj.message : 'Unknown Facebook API Error';
    const lower = rawMsg.toLowerCase();

    if (code === 190 || lower.includes('expired') || lower.includes('invalid oauth')) {
      return `Token ផុតកំណត់ ឬមិនត្រឹមត្រូវ (Code 190) — សូមយក Page Access Token ថ្មី! (${rawMsg})`;
    }
    if (code === 200 || lower.includes('publish_actions') || lower.includes('pages_manage_posts') || lower.includes('as the page itself')) {
      return `Token នេះជា User Token ឬខ្វះសិទ្ធិ pages_manage_posts (Code 200) — ត្រូវប្រើ Page Access Token របស់ Admin Page! (${rawMsg})`;
    }
    if (code === 100 && (lower.includes('scheduled_publish_time') || lower.includes('scheduled'))) {
      return `ម៉ោង Schedule មិនត្រឹមត្រូវ (Code 100) — Facebook តម្រូវឱ្យម៉ោងនៅអនាគតចន្លោះ ១០ នាទី ដល់ ៣០ ថ្ងៃ! (${rawMsg})`;
    }
    if (code === 10 || lower.includes('application does not have permission')) {
      return `Meta App មិនទាន់មានសិទ្ធិផុស (Code 10) — សូមពិនិត្យសិទ្ធិ pages_manage_posts & pages_read_engagement លើ Meta Developer! (${rawMsg})`;
    }
    if (code === 368) {
      return `Facebook បានផ្អាកការផុសជាបណ្តោះអាសន្នដោយសារផុសញឹកពេក (Code 368): ${rawMsg}`;
    }
    return `[FB Error ${code}${subcode}] ${rawMsg}`;
  };

  // Upload one photo to /{pageId}/photos as unpublished (& temporary with fallback), returning its photo ID (media_fbid)
  const uploadPhotoUnpublished = async (imgSrc, pageId, token, includeTemporary = true) => {
    const endpoint = `${FB_GRAPH_BASE}/${encodeURIComponent(pageId)}/photos`;
    const isDataUrl = imgSrc.startsWith('data:');
    let data;

    if (isDataUrl) {
      const blob = dataURItoBlob(imgSrc);
      if (!blob) {
        throw new Error('រូបភាពមានបញ្ហា មិនអាចប្រែក្លាយជា Format រូបភាពបានទេ!');
      }
      const ext = getExtensionFromMime(blob.type);
      const fd = new FormData();
      fd.append('source', blob, `photo.${ext}`);
      fd.append('published', 'false');
      if (includeTemporary) fd.append('temporary', 'true');
      fd.append('access_token', token);
      const res = await fetch(endpoint, { method: 'POST', body: fd });
      data = await res.json();
    } else {
      const params = new URLSearchParams();
      params.append('url', imgSrc);
      params.append('published', 'false');
      if (includeTemporary) params.append('temporary', 'true');
      params.append('access_token', token);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString()
      });
      data = await res.json();
    }

    // Fallback: if Graph API rejects `temporary=true` on a specific page/version, retry cleanly without it
    if (includeTemporary && data && data.error && /temporary/i.test(data.error.message || '')) {
      return uploadPhotoUnpublished(imgSrc, pageId, token, false);
    }
    return data;
  };

  // Verify the newly created post on Facebook Graph API and fetch its real permalink_url + is_published status
  const verifyFacebookPost = async (createdId, pageId, token, mode) => {
    const fallbackUrl = mode === 'fb_draft'
      ? `https://business.facebook.com/latest/posts/draft_posts?asset_id=${encodeURIComponent(pageId)}`
      : (mode === 'fb_scheduled'
        ? `https://business.facebook.com/latest/posts/scheduled_posts?asset_id=${encodeURIComponent(pageId)}`
        : `https://www.facebook.com/${encodeURIComponent(createdId)}`);

    try {
      const verifyUrl = `${FB_GRAPH_BASE}/${encodeURIComponent(createdId)}?fields=id,is_published,scheduled_publish_time,permalink_url,status_type&access_token=${encodeURIComponent(token)}`;
      const res = await fetch(verifyUrl);
      const data = await res.json();
      if (data && data.id && !data.error) {
        return {
          ok: true,
          is_published: typeof data.is_published === 'boolean' ? data.is_published : (mode === 'public'),
          permalink_url: (mode === 'public' && data.permalink_url) ? data.permalink_url : fallbackUrl,
          scheduled_publish_time: data.scheduled_publish_time || null
        };
      }
    } catch (err) {
      console.warn('Post verify check skipped:', err);
    }
    return {
      ok: false,
      is_published: mode === 'public',
      permalink_url: fallbackUrl,
      scheduled_publish_time: null
    };
  };

  // Resolve ALL selected target Facebook Pages (reads checkboxes in Section 3 + resolves each Page's real Access Token)
  const resolveSelectedPublishTargets = () => {
    const pagesDataList = Array.isArray(state.settings.pagesData) ? state.settings.pagesData : [];
    const savedPagesList = Array.isArray(state.savedPages) ? state.savedPages : [];

    const findTokenForPage = (pageId) => {
      const idStr = String(pageId || '').trim();
      const destObj = state.destinations.find(d => String(d.id) === idStr && d.access_token);
      if (destObj && destObj.access_token) return destObj.access_token.trim();
      const pdObj = pagesDataList.find(p => String(p.id) === idStr && p.access_token);
      if (pdObj && pdObj.access_token) return pdObj.access_token.trim();
      const spObj = savedPagesList.find(p => String(p.pageId) === idStr && p.token);
      if (spObj && spObj.token) return spObj.token.trim();
      if (String(state.settings.pageId || '').trim() === idStr && state.settings.token) {
        return state.settings.token.trim();
      }
      return '';
    };

    const allPageDestinations = state.destinations.filter(d => d.type === 'page');
    const selectedPageDestinations = allPageDestinations.filter(d => d.selected);

    // Real non-demo pages present in Section 3
    const realSelected = selectedPageDestinations
      .filter(d => /^\d+$/.test(String(d.id)))
      .map(d => ({
        pageId: String(d.id),
        pageName: d.name || `Page ${d.id}`,
        token: findTokenForPage(d.id)
      }));

    if (realSelected.length > 0) {
      return { targets: realSelected, hasAnyRealPagesInList: true };
    }

    const hasAnyRealPagesInList = allPageDestinations.some(d => /^\d+$/.test(String(d.id)));
    if (hasAnyRealPagesInList) {
      // User has real Pages in Section 3, but explicitly unchecked ALL of them!
      return { targets: [], hasAnyRealPagesInList: true };
    }

    // Fallback: single active Page from Settings modal (when user pasted 1 Page Token directly without list)
    const fallbackPageId = (state.settings.pageId || '').trim();
    const fallbackToken = (state.settings.token || '').trim();
    if (fallbackPageId && /^\d+$/.test(fallbackPageId) && fallbackToken) {
      const fallbackName = (state.settings.tokenDiagnostics && state.settings.tokenDiagnostics.pageName)
        ? state.settings.tokenDiagnostics.pageName
        : `Page ${fallbackPageId}`;
      return {
        targets: [{ pageId: fallbackPageId, pageName: fallbackName, token: fallbackToken }],
        hasAnyRealPagesInList: false
      };
    }

    return { targets: [], hasAnyRealPagesInList: false };
  };

  // Publish one post to ONE specific Facebook Page (uploads photos per-Page with that Page's own Access Token!)
  const publishPostToSinglePage = async ({ mode, modeLabel, pageId, pageName, token, trimmedCaption, images, scheduledUnix, postNumber }) => {
    logMessage(`[REAL API • ${modeLabel}] Post #${postNumber} ➜ "${pageName}" (ID: ${pageId})...`, 'info');
    try {
      // Step A: Upload all images sequentially to THIS target Page as unpublished temporary assets
      const attachedMedia = [];
      if (images.length > 0) {
        for (let i = 0; i < images.length; i++) {
          logMessage(`[MEDIA • ${pageName}] Upload រូបទី ${i + 1}/${images.length}...`, 'info');
          const resObj = await uploadPhotoUnpublished(images[i], pageId, token);
          if (!resObj || resObj.error || !resObj.id) {
            const errObj = resObj && resObj.error
              ? resObj.error
              : { message: `Upload រូបភាពទី ${i + 1} បរាជ័យ` };
            throw new Error(formatFbApiError(errObj));
          }
          attachedMedia.push({ media_fbid: resObj.id });
        }
      }

      // Step B: Create the Page Feed Post using canonical form-urlencoded format
      const buildFeedParams = (includeUnpublishedType = true) => {
        const params = new URLSearchParams();
        params.append('access_token', token);
        if (trimmedCaption) {
          params.append('message', trimmedCaption);
        }
        attachedMedia.forEach((mediaObj, idx) => {
          params.append(`attached_media[${idx}]`, JSON.stringify(mediaObj));
        });

        if (mode === 'public') {
          params.append('published', 'true');
        } else if (mode === 'fb_draft') {
          params.append('published', 'false');
          params.append('unpublished_content_type', 'DRAFT');
        } else if (mode === 'fb_scheduled') {
          params.append('published', 'false');
          params.append('scheduled_publish_time', String(scheduledUnix));
          if (includeUnpublishedType) {
            params.append('unpublished_content_type', 'SCHEDULED');
          }
        }
        return params;
      };

      const sendFeedRequest = async (includeUnpublishedType = true) => {
        const res = await fetch(`${FB_GRAPH_BASE}/${encodeURIComponent(pageId)}/feed`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: buildFeedParams(includeUnpublishedType).toString()
        });
        return res.json();
      };

      let feedData = await sendFeedRequest(true);
      if (mode === 'fb_scheduled' && feedData && feedData.error && /unpublished_content_type/i.test(feedData.error.message || '')) {
        feedData = await sendFeedRequest(false);
      }

      if (!feedData || feedData.error || !feedData.id) {
        throw new Error(formatFbApiError(feedData && feedData.error ? feedData.error : { message: 'Facebook API មិនបានបញ្ជូន Post ID មកវិញទេ' }));
      }

      // Step C: Verify created Post on Facebook to confirm actual published state & permalink_url
      const verified = await verifyFacebookPost(feedData.id, pageId, token, mode);
      logMessage(`[FB SUCCESS • ${modeLabel}] "${pageName}" ជោគជ័យ! ID: ${feedData.id} | ${verified.permalink_url}`, 'success');
      if (mode === 'public' && verified.is_published === false) {
        logMessage(`[VISIBILITY WARNING • ${pageName}] Facebook រាយការណ៍ is_published=false! សូមពិនិត្យ Meta Business Suite ឬ Live Mode។`, 'warning');
      }

      return {
        pageId,
        pageName,
        ok: true,
        id: feedData.id,
        permalink: verified.permalink_url,
        is_published: verified.is_published,
        mode,
        isSimulated: false,
        error: null
      };
    } catch (err) {
      const errMsg = err && err.message ? err.message : 'Network / API Error';
      logMessage(`[FB ERROR • ${pageName}] ${errMsg}`, 'error');
      return {
        pageId,
        pageName,
        ok: false,
        id: null,
        permalink: null,
        is_published: false,
        mode,
        isSimulated: false,
        error: errMsg
      };
    }
  };

  // Unified Multi-Page Publishing Engine: Supports Public ('public'), Facebook Draft ('fb_draft'), and Facebook Native Schedule ('fb_scheduled')
  const executePublishPost = async (post, mode = 'public') => {
    const postNumber = state.posts.indexOf(post) + 1;
    const modeLabel = mode === 'fb_draft'
      ? 'Facebook Draft'
      : (mode === 'fb_scheduled' ? 'Facebook Native Schedule' : 'Public Feed');

    // 1. Validate Post Content
    const trimmedCaption = (post.caption || '').trim();
    const images = Array.isArray(post.images) ? post.images.filter(Boolean) : [];
    if (!trimmedCaption && images.length === 0) {
      const msg = 'Post ទទេ! សូមបញ្ចូល Caption ឬ រូបភាពយ៉ាងតិច ១ មុននឹងផ្ញើទៅ Facebook។';
      mutateState(() => { post.lastError = msg; post.pageResults = []; }, { renderPosts: true });
      logMessage(`[VALIDATION] Post #${postNumber}: ${msg}`, 'error');
      showToast(`Post #${postNumber}: ${msg}`, 'warning');
      return false;
    }

    // 2. Validate Facebook Scheduled Time Window (10 minutes to 30 days in the future)
    let scheduledUnix = null;
    if (mode === 'fb_scheduled') {
      if (!post.scheduledTime) {
        const msg = 'សូមជ្រើសរើសថ្ងៃ និងម៉ោង Schedule លើ Post នេះជាមុនសិន!';
        mutateState(() => { post.lastError = msg; post.pageResults = []; }, { renderPosts: true });
        logMessage(`[SCHEDULE ERROR] Post #${postNumber}: ${msg}`, 'error');
        showToast(`Post #${postNumber}: ${msg}`, 'warning');
        return false;
      }
      const scheduledMs = new Date(post.scheduledTime).getTime();
      if (Number.isNaN(scheduledMs)) {
        const msg = 'ទម្រង់ថ្ងៃ/ម៉ោង Schedule មិនត្រឹមត្រូវ!';
        mutateState(() => { post.lastError = msg; post.pageResults = []; }, { renderPosts: true });
        logMessage(`[SCHEDULE ERROR] Post #${postNumber}: ${msg}`, 'error');
        showToast(`Post #${postNumber}: ${msg}`, 'warning');
        return false;
      }
      const diffSec = Math.floor((scheduledMs - Date.now()) / 1000);
      if (diffSec < 630) {
        const minsLeft = Math.max(0, Math.floor(diffSec / 60));
        const minValidDate = new Date(Date.now() + 15 * 60000);
        const minStr = minValidDate.toLocaleTimeString('km-KH', { hour: '2-digit', minute: '2-digit' });
        const msg = `ម៉ោង Schedule ត្រូវនៅអនាគតយ៉ាងតិច ១០ នាទីពីពេលឥឡូវ (បច្ចុប្បន្ននៅសល់តែ ${minsLeft} នាទី)! សូមកែម៉ោងយ៉ាងតិចចាប់ពី ${minStr} ឡើងទៅ។`;
        mutateState(() => { post.lastError = msg; post.pageResults = []; }, { renderPosts: true });
        logMessage(`[SCHEDULE ERROR] Post #${postNumber}: ${msg}`, 'error');
        showToast(`Post #${postNumber}: ម៉ោង Schedule ត្រូវយ៉ាងតិច ១០ នាទីពីពេលឥឡូវ (ចាប់ពី ${minStr})`, 'warning', 4500);
        return false;
      }
      if (diffSec > 30 * 24 * 3600) {
        const msg = 'ម៉ោង Schedule លើស ៣០ ថ្ងៃ! Facebook អនុញ្ញាតឱ្យកំណត់ម៉ោងក្នុងចន្លោះ ១០ នាទី ដល់ ៣០ ថ្ងៃប៉ុណ្ណោះ។';
        mutateState(() => { post.lastError = msg; post.pageResults = []; }, { renderPosts: true });
        logMessage(`[SCHEDULE ERROR] Post #${postNumber}: ${msg}`, 'error');
        showToast(`Post #${postNumber}: ${msg}`, 'warning', 4500);
        return false;
      }
      scheduledUnix = Math.floor(scheduledMs / 1000);
    }

    // 3. Real Mode Multi-Page Target Resolution & Strict Credential Guard
    const { targets, hasAnyRealPagesInList } = resolveSelectedPublishTargets();

    if (targets.length === 0) {
      if (hasAnyRealPagesInList) {
        const msg = 'សូមធីកជ្រើសរើស Facebook Page យ៉ាងតិច ១ នៅប្រអប់លេខ ១ ខាងឆ្វេង មុននឹងផុស!';
        mutateState(() => { post.lastError = msg; post.pageResults = []; }, { renderPosts: true });
        logMessage(`[SELECT PAGE] Post #${postNumber}: ${msg}`, 'error');
        showToast(msg, 'warning', 4200);
        return false;
      }
      const msg = 'មិនទាន់មាន Page Access Token ពិតទេ! សូមដោះសោរ Cloud PIN ឬបើក "Token API" រួចភ្ជាប់ Token ពិត។';
      mutateState(() => { post.lastError = msg; post.pageResults = []; }, { renderPosts: true });
      logMessage(`[AUTH REQUIRED] Post #${postNumber}: ${msg}`, 'error');
      showToast('មិនទាន់មាន Facebook Token! សូមដោះសោរ Cloud PIN ឬភ្ជាប់ក្នុងផ្ទាំង Token API', 'error', 4200);
      if (state.cloudUnlockConfigured) openCloudUnlockModal();
      else DOM.settingsModal.classList.add('active');
      return false;
    }

    const validTargets = targets.filter(t => t.token && !t.token.startsWith('EAAG_DEMO_') && /^\d+$/.test(t.pageId));
    if (validTargets.length === 0) {
      const msg = 'Page ដែលបានជ្រើសរើសមិនទាន់មាន Page Access Token ពិតទេ! សូមចុច "🔄 ទាញថ្មី" ឬភ្ជាប់ Token ថ្មីក្នុង "Token API"។';
      mutateState(() => { post.lastError = msg; post.pageResults = []; }, { renderPosts: true });
      logMessage(`[TOKEN REQUIRED] Post #${postNumber}: ${msg}`, 'error');
      showToast('Page មិនទាន់មាន Token ពិត! សូមចុច "🔄 ទាញថ្មី" ឬភ្ជាប់ Token ថ្មី', 'error', 4200);
      DOM.settingsModal.classList.add('active');
      return false;
    }

    // 5. Execute Real Multi-Page Publishing Sequentially across EVERY checked Page!
    mutateState(() => {
      post.status = 'publishing';
      post.lastError = null;
      post.pageResults = [];
    }, { renderPosts: true });
    logMessage(`[MULTI-PAGE • ${modeLabel}] កំពុងផ្ញើ Post #${postNumber} ទៅកាន់ ${validTargets.length} Facebook Page(s)...`, 'info');

    const results = [];
    for (let idx = 0; idx < validTargets.length; idx++) {
      const target = validTargets[idx];
      const pageRes = await publishPostToSinglePage({
        mode,
        modeLabel,
        pageId: target.pageId,
        pageName: target.pageName,
        token: target.token,
        trimmedCaption,
        images,
        scheduledUnix,
        postNumber
      });
      results.push(pageRes);

      // Live progressive update on card after each Page completes
      mutateState(() => {
        post.pageResults = [...results];
      }, { renderPosts: true });

      if (idx < validTargets.length - 1) {
        await new Promise(r => setTimeout(r, 250));
      }
    }

    const firstOk = results.find(r => r.ok);
    const okCount = results.filter(r => r.ok).length;
    const nextStatus = firstOk ? (mode === 'public' ? 'published' : mode) : 'failed';

    mutateState(() => {
      post.status = nextStatus;
      post.pageResults = results;
      post.publishedId = firstOk ? firstOk.id : null;
      post.fbPermalink = firstOk ? firstOk.permalink : null;
      post.fbPostMode = mode;
      post.fbIsPublished = firstOk ? firstOk.is_published : false;
      post.isSimulated = false;
      post.lastError = firstOk ? null : (results[0] && results[0].error ? results[0].error : 'ផុសបរាជ័យ');
    }, { renderPosts: true });

    logMessage(
      `[MULTI-PAGE DONE • ${modeLabel}] Post #${postNumber}: ជោគជ័យ ${okCount} / ${results.length} Pages`,
      okCount === results.length ? 'success' : (okCount > 0 ? 'warning' : 'error')
    );
    if (okCount === results.length) {
      showToast(`Post #${postNumber} (${modeLabel}): ជោគជ័យ ${okCount}/${results.length} Pages!`, 'success', 4000);
    } else if (okCount > 0) {
      showToast(`Post #${postNumber} (${modeLabel}): ជោគជ័យ ${okCount}/${results.length} Pages (មានខ្លះបរាជ័យ)`, 'warning', 4500);
    } else {
      showToast(`Post #${postNumber} បរាជ័យ: ${post.lastError || 'សូមពិនិត្យ Logs'}`, 'error', 4800);
    }
    return okCount > 0;
  };

  // Scheduler Loop Engine
  const startSchedulerLoop = () => {
    if (state.schedulerRunning) return;

    state.schedulerRunning = true;
    DOM.btnToggleEngine.innerHTML = `<i data-lucide="pause"></i> <span>Pause Engine</span>`;
    DOM.btnToggleEngine.className = 'btn btn-danger btn-sm';
    DOM.btnStartScheduler.innerHTML = `<i data-lucide="pause"></i> <span>បញ្ឈប់</span>`;
    DOM.btnStartScheduler.classList.remove('btn-primary', 'btn-glow');
    DOM.btnStartScheduler.classList.add('btn-danger');
    refreshIcons();
    switchPreviewTab('scheduler');
    logMessage(`[ENGINE] Auto Scheduler Engine ត្រូវបានបើកដំណើរការ!`, 'success');

    const scheduledCount = state.posts.filter(p => p.status === 'scheduled' && p.scheduledTime).length;
    showToast(
      scheduledCount > 0
        ? `បានបើក Auto Scheduler Engine (${scheduledCount} Local Scheduled Posts)!`
        : 'បានបើក Auto Scheduler Engine (បច្ចុប្បន្នគ្មាន Local Scheduled Post)',
      scheduledCount > 0 ? 'success' : 'info'
    );

    // Run immediately (no 5s dead delay) and tick every 1s for live countdown
    checkAndRunScheduledPosts();
    state.schedulerIntervalId = setInterval(() => {
      checkAndRunScheduledPosts();
    }, 1000);
  };

  const stopSchedulerLoop = () => {
    state.schedulerRunning = false;
    state.schedulerTickBusy = false;
    if (state.schedulerIntervalId) {
      clearInterval(state.schedulerIntervalId);
      state.schedulerIntervalId = null;
    }
    DOM.btnToggleEngine.innerHTML = `<i data-lucide="play"></i> <span>Start Engine</span>`;
    DOM.btnToggleEngine.className = 'btn btn-primary btn-sm';
    DOM.btnStartScheduler.innerHTML = `<i data-lucide="play"></i> <span>រត់ Schedule</span>`;
    DOM.btnStartScheduler.classList.remove('btn-danger');
    DOM.btnStartScheduler.classList.add('btn-primary', 'btn-glow');
    DOM.countdownTimer.textContent = '-- : -- : --';
    refreshIcons();
    logMessage(`[ENGINE] Auto Scheduler Engine ត្រូវបានបិទ`, 'info');
    showToast('បានបញ្ឈប់ Auto Scheduler Engine', 'info');
  };

  const checkAndRunScheduledPosts = async () => {
    const now = new Date();

    // Find next upcoming scheduled post
    const scheduledPosts = state.posts.filter(p => p.status === 'scheduled' && p.scheduledTime);
    if (scheduledPosts.length === 0) {
      DOM.countdownTimer.textContent = 'គ្មាន Post Scheduled';
      return;
    }

    // Sort by scheduled time ascending
    scheduledPosts.sort((a, b) => new Date(a.scheduledTime) - new Date(b.scheduledTime));
    const nextPost = scheduledPosts[0];
    const postTime = new Date(nextPost.scheduledTime);

    const diffMs = postTime - now;
    if (diffMs <= 0) {
      if (state.schedulerTickBusy) return;
      state.schedulerTickBusy = true;
      DOM.countdownTimer.textContent = 'កំពុងផុស...';
      try {
        const ok = await executePublishPost(nextPost);
        if (!ok && state.schedulerRunning) {
          // Stop loop on validation/auth error so it does not spam retry every second
          stopSchedulerLoop();
        }
      } finally {
        state.schedulerTickBusy = false;
      }
    } else {
      // Update live countdown display with hours, minutes, seconds
      const totalSecs = Math.floor(diffMs / 1000);
      const hrs = Math.floor(totalSecs / 3600);
      const mins = Math.floor((totalSecs % 3600) / 60);
      const secs = totalSecs % 60;
      if (hrs > 0) {
        DOM.countdownTimer.textContent = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      } else {
        DOM.countdownTimer.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      }
    }
  };

  // Switch Preview Sidebar Tabs
  const switchPreviewTab = (tabName) => {
    DOM.previewTabs.forEach(tab => {
      tab.classList.toggle('active', tab.dataset.tab === tabName);
    });

    DOM.tabContentPreview.style.display = tabName === 'preview' ? 'block' : 'none';
    DOM.tabContentScheduler.style.display = tabName === 'scheduler' ? 'block' : 'none';
    DOM.tabContentLogs.style.display = tabName === 'logs' ? 'block' : 'none';
  };

  // Export Campaign to JSON (Sanitized — NEVER exports FB tokens; uses Blob so >2MB files work!)
  const exportCampaign = () => {
    const sanitizedSettings = {
      appId: state.settings.appId || '',
      pageId: state.settings.pageId || ''
    };
    const sanitizedDestinations = state.destinations.map(d => ({
      id: d.id,
      name: d.name,
      type: d.type,
      selected: !!d.selected
    }));
    const payload = {
      exportedAt: new Date().toISOString(),
      version: '2.0',
      posts: state.posts,
      destinations: sanitizedDestinations,
      settings: sanitizedSettings
    };

    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const hasObjectUrl = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function';
    const downloadUrl = hasObjectUrl
      ? URL.createObjectURL(blob)
      : ('data:application/json;charset=utf-8,' + encodeURIComponent(jsonStr));

    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', downloadUrl);
    downloadAnchor.setAttribute('download', `fb_campaign_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    if (hasObjectUrl && typeof URL.revokeObjectURL === 'function') {
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    }

    logMessage(`បាន Export Campaign (${state.posts.length} Posts — គ្មាន Token សម្ងាត់) ទៅជា JSON File`, 'success');
    showToast(`បាន Export Campaign (${state.posts.length} Posts) ជា JSON ជោគជ័យ!`, 'success');
  };

  // Import Campaign from JSON (preserves connected real Page Access Tokens!)
  const importCampaign = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target.result);
        const existingTokensById = new Map(
          state.destinations
            .filter(d => d.access_token)
            .map(d => [String(d.id), d.access_token])
        );

        mutateState(s => {
          if (imported.posts && Array.isArray(imported.posts)) {
            s.posts = imported.posts;
          }
          if (imported.destinations && Array.isArray(imported.destinations)) {
            s.destinations = imported.destinations.map(d => {
              const preservedToken = d.access_token || existingTokensById.get(String(d.id)) || '';
              return preservedToken ? { ...d, access_token: preservedToken } : d;
            });
          }
          if (imported.settings) {
            // Preserve live tokens if the imported sanitized JSON omitted them
            s.settings = {
              ...s.settings,
              ...imported.settings,
              token: imported.settings.token || s.settings.token,
              userToken: imported.settings.userToken || s.settings.userToken,
              pagesData: imported.settings.pagesData || s.settings.pagesData
            };
          }
        }, { renderDestinations: true, renderPosts: true, renderPreview: true });

        if (state.posts.length > 0) renderFBPreview(state.posts[0].id);
        logMessage(`✅ បាន Import Campaign ពី JSON File ដោយជោគជ័យ! (${state.posts.length} Posts)`, 'success');
        showToast(`បាន Import Campaign (${state.posts.length} Posts) ដោយជោគជ័យ!`, 'success');
      } catch (err) {
        showToast(`Import JSON បរាជ័យ: ${err.message}`, 'error', 4500);
        logMessage(`Import Campaign Error: ${err.message}`, 'error');
      }
    };
    reader.readAsText(file);
  };

  // Reset & Clear Posts ONLY (Preserves connected Facebook Pages & Permanent Tokens!)
  const clearAllData = async () => {
    if (state.posts.length === 0) {
      showToast('មិនមាន Post សម្រាប់លុបទេ (Campaign ទទេស្រាប់ហើយ)', 'info');
      return;
    }
    const ok = await showStudioConfirm({
      title: '🧹 លុប Posts ទាំងអស់?',
      message: `តើបងពិតជាចង់លុប Posts ទាំងអស់ (${state.posts.length} Posts) ចេញពី Workspace ឬ?`,
      metaLines: ['✅ Facebook Pages និង Permanent Tokens ដែលបានភ្ជាប់នឹងត្រូវរក្សាទុកដដែល (មិនបាត់ទេ)'],
      confirmText: `លុបទាំង ${state.posts.length} Posts`,
      cancelText: 'បោះបង់',
      confirmVariant: 'danger'
    });
    if (ok) {
      const cloudIdsToDelete = state.posts.filter(p => p.status === 'cloud_queued' || p.cloudSyncedAt).map(p => p.id);
      mutateState(s => {
        s.posts = [];
        s.activePreviewPostId = null;
      }, { renderPosts: true, renderPreview: true });
      if (cloudIdsToDelete.length > 0) deleteCloudPostIdsSilently(cloudIdsToDelete);
      logMessage('🧹 បានលុប Posts ទាំងអស់ (រក្សាទុក Facebook Pages & Tokens ដដែល)', 'info');
      showToast('បានលុប Posts ទាំងអស់រួចរាល់ (Facebook Pages នៅរក្សាទុកដដែល)', 'info');
    }
  };

  // ✨ AI Khmer Caption Generator Engine
  const generateAiCaption = () => {
    const tone = DOM.aiToneSelect.value;
    const prodName = DOM.aiProductName.value.trim() || 'ផលិតផលពិសេស';
    const price = DOM.aiProductPrice.value.trim() || 'តម្លៃសមរម្យ';
    const contact = DOM.aiContactInfo.value.trim() || '012 345 678';

    let captionText = '';
    if (tone === 'promo') {
      captionText = `🔥 ឱកាសពិសេសបញ្ចុះតម្លៃរហូតដល់ ${price}! សម្រាប់ ${prodName}\n\n👉 គុណភាពខ្ពស់ ធានាម៉ូដទាន់សម័យ ទើបតែចូលស្តុកថ្មីៗ។\n🚚 ដឹកជញ្ជូនរហ័សទូទាំង ២៤ ខេត្តក្រុង!\n☎️ ទំនាក់ទំនងកម្ម៉ង់: ${contact}\n\n#promotion #khmershop #cambodia #discount #onlineby`;
    } else if (tone === 'new_arrival') {
      captionText = `✨ NEW ARRIVAL! ${prodName} ម៉ូដថ្មីទើបមកដល់ក្តៅៗ!\n\n💎 ឌីសាញស្អាត ប្រណីត ខ្ពស់ជាងគេ។\n💰 តម្លៃ: ${price}\n📩 ផ្ញើសារចូលប្រអប់សារ ឬ តេមកកាន់: ${contact}\n\n#newarrival #fashion #khmer #style #shop`;
    } else if (tone === 'urgency') {
      captionText = `⚡ ចំនួនមានកំណត់! ជិតអស់ពីស្តុកហើយ! ${prodName}\n\n🏷️ តម្លៃពិសេសត្រឹមតែ: ${price}\n🏃‍♂️ ប្រញាប់ឡើង កម្ម៉ង់ភ្លាមៗ មុនពេលអស់ស្តុក!\n📞 Hotline/Telegram: ${contact}\n\n#limitedstock #hotdeal #promotion #khmer #buyNow`;
    } else if (tone === 'review') {
      captionText = `⭐ ${prodName} - ជម្រើសដ៏ល្អបំផុតសម្រាប់អ្នក!\n\n✔️ គុណភាពធានា ១០០%\n✔️ តម្លៃសមរម្យបំផុត: ${price}\n💬 ផ្តល់ការប្រឹក្សាដោយឥតគិតថ្លៃ\n📲 ទំនាក់ទំនង: ${contact}\n\n#bestquality #review #khmerproduct #shoponline`;
    }

    DOM.aiGeneratedOutput.value = captionText;
    logMessage(`✨ AI បានបង្កើត Caption ប្រភេទ ${tone.toUpperCase()}`, 'success');
    showToast(`✨ AI បានបង្កើត Caption ថ្មីរួចរាល់!`, 'success', 2200);
  };

  // Event Listeners Setup
  const setupEventListeners = () => {
    // Dropzone Events
    DOM.bulkDropzone.addEventListener('click', () => DOM.bulkFileInput.click());
    DOM.bulkFileInput.addEventListener('change', (e) => handleBulkUploadFiles(e.target.files));

    DOM.bulkDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      DOM.bulkDropzone.classList.add('drag-over');
    });
    DOM.bulkDropzone.addEventListener('dragleave', () => DOM.bulkDropzone.classList.remove('drag-over'));
    DOM.bulkDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      DOM.bulkDropzone.classList.remove('drag-over');
      handleBulkUploadFiles(e.dataTransfer.files);
    });

    // Quick Create Text Post Button
    if (DOM.btnCreateTextPost) {
      DOM.btnCreateTextPost.addEventListener('click', createBlankTextPost);
    }

    // Profile Badge in Header -> quick-open FB Token Settings
    const headerProfileBadge = document.getElementById('fbProfileBadge');
    if (headerProfileBadge) {
      headerProfileBadge.addEventListener('click', () => DOM.settingsModal.classList.add('active'));
    }

    // Auto-Schedule Button (Smart Daily Quota + FB Gap-Fill OR Classic Interval)
    DOM.btnApplyAutoSchedule.addEventListener('click', () => calculateAutoSchedules());

    // Smart Schedule Mode Tabs (Smart Post/Day vs Classic Interval)
    const switchScheduleMode = (mode) => {
      mutateState(s => {
        s.settings.scheduleMode = mode === 'interval' ? 'interval' : 'smart';
      }, { save: true });
      syncSmartScheduleUI();
    };
    if (DOM.btnScheduleModeSmart) DOM.btnScheduleModeSmart.addEventListener('click', () => switchScheduleMode('smart'));
    if (DOM.btnScheduleModeInterval) DOM.btnScheduleModeInterval.addEventListener('click', () => switchScheduleMode('interval'));

    // Smart Schedule Controls (live anti-spam badge + deadline auto-calc + persistence)
    if (DOM.smartPostsPerDay) {
      DOM.smartPostsPerDay.addEventListener('input', () => {
        const v = Math.max(1, Math.min(20, parseInt(DOM.smartPostsPerDay.value, 10) || 1));
        mutateState(s => { s.settings.smartPostsPerDay = v; }, { save: true });
        updateSmartSpamBadge();
      });
    }
    if (DOM.smartStartDate) {
      DOM.smartStartDate.addEventListener('change', () => {
        mutateState(s => { s.settings.smartStartDate = DOM.smartStartDate.value; }, { save: true });
        if (DOM.smartDeadlineDate && DOM.smartDeadlineDate.value) applyDeadlineToPostsPerDay();
      });
    }
    if (DOM.smartWindowStart) {
      DOM.smartWindowStart.addEventListener('change', () => {
        mutateState(s => { s.settings.smartWindowStart = DOM.smartWindowStart.value; }, { save: true });
      });
    }
    if (DOM.smartWindowEnd) {
      DOM.smartWindowEnd.addEventListener('change', () => {
        mutateState(s => { s.settings.smartWindowEnd = DOM.smartWindowEnd.value; }, { save: true });
      });
    }
    if (DOM.smartDeadlineDate) {
      DOM.smartDeadlineDate.addEventListener('change', () => {
        mutateState(s => { s.settings.smartDeadlineDate = DOM.smartDeadlineDate.value; }, { save: true });
        applyDeadlineToPostsPerDay();
      });
    }
    if (DOM.smartGapFillFbCheckbox) {
      DOM.smartGapFillFbCheckbox.addEventListener('change', (e) => {
        mutateState(s => { s.settings.smartGapFillFb = e.currentTarget.checked; }, { save: true });
      });
    }

    // 1-Click Album Merge & Split Toolbar Controls
    if (DOM.albumGroupSizeSelect) {
      DOM.albumGroupSizeSelect.addEventListener('change', () => {
        mutateState(s => { s.settings.albumGroupSize = parseInt(DOM.albumGroupSizeSelect.value, 10) || 4; }, { save: true });
      });
    }
    if (DOM.btnMergeAlbumPosts) DOM.btnMergeAlbumPosts.addEventListener('click', mergePostsIntoAlbums);
    if (DOM.btnSplitAlbumPosts) DOM.btnSplitAlbumPosts.addEventListener('click', splitMergedAlbumPosts);

    if (DOM.scheduleInterval) {
      DOM.scheduleInterval.addEventListener('change', () => {
        mutateState(s => {
          s.settings.scheduleInterval = DOM.scheduleInterval.value;
        }, { save: true });
        if (state.posts.length > 0 && state.settings.scheduleMode === 'interval') {
          calculateAutoSchedules({ forceInterval: true });
        }
      });
    }

    if (DOM.scheduleStartTime) {
      DOM.scheduleStartTime.addEventListener('change', () => {
        if (state.posts.length > 0 && DOM.scheduleStartTime.value && state.settings.scheduleMode === 'interval') {
          calculateAutoSchedules({ forceInterval: true });
        }
      });
    }

    // Vercel Cloud Auto-Publish Buttons (Save/Sync to Cloud, Pull Latest, Run Due Now)
    if (DOM.btnSyncAllToCloud) {
      DOM.btnSyncAllToCloud.addEventListener('click', () => {
        ensureCloudPinThenRun((pin) => syncAllPostsToVercelCloud(pin));
      });
    }
    if (DOM.btnPullCloudQueue) {
      DOM.btnPullCloudQueue.addEventListener('click', () => {
        ensureCloudPinThenRun((pin) => pullCloudQueueFromVercel(pin, { silent: false }));
      });
    }
    if (DOM.btnRunCloudDueNow) {
      DOM.btnRunCloudDueNow.addEventListener('click', () => {
        ensureCloudPinThenRun((pin) => runCloudDuePostsNow(pin));
      });
    }
    if (DOM.cloudQueueStatusText) {
      DOM.cloudQueueStatusText.addEventListener('click', () => {
        if (state.cloudQueueAvailable && !state.cloudQueueConfigured) {
          showCloudSetupGuideModal();
        }
      });
    }

    // Push All Scheduled Posts directly to Facebook Native Schedule (with stale-time auto-bump!)
    if (DOM.btnPushAllNativeSchedule) {
      DOM.btnPushAllNativeSchedule.addEventListener('click', async () => {
        const targets = state.posts.filter(p => p.status !== 'published' && p.status !== 'fb_scheduled' && p.scheduledTime);
        if (targets.length === 0) {
          showToast('គ្មាន Post ដែលត្រូវផ្ញើទៅ FB Schedule ទេ! សូមចុច "កំណត់ម៉ោងលើ Posts ទាំងអស់" ជាមុនសិន។', 'warning', 4200);
          return;
        }
        const staleCount = targets.filter(p => isScheduleTimeStale(p.scheduledTime)).length;
        if (staleCount > 0) {
          const intervalMins = parseInt(DOM.scheduleInterval.value) || 30;
          const okBump = await showStudioConfirm({
            title: '⏰ កែម៉ោងហួសពេល & ផ្ញើ FB Schedule?',
            message: `រកឃើញ ${staleCount} Post មានម៉ោងចាស់/ហួសពេល (Facebook តម្រូវ >= +១០ នាទី)។ តើបងចង់កែម៉ោងទៅ +១៥ នាទីស្វ័យប្រវត្តិ រួចផ្ញើទាំង ${targets.length} Posts ទៅ Facebook Schedule តែម្តងទេ?`,
            metaLines: [`⏰ កំណត់ចាប់ផ្តើមពី +១៥ នាទី (ចន្លោះ ${intervalMins} នាទី/Post)`],
            confirmText: `កែម៉ោង & ផ្ញើ (${targets.length})`,
            confirmVariant: 'primary'
          });
          if (!okBump) return;
          bumpStaleScheduleTimes(targets);
        }
        await withButtonLoading(DOM.btnPushAllNativeSchedule, 'កំពុងផ្ញើ Schedule...', async () => {
          logMessage(`[FB NATIVE SCHEDULE ALL] កំពុងផ្ញើ Posts ចំនួន ${targets.length} ទៅកាន់ Facebook Schedule ផ្ទាល់...`, 'info');
          let okCount = 0;
          for (const post of targets) {
            const ok = await executePublishPost(post, 'fb_scheduled');
            if (ok) okCount++;
            if (targets.length > 1) {
              await new Promise(r => setTimeout(r, 350));
            }
          }
          logMessage(`[FB NATIVE SCHEDULE COMPLETE] ជោគជ័យ ${okCount} / ${targets.length} Posts`, okCount === targets.length ? 'success' : 'warning');
          showToast(
            `ផ្ញើ FB Schedule រួចរាល់: ជោគជ័យ ${okCount} / ${targets.length} Posts`,
            okCount === targets.length ? 'success' : (okCount > 0 ? 'warning' : 'error'),
            4200
          );
        });
      });
    }

    // Single Clear Global Caption Apply Button with live % Progress Bar (smooth for 100-300+ Posters!)
    DOM.btnApplyGlobalCaption.addEventListener('click', async () => {
      if (state.posts.length === 0) {
        showToast('មិនទាន់មាន Post ទេ! សូម Upload រូបភាព ឬបង្កើត Text Post ជាមុនសិន។', 'warning');
        return;
      }
      const captionText = DOM.globalCaptionInput.value.trim();
      if (!captionText) {
        showToast('សូមបញ្ចូល Caption មុននឹងចុចដាក់លើ Posts!', 'warning');
        DOM.globalCaptionInput.focus();
        return;
      }
      const updatedCount = await applyTemplateToAllPostsWithProgress(DOM.globalCaptionInput.value, { force: true });
      const skipped = state.posts.length - updatedCount;
      const msg = skipped > 0
        ? `✅ បានដាក់ទម្រង់ Caption លើ ${updatedCount} Posts (រំលង ${skipped} Published)!`
        : `✅ បានដាក់ទម្រង់ Caption លើ Posts ទាំង ${updatedCount} រួចរាល់ 100%!`;
      logMessage(msg, 'success');
      showToast(msg, 'success');
    });

    // Save Caption Template quietly as user types/pastes (apply via 1-click button with % progress)
    let templateSaveTimer = null;
    if (DOM.globalCaptionInput) {
      DOM.globalCaptionInput.addEventListener('input', () => {
        clearTimeout(templateSaveTimer);
        templateSaveTimer = setTimeout(() => {
          mutateState(s => {
            s.settings.captionTemplate = DOM.globalCaptionInput.value;
          }, { save: true });
        }, 250);
      });
    }

    // Load Default Thank-You Template Button
    if (DOM.btnLoadThankYouTemplate) {
      DOM.btnLoadThankYouTemplate.addEventListener('click', () => {
        DOM.globalCaptionInput.value = DEFAULT_THANK_YOU_TEMPLATE;
        mutateState(s => {
          s.settings.captionTemplate = DEFAULT_THANK_YOU_TEMPLATE;
        }, { save: true });
        DOM.globalCaptionInput.focus();
        const msg = state.posts.length > 0
          ? '🙏 បានផ្ទុកទម្រង់ដើម — ចុច "ដាក់ទម្រង់លើ Posts ទាំងអស់" ដើម្បីអនុវត្ត!'
          : '🙏 បានផ្ទុកទម្រង់ "សូមថ្លែងអំណរគុណ" រួចរាល់!';
        logMessage(msg, 'info');
        showToast(msg, 'success', 2800);
      });
    }

    // Auto-Apply Template Checkbox (applies when receiving new Posters from Bulk Poster)
    if (DOM.autoApplyTemplateCheckbox) {
      DOM.autoApplyTemplateCheckbox.addEventListener('change', (e) => {
        const checked = e.currentTarget.checked;
        mutateState(s => {
          s.settings.captionAutoApply = checked;
        }, { save: true });
        showToast(checked ? '✅ បើកការដាក់ទម្រង់ស្វ័យប្រវត្តិពេលទទួល Poster' : '⏸️ បានបិទការដាក់ទម្រង់ស្វ័យប្រវត្តិ', 'info', 2200);
      });
    }

    // Dynamic Placeholder Pill Click (inserts {donors} or {date_full} at cursor inside #globalCaptionInput)
    document.querySelectorAll('#thankYouCaptionBox .ty-tag-pill').forEach(pill => {
      pill.addEventListener('click', (e) => {
        const token = e.currentTarget.dataset.placeholder;
        if (!token || !DOM.globalCaptionInput) return;
        const ta = DOM.globalCaptionInput;
        const start = typeof ta.selectionStart === 'number' ? ta.selectionStart : ta.value.length;
        const end = typeof ta.selectionEnd === 'number' ? ta.selectionEnd : ta.value.length;
        ta.value = ta.value.slice(0, start) + token + ta.value.slice(end);
        const nextPos = start + token.length;
        ta.focus();
        try { ta.setSelectionRange(nextPos, nextPos); } catch (_) {}
        mutateState(s => {
          s.settings.captionTemplate = ta.value;
        }, { save: true });
        const tokenLabels = {
          '{name}': 'ឈ្មោះ',
          '{amount}': 'លុយ/វត្ថុ',
          '{date_full}': 'កាលបរិច្ឆេទ',
          '{donors}': 'ឈ្មោះ/លុយ'
        };
        showToast(`បានបញ្ចូល ${tokenLabels[token] || token}`, 'info', 1600);
      });
    });

    // Date Mode Selector (schedule | today | custom) — immediately syncs date chips + caption date lines!
    if (DOM.captionDateModeSelect) {
      DOM.captionDateModeSelect.addEventListener('change', (e) => {
        const mode = e.currentTarget.value;
        let syncedCount = 0;
        mutateState(s => {
          s.settings.captionDateMode = mode;
          s.settings.captionDateModeVersion = 2;
          if (mode === 'custom' && !s.settings.captionCustomDate && DOM.captionCustomDateInput && DOM.captionCustomDateInput.value) {
            s.settings.captionCustomDate = DOM.captionCustomDateInput.value;
          }
          s.posts.forEach(p => {
            if (syncPostAutoDate(p)) syncedCount++;
          });
        }, { renderPosts: true, renderPreview: true });
        syncCaptionTemplateUI();
        if (syncedCount > 0) {
          showToast(`📅 បានអាប់ដេតកាលបរិច្ឆេទលើ ${syncedCount} Posts ដោយស្វ័យប្រវត្តិ!`, 'success', 2600);
        }
      });
    }

    // Custom Date Input — immediately syncs date chips + caption date lines!
    if (DOM.captionCustomDateInput) {
      DOM.captionCustomDateInput.addEventListener('change', (e) => {
        const ymd = e.currentTarget.value;
        let syncedCount = 0;
        mutateState(s => {
          s.settings.captionCustomDate = ymd;
          if ((s.settings.captionDateMode || 'schedule') === 'custom') {
            s.posts.forEach(p => {
              if (syncPostAutoDate(p)) syncedCount++;
            });
          }
        }, { renderPosts: true, renderPreview: true });
        refreshKhmerDatePreview();
        if (syncedCount > 0) {
          showToast(`📅 បានប្តូរកាលបរិច្ឆេទលើ ${syncedCount} Posts រួចរាល់!`, 'success', 2400);
        }
      });
    }

    // Donor Scope Selector (per_post | batch_all)
    if (DOM.captionDonorScopeSelect) {
      DOM.captionDonorScopeSelect.addEventListener('change', async (e) => {
        const scope = e.currentTarget.value;
        mutateState(s => {
          s.settings.captionDonorScope = scope;
        }, { save: true });
        const synced = (state.posts.length > 0 && DOM.globalCaptionInput && DOM.globalCaptionInput.value.trim())
          ? await applyTemplateToAllPostsWithProgress(DOM.globalCaptionInput.value, { force: true })
          : 0;
        const note = synced > 0 ? ` (${synced} Posts)` : '';
        showToast(
          scope === 'batch_all'
            ? `📋 រួមឈ្មោះទាំងអស់ក្នុង ១ Post${note}`
            : `👤 ១ រូប = ឈ្មោះក្នុងរូបនោះ${note}`,
          'success',
          2600
        );
      });
    }

    // Excel Column Mapping Overrides (Name & Money) — re-applies to Poster Posts!
    const handleColMapChange = () => {
      const nameCol = DOM.captionNameColSelect ? DOM.captionNameColSelect.value : '';
      const amountCol = DOM.captionAmountColSelect ? DOM.captionAmountColSelect.value : '';
      let updated = 0;
      mutateState(s => {
        s.settings.captionNameCol = nameCol;
        s.settings.captionAmountCol = amountCol;
        const posterPosts = s.posts.filter(p => p.posterMeta && p.status !== 'published');
        updated = applyTemplateToTargetPosts(posterPosts);
      }, { renderPosts: true, renderPreview: true });
      syncCaptionColMapUI();
      if (updated > 0) {
        showToast(`✅ បានកែតម្រូវ Column និងអាប់ដេត Caption លើ ${updated} Posts!`, 'success', 2600);
      }
    };
    if (DOM.captionNameColSelect) DOM.captionNameColSelect.addEventListener('change', handleColMapChange);
    if (DOM.captionAmountColSelect) DOM.captionAmountColSelect.addEventListener('change', handleColMapChange);

    // Hashtags Pill click
    document.querySelectorAll('.hashtag-pill').forEach(pill => {
      pill.addEventListener('click', (e) => {
        const tag = e.currentTarget.dataset.tag;
        if (!tag) return;
        const cur = DOM.globalCaptionInput.value;
        DOM.globalCaptionInput.value = cur ? `${cur.trimEnd()} ${tag}` : tag;
        mutateState(s => { s.settings.captionTemplate = DOM.globalCaptionInput.value; }, { save: true });
        DOM.globalCaptionInput.focus();
        showToast(`បានបន្ថែម Hashtag ${tag}`, 'info', 1800);
      });
    });

    // Toolbar Buttons
    DOM.selectAllCheckbox.addEventListener('change', (e) => {
      const checked = e.currentTarget.checked;
      mutateState(s => {
        s.posts.forEach(p => p.selected = checked);
      }, { renderPosts: true });
    });

    DOM.btnDeleteSelected.addEventListener('click', async () => {
      if (state.posts.length === 0) {
        showToast('មិនមាន Post សម្រាប់លុបទេ!', 'info');
        return;
      }
      const selectedPosts = state.posts.filter(p => p.selected);
      if (selectedPosts.length > 0) {
        const ok = await showStudioConfirm({
          title: '🗑️ បញ្ជាក់ការលុប Posts',
          message: `តើបងពិតជាចង់លុប Posts ចំនួន ${selectedPosts.length} ដែលបានធីកជ្រើសរើសមែនទេ?`,
          confirmText: `លុប ${selectedPosts.length} Posts`,
          confirmVariant: 'danger'
        });
        if (!ok) return;
        const selectedCloudIds = selectedPosts.filter(p => p.status === 'cloud_queued' || p.cloudSyncedAt).map(p => p.id);
        mutateState(s => {
          s.posts = s.posts.filter(p => !p.selected);
        }, { renderPosts: true, renderPreview: true });
        if (selectedCloudIds.length > 0) deleteCloudPostIdsSilently(selectedCloudIds);
        logMessage(`បានលុប ${selectedPosts.length} Posts`, 'info');
        showToast(`បានលុប ${selectedPosts.length} Posts រួចរាល់`, 'info');
        return;
      }

      // Smart Fallback when 0 Posts are checked: offer to delete ALL posts cleanly via Studio Confirm Modal
      const totalCount = state.posts.length;
      const okAll = await showStudioConfirm({
        title: '🗑️ លុប Posts ទាំងអស់?',
        message: `បងមិនទាន់បានធីកប្រអប់ Post ណាមួយទេ — តើបងចង់លុប Posts ទាំងអស់ (${totalCount} Posts) តែម្តង ឬបោះបង់ដើម្បីធីកជ្រើស Post នីមួយៗ?`,
        metaLines: ['✅ Facebook Pages និង Permanent Tokens នឹងត្រូវរក្សាទុកដដែល (មិនបាត់ទេ)'],
        confirmText: `លុបទាំង ${totalCount} Posts`,
        cancelText: 'បោះបង់',
        confirmVariant: 'danger'
      });
      if (!okAll) return;
      const allCloudIds = state.posts.filter(p => p.status === 'cloud_queued' || p.cloudSyncedAt).map(p => p.id);
      mutateState(s => {
        s.posts = [];
        s.activePreviewPostId = null;
      }, { renderPosts: true, renderPreview: true });
      if (allCloudIds.length > 0) deleteCloudPostIdsSilently(allCloudIds);
      logMessage(`បានលុប Posts ទាំង ${totalCount} រួចរាល់`, 'info');
      showToast(`បានលុប Posts ទាំង ${totalCount} រួចរាល់`, 'info');
    });

    // Bulk Sequential Publisher (Public, FB Draft, FB Native Schedule) with In-App Studio Confirm & Schedule Auto-Bump!
    const runBulkPublish = async (mode, triggerBtn = null) => {
      if (state.posts.length === 0) {
        showToast('មិនទាន់មាន Post ទេ! សូម Upload រូបភាព ឬបង្កើត Text Post ជាមុនសិន។', 'warning');
        return;
      }
      const modeName = mode === 'fb_draft'
        ? 'Facebook Drafts'
        : (mode === 'fb_scheduled' ? 'Facebook Native Schedule' : 'Public Feed');
      const modeIcon = mode === 'fb_draft' ? '📝' : (mode === 'fb_scheduled' ? '🗓️' : '🚀');
      const confirmVariant = mode === 'public' ? 'success' : 'primary';

      const selectedPages = state.destinations.filter(d => d.type === 'page' && d.selected);
      const pageSummary = selectedPages.length > 0
        ? `${selectedPages.length} Page(s): ${selectedPages.slice(0, 3).map(p => p.name).join(', ')}${selectedPages.length > 3 ? ` +${selectedPages.length - 3} ទៀត` : ''}`
        : '⚠️ មិនទាន់បានធីកជ្រើស Facebook Page នៅប្រអប់លេខ ១ ទេ!';

      let targets = state.posts.filter(p => p.selected);
      const wasZeroSelected = targets.length === 0;
      if (wasZeroSelected) {
        const eligible = mode === 'public'
          ? state.posts.filter(p => p.status !== 'published')
          : state.posts.filter(p => p.status !== 'published' && p.status !== mode);
        if (eligible.length === 0) {
          showToast(`Posts ទាំងអស់ត្រូវបានដំណើរការ (${modeName}) រួចរាល់ហើយ! សូមធីកជ្រើស Post បើចង់ផុសម្តងទៀត។`, 'info', 4200);
          return;
        }
        targets = eligible;
      }

      // Check stale schedule times when running Bulk FB Schedule
      const staleCount = mode === 'fb_scheduled'
        ? targets.filter(p => isScheduleTimeStale(p.scheduledTime)).length
        : 0;
      const intervalMins = parseInt(DOM.scheduleInterval.value) || 30;

      if (wasZeroSelected || staleCount > 0) {
        const metaLines = [`📢 គោលដៅ៖ ${pageSummary}`];
        if (staleCount > 0) {
          metaLines.push(`⏰ រកឃើញ ${staleCount} Post មានម៉ោងចាស់/ហួសពេល ➜ នឹងកែទៅ +១៥ នាទី (ចន្លោះ ${intervalMins} នាទី) ស្វ័យប្រវត្តិមុនផ្ញើ!`);
        }
        const okRun = await showStudioConfirm({
          title: `${modeIcon} បញ្ជាក់ការផ្ញើ ${modeName}`,
          message: wasZeroSelected
            ? `បងមិនទាន់បានធីកជ្រើស Post ណាមួយទេ — តើបងចង់ផ្ញើ (${modeName}) លើ Posts ទាំងអស់ចំនួន ${targets.length} តែម្តងទេ?`
            : `តើបងចង់កែម៉ោងហួសពេលស្វ័យប្រវត្តិ រួចផ្ញើ ${targets.length} Posts ដែលបានជ្រើសទៅ ${modeName} ឥឡូវនេះទេ?`,
          metaLines,
          confirmText: `យល់ព្រម ផ្ញើ (${targets.length} Posts)`,
          cancelText: 'បោះបង់',
          confirmVariant
        });
        if (!okRun) return;
      }

      if (mode === 'fb_scheduled' && staleCount > 0) {
        bumpStaleScheduleTimes(targets);
      }

      await withButtonLoading(triggerBtn, 'កំពុងដំណើរការ...', async () => {
        logMessage(`[BULK • ${modeName}] កំពុងដំណើរការចំនួន ${targets.length} Posts...`, 'info');
        let okCount = 0;
        for (const post of targets) {
          const ok = await executePublishPost(post, mode);
          if (ok) okCount++;
          if (targets.length > 1) {
            await new Promise(r => setTimeout(r, 350));
          }
        }
        logMessage(`[BULK COMPLETE • ${modeName}] ជោគជ័យ ${okCount} / ${targets.length} Posts`, okCount === targets.length ? 'success' : 'warning');
        showToast(
          `Bulk ${modeName}: ជោគជ័យ ${okCount} / ${targets.length} Posts`,
          okCount === targets.length ? 'success' : (okCount > 0 ? 'warning' : 'error'),
          4200
        );
      });
      updateStats();
    };

    if (DOM.btnDraftSelected) {
      DOM.btnDraftSelected.addEventListener('click', (e) => runBulkPublish('fb_draft', e.currentTarget));
    }
    if (DOM.btnScheduleSelected) {
      DOM.btnScheduleSelected.addEventListener('click', (e) => runBulkPublish('fb_scheduled', e.currentTarget));
    }
    DOM.btnPublishSelected.addEventListener('click', (e) => runBulkPublish('public', e.currentTarget));

    // Interactive Preview Card Buttons (Like / Comment / Share)
    document.querySelectorAll('.fb-action-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const currentBtn = e.currentTarget;
        const action = currentBtn.dataset.previewAction || 'preview';
        if (action === 'like') {
          const liked = currentBtn.classList.toggle('is-liked');
          const labelSpan = currentBtn.querySelector('span');
          if (labelSpan) labelSpan.textContent = liked ? 'Liked' : 'Like';
          showToast(liked ? '👍 អ្នកបានចុច Like (Live Preview)' : 'បានដោះ Like ចេញ (Live Preview)', 'info', 1800);
        } else if (action === 'comment') {
          showToast('💬 នេះជា Facebook Feed Preview — ប៊ូតុង Comment នឹងដំណើរការពិតពេលផុសលើ Facebook!', 'info', 2600);
        } else {
          showToast('↗️ នេះជា Facebook Feed Preview — ប៊ូតុង Share នឹងដំណើរការពិតពេលផុសលើ Facebook!', 'info', 2600);
        }
      });
    });

    // Filter Tabs (use currentTarget so clicking inner count <span> works!)
    DOM.filterTabs.forEach(btn => {
      btn.addEventListener('click', (e) => {
        DOM.filterTabs.forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        state.activeFilter = e.currentTarget.dataset.filter;
        renderPosts();
      });
    });

    // Preview Tabs
    DOM.previewTabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        switchPreviewTab(e.currentTarget.dataset.tab);
      });
    });

    // Header Actions
    DOM.btnExportCampaign.addEventListener('click', exportCampaign);

    DOM.btnImportCampaign.addEventListener('click', () => DOM.importCampaignFileInput.click());
    DOM.importCampaignFileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        importCampaign(e.target.files[0]);
        DOM.importCampaignFileInput.value = '';
      }
    });

    DOM.btnClearAllData.addEventListener('click', clearAllData);

    // Search and Sort Event Listeners
    if (DOM.postSearchInput) {
      DOM.postSearchInput.addEventListener('input', renderPosts);
    }
    if (DOM.postSortSelect) {
      DOM.postSortSelect.addEventListener('change', renderPosts);
    }

    // Light / Dark Theme Toggle
    DOM.btnToggleTheme.addEventListener('click', () => {
      const isLight = document.body.classList.toggle('light-theme');
      DOM.btnToggleTheme.innerHTML = isLight
        ? '<i data-lucide="moon"></i>'
        : '<i data-lucide="sun"></i>';
      refreshIcons();
      showToast(isLight ? '☀️ ប្តូរទៅ Light Studio Theme' : '🌙 ប្តូរទៅ Midnight Pro Dark Theme', 'info', 2000);
    });

    DOM.btnStartScheduler.addEventListener('click', () => {
      if (state.schedulerRunning) stopSchedulerLoop();
      else startSchedulerLoop();
    });

    DOM.btnToggleEngine.addEventListener('click', () => {
      if (state.schedulerRunning) stopSchedulerLoop();
      else startSchedulerLoop();
    });

    DOM.btnTriggerNow.addEventListener('click', async () => {
      const scheduled = state.posts.find(p => p.status === 'scheduled');
      if (!scheduled) {
        showToast('គ្មាន Local Scheduled Post សម្រាប់ផុសឡើយ!', 'warning');
        return;
      }
      await withButtonLoading(DOM.btnTriggerNow, 'កំពុងផុស...', () => executePublishPost(scheduled));
    });

    DOM.btnClearLogs.addEventListener('click', () => {
      DOM.logConsole.innerHTML = '';
      logMessage('Logs cleared.', 'info');
      showToast('បានសម្អាត Activity Logs រួចរាល់', 'info', 1800);
    });

    // Multi-Page Selector Quick Actions (Select All / Deselect All / Refresh Real Pages)
    if (DOM.btnSelectAllPages) {
      DOM.btnSelectAllPages.addEventListener('click', () => {
        let count = 0;
        mutateState(s => {
          s.destinations.forEach(d => {
            if (d.type === 'page') {
              d.selected = true;
              count++;
            }
          });
        }, { renderDestinations: true, renderPreview: true });
        logMessage(`✓ បានជ្រើសរើស Facebook Pages ទាំងអស់ (${count})!`, 'info');
        showToast(`បានធីកជ្រើស Facebook Pages ទាំង ${count}!`, 'success', 2200);
      });
    }

    if (DOM.btnDeselectAllPages) {
      DOM.btnDeselectAllPages.addEventListener('click', () => {
        mutateState(s => {
          s.destinations.forEach(d => {
            if (d.type === 'page') d.selected = false;
          });
        }, { renderDestinations: true, renderPreview: true });
        logMessage('✕ បានដោះធីក Facebook Pages ទាំងអស់', 'info');
        showToast('បានដោះធីក Facebook Pages ទាំងអស់', 'info', 2200);
      });
    }

    if (DOM.btnRefreshPagesList) {
      DOM.btnRefreshPagesList.addEventListener('click', async () => {
        const refreshToken = (state.settings.userToken || '').trim()
          || (window.LOCAL_FB_CONFIG && window.LOCAL_FB_CONFIG.token ? window.LOCAL_FB_CONFIG.token.trim() : '')
          || (DOM.tokenInput ? DOM.tokenInput.value.trim() : '');
        if (!refreshToken) {
          if (state.cloudUnlockConfigured) {
            openCloudUnlockModal();
            showToast('🔐 បញ្ចូល PIN ដើម្បីទាញបញ្ជី Facebook Pages ឡើងវិញ!', 'info');
            return;
          }
          DOM.settingsModal.classList.add('active');
          logMessage('⚠️ សូមភ្ជាប់ Token ជាមុនសិនដើម្បីទាញបញ្ជី Pages!', 'warning');
          showToast('សូមភ្ជាប់ Facebook Token ជាមុនសិន!', 'warning');
          return;
        }
        await withButtonLoading(DOM.btnRefreshPagesList, 'កំពុងទាញ...', async () => {
          logMessage('🔄 កំពុងទាញបញ្ជី Facebook Pages ឡើងវិញ...', 'info');
          const diag = await inspectAndConnectToken(refreshToken, state.settings.pageId);
          if (diag && diag.status !== 'err') {
            const pageCount = state.destinations.filter(d => d.type === 'page').length;
            showToast(`ទាញបញ្ជី Facebook Pages (${pageCount}) ឡើងវិញជោគជ័យ!`, 'success');
          } else {
            showToast('មិនអាចទាញបញ្ជី Pages បានទេ — សូមពិនិត្យ Token ក្នុង Token API!', 'error', 4200);
          }
        });
      });
    }

    // Modal Controls + Close via Backdrop Click & Escape Key
    const closeAllModals = () => {
      if (DOM.settingsModal) DOM.settingsModal.classList.remove('active');
      if (DOM.groupManagerModal) DOM.groupManagerModal.classList.remove('active');
      if (DOM.aiCaptionModal) DOM.aiCaptionModal.classList.remove('active');
      if (DOM.cloudUnlockModal) DOM.cloudUnlockModal.classList.remove('active');
      if (DOM.studioConfirmModal && DOM.studioConfirmModal.classList.contains('active')) {
        resolveStudioConfirm(false);
      }
    };

    // Cloud PIN Unlock Modal & Button Listeners
    if (DOM.btnOpenCloudUnlock) {
      DOM.btnOpenCloudUnlock.addEventListener('click', () => openCloudUnlockModal());
    }
    if (DOM.btnSettingsCloudUnlock) {
      DOM.btnSettingsCloudUnlock.addEventListener('click', () => {
        if (DOM.settingsModal) DOM.settingsModal.classList.remove('active');
        openCloudUnlockModal();
      });
    }
    if (DOM.btnSubmitCloudUnlock) {
      DOM.btnSubmitCloudUnlock.addEventListener('click', () => submitCloudUnlock());
    }
    if (DOM.cloudPinInput) {
      DOM.cloudPinInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitCloudUnlock();
        }
      });
    }

    // Studio In-App Confirm Modal Listeners
    if (DOM.btnStudioConfirmOk) {
      DOM.btnStudioConfirmOk.addEventListener('click', () => resolveStudioConfirm(true));
    }
    if (DOM.btnStudioConfirmCancel) {
      DOM.btnStudioConfirmCancel.addEventListener('click', () => resolveStudioConfirm(false));
    }
    if (DOM.btnStudioConfirmClose) {
      DOM.btnStudioConfirmClose.addEventListener('click', () => resolveStudioConfirm(false));
    }
    if (DOM.studioConfirmModal) {
      DOM.studioConfirmModal.addEventListener('click', (e) => {
        if (e.target === DOM.studioConfirmModal) resolveStudioConfirm(false);
      });
    }

    DOM.btnSettings.addEventListener('click', () => DOM.settingsModal.classList.add('active'));
    DOM.btnManageGroups.addEventListener('click', () => DOM.groupManagerModal.classList.add('active'));
    DOM.btnAddCustomGroupBtn.addEventListener('click', () => DOM.groupManagerModal.classList.add('active'));

    if (DOM.btnOpenAiCaptionModal) {
      DOM.btnOpenAiCaptionModal.addEventListener('click', () => {
        DOM.aiCaptionModal.classList.add('active');
        if (!DOM.aiGeneratedOutput.value) generateAiCaption();
      });
    }

    if (DOM.btnGenerateAiCaption) {
      DOM.btnGenerateAiCaption.addEventListener('click', generateAiCaption);
    }

    if (DOM.btnApplyAiToGlobal) {
      DOM.btnApplyAiToGlobal.addEventListener('click', () => {
        const text = DOM.aiGeneratedOutput.value.trim();
        if (!text) {
          showToast('សូមចុច "បង្កើតសារ" ជាមុនសិន!', 'warning');
          return;
        }
        DOM.globalCaptionInput.value = text;
        mutateState(s => { s.settings.captionTemplate = text; }, { save: true });
        DOM.aiCaptionModal.classList.remove('active');
        logMessage('បានដាក់ AI Caption ចូលក្នុង Global Caption Input', 'success');
        showToast('បានដាក់ AI Caption ចូល Global Input រួចរាល់!', 'success');
      });
    }

    if (DOM.btnApplyAiToAllPosts) {
      DOM.btnApplyAiToAllPosts.addEventListener('click', () => {
        const text = DOM.aiGeneratedOutput.value.trim();
        if (!text) {
          showToast('សូមចុច "បង្កើតសារ" ជាមុនសិន!', 'warning');
          return;
        }
        if (state.posts.length === 0) {
          showToast('មិនទាន់មាន Post ទេ! បានដាក់ Caption ចូល Global Input ជំនួសវិញ។', 'warning');
          DOM.globalCaptionInput.value = text;
          mutateState(s => { s.settings.captionTemplate = text; }, { save: true });
          DOM.aiCaptionModal.classList.remove('active');
          return;
        }
        mutateState(s => {
          applyTemplateToTargetPosts(s.posts, text);
        }, { renderPosts: true, renderPreview: true });
        DOM.aiCaptionModal.classList.remove('active');
        logMessage(`បានដាក់ AI Caption លើ Posts ទាំង ${state.posts.length} ដោយជោគជ័យ!`, 'success');
        showToast(`បានដាក់ AI Caption លើ Posts ទាំង ${state.posts.length}!`, 'success');
      });
    }

    document.querySelectorAll('.modal-close-btn').forEach(btn => {
      btn.addEventListener('click', closeAllModals);
    });

    // Click outside modal card (on backdrop) to close
    [DOM.settingsModal, DOM.groupManagerModal, DOM.aiCaptionModal, DOM.cloudUnlockModal].forEach(backdrop => {
      if (backdrop) {
        backdrop.addEventListener('click', (e) => {
          if (e.target === backdrop) closeAllModals();
        });
      }
    });

    // Press Escape to close any open modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const hasOpenModal = [DOM.settingsModal, DOM.groupManagerModal, DOM.aiCaptionModal, DOM.cloudUnlockModal, DOM.studioConfirmModal]
          .some(m => m && m.classList.contains('active'));
        if (hasOpenModal) closeAllModals();
      }
    });

    // Save Settings
    DOM.btnSaveSettings.addEventListener('click', () => {
      mutateState(s => {
        if (DOM.fbAppIdInput) s.settings.appId = DOM.fbAppIdInput.value.trim();
        s.settings.token = DOM.tokenInput.value.trim();
        s.settings.pageId = DOM.pageIdInput.value.trim();
      });
      if (state.settings.token && state.settings.pageId) {
        DOM.tokenStatusText.textContent = `✅ Real API Mode — Page ID: ${state.settings.pageId}`;
      } else {
        DOM.tokenStatusText.textContent = '⚠️ Real API Mode — សូមដោះសោរ Cloud PIN ឬបញ្ចូល Page Access Token & Page ID';
      }
      DOM.settingsModal.classList.remove('active');
      logMessage('បានរក្សាទុក Settings (Real Facebook API Mode)', 'success');
      showToast('បានរក្សាទុក Settings (Real FB API)!', 'success');
    });

    // Add New Target Group/Page in Modal
    DOM.btnAddGroupModalSubmit.addEventListener('click', () => {
      const name = DOM.newGroupNameInput.value.trim();
      const id = DOM.newGroupIdInput.value.trim();
      const type = DOM.newGroupTypeInput.value;

      if (!name || !id) {
        showToast('សូមបញ្ចូល ឈ្មោះ និង Page/Group ID ឱ្យបានត្រឹមត្រូវ!', 'warning');
        return;
      }

      mutateState(s => {
        s.destinations.push({ id, name, type, selected: true });
      }, { renderDestinations: true, renderPreview: true });
      DOM.newGroupNameInput.value = '';
      DOM.newGroupIdInput.value = '';
      logMessage(`បានបន្ថែម Target ${type.toUpperCase()}: ${name}`, 'success');
      showToast(`បានបន្ថែម Target: ${name}`, 'success');
    });
  };

  // ================================================================
  // FACEBOOK LOGIN, PAGE TOKEN EXCHANGE & DIAGNOSTICS MODULE
  // ================================================================

  const FALLBACK_AVATAR_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="#0866ff"/><text x="50%" y="55%" text-anchor="middle" dominant-baseline="middle" fill="#fff" font-family="Arial,sans-serif" font-weight="700" font-size="26">FB</text></svg>'
  );

  // Render Live Token & Page Diagnostics Panel inside Settings Modal
  const renderDiagnosticsBox = (diag) => {
    const box = DOM.fbDiagnosticsBox;
    if (!box) return;
    if (!diag) {
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }

    const levelClass = diag.status === 'ok' ? 'diag-ok' : (diag.status === 'warn' ? 'diag-warn' : 'diag-err');
    const appIdForLink = diag.appId || state.settings.appId || '1133687009486708';
    const pageIdForLink = diag.pageId || state.settings.pageId || '';

    const linksHtml = `
      <div class="fb-diag-links">
        <a class="fb-diag-link" href="https://developers.facebook.com/apps/${encodeURIComponent(appIdForLink)}/settings/basic/" target="_blank" rel="noopener noreferrer">
          ⚙️ ឆែក Live Mode លើ Meta App
        </a>
        ${pageIdForLink && /^\d+$/.test(pageIdForLink) ? `
          <a class="fb-diag-link" href="https://business.facebook.com/latest/posts/published_posts?asset_id=${encodeURIComponent(pageIdForLink)}" target="_blank" rel="noopener noreferrer">
            🌐 Published (MBS)
          </a>
          <a class="fb-diag-link" href="https://business.facebook.com/latest/posts/draft_posts?asset_id=${encodeURIComponent(pageIdForLink)}" target="_blank" rel="noopener noreferrer">
            📝 Drafts (MBS)
          </a>
          <a class="fb-diag-link" href="https://business.facebook.com/latest/posts/scheduled_posts?asset_id=${encodeURIComponent(pageIdForLink)}" target="_blank" rel="noopener noreferrer">
            ⏰ Scheduled (MBS)
          </a>
        ` : ''}
      </div>
    `;

    const detailsHtml = (diag.notes || [])
      .map(n => `<div style="margin-top:4px; color:var(--text-main);">• ${escapeHtml(n)}</div>`)
      .join('');

    box.className = `fb-diag-panel ${levelClass}`;
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-weight:700; margin-bottom:4px;">${escapeHtml(diag.headline)}</div>
      <div class="fb-diag-row">
        <span style="color:var(--text-muted);">ប្រភេទ Token:</span>
        <strong>${escapeHtml(diag.tokenTypeLabel || 'Unknown')}</strong>
      </div>
      ${diag.pageName ? `
        <div class="fb-diag-row">
          <span style="color:var(--text-muted);">Facebook Page:</span>
          <strong>${escapeHtml(diag.pageName)} (${escapeHtml(diag.pageId || '-')})</strong>
        </div>
      ` : ''}
      ${diag.appName ? `
        <div class="fb-diag-row">
          <span style="color:var(--text-muted);">Meta App:</span>
          <strong>${escapeHtml(diag.appName)} (${escapeHtml(diag.appId || '-')})</strong>
        </div>
      ` : ''}
      ${detailsHtml}
      ${linksHtml}
    `;
  };

  // Update modal UI based on FB login state
  const updateFBLoginUI = (userData, pagesData, options = {}) => {
    const loggedOut = document.getElementById('fbLoginLoggedOut');
    const loggedIn  = document.getElementById('fbLoginLoggedIn');
    const modalAvatar  = document.getElementById('modalFbAvatar');
    const modalName    = document.getElementById('modalFbName');
    const modalEmail   = document.getElementById('modalFbEmail');
    const profileBadge = document.getElementById('fbProfileBadge');
    const profileAvatar = document.getElementById('fbProfileAvatar');
    const profileName   = document.getElementById('fbProfileName');
    const pagePicker    = document.getElementById('pagePickerSelect');

    if (userData) {
      state.settings.userData = userData;
      state.settings.pagesData = pagesData;

      // Show logged-in state in modal
      loggedOut.style.display = 'none';
      loggedIn.style.display  = 'block';

      const isNumericId = userData.id && /^\d+$/.test(String(userData.id));
      const avatarUrl = isNumericId
        ? `${FB_GRAPH_BASE}/${encodeURIComponent(userData.id)}/picture?type=normal`
        : FALLBACK_AVATAR_SVG;
      modalAvatar.src  = avatarUrl;
      modalAvatar.onerror = () => { modalAvatar.src = FALLBACK_AVATAR_SVG; };
      modalName.textContent  = userData.name || '';
      modalEmail.textContent = userData.email || '';

      // Show profile badge in header
      profileBadge.style.display = 'flex';
      profileAvatar.src = avatarUrl;
      profileAvatar.onerror = () => { profileAvatar.src = FALLBACK_AVATAR_SVG; };
      profileName.textContent = userData.name || '';

      // Populate page picker from pages
      pagePicker.innerHTML = '<option value="">— ជ្រើសរើស Page —</option>';
      if (pagesData && pagesData.length > 0) {
        pagesData.forEach(page => {
          const opt = document.createElement('option');
          opt.value = page.id;
          opt.textContent = page.name;
          opt.dataset.token = page.access_token || '';
          pagePicker.appendChild(opt);
        });

        const preferredPage = pagesData.find(p => p.id === (options.selectedPageId || state.settings.pageId)) || pagesData[0];
        if (preferredPage) {
          pagePicker.value = preferredPage.id;
          DOM.tokenInput.value = preferredPage.access_token || '';
          DOM.pageIdInput.value = preferredPage.id;
          state.settings.token = preferredPage.access_token || '';
          state.settings.pageId = preferredPage.id;
          DOM.tokenStatusText.textContent = `✅ Connected — Page: ${preferredPage.name} (ID: ${preferredPage.id})`;
          if (!options.silent) {
            logMessage(`✅ ភ្ជាប់ជោគជ័យ: ${userData.name} — Page: ${preferredPage.name}`, 'success');
          }
        }
      } else {
        pagePicker.innerHTML = '<option value="">— គ្មាន Page ដែលបាន Admin —</option>';
        DOM.tokenStatusText.textContent = `⚠️ Connected as ${userData.name} — មិនទាន់មាន Page Access Token`;
      }
      saveStateToLocalStorage();
    } else {
      state.settings.userData = null;
      state.settings.pagesData = null;
      state.settings.tokenDiagnostics = null;
      renderDiagnosticsBox(null);
      loggedOut.style.display = 'block';
      loggedIn.style.display  = 'none';
      profileBadge.style.display = 'none';
      pagePicker.innerHTML = '<option value="">— Login ជាមុន ដើម្បីមើលទំព័ររបស់អ្នក —</option>';
      DOM.tokenStatusText.textContent = 'Real API Mode — សូមដោះសោរ Cloud PIN ឬភ្ជាប់ Page Access Token';
      saveStateToLocalStorage();
    }
    refreshIcons();
  };

  // Smart Token Inspector & Auto Page-Token Exchange Engine
  // Works with BOTH Page Access Tokens and User Access Tokens (automatically converts User Token -> Page Token!)
  const inspectAndConnectToken = async (rawToken, preferredPageId = '') => {
    const token = (rawToken || '').trim();
    const prefId = (preferredPageId || '').trim();

    if (!token) {
      showToast('សូមបញ្ចូល Access Token ជាមុនសិន!', 'warning');
      if (DOM.tokenInput) DOM.tokenInput.focus();
      return null;
    }

    renderDiagnosticsBox({
      status: 'warn',
      tokenTypeLabel: 'កំពុងពិនិត្យ...',
      headline: '🔍 កំពុងផ្ទៀងផ្ទាត់ Token ជាមួយ Facebook Graph API v20.0...',
      notes: ['កំពុងឆែកប្រភេទ Token (Page Token vs User Token), Page ID និងសិទ្ធិផុស...']
    });

    try {
      // Step 1: Identify token node & type using metadata=1 (NO email field so Page Tokens never fail!)
      const [meRes, appRes] = await Promise.all([
        fetch(`${FB_GRAPH_BASE}/me?metadata=1&fields=id,name&access_token=${encodeURIComponent(token)}`).then(r => r.json()),
        fetch(`${FB_GRAPH_BASE}/app?fields=id,name&access_token=${encodeURIComponent(token)}`).then(r => r.json()).catch(() => null)
      ]);

      if (!meRes || meRes.error || !meRes.id) {
        const errText = formatFbApiError(meRes && meRes.error ? meRes.error : { message: 'Token មិនត្រឹមត្រូវ ឬផុតកំណត់' });
        const errDiag = {
          status: 'err',
          tokenType: 'invalid',
          tokenTypeLabel: '❌ Token មិនត្រឹមត្រូវ / ផុតកំណត់',
          headline: '❌ ការផ្ទៀងផ្ទាត់ Token បរាជ័យ',
          notes: [errText]
        };
        state.settings.tokenDiagnostics = errDiag;
        renderDiagnosticsBox(errDiag);
        logMessage(`[TOKEN CHECK FAILED] ${errText}`, 'error');
        return errDiag;
      }

      const appId = (appRes && !appRes.error && appRes.id) ? appRes.id : state.settings.appId;
      const appName = (appRes && !appRes.error && appRes.name) ? appRes.name : '';
      const nodeType = (meRes.metadata && meRes.metadata.type) ? String(meRes.metadata.type).toLowerCase() : '';

      // CASE A: Direct PAGE Access Token
      if (nodeType === 'page') {
        const detectedPageId = meRes.id;
        const detectedPageName = meRes.name || `Page ${detectedPageId}`;

        // Probe read access on /scheduled_posts to confirm page management permissions
        const probeRes = await fetch(`${FB_GRAPH_BASE}/${encodeURIComponent(detectedPageId)}/scheduled_posts?limit=1&access_token=${encodeURIComponent(token)}`)
          .then(r => r.json())
          .catch(() => null);

        const notes = [];
        let status = 'ok';
        if (prefId && prefId !== detectedPageId && prefId !== 'custom_page') {
          notes.push(`បានកែ Page ID ស្វ័យប្រវត្តិពី ${prefId} ➜ ${detectedPageId} ដើម្បីឱ្យត្រូវជាមួយ Page Token នេះ។`);
        }
        if (probeRes && probeRes.error) {
          status = 'warn';
          notes.push(`⚠️ ការសាកល្បងអាន Page Posts មានព្រមាន៖ ${formatFbApiError(probeRes.error)}`);
        } else {
          notes.push('✅ Page Access Token ត្រឹមត្រូវ និងអាចប្រើសម្រាប់ Public, FB Draft និង FB Schedule បាន!');
        }
        notes.push('💡 ចំណាំសំខាន់៖ បើផុស Public ជោគជ័យតែអ្នកផ្សេងមើលអត់ឃើញ សូមចុច "ឆែក Live Mode លើ Meta App" ខាងក្រោមដើម្បីប្រាកដថា App មិននៅ Development Mode។');

        const diag = {
          status,
          tokenType: 'page',
          tokenTypeLabel: '✅ Page Access Token (ត្រឹមត្រូវ)',
          headline: status === 'ok' ? '✅ រួចរាល់សម្រាប់ផុសទៅ Facebook Page!' : '⚠️ Page Token ភ្ជាប់បាន តែមានព្រមានសិទ្ធិ',
          pageId: detectedPageId,
          pageName: detectedPageName,
          appId,
          appName,
          notes
        };

        state.settings.token = token;
        state.settings.pageId = detectedPageId;
        state.settings.tokenDiagnostics = diag;

        updateFBLoginUI(
          { id: detectedPageId, name: detectedPageName, email: 'Page Access Token Active' },
          [{ id: detectedPageId, name: detectedPageName, access_token: token }],
          { selectedPageId: detectedPageId }
        );

        syncRealPagesToDestinations([{ id: detectedPageId, name: detectedPageName, access_token: token }]);
        renderDiagnosticsBox(diag);
        saveStateToLocalStorage();
        return diag;
      }

      // CASE B: USER Access Token → Inspect permissions & auto-exchange to ALL Page Access Tokens!
      const [permRes, acctsRes] = await Promise.all([
        fetch(`${FB_GRAPH_BASE}/me/permissions?access_token=${encodeURIComponent(token)}`).then(r => r.json()).catch(() => ({})),
        fetch(`${FB_GRAPH_BASE}/me/accounts?fields=id,name,access_token,tasks&limit=100&access_token=${encodeURIComponent(token)}`).then(r => r.json()).catch(() => ({}))
      ]);

      const grantedPerms = (permRes && Array.isArray(permRes.data))
        ? permRes.data.filter(p => p.status === 'granted').map(p => p.permission)
        : [];
      const requiredPerms = ['pages_show_list', 'pages_manage_posts', 'pages_read_engagement'];
      const missingPerms = requiredPerms.filter(p => !grantedPerms.includes(p));

      let pages = (acctsRes && Array.isArray(acctsRes.data)) ? acctsRes.data.filter(p => p.access_token) : [];

      // Fallback: if /me/accounts is empty but user typed a Page ID, try direct page token exchange
      if (pages.length === 0 && prefId && /^\d+$/.test(prefId)) {
        const directPage = await fetch(`${FB_GRAPH_BASE}/${encodeURIComponent(prefId)}?fields=id,name,access_token&access_token=${encodeURIComponent(token)}`)
          .then(r => r.json())
          .catch(() => null);
        if (directPage && directPage.access_token) {
          pages = [{ id: directPage.id || prefId, name: directPage.name || `Page ${prefId}`, access_token: directPage.access_token }];
        }
      }

      if (pages.length > 0) {
        const chosen = pages.find(p => p.id === prefId) || pages[0];
        const hasCreateTask = !Array.isArray(chosen.tasks) || chosen.tasks.includes('CREATE_CONTENT') || chosen.tasks.includes('MANAGE');
        const notes = [
          `✅ បានបម្លែង User Token (${meRes.name}) ➜ Page Access Token ស្វ័យប្រវត្តិ (រកឃើញ ${pages.length} Page)!`
        ];
        let status = 'ok';

        if (missingPerms.length > 0) {
          status = 'warn';
          notes.push(`⚠️ ខ្វះសិទ្ធិ៖ ${missingPerms.join(', ')} (អាចធ្វើឱ្យផុស Public/Draft/Schedule ជាប់ Error #200)`);
        } else {
          notes.push('✅ មានសិទ្ធិគ្រប់គ្រាន់: pages_show_list, pages_manage_posts, pages_read_engagement');
        }
        if (!hasCreateTask) {
          status = 'warn';
          notes.push('⚠️ គណនីនេះមិនមានសិទ្ធិ CREATE_CONTENT លើ Page នេះទេ — សូមពិនិត្យតួនាទី Admin/Editor លើ Page។');
        }
        notes.push('💡 ចំណាំ៖ ត្រូវប្រាកដថា Meta App បើក "Live Mode" ដើម្បីឱ្យ Post Public មើលឃើញជាសាធារណៈ។');

        const diag = {
          status,
          tokenType: 'page',
          tokenTypeLabel: '✅ Page Access Token (បម្លែងពី User Token ស្វ័យប្រវត្តិ)',
          headline: status === 'ok' ? '✅ ភ្ជាប់ និងបម្លែង Page Token ជោគជ័យ!' : '⚠️ ទាញបាន Page Token តែសូមពិនិត្យសិទ្ធិខាងក្រោម',
          pageId: chosen.id,
          pageName: chosen.name,
          appId,
          appName,
          notes
        };

        state.settings.userToken = token;
        state.settings.token = chosen.access_token;
        state.settings.pageId = chosen.id;
        state.settings.tokenDiagnostics = diag;

        updateFBLoginUI(
          { id: meRes.id, name: meRes.name, email: `Admin • ${pages.length} Page(s)` },
          pages,
          { selectedPageId: chosen.id }
        );

        // Replace fake demo targets with ALL real connected Pages (each with its own Page Access Token!)
        syncRealPagesToDestinations(pages);
        renderDiagnosticsBox(diag);
        saveStateToLocalStorage();
        logMessage(`✅ បានទាញយក Facebook Pages ទាំង ${pages.length} ចូលប្រអប់ Facebook Pages (លេខ ១) ដោយជោគជ័យ!`, 'success');
        return diag;
      }

      // User Token has NO accessible Pages → Report clearly instead of silently saving broken User Token!
      const notes = [
        `Token នេះជា User Token របស់ "${meRes.name}" — មិនអាចទាញយក Page Access Token បានទេ។`,
        missingPerms.length > 0
          ? `សិទ្ធិដែលខ្វះ៖ ${missingPerms.join(', ')}`
          : 'គណនីនេះមិនទាន់ជ្រើស Page ក្នុងពេលអនុញ្ញាតសិទ្ធិ ឬមិនមែនជា Admin លើ Page ណាមួយឡើយ។',
        'វិធីដោះស្រាយលឿនបំផុត៖ នៅក្នុង Graph API Explorer ត្រង់ប្រអប់ "User or Page" សូមជ្រើសឈ្មោះ Page ផ្ទាល់ + បន្ថែមសិទ្ធិ pages_manage_posts & pages_read_engagement រួច Copy Page Token មកដាក់ទីនេះ!'
      ];

      const errDiag = {
        status: 'err',
        tokenType: 'user',
        tokenTypeLabel: '❌ User Token (មិនមែន Page Token — ផុសអត់ចេញទេ!)',
        headline: '❌ មិនអាចផុសជា Page បានទេដោយប្រើ User Token នេះ',
        appId,
        appName,
        notes
      };

      state.settings.tokenDiagnostics = errDiag;
      updateFBLoginUI({ id: meRes.id, name: meRes.name, email: 'User Token (No Page Token)' }, [], { preserveSimulation: true, silent: true });
      renderDiagnosticsBox(errDiag);
      saveStateToLocalStorage();
      logMessage(`[TOKEN ERROR] Token ជា User Token គ្មាន Page Access Token — ខ្វះសិទ្ធិ: ${missingPerms.join(', ') || 'Page access'}`, 'error');
      return errDiag;
    } catch (err) {
      const errDiag = {
        status: 'err',
        tokenType: 'error',
        tokenTypeLabel: '❌ Network Error',
        headline: '❌ មិនអាចភ្ជាប់ទៅ Facebook Graph API បានទេ',
        notes: [err && err.message ? err.message : 'សូមពិនិត្យ Internet Connection របស់អ្នក']
      };
      renderDiagnosticsBox(errDiag);
      logMessage(`[TOKEN NETWORK ERROR] ${err.message}`, 'error');
      return errDiag;
    }
  };

  // Global callback used by FB SDK fbAsyncInit (NEVER wipes a saved direct Page Token!)
  window.handleFBStatusChange = (response) => {
    if (response && response.status === 'connected' && response.authResponse && response.authResponse.accessToken) {
      if (!state.settings.token || state.settings.token.startsWith('EAAG_DEMO_')) {
        inspectAndConnectToken(response.authResponse.accessToken, state.settings.pageId);
      }
    } else {
      // Preserve saved direct Page Token across page reloads!
      if (!state.settings.token) {
        updateFBLoginUI(null, null);
      }
    }
  };

  // Page picker change → auto-fill token for selected page and update diagnostics
  const pagePicker = document.getElementById('pagePickerSelect');
  if (pagePicker) {
    pagePicker.addEventListener('change', () => {
      const selected = pagePicker.options[pagePicker.selectedIndex];
      if (selected && selected.dataset.token) {
        DOM.tokenInput.value  = selected.dataset.token;
        DOM.pageIdInput.value = selected.value;
        state.settings.token  = selected.dataset.token;
        state.settings.pageId = selected.value;
        DOM.tokenStatusText.textContent = `✅ Active Page: ${selected.textContent} (ID: ${selected.value})`;
        saveStateToLocalStorage();
        logMessage(`បានប្តូរទៅ Page: ${selected.textContent} (${selected.value})`, 'info');
      }
    });
  }

  // Setup FB Login Button, Token Verify, Demo Login, and Logout Button
  const setupFBLoginButtons = () => {
    const appIdNotice = document.getElementById('appIdWarningNotice');

    // Restore saved App ID if present
    if (state.settings.appId && DOM.fbAppIdInput) {
      DOM.fbAppIdInput.value = state.settings.appId;
      window.FB_APP_ID = state.settings.appId;
    }

    // App ID input change handler
    if (DOM.fbAppIdInput) {
      DOM.fbAppIdInput.addEventListener('input', (e) => {
        const val = e.target.value.trim();
        state.settings.appId = val;
        window.FB_APP_ID = val;
        if (appIdNotice) appIdNotice.style.display = 'none';
        saveStateToLocalStorage();
      });
    }

    // ---- Real FB OAuth Login Button (with FULL Page Publishing Scopes!) ----
    document.getElementById('btnFBLogin').addEventListener('click', () => {
      const inputAppId = DOM.fbAppIdInput ? DOM.fbAppIdInput.value.trim() : '';
      const activeAppId = inputAppId || window.FB_APP_ID;

      if (!activeAppId || activeAppId === '0' || activeAppId.length < 5) {
        if (appIdNotice) appIdNotice.style.display = 'block';
        if (DOM.fbAppIdInput) {
          DOM.fbAppIdInput.style.borderColor = '#ef4444';
          DOM.fbAppIdInput.focus();
        }
        logMessage('⚠️ មិនអាច Login បានទេ: ត្រូវការ Facebook App ID ត្រឹមត្រូវ', 'error');
        return;
      }

      if (appIdNotice) appIdNotice.style.display = 'none';
      if (DOM.fbAppIdInput) DOM.fbAppIdInput.style.borderColor = 'var(--border-color)';

      if (!window.FB) {
        alert('Facebook SDK មិនទាន់ Load ទេ! សូមពិនិត្យ Internet ឬបញ្ចូល Page Access Token ដោយផ្ទាល់នៅខាងក្រោម។');
        return;
      }

      window.FB_APP_ID = activeAppId;
      try {
        FB.init({ appId: window.FB_APP_ID, cookie: true, xfbml: true, version: 'v20.0' });
      } catch (err) {
        console.warn('FB Init:', err);
      }

      logMessage('កំពុងភ្ជាប់ Facebook OAuth (សុំសិទ្ធិ pages_show_list, pages_manage_posts, pages_read_engagement)...', 'info');

      FB.login((response) => {
        if (response && response.authResponse && response.authResponse.accessToken) {
          logMessage('Facebook Login ជោគជ័យ! កំពុងផ្ទៀងផ្ទាត់សិទ្ធិ និងទាញយក Page Access Token...', 'success');
          inspectAndConnectToken(response.authResponse.accessToken, DOM.pageIdInput ? DOM.pageIdInput.value.trim() : state.settings.pageId);
        } else {
          logMessage('Facebook Login ត្រូវបានបោះបង់ ឬ App មិនទាន់បើកសិទ្ធិ Page Permissions! បងអាច Paste Page Access Token ផ្ទាល់ខាងក្រោមបាន។', 'error');
        }
      }, {
        scope: 'public_profile,pages_show_list,pages_manage_posts,pages_read_engagement',
        return_scopes: true
      });
    });

    // ---- Direct Access Token Connect & Auto-Exchange Button ----
    const btnConnectViaToken = document.getElementById('btnConnectViaToken');
    if (btnConnectViaToken) {
      btnConnectViaToken.addEventListener('click', async () => {
        await withButtonLoading(btnConnectViaToken, 'កំពុងភ្ជាប់...', async () => {
          const diag = await inspectAndConnectToken(DOM.tokenInput.value, DOM.pageIdInput.value);
          if (diag && diag.status === 'ok') showToast('ភ្ជាប់ & ផ្ទៀងផ្ទាត់ Facebook Token ជោគជ័យ!', 'success');
          else if (diag && diag.status === 'warn') showToast('ភ្ជាប់ Token បាន តែមានព្រមាន — សូមពិនិត្យ Diagnostics', 'warning');
          else if (diag) showToast('ផ្ទៀងផ្ទាត់ Token បរាជ័យ — សូមពិនិត្យសារពណ៌ក្រហម!', 'error');
        });
      });
    }

    // ---- Dedicated Token Verify Button ----
    if (DOM.btnVerifyToken) {
      DOM.btnVerifyToken.addEventListener('click', async () => {
        await withButtonLoading(DOM.btnVerifyToken, 'កំពុងឆែក...', async () => {
          const diag = await inspectAndConnectToken(DOM.tokenInput.value, DOM.pageIdInput.value);
          if (diag && diag.status === 'ok') showToast('Token ត្រឹមត្រូវ និងរួចរាល់សម្រាប់ផុស!', 'success');
          else if (diag && diag.status === 'warn') showToast('Token មានព្រមាន — សូមពិនិត្យប្រអប់ Diagnostics', 'warning');
          else if (diag) showToast('Token មិនត្រឹមត្រូវ ឬផុតកំណត់!', 'error');
        });
      });
    }

    // ---- Permanent Never-Expiring Page Token Converter (Transient App Secret — NEVER persisted!) ----
    if (DOM.btnExchangePermanentToken) {
      DOM.btnExchangePermanentToken.addEventListener('click', async () => {
        const appId = (DOM.fbAppIdInput ? DOM.fbAppIdInput.value.trim() : '') || state.settings.appId;
        const appSecret = DOM.fbAppSecretInput ? DOM.fbAppSecretInput.value.trim() : '';
        const typedToken = DOM.tokenInput ? DOM.tokenInput.value.trim() : '';
        const savedUserToken = (state.settings.userToken || '').trim();
        const isTypedAlreadyPageToken = Boolean(
          typedToken && (
            typedToken === (state.settings.token || '').trim() ||
            state.destinations.some(d => d.access_token && d.access_token.trim() === typedToken)
          )
        );
        // Prefer stored User Token automatically when tokenInput currently holds an already-exchanged Page Token
        const inputToken = (savedUserToken && (!typedToken || isTypedAlreadyPageToken))
          ? savedUserToken
          : (typedToken || savedUserToken);

        if (!appId) {
          showToast('សូមបញ្ចូល Facebook App ID ជាមុនសិន!', 'warning');
          return;
        }
        if (!appSecret || /^[•*]+$/.test(appSecret) || appSecret.length < 16) {
          showToast('App Secret មិនត្រឹមត្រូវ! សូមចុច "Show" លើ Meta App Basic Settings ដើម្បី Copy ៣២ ខ្ទង់ពិតៗ។', 'warning', 4500);
          if (DOM.fbAppSecretInput) DOM.fbAppSecretInput.focus();
          return;
        }
        if (!inputToken || inputToken.startsWith('EAAG_DEMO_')) {
          showToast('សូមបញ្ចូល User Access Token ថ្មី (ពី Graph API Explorer) ជាមុនសិន!', 'warning', 4200);
          if (DOM.tokenInput) DOM.tokenInput.focus();
          return;
        }

        await withButtonLoading(DOM.btnExchangePermanentToken, 'កំពុងបម្លែង Permanent Tokens...', async () => {
          renderDiagnosticsBox({
            status: 'warn',
            tokenTypeLabel: 'កំពុងបម្លែង...',
            headline: '♾️ កំពុងបម្លែង Short-Lived Token ➜ Long-Lived ➜ Permanent Page Tokens...',
            notes: ['កំពុងទាក់ទង Facebook OAuth Token Exchange (App Secret នឹងត្រូវលុបចេញពី Memory ភ្លាមៗ)...']
          });

          try {
            const exchangeUrl = `${FB_GRAPH_BASE}/oauth/access_token`
              + `?grant_type=fb_exchange_token`
              + `&client_id=${encodeURIComponent(appId)}`
              + `&client_secret=${encodeURIComponent(appSecret)}`
              + `&fb_exchange_token=${encodeURIComponent(inputToken)}`;

            const res = await fetch(exchangeUrl);
            const data = await res.json();

            // Immediately wipe App Secret from DOM input (never persist to localStorage!)
            if (DOM.fbAppSecretInput) DOM.fbAppSecretInput.value = '';

            if (!data || data.error || !data.access_token) {
              const errMsg = formatFbApiError(data && data.error ? data.error : { message: 'បម្លែង Token បរាជ័យ! សូមពិនិត្យ App Secret និងប្រាកដថា Token មិនទាន់ផុតកំណត់។' });
              renderDiagnosticsBox({
                status: 'err',
                tokenTypeLabel: '❌ Token Exchange Failed',
                headline: '❌ មិនអាចបម្លែងជា Permanent Token បានទេ',
                notes: [errMsg, '💡 សូម Generate User Token ថ្មី ១ ក្នុង Graph API Explorer រួចសាកបម្លែងភ្លាមមុនពេលវាផុតកំណត់!']
              });
              logMessage(`[PERMANENT TOKEN ERROR] ${errMsg}`, 'error');
              showToast('បម្លែង Permanent Token បរាជ័យ — សូមពិនិត្យ App Secret ឬ Token!', 'error', 4500);
              return;
            }

            // Use the 60-day Long-Lived User Token to fetch NEVER-EXPIRING Permanent Page Tokens via /me/accounts!
            const diag = await inspectAndConnectToken(data.access_token, state.settings.pageId);
            if (diag && diag.status !== 'err') {
              const pageCount = state.destinations.filter(d => d.type === 'page' && d.access_token).length;
              const permDiag = {
                ...diag,
                tokenTypeLabel: '♾️ Permanent Page Access Tokens (មិនចេះផុតកំណត់!)',
                headline: `♾️ ជោគជ័យ! Pages ទាំង ${pageCount} បានបម្លែងជា Permanent Tokens រួចរាល់!`,
                notes: [
                  '✅ Page Access Tokens ទាំងអស់ត្រូវបាន Save ក្នុង Browser ហើយ — មិនផុតកំណត់ក្នុង ២ ម៉ោងទៀតទេ!',
                  '🔒 App Secret ត្រូវបានលុបចោលពី Memory ដោយស្វ័យប្រវត្តិ (មិនរក្សាទុកទេ)។',
                  ...(diag.notes || [])
                ]
              };
              state.settings.tokenDiagnostics = permDiag;
              renderDiagnosticsBox(permDiag);
              saveStateToLocalStorage();
              logMessage(`♾️ [PERMANENT TOKEN SUCCESS] បានបម្លែង Pages ទាំង ${pageCount} ជា Permanent Never-Expiring Page Tokens ជោគជ័យ!`, 'success');
              showToast(`♾️ បម្លែង Pages ទាំង ${pageCount} ជា Permanent Tokens ជោគជ័យ!`, 'success', 4500);
            }
          } catch (err) {
            if (DOM.fbAppSecretInput) DOM.fbAppSecretInput.value = '';
            const msg = err && err.message ? err.message : 'Network error';
            renderDiagnosticsBox({
              status: 'err',
              tokenTypeLabel: '❌ Network Error',
              headline: '❌ បម្លែង Token បរាជ័យ',
              notes: [msg]
            });
            logMessage(`[PERMANENT TOKEN ERROR] ${msg}`, 'error');
            showToast(`បម្លែង Token បរាជ័យ: ${msg}`, 'error', 4500);
          }
        });
      });
    }

    // ---- Save Page Profile Button ----
    const btnSavePageProfile = document.getElementById('btnSavePageProfile');
    if (btnSavePageProfile) {
      btnSavePageProfile.addEventListener('click', () => {
        const token = DOM.tokenInput.value.trim();
        const pageId = DOM.pageIdInput.value.trim();

        if (!token || !pageId) {
          showToast('សូមបញ្ចូល Access Token និង Page ID ឱ្យបានត្រឹមត្រូវ!', 'warning');
          return;
        }

        const pageName = prompt('សូមបញ្ចូលឈ្មោះសម្គាល់ Page នេះ (ឧ. Sokha Fashion Store) ៖', `Page ${pageId.slice(-4)}`);
        if (!pageName) return;

        mutateState(s => {
          const existingIdx = s.savedPages.findIndex(p => p.pageId === pageId);
          if (existingIdx >= 0) {
            s.savedPages[existingIdx] = { name: pageName, pageId, token };
          } else {
            s.savedPages.push({ name: pageName, pageId, token });
          }
        }, { renderSavedPages: true });
        logMessage(`💾 បាន Save Page Profile: ${pageName} ចូលក្នុងបញ្ជីដោយជោគជ័យ!`, 'success');
        showToast(`💾 បានរក្សាទុក Page: ${pageName}`, 'success');
      });
    }

    // ---- Logout Button ----
    document.getElementById('btnFBLogout').addEventListener('click', () => {
      if (window.FB) {
        try { FB.logout(); } catch(e){}
      }
      state.settings.token = '';
      state.settings.userToken = '';
      state.settings.pageId = '';
      state.destinations.forEach(d => {
        if (d.access_token) d.access_token = '';
      });
      DOM.tokenInput.value  = '';
      DOM.pageIdInput.value = '';
      updateFBLoginUI(null, null);
      renderDestinations();
      updateCloudUnlockBannerVisibility();
      logMessage('Logged out from Facebook.', 'info');
      showToast('បាន Logout ចេញពីគណនី Facebook រួចរាល់', 'info');
    });
  };

  // ================================================================
  // PRIVATE CLOUD PIN UNLOCK MODULE (Vercel Serverless /api/unlock)
  // ================================================================
  const hasRealConnectedPages = () => state.destinations.some(
    d => d.type === 'page' && /^\d+$/.test(String(d.id)) && d.access_token && !String(d.access_token).startsWith('EAAG_DEMO_')
  );

  const setCloudUnlockStatus = (msg, variant = '') => {
    if (!DOM.cloudUnlockStatus) return;
    if (!msg) {
      DOM.cloudUnlockStatus.style.display = 'none';
      DOM.cloudUnlockStatus.textContent = '';
      DOM.cloudUnlockStatus.className = 'cloud-unlock-status';
      return;
    }
    DOM.cloudUnlockStatus.style.display = 'block';
    DOM.cloudUnlockStatus.className = `cloud-unlock-status${variant ? ` is-${variant}` : ''}`;
    DOM.cloudUnlockStatus.textContent = msg;
  };

  const updateCloudUnlockBannerVisibility = () => {
    if (!DOM.cloudUnlockBanner) return;
    if (hasRealConnectedPages()) {
      DOM.cloudUnlockBanner.style.display = 'none';
      return;
    }
    if (state.cloudUnlockAvailable) {
      DOM.cloudUnlockBanner.style.display = 'flex';
      if (DOM.cloudUnlockBannerHint) {
        DOM.cloudUnlockBannerHint.textContent = state.cloudUnlockConfigured
          ? 'វាយ PIN ១ ដង ទាញ Pages ទាំងអស់ស្វ័យប្រវត្តិ'
          : 'រង់ចាំបន្ថែម STUDIO_UNLOCK_PIN & FB_LONG_LIVED_TOKEN លើ Vercel';
      }
    } else {
      DOM.cloudUnlockBanner.style.display = 'none';
    }
  };

  const openCloudUnlockModal = () => {
    if (!DOM.cloudUnlockModal) return;
    if (!state.cloudUnlockConfigured && state.cloudUnlockAvailable && state.cloudUnlockMissing.length > 0) {
      setCloudUnlockStatus(
        `⚠️ មិនទាន់បានកំណត់ Environment Variables លើ Vercel៖ ${state.cloudUnlockMissing.join(', ')}\nសូមចូល Vercel Project → Settings → Environment Variables រួចបន្ថែមទាំង ២ នេះ និង Redeploy។`,
        'warn'
      );
    } else {
      setCloudUnlockStatus('');
    }
    DOM.cloudUnlockModal.classList.add('active');
    if (DOM.cloudPinInput) {
      DOM.cloudPinInput.value = '';
      DOM.cloudPinInput.focus();
    }
    refreshIcons();
  };

  const checkCloudUnlockAvailability = async () => {
    try {
      const res = await fetch('/api/unlock', { method: 'GET', cache: 'no-store' });
      if (!res || !res.ok) return;
      const data = await res.json().catch(() => null);
      if (!data || !data.ok) return;

      state.cloudUnlockAvailable = true;
      state.cloudUnlockConfigured = !!data.configured;
      state.cloudUnlockMissing = Array.isArray(data.missing) ? data.missing : [];
      if (data.appId && !state.settings.appId) {
        state.settings.appId = data.appId;
      }

      updateCloudUnlockBannerVisibility();

      // Auto-prompt PIN modal on cloud host when configured and no real Pages are connected yet!
      if (state.cloudUnlockConfigured && !hasRealConnectedPages()) {
        openCloudUnlockModal();
        showToast('🔐 បញ្ចូលលេខកូដសម្ងាត់ (PIN) ដើម្បីទាញ Facebook Pages ទាំងអស់!', 'info', 4000);
      }
    } catch {
      // Static local server without /api/unlock — ignore cleanly
    }
  };

  const submitCloudUnlock = async () => {
    const pin = DOM.cloudPinInput ? DOM.cloudPinInput.value.trim() : '';
    if (!pin) {
      setCloudUnlockStatus('⚠️ សូមបញ្ចូលលេខកូដសម្ងាត់ (PIN) ជាមុនសិន!', 'warn');
      if (DOM.cloudPinInput) DOM.cloudPinInput.focus();
      return;
    }

    await withButtonLoading(DOM.btnSubmitCloudUnlock, 'កំពុងផ្ទៀងផ្ទាត់ PIN...', async () => {
      setCloudUnlockStatus('');
      try {
        const res = await fetch('/api/unlock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ pin })
        });
        const data = await res.json().catch(() => null);

        // Immediately clear PIN from DOM input
        if (DOM.cloudPinInput) DOM.cloudPinInput.value = '';

        if (!res.ok || !data || !data.ok) {
          const errMsg = (data && data.error)
            ? data.error
            : (res.status === 404
              ? 'មុខងារ Cloud PIN ដំណើរការតែលើ Vercel (https://bulk-post.vercel.app) ប៉ុណ្ណោះ — លើ Local ប្រើ local-config.js ដោយស្វ័យប្រវត្តិ!'
              : 'មិនអាចដោះសោរបានទេ — សូមសាកល្បងម្តងទៀត!');
          setCloudUnlockStatus(`❌ ${errMsg}`, 'err');
          showToast(errMsg, 'error', 4200);
          if (DOM.cloudPinInput) DOM.cloudPinInput.focus();
          return;
        }

        const pages = Array.isArray(data.pages) ? data.pages : [];
        if (pages.length === 0) {
          setCloudUnlockStatus('❌ រកមិនឃើញ Facebook Page ទេ។', 'err');
          return;
        }

        const chosen = pages.find(p => p.id === state.settings.pageId) || pages[0];
        const diag = {
          status: 'ok',
          tokenType: 'page',
          tokenTypeLabel: '♾️ Permanent Page Tokens (Vercel Cloud PIN)',
          headline: `🔓 ដោះសោរជោគជ័យ! ភ្ជាប់ Facebook Pages ទាំង ${pages.length} រួចរាល់!`,
          pageId: chosen.id,
          pageName: chosen.name,
          appId: data.appId || state.settings.appId || '1133687009486708',
          appName: 'AutoPoster Pro',
          notes: [
            `✅ បានទាញ Permanent Page Access Tokens ទាំង ${pages.length} ពី Vercel Cloud ដោយសុវត្ថិភាព!`,
            '🔒 Long-Lived User Token រក្សាទុកតែលើ Vercel Server មិនបែកធ្លាយជាសាធារណៈឡើយ។'
          ]
        };

        if (data.appId) {
          state.settings.appId = data.appId;
          window.FB_APP_ID = data.appId;
          if (DOM.fbAppIdInput) DOM.fbAppIdInput.value = data.appId;
        }
        state.settings.token = chosen.access_token;
        state.settings.pageId = chosen.id;
        state.settings.tokenDiagnostics = diag;

        updateFBLoginUI(data.user, pages, { selectedPageId: chosen.id });
        syncRealPagesToDestinations(pages);
        renderDiagnosticsBox(diag);
        saveStateToLocalStorage();
        updateCloudUnlockBannerVisibility();

        setSessionCloudPin(pin);
        if (DOM.cloudUnlockModal) DOM.cloudUnlockModal.classList.remove('active');
        logMessage(`🔓 [CLOUD PIN UNLOCK] ភ្ជាប់ Facebook Pages ទាំង ${pages.length} ជោគជ័យ!`, 'success');
        showToast(`🔓 ដោះសោរជោគជ័យ! បានទាញ Facebook Pages ទាំង ${pages.length} ពី Cloud!`, 'success', 4500);

        // Resume any pending Vercel Cloud Queue action (Sync / Pull / Run Due) automatically!
        if (typeof pendingCloudAction === 'function') {
          const nextAction = pendingCloudAction;
          pendingCloudAction = null;
          setTimeout(() => nextAction(pin), 150);
        } else if (state.cloudQueueConfigured) {
          setTimeout(() => pullCloudQueueFromVercel(pin, { silent: true }), 300);
        }
      } catch (err) {
        if (DOM.cloudPinInput) DOM.cloudPinInput.value = '';
        const msg = err && err.message ? err.message : 'Network error';
        setCloudUnlockStatus(`❌ មិនអាចភ្ជាប់ទៅ Cloud API បានទេ (${msg})`, 'err');
        showToast('មិនអាចភ្ជាប់ទៅ Cloud Unlock API បានទេ!', 'error');
      }
    });
  };

  // ==========================================================================
  // ☁️ Vercel Cloud Auto-Publish Queue Client (Blob + Vercel Schedules)
  // ==========================================================================
  const CLOUD_PIN_SS_KEY = 'FB_AUTOPOSTER_CLOUD_PIN_SS';
  let pendingCloudAction = null;
  let cloudSyncBusy = false;

  const getSessionCloudPin = () => {
    try { return (sessionStorage.getItem(CLOUD_PIN_SS_KEY) || '').trim(); } catch (_) { return ''; }
  };
  const setSessionCloudPin = (pin) => {
    try { if (pin) sessionStorage.setItem(CLOUD_PIN_SS_KEY, String(pin).trim()); } catch (_) {}
  };
  const clearSessionCloudPin = () => {
    try { sessionStorage.removeItem(CLOUD_PIN_SS_KEY); } catch (_) {}
  };

  const computeImagesSignature = (images) => {
    const arr = Array.isArray(images) ? images : [];
    return `${arr.length}:${arr.map(s => `${String(s || '').length}_${String(s || '').slice(0, 28)}_${String(s || '').slice(-20)}`).join('|')}`;
  };

  const createSmallThumbDataUrl = (imgSrc) => new Promise((resolve) => {
    if (!imgSrc) { resolve(''); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxSide = 160;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const cw = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
        const ch = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        resolve(canvas.toDataURL('image/jpeg', 0.65));
      } catch (_) {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = imgSrc;
  });

  const updateCloudQueueStatusUI = (customText = null) => {
    const el = DOM.cloudQueueStatusText;
    if (!el) return;
    el.classList.remove('is-ready', 'is-warn');

    if (customText) {
      el.textContent = customText;
      if (state.cloudQueueConfigured) el.classList.add('is-ready');
      return;
    }
    if (!state.cloudQueueAvailable) {
      el.textContent = 'ℹ️ Cloud Auto-Publish ដំណើរការលើ https://bulk-post.vercel.app';
      return;
    }
    if (!state.cloudQueueConfigured) {
      el.classList.add('is-warn');
      el.textContent = !state.cloudQueueBlobConfigured
        ? '⚠️ ត្រូវភ្ជាប់ Vercel Blob (១ នាទី) — ចុចមើលវិធីដំឡើង'
        : `⚠️ ខ្វះ Vercel Env (${state.cloudQueueMissing.join(', ')}) — ចុចមើលវិធី`;
      return;
    }
    const formatWakeupLabel = (wakeup) => {
      const atStr = wakeup && wakeup.state === 'armed' && wakeup.at ? String(wakeup.at) : '';
      const m = atStr.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/);
      if (m) {
        const now = new Date();
        const todayY = String(now.getFullYear());
        const todayM = String(now.getMonth() + 1).padStart(2, '0');
        const todayD = String(now.getDate()).padStart(2, '0');
        return (m[1] === todayY && m[2] === todayM && m[3] === todayD)
          ? m[4]
          : `${m[3]}/${m[2]} ${m[4]}`;
      }
      const earliest = state.posts
        .filter(p => p && p.status === 'cloud_queued' && p.scheduledTime)
        .map(p => ({ ms: new Date(p.scheduledTime).getTime(), raw: p.scheduledTime }))
        .filter(x => Number.isFinite(x.ms))
        .sort((a, b) => a.ms - b.ms)[0];
      if (earliest) {
        const d = new Date(earliest.ms);
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const mo = String(d.getMonth() + 1).padStart(2, '0');
        return `${dd}/${mo} ${hh}:${mm}`;
      }
      return 'ដល់ម៉ោង';
    };

    const cloudQueuedCount = state.posts.filter(p => p.status === 'cloud_queued').length;
    const publishedCount = state.posts.filter(p => p.status === 'published').length;
    if (cloudQueuedCount > 0) {
      if (state.cloudWakeup && state.cloudWakeup.lastError && state.cloudWakeup.state !== 'armed') {
        el.classList.add('is-warn');
        el.textContent = `⚠️ Cloud ${cloudQueuedCount} រង់ចាំ • កំណត់ Smart Wakeup មិនទាន់បាន`;
      } else {
        el.classList.add('is-ready');
        const nextLabel = formatWakeupLabel(state.cloudWakeup);
        el.textContent = `⏰ Smart Wakeup • ភ្ញាក់ ${nextLabel} (${cloudQueuedCount} រង់ចាំ | ${publishedCount} បានផុស)`;
      }
    } else {
      el.classList.add('is-ready');
      el.textContent = publishedCount > 0
        ? `😴 Smart Sleep • ដេកស្ងៀម (0 ការដាស់) | ${publishedCount} បានផុស`
        : '😴 Smart Sleep • ដេកស្ងៀម (ភ្ញាក់តែពេលមាន Post ដល់ម៉ោង)';
    }
  };

  const showCloudSetupGuideModal = () => {
    const missingStr = (state.cloudQueueMissing || []).join(', ') || 'BLOB_READ_WRITE_TOKEN';
    showStudioConfirm({
      title: '☁️ របៀបបើក Vercel Blob (១ នាទី • ឥតគិតថ្លៃ 1GB)',
      message: `ដើម្បីឱ្យ Vercel ផុស Auto ពេលបិទកុំព្យូទ័រ សូមភ្ជាប់ Vercel Blob ម្តងគត់ (ខ្វះ៖ ${missingStr})៖`,
      metaLines: [
        '១. ចូល Vercel Dashboard ➜ គម្រោង bulk-post ➜ ចុច Tab «Storage»',
        '២. ចុច «Create Database» ➜ រើស «Blob» (Free) ➜ ដាក់ឈ្មោះ bulk-post-queue ➜ ចុច Create & Connect',
        '៣. ចុច Redeploy ១ ដង រួចត្រឡប់មក Refresh វេបសាយនេះជាការស្រេច!'
      ],
      confirmText: 'យល់ព្រម',
      cancelText: 'បិទ',
      confirmVariant: 'primary'
    });
  };

  const checkCloudQueueAvailability = async ({ silentPull = false } = {}) => {
    try {
      const res = await fetch('/api/cloud-queue', { method: 'GET', cache: 'no-store' });
      if (!res || !res.ok) {
        state.cloudQueueAvailable = false;
        updateCloudQueueStatusUI();
        return false;
      }
      const data = await res.json().catch(() => null);
      if (!data || !data.ok) {
        state.cloudQueueAvailable = false;
        updateCloudQueueStatusUI();
        return false;
      }
      state.cloudQueueAvailable = true;
      state.cloudQueueConfigured = !!data.configured;
      state.cloudQueueBlobConfigured = !!data.blobConfigured;
      state.cloudQueueMissing = Array.isArray(data.missing) ? data.missing : [];
      updateCloudQueueStatusUI();

      if (silentPull && state.cloudQueueConfigured && getSessionCloudPin()) {
        pullCloudQueueFromVercel(getSessionCloudPin(), { silent: true });
      }
      return state.cloudQueueConfigured;
    } catch (_) {
      state.cloudQueueAvailable = false;
      updateCloudQueueStatusUI();
      return false;
    }
  };

  const ensureCloudPinThenRun = async (actionFn) => {
    if (!state.cloudQueueAvailable || !state.cloudQueueConfigured) {
      await checkCloudQueueAvailability({ silentPull: false });
    }
    if (!state.cloudQueueAvailable) {
      showToast('☁️ មុខងារ Vercel Cloud Auto-Publish ដំណើរការលើ https://bulk-post.vercel.app ប៉ុណ្ណោះ!', 'warning', 4200);
      return;
    }
    if (!state.cloudQueueConfigured) {
      showCloudSetupGuideModal();
      return;
    }
    const pin = getSessionCloudPin();
    if (pin) {
      actionFn(pin);
      return;
    }
    pendingCloudAction = actionFn;
    openCloudUnlockModal();
    setCloudUnlockStatus('🔐 បញ្ចូល Cloud PIN ម្តងដើម្បីប្រើ Vercel Cloud Auto-Publish!', 'warn');
  };

  const deleteCloudPostIdsSilently = async (postIds) => {
    const ids = Array.from(new Set((postIds || []).filter(Boolean)));
    const pin = getSessionCloudPin();
    if (!state.cloudQueueConfigured || !pin || ids.length === 0) return;
    try {
      const res = await fetch('/api/cloud-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ pin, action: 'delete_many', postIds: ids })
      });
      const data = await res.json().catch(() => null);
      if (data && data.ok && data.wakeup) {
        state.cloudWakeup = data.wakeup;
      }
      updateCloudQueueStatusUI();
    } catch (_) {}
  };

  const syncAllPostsToVercelCloud = async (pin) => {
    if (cloudSyncBusy) return;
    const selectedPages = state.destinations.filter(d => d.type === 'page' && d.selected);
    if (selectedPages.length === 0) {
      showToast('សូមធីកជ្រើស Facebook Page យ៉ាងតិច ១ ក្នុងប្រអប់ទី ១ មុននឹងទុកលើ Cloud!', 'warning', 4000);
      return;
    }
    const targetPageIds = selectedPages.map(p => String(p.id));

    const isSyncable = (p) => p && p.status !== 'published' && p.status !== 'fb_scheduled' && p.status !== 'fb_draft' && Boolean(p.scheduledTime);
    const hasSelected = state.posts.some(p => p.selected);
    const targets = hasSelected
      ? state.posts.filter(p => p.selected && isSyncable(p))
      : state.posts.filter(isSyncable);

    if (targets.length === 0) {
      showToast('គ្មាន Post ដែលមានម៉ោង Schedule សម្រាប់ផ្ញើចូល Cloud ទេ! សូមចុច «កំណត់ម៉ោងលើ Posts ទាំងអស់» ជាមុនសិន។', 'warning', 4200);
      return;
    }

    cloudSyncBusy = true;
    const btn = DOM.btnSyncAllToCloud;
    const btnSpan = btn ? btn.querySelector('span') : null;
    const origLabel = btnSpan ? btnSpan.textContent : '☁️ ទុកលើ Vercel Cloud (ផុស Auto)';
    if (btn) btn.disabled = true;

    let syncedOk = 0;
    let failedCount = 0;
    let lastErr = '';

    try {
      setStudioProgress(0, `☁️ កំពុងផ្ញើ Posts ចូល Vercel Cloud (0/${targets.length})...`, 'កំពុង Upload រូប & កាលវិភាគ...');

      const BATCH_MAX_POSTS = 8;
      const BATCH_MAX_BYTES = 1_500_000;
      let pendingBatch = [];
      let pendingBytes = 0;

      const flushPendingBatch = async () => {
        if (pendingBatch.length === 0) return;
        const batchEntries = pendingBatch;
        pendingBatch = [];
        pendingBytes = 0;

        const upsertRes = await fetch('/api/cloud-queue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({
            pin,
            action: 'upsert_posts_batch',
            posts: batchEntries.map(e => e.payload)
          })
        });

        if (upsertRes.status === 401) {
          clearSessionCloudPin();
          throw new Error('INVALID_PIN');
        }
        const upsertData = await upsertRes.json().catch(() => null);
        if (!upsertRes.ok || !upsertData || !upsertData.ok || !Array.isArray(upsertData.results)) {
          const errMsg = (upsertData && upsertData.error) || `HTTP ${upsertRes.status}`;
          batchEntries.forEach(entry => {
            failedCount++;
            lastErr = errMsg;
            entry.post.lastError = `Cloud Sync បរាជ័យ: ${errMsg}`;
          });
          return;
        }

        if (upsertData.wakeup) {
          state.cloudWakeup = upsertData.wakeup;
        }
        const resultsById = new Map(upsertData.results.map(r => [String(r.id), r]));
        batchEntries.forEach((entry, idx) => {
          const r = resultsById.get(String(entry.payload.id)) || upsertData.results[idx];
          if (!r || !r.ok) {
            const errMsg = (r && r.error) || 'Sync failed';
            failedCount++;
            lastErr = errMsg;
            entry.post.lastError = `Cloud Sync បរាជ័យ: ${errMsg}`;
            return;
          }
          const post = entry.post;
          post.status = r.preservedPublished ? 'published' : 'cloud_queued';
          post.targetGroups = [...targetPageIds];
          post.cloudImagePaths = entry.imagePaths;
          post.cloudImageUrls = entry.imageUrls;
          post.cloudImagesHash = entry.sig;
          post.cloudThumbDataUrl = entry.thumbDataUrl;
          post.cloudSyncedAt = Date.now();
          post.lastError = null;
          syncedOk++;
        });
      };

      for (let i = 0; i < targets.length; i++) {
        const post = targets[i];
        const scheduledAtMs = new Date(post.scheduledTime).getTime();
        if (Number.isNaN(scheduledAtMs)) {
          failedCount++;
          lastErr = `Post #${i + 1}: ម៉ោង Schedule មិនត្រឹមត្រូវ`;
          continue;
        }

        try {
          const images = Array.isArray(post.images) ? post.images : [];
          const sig = computeImagesSignature(images);
          let imagePaths = Array.isArray(post.cloudImagePaths) ? [...post.cloudImagePaths] : [];
          let imageUrls = Array.isArray(post.cloudImageUrls) ? [...post.cloudImageUrls] : [];

          // Reuse already-uploaded Blob images if images haven't changed (instant reschedule/caption update!)
          const needImageUpload = images.length > 0 && (post.cloudImagesHash !== sig || imagePaths.length !== images.length);
          if (needImageUpload) {
            imagePaths = [];
            imageUrls = [];
            for (let imgIdx = 0; imgIdx < images.length; imgIdx++) {
              const src = images[imgIdx];
              if (String(src).startsWith('data:image/')) {
                const upRes = await fetch('/api/cloud-queue', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  cache: 'no-store',
                  body: JSON.stringify({ pin, action: 'upload_image', postId: post.id, index: imgIdx, dataUrl: src })
                });
                if (upRes.status === 401) {
                  clearSessionCloudPin();
                  throw new Error('INVALID_PIN');
                }
                const upData = await upRes.json().catch(() => null);
                if (!upRes.ok || !upData || !upData.ok) {
                  throw new Error((upData && upData.error) || `Upload រូបទី ${imgIdx + 1} បរាជ័យ`);
                }
                imagePaths.push(upData.pathname);
                imageUrls.push(upData.url || null);
              } else if (post.cloudImagePaths && post.cloudImagePaths[imgIdx]) {
                imagePaths.push(post.cloudImagePaths[imgIdx]);
                imageUrls.push((post.cloudImageUrls && post.cloudImageUrls[imgIdx]) || null);
              }
            }
          }

          const thumbDataUrl = post.cloudThumbDataUrl || (images[0] ? await createSmallThumbDataUrl(images[0]) : '');
          const payload = {
            id: post.id,
            caption: post.caption || '',
            scheduledTime: post.scheduledTime,
            scheduledAtMs,
            targetPageIds,
            imagePaths,
            imageUrls,
            thumbDataUrl,
            imageCount: images.length,
            posterMeta: post.posterMeta || null
          };
          const approxBytes = JSON.stringify(payload).length;

          if (pendingBatch.length >= BATCH_MAX_POSTS || (pendingBatch.length > 0 && pendingBytes + approxBytes > BATCH_MAX_BYTES)) {
            await flushPendingBatch();
          }

          pendingBatch.push({ post, payload, imagePaths, imageUrls, sig, thumbDataUrl });
          pendingBytes += approxBytes;

          if (pendingBatch.length >= BATCH_MAX_POSTS) {
            await flushPendingBatch();
          }
        } catch (err) {
          if (err && err.message === 'INVALID_PIN') {
            hideStudioProgress(0);
            showToast('🔐 លេខកូដ PIN ផុតសុពលភាព — សូមបញ្ចូល PIN ម្តងទៀត!', 'warning', 3500);
            pendingCloudAction = (newPin) => syncAllPostsToVercelCloud(newPin);
            openCloudUnlockModal();
            return;
          }
          failedCount++;
          lastErr = (err && err.message) ? err.message : 'Sync failed';
          post.lastError = `Cloud Sync បរាជ័យ: ${lastErr}`;
        }

        const pct = Math.round(((i + 1) / targets.length) * 100);
        if (btnSpan) btnSpan.textContent = `☁️ កំពុងផ្ញើ... ${pct}%`;
        setStudioProgress(pct, `☁️ កំពុងផ្ញើចូល Vercel Cloud (${i + 1}/${targets.length})...`, `${pct}% • រៀបចំរួច ${i + 1}/${targets.length}`);
      }

      try {
        await flushPendingBatch();
      } catch (err) {
        if (err && err.message === 'INVALID_PIN') {
          hideStudioProgress(0);
          showToast('🔐 លេខកូដ PIN ផុតសុពលភាព — សូមបញ្ចូល PIN ម្តងទៀត!', 'warning', 3500);
          pendingCloudAction = (newPin) => syncAllPostsToVercelCloud(newPin);
          openCloudUnlockModal();
          return;
        }
        failedCount++;
        lastErr = (err && err.message) ? err.message : 'Sync failed';
      }

      mutateState(null, { renderPosts: true, renderPreview: true });
      updateCloudQueueStatusUI();
      setStudioProgress(100, `✅ បានរក្សាទុក ${syncedOk}/${targets.length} Posts លើ Vercel Cloud!`, 'បិទកុំព្យូទ័របាន — ដល់ម៉ោង Vercel ផុស Public ស្វ័យប្រវត្តិ');
      hideStudioProgress(2800);

      const summary = failedCount > 0
        ? `☁️ រក្សាទុកលើ Vercel Cloud: ជោគជ័យ ${syncedOk}/${targets.length} (${lastErr})`
        : `☁️ រក្សាទុកទាំង ${syncedOk} Posts លើ Vercel Cloud រួចរាល់! បិទកុំព្យូទ័រក៏ផុស Public Auto ហើយអាចកែម៉ោងបានគ្រប់ពេល!`;
      logMessage(summary, failedCount > 0 ? 'warning' : 'success');
      showToast(summary, failedCount > 0 ? 'warning' : 'success', 5000);
    } finally {
      if (btn) btn.disabled = false;
      if (btnSpan) btnSpan.textContent = origLabel;
      cloudSyncBusy = false;
    }
  };

  const pullCloudQueueFromVercel = async (pin, { silent = false } = {}) => {
    try {
      if (!silent && DOM.btnPullCloudQueue) DOM.btnPullCloudQueue.disabled = true;
      const res = await fetch('/api/cloud-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ pin, action: 'list' })
      });
      if (res.status === 401) {
        clearSessionCloudPin();
        if (!silent) {
          showToast('🔐 PIN មិនត្រឹមត្រូវ — សូមបញ្ចូល PIN ម្តងទៀត!', 'warning');
          pendingCloudAction = (newPin) => pullCloudQueueFromVercel(newPin, { silent: false });
          openCloudUnlockModal();
        }
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) {
        if (!silent) showToast((data && data.error) || 'មិនអាចទាញ Cloud Queue បានទេ!', 'error');
        return;
      }

      const cloudPosts = Array.isArray(data.posts) ? data.posts : [];
      let added = 0;
      let updated = 0;

      mutateState(s => {
        const localById = new Map(s.posts.map(p => [p.id, p]));
        cloudPosts.forEach(cp => {
          const local = localById.get(cp.id);
          const displayImages = (Array.isArray(cp.imageUrls) && cp.imageUrls.filter(Boolean).length > 0)
            ? cp.imageUrls.filter(Boolean)
            : (cp.thumbDataUrl ? [cp.thumbDataUrl] : []);

          if (local) {
            local.status = cp.status || local.status;
            if (cp.publishedId) local.publishedId = cp.publishedId;
            if (cp.fbPermalink) local.fbPermalink = cp.fbPermalink;
            if (cp.status === 'published') {
              local.fbPostMode = 'public';
              local.fbIsPublished = true;
            }
            if (Array.isArray(cp.pageResults) && cp.pageResults.length > 0) local.pageResults = cp.pageResults;
            local.lastError = cp.lastError || null;
            if (cp.scheduledTime) local.scheduledTime = cp.scheduledTime;
            if (cp.caption) local.caption = cp.caption;
            local.cloudImagePaths = Array.isArray(cp.imagePaths) ? cp.imagePaths : (local.cloudImagePaths || []);
            local.cloudImageUrls = Array.isArray(cp.imageUrls) ? cp.imageUrls : (local.cloudImageUrls || []);
            local.cloudThumbDataUrl = cp.thumbDataUrl || local.cloudThumbDataUrl || '';
            local.cloudSyncedAt = cp.updatedAt || Date.now();
            updated++;
          } else {
            const created = createPostObject(
              displayImages[0] || null,
              displayImages.slice(1),
              cp.caption || '',
              cp.scheduledTime || (cp.scheduledAtMs ? formatLocalIsoDatetime(new Date(cp.scheduledAtMs)) : null),
              cp.posterMeta || null
            );
            created.id = cp.id;
            created.status = cp.status || 'cloud_queued';
            created.targetGroups = Array.isArray(cp.targetPageIds) ? cp.targetPageIds : [];
            created.publishedId = cp.publishedId || null;
            created.fbPermalink = cp.fbPermalink || null;
            created.fbPostMode = cp.status === 'published' ? 'public' : null;
            created.fbIsPublished = cp.status === 'published';
            created.pageResults = Array.isArray(cp.pageResults) ? cp.pageResults : [];
            created.lastError = cp.lastError || null;
            created.cloudImagePaths = Array.isArray(cp.imagePaths) ? cp.imagePaths : [];
            created.cloudImageUrls = Array.isArray(cp.imageUrls) ? cp.imageUrls : [];
            created.cloudThumbDataUrl = cp.thumbDataUrl || '';
            created.cloudImagesHash = computeImagesSignature(created.images);
            created.cloudSyncedAt = cp.updatedAt || Date.now();
            s.posts.push(created);
            added++;
          }
        });
      }, { renderPosts: true, renderPreview: true });

      if (data.wakeup) {
        state.cloudWakeup = data.wakeup;
      }
      const queuedNow = cloudPosts.filter(p => p.status === 'cloud_queued').length;
      const pubNow = cloudPosts.filter(p => p.status === 'published').length;
      updateCloudQueueStatusUI();
      if (!silent) {
        const msg = `🔄 ទាញពី Vercel Cloud រួចរាល់: សរុប ${cloudPosts.length} Posts (${queuedNow} រង់ចាំ, ${pubNow} បានផុស; ថ្មី ${added}, អាប់ដេត ${updated})`;
        logMessage(msg, 'success');
        showToast(msg, 'success', 4200);
      }
    } catch (err) {
      if (!silent) showToast(`មិនអាចទាញពី Cloud បានទេ: ${err.message || err}`, 'error');
    } finally {
      if (!silent && DOM.btnPullCloudQueue) DOM.btnPullCloudQueue.disabled = false;
    }
  };

  const runCloudDuePostsNow = async (pin) => {
    try {
      if (DOM.btnRunCloudDueNow) {
        DOM.btnRunCloudDueNow.disabled = true;
        DOM.btnRunCloudDueNow.textContent = '⏳ កំពុងឆែក...';
      }
      const res = await fetch('/api/cloud-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ pin, action: 'run_due_now' })
      });
      if (res.status === 401) {
        clearSessionCloudPin();
        showToast('🔐 PIN មិនត្រឹមត្រូវ — សូមបញ្ចូល PIN ម្តងទៀត!', 'warning');
        pendingCloudAction = (newPin) => runCloudDuePostsNow(newPin);
        openCloudUnlockModal();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) {
        showToast((data && data.error) || 'មិនអាចដំណើរការ Cloud Auto-Publish បានទេ!', 'error');
        return;
      }

      if (data.wakeup) {
        state.cloudWakeup = data.wakeup;
      }
      if (data.due === 0) {
        showToast(`☁️ ឆែករួច (${data.checked} Posts លើ Cloud): មិនទាន់មាន Post ណាដល់ម៉ោងផុសទេ!`, 'info', 3600);
      } else {
        const msg = `🚀 Vercel Cloud បានផុស Public: ជោគជ័យ ${data.published}/${data.due} (បរាជ័យ ${data.failed})`;
        logMessage(msg, data.failed > 0 ? 'warning' : 'success');
        showToast(msg, data.failed > 0 ? 'warning' : 'success', 4500);
      }
      await pullCloudQueueFromVercel(pin, { silent: true });
    } catch (err) {
      showToast(`មានបញ្ហា៖ ${err.message || err}`, 'error');
    } finally {
      if (DOM.btnRunCloudDueNow) {
        DOM.btnRunCloudDueNow.disabled = false;
        DOM.btnRunCloudDueNow.textContent = '▶ ផុសដល់ម៉ោងឥឡូវ';
      }
    }
  };

  // ==========================================================================
  // 📥 Poster Bridge — receive rendered posters from Bulk Poster Generator
  // (cross-tab window.postMessage, images only → 1 poster = 1 Post)
  // ==========================================================================
  const POSTER_BRIDGE_ORIGINS = new Set([
    'https://bulk-poster-sandy.vercel.app',
    'https://bulk-poster.vercel.app',
    'http://localhost:8090',
    'http://127.0.0.1:8090'
  ]);
  const POSTER_BRIDGE_MAX_DIM = 2048;            // Facebook recommended max side
  const POSTER_BRIDGE_MAX_IMAGES = 300;
  const POSTER_BRIDGE_MAX_BYTES = 25 * 1024 * 1024;
  const posterBridgeSessions = new Map();
  let persistRestorePromise = Promise.resolve();

  const posterBlobToJpegDataUrl = async (blob) => {
    let source = null;
    let w = 0;
    let h = 0;
    let cleanup = () => {};
    if (window.createImageBitmap) {
      source = await createImageBitmap(blob);
      w = source.width;
      h = source.height;
      cleanup = () => { if (typeof source.close === 'function') source.close(); };
    } else {
      const objUrl = URL.createObjectURL(blob);
      cleanup = () => URL.revokeObjectURL(objUrl);
      source = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('decode_failed'));
        img.src = objUrl;
      });
      w = source.naturalWidth;
      h = source.naturalHeight;
    }
    try {
      if (!w || !h) throw new Error('decode_failed');
      const scale = Math.min(1, POSTER_BRIDGE_MAX_DIM / Math.max(w, h));
      const cw = Math.max(1, Math.round(w * scale));
      const ch = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cw, ch);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, cw, ch);
      return canvas.toDataURL('image/jpeg', 0.9);
    } finally {
      cleanup();
    }
  };

  const replyToPoster = (event, payload) => {
    try {
      event.source.postMessage({ bpgBridge: 1, ...payload }, event.origin);
    } catch (err) {
      console.warn('[PosterBridge] reply failed:', err);
    }
  };

  const finalizePosterBridgeSession = async (sessionId) => {
    const session = posterBridgeSessions.get(sessionId);
    posterBridgeSessions.delete(sessionId);
    const items = session ? session.items.filter(Boolean) : [];
    if (items.length === 0) return 0;

    const autoSplit = !!(DOM.autoSplitCheckbox && DOM.autoSplitCheckbox.checked);
    const newPosts = items.map(item => createPostObject(item.dataUrl, [], '', null, {
      fields: item.fields || {},
      headers: (session.headers && session.headers.length > 0) ? session.headers : Object.keys(item.fields || {}),
      nameHeader: item.nameHeader || session.nameHeader || '',
      sourceFileName: item.name || '',
      batchSessionId: sessionId
    }));

    mutateState((st) => {
      newPosts.forEach(p => st.posts.push(p));
    }, { save: false });
    if (autoSplit) await calculateAutoSchedules();

    let appliedCaptions = 0;
    if (state.settings.captionAutoApply !== false) {
      appliedCaptions = applyTemplateToTargetPosts(newPosts);
    }

    mutateState(null, { renderPosts: true, renderPreview: true, previewPostId: newPosts[newPosts.length - 1].id });
    syncCaptionTemplateUI();

    const captionNote = appliedCaptions > 0 ? ' + ដាក់ទម្រង់ & កាលបរិច្ឆេទ Auto រួចរាល់' : '';
    setStudioProgress(100, `✅ បានទទួល Poster ទាំង ${items.length} សន្លឹក រួចរាល់!`, '100%');
    hideStudioProgress(2200);
    logMessage(`✅ បានទទួល Poster ${items.length} សន្លឹកពី Bulk Poster ➜ បង្កើត ${items.length} Posts${captionNote}!`, 'success');
    showToast(`📥 បានទទួល Poster ${items.length} សន្លឹក ➜ បង្កើត ${items.length} Posts${captionNote}!`, 'success', 4800);
    return items.length;
  };

  const handlePosterBridgeMessage = async (event) => {
    const d = event.data;
    if (!d || d.bpgBridge !== 1 || typeof d.type !== 'string' || !event.source) return;
    if (!POSTER_BRIDGE_ORIGINS.has(event.origin)) {
      console.warn('[PosterBridge] blocked unlisted origin:', event.origin);
      return;
    }
    const sessionId = d.sessionId ? String(d.sessionId).slice(0, 64) : '';

    switch (d.type) {
      case 'PING':
        replyToPoster(event, { type: 'READY' });
        break;

      case 'BATCH_START': {
        const total = Math.min(parseInt(d.total, 10) || 0, POSTER_BRIDGE_MAX_IMAGES);
        if (!sessionId || total <= 0) return;
        const headers = Array.isArray(d.headers)
          ? d.headers.slice(0, 40).map(h => String(h || '').trim().slice(0, 120)).filter(Boolean)
          : [];
        const nameHeader = d.nameHeader ? String(d.nameHeader).trim().slice(0, 120) : '';
        posterBridgeSessions.set(sessionId, { total, received: 0, headers, nameHeader, items: new Array(total) });
        setStudioProgress(0, `📥 កំពុងទទួល Poster ពី Bulk Poster (0/${total})...`, 'សូមរង់ចាំបន្តិច...');
        logMessage(`📥 កំពុងទទួល Poster ${total} សន្លឹកពី Bulk Poster Generator...`, 'info');
        showToast(`📥 កំពុងទទួល Poster ${total} សន្លឹក...`, 'info');
        break;
      }

      case 'IMAGE': {
        const session = posterBridgeSessions.get(sessionId);
        const index = Number(d.index);
        if (!session || !Number.isInteger(index) || index < 0 || index >= session.total) {
          replyToPoster(event, { type: 'ACK', sessionId, index: d.index, ok: false, error: 'invalid_session' });
          return;
        }
        const blob = d.blob;
        if (!(blob instanceof Blob) || !String(blob.type).startsWith('image/') || blob.size > POSTER_BRIDGE_MAX_BYTES) {
          replyToPoster(event, { type: 'ACK', sessionId, index, ok: false, error: 'invalid_image' });
          return;
        }
        try {
          const dataUrl = await posterBlobToJpegDataUrl(blob);
          const wasEmpty = !session.items[index];
          session.items[index] = {
            dataUrl,
            name: d.name ? String(d.name).slice(0, 200) : '',
            fields: sanitizeBridgeFields(d.fields),
            nameHeader: d.nameHeader ? String(d.nameHeader).trim().slice(0, 120) : session.nameHeader
          };
          if (wasEmpty) session.received = (session.received || 0) + 1;
          const pct = Math.min(99, Math.round((session.received / session.total) * 100));
          setStudioProgress(pct, `📥 កំពុងទទួល Poster ពី Bulk Poster (${session.received}/${session.total})...`, d.name ? String(d.name) : `${pct}%`);
          replyToPoster(event, { type: 'ACK', sessionId, index, ok: true });
        } catch (err) {
          console.warn('[PosterBridge] decode failed:', err);
          replyToPoster(event, { type: 'ACK', sessionId, index, ok: false, error: 'decode_failed' });
        }
        break;
      }

      case 'BATCH_END': {
        await persistRestorePromise; // never let an IDB restore overwrite freshly received posters
        const added = await finalizePosterBridgeSession(sessionId);
        replyToPoster(event, { type: 'DONE', sessionId, added });
        break;
      }

      case 'BATCH_ABORT':
        if (posterBridgeSessions.delete(sessionId)) {
          hideStudioProgress(0);
          logMessage('⚠️ ការបាញ់ Poster ពី Bulk Poster ត្រូវបានបោះបង់ (មិនបានបន្ថែម Post ណាមួយទេ)', 'warning');
        }
        break;

      default:
        break;
    }
  };

  const setupPosterBridge = () => {
    window.addEventListener('message', handlePosterBridgeMessage);
  };

  // App Initialization
  const init = () => {
    initDefaultTime();
    const hasSavedState = loadStateFromLocalStorage();
    syncCaptionTemplateUI();
    syncSmartScheduleUI();
    renderDestinations();
    renderPosts();
    renderFBPreview();
    setupEventListeners();
    setupFBLoginButtons();
    setupPosterBridge();
    refreshIcons();
    persistRestorePromise = restoreFromIdbBackupIfNewer();
    if (hasSavedState) {
      logMessage(`FB AutoPoster Pro App Initialized. Loaded ${state.posts.length} saved posts from local session.`, 'success');
    } else {
      logMessage('FB AutoPoster Pro App Initialized. Ready to post!', 'info');
    }

    // Safe Local-Only Auto-Connect via gitignored local-config.js (zero manual typing on localhost!)
    if (window.LOCAL_FB_CONFIG && window.LOCAL_FB_CONFIG.token) {
      if (window.LOCAL_FB_CONFIG.appId) {
        state.settings.appId = window.LOCAL_FB_CONFIG.appId;
        window.FB_APP_ID = window.LOCAL_FB_CONFIG.appId;
        if (DOM.fbAppIdInput) DOM.fbAppIdInput.value = window.LOCAL_FB_CONFIG.appId;
      }
      if (!hasRealConnectedPages() || state.settings.userToken !== window.LOCAL_FB_CONFIG.token) {
        logMessage('🔌 កំពុងភ្ជាប់ Local Facebook Token និងទាញយក Pages ទាំងអស់ដោយស្វ័យប្រវត្តិ...', 'info');
        inspectAndConnectToken(window.LOCAL_FB_CONFIG.token, state.settings.pageId);
      }
    } else if (!hasRealConnectedPages()) {
      // On Vercel public site (no local-config.js): detect Private Cloud PIN Unlock API!
      checkCloudUnlockAvailability();
    }

    // Check Vercel Cloud Auto-Publish Queue availability (auto-pulls status if PIN unlocked in session)
    checkCloudQueueAvailability({ silentPull: true });
  };

  init();
});
