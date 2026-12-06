/* ==========================================================================
   FB BULK POSTER & GROUP SCHEDULER - CORE JAVASCRIPT ENGINE
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  // Global Application State
  const state = {
    posts: [],
    destinations: [
      { id: 'g_101', name: 'ផ្សារទិញលក់ ភ្នំពេញ (Phnom Penh Market)', type: 'group', selected: true },
      { id: 'g_102', name: 'Khmer E-commerce & Retail Club', type: 'group', selected: true },
      { id: 'p_201', name: 'My Online Store (Official Page)', type: 'page', selected: true }
    ],
    settings: {
      appId: '1133687009486708',
      token: '',
      userToken: '',
      pageId: '',
      useSimulation: false,
      tokenDiagnostics: null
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
    cloudUnlockMissing: []
  };

  // Sample Demo Images for Quick Testing
  const SAMPLE_IMAGES = [
    {
      title: 'កាបូបស្ពាយម៉ូដថ្មី (New Fashion Bag)',
      caption: '🔥 ម៉ូដថ្មីទើបមកដល់! កាបូបស្ពាយស្អាត គុណភាពខ្ពស់ ធានាតម្លៃសមរម្យបំផុត។\n\n👉 ផ្ញើសារទិញឥឡូវនេះទទួលបានការបញ្ចុះតម្លៃ 20%!\n☎️ ទំនាក់ទំនង: 012 345 678\n\n#khmer #fashion #shop #promotion #cambodia',
      url: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&auto=format&fit=crop&q=80',
      extras: [
        'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=600&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=600&auto=format&fit=crop&q=80'
      ]
    },
    {
      title: 'ស្បែកជើងរត់ប្រណាំង (Sports Shoes)',
      caption: '👟 ស្បែកជើងកីឡាម៉ូដទាន់សម័យ ពាក់ស្រួល មិនឈឺជើង សម្រួលដល់ការរត់ និងហាត់ប្រាណ។\n\n🚚 ដឹកជញ្ជូនរហ័ស ២៤ខេត្តក្រុង!\n#shoes #sportswear #khmer #onlineby',
      url: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&auto=format&fit=crop&q=80',
      extras: []
    },
    {
      title: 'នាឡិកាដៃ Smartwatch',
      caption: '⌚ Smartwatch ជំនាន់ថ្មី អាចវាស់ចង្វាក់បេះដូង ជំហាន និងមើលសារ Notification ពីទូរស័ព្ទបានយ៉ាងងាយស្រួល។\n\n🎁 មានកាដូថែមជូនពិសេស!\n#smartwatch #tech #gadget #cambodia',
      url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=80',
      extras: [
        'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=600&auto=format&fit=crop&q=80'
      ]
    },
    {
      title: 'កាសស្តាប់ត្រចៀក Wireless',
      caption: '🎧 កាស Bluetooth សំឡេងបាស់បុកពីរោះ ការពារសម្លេងរំខានខាងក្រៅ (Noise Cancelling)។\n\nសាកថ្ម ១ដងប្រើបាន ៨ម៉ោង!\n#audio #headphones #khmershop',
      url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=80',
      extras: []
    }
  ];

  // DOM Elements Cache
  const DOM = {
    // Header Stats
    statTotalPosts: document.getElementById('statTotalPosts'),
    statScheduled: document.getElementById('statScheduled'),
    statPublished: document.getElementById('statPublished'),
    statActiveGroups: document.getElementById('statActiveGroups'),

    // Top Header Buttons
    btnLoadDemo: document.getElementById('btnLoadDemo'),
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
    btnApplyAutoSchedule: document.getElementById('btnApplyAutoSchedule'),
    btnPushAllNativeSchedule: document.getElementById('btnPushAllNativeSchedule'),
    targetDestinationsList: document.getElementById('targetDestinationsList'),
    selectedPagesCountBadge: document.getElementById('selectedPagesCountBadge'),
    btnSelectAllPages: document.getElementById('btnSelectAllPages'),
    btnDeselectAllPages: document.getElementById('btnDeselectAllPages'),
    btnRefreshPagesList: document.getElementById('btnRefreshPagesList'),
    btnAddCustomGroupBtn: document.getElementById('btnAddCustomGroupBtn'),
    autoShareToGroups: document.getElementById('autoShareToGroups'),
    globalCaptionInput: document.getElementById('globalCaptionInput'),
    btnApplyGlobalCaption: document.getElementById('btnApplyGlobalCaption'),
    btnOpenAiCaptionModal: document.getElementById('btnOpenAiCaptionModal'),

    // Workspace Center & Toolbar
    selectAllCheckbox: document.getElementById('selectAllCheckbox'),
    selectedCountText: document.getElementById('selectedCountText'),
    postSearchInput: document.getElementById('postSearchInput'),
    postSortSelect: document.getElementById('postSortSelect'),
    btnDeleteSelected: document.getElementById('btnDeleteSelected'),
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

    // Extra File Input
    extraFileInput: document.getElementById('extraFileInput'),

    // Modals
    settingsModal: document.getElementById('settingsModal'),
    fbAppIdInput: document.getElementById('fbAppIdInput'),
    btnDemoFBLogin: document.getElementById('btnDemoFBLogin'),
    tokenInput: document.getElementById('tokenInput'),
    pageIdInput: document.getElementById('pageIdInput'),
    fbAppSecretInput: document.getElementById('fbAppSecretInput'),
    btnExchangePermanentToken: document.getElementById('btnExchangePermanentToken'),
    btnVerifyToken: document.getElementById('btnVerifyToken'),
    fbDiagnosticsBox: document.getElementById('fbDiagnosticsBox'),
    useSimulationMode: document.getElementById('useSimulationMode'),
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

  // LocalStorage State Persistence
  const saveStateToLocalStorage = () => {
    try {
      const dataToSave = {
        posts: state.posts,
        destinations: state.destinations,
        settings: state.settings,
        savedPages: state.savedPages
      };
      localStorage.setItem('FB_AUTOPOSTER_PERSIST_STATE', JSON.stringify(dataToSave));
    } catch (err) {
      console.warn('LocalStorage save failed:', err);
      if (err && err.name === 'QuotaExceededError') {
        logMessage('⚠️ LocalStorage ពេញដោយសាររូបភាពធំពេក — ទិន្នន័យនៅប្រើបានក្នុង Session នេះ តែអាចមិនរក្សាទុកពេល Refresh', 'warning');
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
        state.settings.useSimulation = false;
        state.settings.tokenDiagnostics = null;
        if (DOM.tokenInput) DOM.tokenInput.value = page.token;
        if (DOM.pageIdInput) DOM.pageIdInput.value = page.pageId;
        if (DOM.useSimulationMode) DOM.useSimulationMode.checked = false;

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
      const saved = localStorage.getItem('FB_AUTOPOSTER_PERSIST_STATE');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.posts && Array.isArray(parsed.posts)) state.posts = parsed.posts;
        if (parsed.destinations && Array.isArray(parsed.destinations)) state.destinations = parsed.destinations;
        if (parsed.settings) state.settings = { ...state.settings, ...parsed.settings };
        if (parsed.savedPages && Array.isArray(parsed.savedPages)) state.savedPages = parsed.savedPages;

        // Auto-migrate legacy broken App ID (854470550953066) to the new Pages App ID (1133687009486708)
        const defaultAppId = (window.LOCAL_FB_CONFIG && window.LOCAL_FB_CONFIG.appId) ? window.LOCAL_FB_CONFIG.appId : '1133687009486708';
        if (!state.settings.appId || state.settings.appId === '854470550953066') {
          state.settings.appId = defaultAppId;
        }

        // Sync DOM inputs from loaded settings
        if (DOM.fbAppIdInput) DOM.fbAppIdInput.value = state.settings.appId || defaultAppId;
        if (DOM.tokenInput) DOM.tokenInput.value = state.settings.token || '';
        if (DOM.pageIdInput) DOM.pageIdInput.value = state.settings.pageId || '';
        if (DOM.useSimulationMode) DOM.useSimulationMode.checked = !!state.settings.useSimulation;

        // Restore active user login state if token or userData exists
        if (state.settings.userData || state.settings.token) {
          const userObj = state.settings.userData || { id: state.settings.pageId || 'usr_token', name: 'Connected Page', email: 'Page Token Active' };
          const pagesArr = state.settings.pagesData && state.settings.pagesData.length > 0
            ? state.settings.pagesData
            : (state.settings.pageId ? [{ id: state.settings.pageId, name: userObj.name || 'Connected Page', access_token: state.settings.token }] : []);
          updateFBLoginUI(userObj, pagesArr, { preserveSimulation: true, silent: true });
          if (DOM.tokenInput) DOM.tokenInput.value = state.settings.token || '';
          if (DOM.pageIdInput) DOM.pageIdInput.value = state.settings.pageId || '';
          if (DOM.useSimulationMode) DOM.useSimulationMode.checked = !!state.settings.useSimulation;
          if (state.settings.tokenDiagnostics) {
            renderDiagnosticsBox(state.settings.tokenDiagnostics);
          }
        } else {
          if (DOM.useSimulationMode) DOM.useSimulationMode.checked = !!state.settings.useSimulation;
        }

        renderSavedPages();
        return true;
      } else {
        if (DOM.useSimulationMode) DOM.useSimulationMode.checked = !!state.settings.useSimulation;
      }
    } catch (err) {
      console.warn('LocalStorage load failed:', err);
    }
    return false;
  };

  // Update Header & Counter Stats
  const updateStats = () => {
    const draftCount = state.posts.filter(p => p.status === 'draft' || p.status === 'fb_draft').length;
    const scheduledCount = state.posts.filter(p => p.status === 'scheduled' || p.status === 'fb_scheduled').length;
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
    syncBulkBtnLabel(DOM.btnDeleteSelected, 'លុប');
    syncBulkBtnLabel(DOM.btnDraftSelected, 'ផ្ញើ FB Draft');
    syncBulkBtnLabel(DOM.btnScheduleSelected, 'ផ្ញើ FB Schedule');
    syncBulkBtnLabel(DOM.btnPublishSelected, 'ផុស Public ភ្លាមៗ');

    // Auto save state
    saveStateToLocalStorage();
  };

  // Sync Real Connected Facebook Pages into Section 3 Multi-Page Selector (replaces fake demo defaults)
  const DEMO_DEST_IDS = new Set(['g_101', 'g_102', 'p_201', 'p_202', 'p_203']);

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
      d => !DEMO_DEST_IDS.has(String(d.id)) && !fetchedIds.has(String(d.id))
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

  // Create a Blank Text-Only Post (with optional ability to attach images later)
  const createBlankTextPost = () => {
    const newPost = createPostObject(null, [], '');
    mutateState(s => s.posts.push(newPost), { renderPosts: true, renderPreview: true, previewPostId: newPost.id });
    logMessage(`✍️ បានបង្កើត Text Post #${state.posts.length} ថ្មី!`, 'success');
    showToast(`✍️ បានបង្កើត Text Post #${state.posts.length} ថ្មី!`, 'success');
  };

  // Create a New Post Object
  const createPostObject = (primaryImageUrl, extraImages = [], caption = '', scheduledTime = null) => {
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
      lastError: null
    };
  };

  // Auto-Calculate Schedules across Posts (auto-bumps stale start times so FB >= 10 mins always passes!)
  const calculateAutoSchedules = () => {
    if (state.posts.length === 0) {
      showToast('មិនទាន់មាន Post ទេ! សូម Upload រូបភាព ឬចុច Demo ជាមុនសិន។', 'warning');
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
      updatedCount++;
    });

    if (updatedCount === 0) {
      showToast('Posts ទាំងអស់ត្រូវបាន Publish ឬកំណត់ម៉ោងលើ Facebook រួចរាល់ហើយ!', 'info');
      return;
    }

    mutateState(null, { renderPosts: true, renderPreview: true });
    const toastMsg = wasBumped
      ? `ម៉ោងចាស់ហួសពេល ➜ កែស្វ័យប្រវត្តិទៅ +១៥ នាទី និងកំណត់ម៉ោងជូន ${updatedCount} Posts!`
      : `បានកំណត់ម៉ោង Schedule ជូន ${updatedCount} Posts (ចន្លោះ ${intervalMins} នាទី)!`;
    logMessage(`បានកំណត់ម៉ោង Schedule ជូន Posts ចំនួន ${updatedCount} ដោយជោគជ័យ!${wasBumped ? ' (បានរំកិលម៉ោងចាប់ផ្តើមទៅ +15 នាទីស្វ័យប្រវត្តិ)' : ''}`, 'success');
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
      DOM.fbPreviewPhotoGrid.innerHTML = `<img src="https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=600&auto=format&fit=crop&q=80" alt="Preview" />`;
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
      filteredPosts = filteredPosts.filter(p => p.status === 'scheduled' || p.status === 'fb_scheduled');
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
              <button class="btn btn-ghost-accent" id="heroBtnLoadDemo">
                <i data-lucide="sparkles"></i> សាកល្បង Demo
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
      const heroBtnLoadDemo = document.getElementById('heroBtnLoadDemo');
      if (heroBtnLoadDemo) heroBtnLoadDemo.addEventListener('click', loadDemoData);

      refreshIcons();
      updateStats();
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

    filteredPosts.forEach((post, index) => {
      const globalIndex = state.posts.findIndex(p => p.id === post.id) + 1;
      const card = document.createElement('div');
      card.className = `post-card ${post.selected ? 'selected' : ''}`;
      card.dataset.id = post.id;

      // Primary & Extra Images Thumbnails
      const mainImg = post.images[0] || '';
      const extraImgs = post.images.slice(1);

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
        </div>

        <!-- Right: Details Section -->
        <div class="post-details-section">
          <div class="post-card-header">
            <div class="post-number">
              <input type="checkbox" class="post-select-cb" data-id="${post.id}" ${post.selected ? 'checked' : ''} />
              <span class="post-title-label" data-id="${post.id}" title="ចុចដើម្បីមើល Preview">Post #${globalIndex}</span>
            </div>
            <span class="status-badge ${escapeHtml(post.status)}">● ${getPostStatusLabel(post.status)}</span>
          </div>

          <!-- Caption Text Area -->
          <textarea class="form-control post-caption-input" data-id="${post.id}" rows="3" placeholder="បញ្ចូល Caption សម្រាប់ Post នេះ...">${escapeHtml(post.caption || '')}</textarea>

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

    // Caption Input Change
    document.querySelectorAll('.post-caption-input').forEach(ta => {
      ta.addEventListener('input', (e) => {
        const id = e.currentTarget.dataset.id;
        const post = state.posts.find(p => p.id === id);
        if (post) {
          post.caption = e.currentTarget.value;
          if (state.activePreviewPostId === post.id) renderFBPreview(post.id);
        }
      });
    });

    // Time Input Change
    document.querySelectorAll('.post-time-input').forEach(ti => {
      ti.addEventListener('change', (e) => {
        const id = e.currentTarget.dataset.id;
        const post = state.posts.find(p => p.id === id);
        if (post) {
          post.scheduledTime = e.currentTarget.value;
          post.status = 'scheduled';
          updateStats();
          if (state.activePreviewPostId === post.id) renderFBPreview(post.id);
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

    // Delete Button
    document.querySelectorAll('.btn-delete-post').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        mutateState(s => {
          s.posts = s.posts.filter(p => p.id !== id);
        }, { renderPosts: true, renderPreview: true });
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

    imageFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const imgUrl = e.target.result;
        const newPost = createPostObject(imgUrl);
        state.posts.push(newPost);
        loadedCount++;

        if (loadedCount === totalImages) {
          if (DOM.autoSplitCheckbox.checked) {
            calculateAutoSchedules();
          } else {
            mutateState(null, { renderPosts: true });
          }
          renderFBPreview(state.posts[state.posts.length - 1].id);
          logMessage(`✅ បានបញ្ចូលរូបភាព Bulk ចំនួន ${totalImages} ➜ Posts ${totalImages} ត្រូវបានបង្កើតដោយជោគជ័យ!`, 'success');
          showToast(`បានបន្ថែមរូបភាព ${totalImages} ➜ បង្កើត ${totalImages} Posts!`, 'success');
          DOM.bulkFileInput.value = '';
        }
      };
      reader.readAsDataURL(file);
    });
  };

  // Handle Adding Extra Media to a Post
  DOM.extraFileInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    const postId = state.targetPostForExtraMedia;
    const post = state.posts.find(p => p.id === postId);

    if (post && files.length > 0) {
      files.forEach(file => {
        const reader = new FileReader();
        reader.onload = (ev) => {
          post.images.push(ev.target.result);
          renderPosts();
          renderFBPreview(post.id);
          logMessage(`បានបន្ថែមរូបភាពចូលក្នុង Post (${post.images.length} photos)`, 'success');
        };
        reader.readAsDataURL(file);
      });
    }
    DOM.extraFileInput.value = '';
  });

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

    // 3. Explicit Simulation Mode (simulates ALL checked Pages cleanly!)
    if (state.settings.useSimulation) {
      const simPages = state.destinations.filter(d => d.type === 'page' && d.selected);
      const targets = simPages.length > 0 ? simPages : [{ id: 'demo_page', name: 'Demo Page' }];
      mutateState(() => {
        post.status = 'publishing';
        post.lastError = null;
        post.pageResults = [];
      }, { renderPosts: true });
      logMessage(`[SIMULATION] កំពុងសាកល្បង ${modeLabel} សម្រាប់ Post #${postNumber} ➜ ${targets.length} Page(s)...`, 'info');

      await new Promise(resolve => setTimeout(resolve, 650));
      const simResults = targets.map(t => ({
        pageId: t.id,
        pageName: t.name,
        ok: true,
        id: 'SIM_' + Math.floor(100000000 + Math.random() * 900000000),
        permalink: null,
        is_published: mode === 'public',
        mode,
        isSimulated: true,
        error: null
      }));
      mutateState(() => {
        post.status = mode === 'public' ? 'published' : mode;
        post.publishedId = simResults[0].id;
        post.fbPermalink = null;
        post.fbPostMode = mode;
        post.fbIsPublished = (mode === 'public');
        post.pageResults = simResults;
        post.isSimulated = true;
        post.lastError = null;
      }, { renderPosts: true });

      logMessage(`[SIMULATION SUCCESS] ${modeLabel} ទៅកាន់ ${simResults.length} Page(s) (សាកល្បងក្នុង Browser — មិនផ្ញើទៅ FB ពិត)`, 'warning');
      showToast(`🧪 Simulation ${modeLabel} ជោគជ័យ (${simResults.length} Pages)`, 'info');
      return true;
    }

    // 4. Real Mode Multi-Page Target Resolution & Strict Credential Guard
    const { targets, hasAnyRealPagesInList } = resolveSelectedPublishTargets();

    if (targets.length === 0) {
      if (hasAnyRealPagesInList) {
        const msg = 'សូមធីកជ្រើសរើស Facebook Page យ៉ាងតិច ១ នៅប្រអប់លេខ ១ ខាងឆ្វេង មុននឹងផុស!';
        mutateState(() => { post.lastError = msg; post.pageResults = []; }, { renderPosts: true });
        logMessage(`[SELECT PAGE] Post #${postNumber}: ${msg}`, 'error');
        showToast(msg, 'warning', 4200);
        return false;
      }
      const msg = 'មិនទាន់មាន Page Access Token ពិតទេ! សូមបើក "Token API" រួចភ្ជាប់ Token ពិត ឬបើក Simulation Mode បើចង់សាកល្បង។';
      mutateState(() => { post.lastError = msg; post.pageResults = []; }, { renderPosts: true });
      logMessage(`[AUTH REQUIRED] Post #${postNumber}: ${msg}`, 'error');
      showToast('មិនទាន់មាន Facebook Token! សូមភ្ជាប់ក្នុងផ្ទាំង Token API', 'error', 4200);
      DOM.settingsModal.classList.add('active');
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

  // Load Sample Demo Data
  const loadDemoData = () => {
    mutateState(s => {
      s.posts = [];
      SAMPLE_IMAGES.forEach((sample, idx) => {
        const now = new Date();
        now.setMinutes(now.getMinutes() + ((idx + 1) * 30));
        const isoLocal = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);

        const post = createPostObject(sample.url, sample.extras, sample.caption, isoLocal);
        post.status = 'scheduled';
        s.posts.push(post);
      });
    }, { renderPosts: true, renderPreview: true });

    if (state.posts[0]) renderFBPreview(state.posts[0].id);
    logMessage(`បាន Load ទិន្នន័យ Demo បញ្ចូលក្នុង Campaign ដោយជោគជ័យ!`, 'success');
    showToast(`បានទាញយក Demo Posts ទាំង ${state.posts.length} ដោយជោគជ័យ!`, 'success');
  };

  // Export Campaign to JSON (Sanitized — NEVER exports FB tokens; uses Blob so >2MB files work!)
  const exportCampaign = () => {
    const sanitizedSettings = {
      appId: state.settings.appId || '',
      pageId: state.settings.pageId || '',
      useSimulation: !!state.settings.useSimulation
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
      mutateState(s => {
        s.posts = [];
        s.activePreviewPostId = null;
      }, { renderPosts: true, renderPreview: true });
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

    // Auto-Schedule Button
    DOM.btnApplyAutoSchedule.addEventListener('click', calculateAutoSchedules);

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

    // Global Caption Apply Button
    DOM.btnApplyGlobalCaption.addEventListener('click', () => {
      if (state.posts.length === 0) {
        showToast('មិនទាន់មាន Post ទេ! សូម Upload រូបភាព ឬចុច Demo ជាមុនសិន។', 'warning');
        return;
      }
      const captionText = DOM.globalCaptionInput.value.trim();
      if (!captionText) {
        showToast('សូមបញ្ចូល Caption មុននឹងចុចដាក់លើ Posts!', 'warning');
        DOM.globalCaptionInput.focus();
        return;
      }
      mutateState(s => {
        s.posts.forEach((post, idx) => {
          post.caption = captionText.replace(/\{index\}/g, idx + 1);
        });
      }, { renderPosts: true, renderPreview: true });
      logMessage(`បានដាក់ Caption រួមទៅកាន់ Posts ទាំង ${state.posts.length}!`, 'success');
      showToast(`បានដាក់ Caption រួមលើ Posts ទាំង ${state.posts.length}!`, 'success');
    });

    // Hashtags Pill click
    document.querySelectorAll('.hashtag-pill').forEach(pill => {
      pill.addEventListener('click', (e) => {
        const tag = e.currentTarget.dataset.tag;
        if (!tag) return;
        const cur = DOM.globalCaptionInput.value;
        DOM.globalCaptionInput.value = cur ? `${cur.trimEnd()} ${tag}` : tag;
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
        mutateState(s => {
          s.posts = s.posts.filter(p => !p.selected);
        }, { renderPosts: true, renderPreview: true });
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
      mutateState(s => {
        s.posts = [];
        s.activePreviewPostId = null;
      }, { renderPosts: true, renderPreview: true });
      logMessage(`បានលុប Posts ទាំង ${totalCount} រួចរាល់`, 'info');
      showToast(`បានលុប Posts ទាំង ${totalCount} រួចរាល់`, 'info');
    });

    // Bulk Sequential Publisher (Public, FB Draft, FB Native Schedule) with In-App Studio Confirm & Schedule Auto-Bump!
    const runBulkPublish = async (mode, triggerBtn = null) => {
      if (state.posts.length === 0) {
        showToast('មិនទាន់មាន Post ទេ! សូម Upload រូបភាព ឬចុច "Demo" ជាមុនសិន។', 'warning');
        return;
      }
      const modeName = mode === 'fb_draft'
        ? 'Facebook Drafts'
        : (mode === 'fb_scheduled' ? 'Facebook Native Schedule' : 'Public Feed');
      const modeIcon = mode === 'fb_draft' ? '📝' : (mode === 'fb_scheduled' ? '🗓️' : '🚀');
      const confirmVariant = mode === 'public' ? 'success' : 'primary';

      const selectedPages = state.destinations.filter(d => d.type === 'page' && d.selected);
      const pageSummary = state.settings.useSimulation
        ? '🧪 Simulation Mode (សាកល្បងក្នុង Browser)'
        : (selectedPages.length > 0
          ? `${selectedPages.length} Page(s): ${selectedPages.slice(0, 3).map(p => p.name).join(', ')}${selectedPages.length > 3 ? ` +${selectedPages.length - 3} ទៀត` : ''}`
          : '⚠️ មិនទាន់បានធីកជ្រើស Facebook Page នៅប្រអប់លេខ ១ ទេ!');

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
    DOM.btnLoadDemo.addEventListener('click', loadDemoData);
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
          DOM.aiCaptionModal.classList.remove('active');
          return;
        }
        mutateState(s => {
          s.posts.forEach((post, idx) => {
            post.caption = text.replace(/\{index\}/g, idx + 1);
          });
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
        s.settings.useSimulation = DOM.useSimulationMode.checked;
      });
      if (state.settings.useSimulation) {
        DOM.tokenStatusText.textContent = '🧪 Simulation Mode Active (ផុសសាកល្បងក្នុង Browser — មិនផ្ញើទៅ FB ពិត)';
      } else if (state.settings.token && state.settings.pageId) {
        DOM.tokenStatusText.textContent = `✅ Real API Mode — Page ID: ${state.settings.pageId}`;
      } else {
        DOM.tokenStatusText.textContent = '⚠️ Real API Mode — សូមបញ្ចូល Page Access Token & Page ID';
      }
      DOM.settingsModal.classList.remove('active');
      logMessage(`បានរក្សាទុក Settings (${state.settings.useSimulation ? 'Simulation Mode' : 'Real Facebook API Mode'})`, 'success');
      showToast(`បានរក្សាទុក Settings (${state.settings.useSimulation ? 'Simulation Mode' : 'Real FB API'})!`, 'success');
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
          if (!options.preserveSimulation) {
            const simFlag = !!options.forceSimulation;
            state.settings.useSimulation = simFlag;
            if (DOM.useSimulationMode) DOM.useSimulationMode.checked = simFlag;
          }
          DOM.tokenStatusText.textContent = state.settings.useSimulation
            ? `🧪 Demo Simulation — Page: ${preferredPage.name}`
            : `✅ Connected — Page: ${preferredPage.name} (ID: ${preferredPage.id})`;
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
      DOM.tokenStatusText.textContent = state.settings.useSimulation
        ? '🧪 Simulation Mode Active'
        : 'Real API Mode — សូមភ្ជាប់ Facebook ឬ បញ្ចូល Page Access Token';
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
      alert('សូមបញ្ចូល Access Token ជាមុនសិន!');
      if (DOM.tokenInput) DOM.tokenInput.focus();
      return null;
    }

    if (token.startsWith('EAAG_DEMO_')) {
      const demoDiag = {
        status: 'warn',
        tokenType: 'demo',
        tokenTypeLabel: '🧪 Demo Token (សម្រាប់ Simulation Mode តែប៉ុណ្ណោះ)',
        headline: '⚠️ នេះជា Demo Token មិនមែន Facebook Token ពិតទេ',
        notes: ['បើចង់ផុសសាកល្បង សូមធីក "ប្រើ Simulation Mode"។ បើចង់ផុសទៅ Facebook ពិត សូមដាក់ Page Access Token ពិត!']
      };
      renderDiagnosticsBox(demoDiag);
      return demoDiag;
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
        state.settings.useSimulation = false;
        state.settings.tokenDiagnostics = diag;
        if (DOM.useSimulationMode) DOM.useSimulationMode.checked = false;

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
        state.settings.useSimulation = false;
        state.settings.tokenDiagnostics = diag;
        if (DOM.useSimulationMode) DOM.useSimulationMode.checked = false;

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
        DOM.tokenStatusText.textContent = state.settings.useSimulation
          ? `🧪 Demo Simulation — Page: ${selected.textContent}`
          : `✅ Active Page: ${selected.textContent} (ID: ${selected.value})`;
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

    // ---- Quick Demo Login Button (Explicitly enables Simulation Mode so it NEVER sends fake demo tokens to real FB!) ----
    if (DOM.btnDemoFBLogin) {
      DOM.btnDemoFBLogin.addEventListener('click', () => {
        const demoUser = {
          id: 'demo_1009827394',
          name: 'Sokha Online Store (Demo)',
          email: 'Simulation Mode Only'
        };

        const demoPages = [
          { id: 'p_201', name: 'Sokha Fashion Cambodia (Demo Page)', access_token: 'EAAG_DEMO_TOKEN_FA5H10N_2026' },
          { id: 'p_202', name: 'PP Electronic & Smart Gadgets (Demo)', access_token: 'EAAG_DEMO_TOKEN_TECH_2026' },
          { id: 'p_203', name: 'Khmer Express Logistics (Demo)', access_token: 'EAAG_DEMO_TOKEN_EXPRESS_2026' }
        ];

        updateFBLoginUI(demoUser, demoPages, { forceSimulation: true });
        renderDiagnosticsBox({
          status: 'warn',
          tokenType: 'demo',
          tokenTypeLabel: '🧪 Demo Simulation Mode',
          headline: '🧪 កំពុងប្រើគណនី Demo (Simulation Mode)',
          notes: ['ការផុស Public / Draft / Schedule ទាំងអស់នឹងដំណើរការសាកល្បងក្នុង Browser តែប៉ុណ្ណោះ មិនផ្ញើទៅ Facebook ពិតឡើយ។']
        });

        demoPages.forEach(p => {
          if (!state.destinations.find(d => d.id === p.id)) {
            state.destinations.push({ id: p.id, name: p.name, type: 'page', selected: true });
          }
        });

        renderDestinations();
        logMessage(`🧪 Connected as Demo Profile (Simulation Mode Active): ${demoUser.name}`, 'info');
        showToast('🧪 បានភ្ជាប់គណនី Demo (Simulation Mode)', 'info');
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
      state.settings.useSimulation = false;
      state.destinations.forEach(d => {
        if (d.access_token) d.access_token = '';
      });
      if (DOM.useSimulationMode) DOM.useSimulationMode.checked = false;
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
        state.settings.useSimulation = false;
        state.settings.tokenDiagnostics = diag;
        if (DOM.useSimulationMode) DOM.useSimulationMode.checked = false;

        updateFBLoginUI(data.user, pages, { selectedPageId: chosen.id });
        syncRealPagesToDestinations(pages);
        renderDiagnosticsBox(diag);
        saveStateToLocalStorage();
        updateCloudUnlockBannerVisibility();

        if (DOM.cloudUnlockModal) DOM.cloudUnlockModal.classList.remove('active');
        logMessage(`🔓 [CLOUD PIN UNLOCK] ភ្ជាប់ Facebook Pages ទាំង ${pages.length} ជោគជ័យ!`, 'success');
        showToast(`🔓 ដោះសោរជោគជ័យ! បានទាញ Facebook Pages ទាំង ${pages.length} ពី Cloud!`, 'success', 4500);
      } catch (err) {
        if (DOM.cloudPinInput) DOM.cloudPinInput.value = '';
        const msg = err && err.message ? err.message : 'Network error';
        setCloudUnlockStatus(`❌ មិនអាចភ្ជាប់ទៅ Cloud API បានទេ (${msg})`, 'err');
        showToast('មិនអាចភ្ជាប់ទៅ Cloud Unlock API បានទេ!', 'error');
      }
    });
  };

  // App Initialization
  const init = () => {
    initDefaultTime();
    const hasSavedState = loadStateFromLocalStorage();
    renderDestinations();
    renderPosts();
    renderFBPreview();
    setupEventListeners();
    setupFBLoginButtons();
    refreshIcons();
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
  };

  init();
});
