// State Management
let appState = {
  email: '',
  password: '',
  allEmails: [],       // Raw emails from server
  filteredEmails: [],  // Filtered by active tab and search query
  selectedUids: new Set(),
  activeTab: 'all',    // 'all', 'newsletter', 'social', 'promotions', 'large', 'old'
  currentPage: 1,
  pageSize: 25,
  categories: {
    otp: [],
    newsletter: [],
    social: [],
    promotions: [],
    large: [],
    old: []
  },
  blocklist: []        // Locally blocked senders/domains
};

// DOM Elements
const authView = document.getElementById('auth-view');
const loadingView = document.getElementById('loading-view');
const dashboardView = document.getElementById('dashboard-view');
const authForm = document.getElementById('auth-form');
const connectBtn = document.getElementById('connect-btn');
const userBadge = document.getElementById('user-badge');
const userEmailDisplay = document.getElementById('user-email-display');
const logoutBtn = document.getElementById('logout-btn');

// Blocklist Elements
const blocklistModal = document.getElementById('blocklist-modal');
const manageBlocklistBtn = document.getElementById('manage-blocklist-btn');
const closeBlocklistBtn = document.getElementById('close-blocklist-btn');
const addBlockForm = document.getElementById('add-block-form');
const newBlockInput = document.getElementById('new-block-input');
const blocklistUl = document.getElementById('blocklist-ul');

// Table & Controls
const emailsTbody = document.getElementById('emails-tbody');
const masterSelect = document.getElementById('master-select');
const tableSearch = document.getElementById('table-search');
const prevPageBtn = document.getElementById('prev-page-btn');
const nextPageBtn = document.getElementById('next-page-btn');
const pagesContainer = document.getElementById('pages-container');
const paginatedStart = document.getElementById('paginated-start');
const paginatedEnd = document.getElementById('paginated-end');
const paginatedTotal = document.getElementById('paginated-total');

// Console & Actions
const selectedCountBadge = document.getElementById('selected-count-badge');
const selectedSizeBadge = document.getElementById('selected-size-badge');
const sweepBtn = document.getElementById('sweep-btn');

// Modals
const sweepModal = document.getElementById('sweep-modal');
const progressModal = document.getElementById('progress-modal');
const modalSelectedCount = document.getElementById('modal-selected-count');
const modalSelectedSize = document.getElementById('modal-selected-size');
const cancelSweepBtn = document.getElementById('cancel-sweep-btn');
const confirmSweepBtn = document.getElementById('confirm-sweep-btn');
const sweepProgressFill = document.getElementById('sweep-progress-fill');
const sweepProgressPercent = document.getElementById('sweep-progress-percent');
const progressStatus = document.getElementById('progress-status');
const progressCounts = document.getElementById('progress-counts');

// Select All Filtered and Quick Sweep Elements
const selectAllFilteredBtn = document.getElementById('select-all-filtered-btn');
const filteredCountBadge = document.getElementById('filtered-count-badge');
const quickSweepForm = document.getElementById('quick-sweep-form');
const quickSweepInput = document.getElementById('quick-sweep-input');

// Category selectors
const categorySelectors = {
  otp: document.getElementById('select-otp'),
  newsletter: document.getElementById('select-newsletter'),
  social: document.getElementById('select-social'),
  promotions: document.getElementById('select-promotions'),
  large: document.getElementById('select-large'),
  old: document.getElementById('select-old')
};

// Initial setup on window load
window.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  loadSavedCredentials();
});

// Load credentials if stored in sessionStorage
function loadSavedCredentials() {
  const savedEmail = sessionStorage.getItem('gmail_sweeper_email');
  const savedPass = sessionStorage.getItem('gmail_sweeper_pass');
  if (savedEmail && savedPass) {
    document.getElementById('email').value = savedEmail;
    document.getElementById('password').value = savedPass;
  }
}

// Event Listeners Wire Up
function setupEventListeners() {
  // Authentication Submit
  authForm.addEventListener('submit', handleConnect);

  // Logout Click
  logoutBtn.addEventListener('click', handleLogout);

  // Search input
  tableSearch.addEventListener('input', () => {
    appState.currentPage = 1;
    applyFilters();
  });

  // Tab buttons
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      appState.activeTab = e.target.dataset.filter;
      appState.currentPage = 1;
      applyFilters();
    });
  });

  // Category card clicks (filters table)
  document.querySelectorAll('.category-card').forEach(card => {
    // We only trigger filter when clicking card body, not the checkbox
    card.addEventListener('click', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.classList.contains('checkmark') || e.target.classList.contains('custom-checkbox')) {
        return;
      }
      const category = card.dataset.category;
      const matchingTab = document.querySelector(`.tab-btn[data-filter="${category}"]`);
      if (matchingTab) {
        matchingTab.click();
      }
    });
  });

  // Category Checkboxes (Selects all in category)
  Object.keys(categorySelectors).forEach(category => {
    categorySelectors[category].addEventListener('change', (e) => {
      toggleCategorySelection(category, e.target.checked);
    });
  });

  // Master selection checkbox
  masterSelect.addEventListener('change', (e) => {
    toggleMasterSelection(e.target.checked);
  });

  // Sweep (delete) flow
  sweepBtn.addEventListener('click', openSweepModal);
  cancelSweepBtn.addEventListener('click', closeSweepModal);
  confirmSweepBtn.addEventListener('click', triggerSweep);

  // Blocklist flow
  manageBlocklistBtn.addEventListener('click', openBlocklistModal);
  closeBlocklistBtn.addEventListener('click', closeBlocklistModal);
  addBlockForm.addEventListener('submit', handleAddBlock);

  // Quick sweep form submit
  if (quickSweepForm) {
    quickSweepForm.addEventListener('submit', handleQuickSweepSubmit);
  }

  // Select all filtered button click
  if (selectAllFilteredBtn) {
    selectAllFilteredBtn.addEventListener('click', handleSelectAllFiltered);
  }

  // Pagination Controls
  prevPageBtn.addEventListener('click', () => {
    if (appState.currentPage > 1) {
      appState.currentPage--;
      renderTable();
    }
  });

  nextPageBtn.addEventListener('click', () => {
    const totalPages = Math.ceil(appState.filteredEmails.length / appState.pageSize);
    if (appState.currentPage < totalPages) {
      appState.currentPage++;
      renderTable();
    }
  });
}

// ----------------------------------------------------
// AUTHENTICATION & SCAN FLOW
// ----------------------------------------------------

async function handleConnect(e) {
  e.preventDefault();

  appState.email = document.getElementById('email').value.trim();
  appState.password = document.getElementById('password').value.replace(/\s+/g, '');
  const limit = document.getElementById('scan-limit').value;

  if (!appState.email || !appState.password) {
    showToast('Please enter both your email and app password.', 'error');
    return;
  }

  // Switch to loading view
  switchView('loading-view');
  resetLoadingSteps();

  try {
    // Step 1 & 2: Verify connection
    updateLoadingStep('step-connect', 'active', 'Connecting to imap.gmail.com:993...');
    updateLoadingStep('step-auth', 'active', 'Verifying credentials...');
    
    setLoadingProgress(25);

    const verifyRes = await fetch('/api/verify', {
      method: 'POST',
      headers: getAuthHeaders(),
    });

    const verifyData = await verifyRes.json();
    if (!verifyRes.ok || !verifyData.success) {
      throw new Error(verifyData.error || 'Failed to connect to Gmail.');
    }

    updateLoadingStep('step-connect', 'completed', 'SSL connection established.');
    updateLoadingStep('step-auth', 'completed', 'Authentication successful.');
    setLoadingProgress(50);

    // Step 3: Open Inbox
    updateLoadingStep('step-lock', 'active', 'Opening mailbox and acquiring lock...');
    
    // Step 4: Scan messages
    updateLoadingStep('step-fetch', 'active', `Scanning the last ${limit} emails...`);
    setLoadingProgress(70);

    const scanRes = await fetch(`/api/scan?limit=${limit}`, {
      headers: getAuthHeaders(),
    });

    const scanData = await scanRes.json();
    if (!scanRes.ok || !scanData.success) {
      throw new Error(scanData.error || 'Error scanning mailbox.');
    }

    updateLoadingStep('step-lock', 'completed', 'Inbox opened successfully.');
    updateLoadingStep('step-fetch', 'completed', `Successfully scanned ${scanData.scannedCount} emails.`);
    setLoadingProgress(100);

    // Save to session storage for convenience
    sessionStorage.setItem('gmail_sweeper_email', appState.email);
    sessionStorage.setItem('gmail_sweeper_pass', appState.password);

    // Populate data
    appState.allEmails = scanData.messages;
    
    // Categorize
    runCategorization();

    // Default tab resets
    appState.activeTab = 'all';
    appState.currentPage = 1;
    appState.selectedUids.clear();
    appState.allEmails.forEach(email => {
      if (email.isBlocked) {
        appState.selectedUids.add(email.uid);
      }
    });

    // Display updates
    userEmailDisplay.textContent = appState.email;
    userBadge.classList.remove('hidden');
    
    document.querySelectorAll('.tab-btn').forEach(b => {
      if (b.dataset.filter === 'all') b.classList.add('active');
      else b.classList.remove('active');
    });

    // Reset Category Checkboxes UI
    Object.keys(categorySelectors).forEach(cat => {
      categorySelectors[cat].checked = false;
    });

    applyFilters();
    showToast(`Successfully scanned ${appState.allEmails.length} emails.`, 'success');
    
    // Delay transition slightly to let user see 100% completion
    setTimeout(() => {
      switchView('dashboard-view');
      lucide.createIcons();
    }, 600);

  } catch (error) {
    console.error(error);
    showToast(error.message, 'error');
    switchView('auth-view');
  }
}

function handleLogout() {
  appState.email = '';
  appState.password = '';
  appState.allEmails = [];
  appState.filteredEmails = [];
  appState.selectedUids.clear();
  sessionStorage.removeItem('gmail_sweeper_email');
  sessionStorage.removeItem('gmail_sweeper_pass');
  
  userBadge.classList.add('hidden');
  switchView('auth-view');
  showToast('Disconnected from Gmail.', 'info');
}

// ----------------------------------------------------
// CORE CATEGORIZATION LOGIC
// ----------------------------------------------------

function runCategorization() {
  // Clear lists
  appState.categories = {
    otp: [],
    newsletter: [],
    social: [],
    promotions: [],
    large: [],
    old: []
  };

  const now = new Date();
  const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());

  // OTP keywords in subject line
  const otpKeywords = [
    'otp', 'verification code', 'security code', 'one-time password', 
    'one time password', 'one time passcode', 'passcode', 'verification', 
    'verify your email', 'sign-in code', 'login code', 'activation code', 
    'confirm code', 'security verification', 'mfa code', '2fa code', 
    'auth code', 'temp code'
  ];

  // Social domains keywords
  const socialKeywords = [
    'linkedin.com', 'facebookmail.com', 'twitter.com', 'x.com', 
    'instagram.com', 'pinterest.com', 'meetup.com', 'youtube.com', 
    'redditmail.com', 'quora.com', 'slack.com'
  ];

  // Promotions keywords in subject line
  const promoKeywords = [
    'sale', 'off', 'discount', 'deal', 'promo', 'coupon', 'shop', 
    'offer', 'save', 'exclusive', 'buy', 'percent off', 'clearance',
    'free shipping', 'order now'
  ];

  appState.allEmails.forEach(email => {
    const fromLower = email.from.toLowerCase();
    const fromAddrLower = email.fromAddress.toLowerCase();
    const subjectLower = email.subject.toLowerCase();
    const dateObj = new Date(email.date);

    let categorized = false;

    // 1. Large Email Check (Independent attribute)
    if (email.size >= 5 * 1024 * 1024) { // 5 MB
      appState.categories.large.push(email);
    }

    // 2. Old Email Check (Independent attribute)
    if (dateObj < oneYearAgo) {
      appState.categories.old.push(email);
    }

    // 3. OTP Check
    const isOtp = otpKeywords.some(keyword => subjectLower.includes(keyword));
    if (isOtp) {
      appState.categories.otp.push(email);
      categorized = true;
    }

    // 4. Social update check
    const isSocial = socialKeywords.some(keyword => fromAddrLower.includes(keyword));
    if (isSocial && !categorized) {
      appState.categories.social.push(email);
      categorized = true;
    }

    // 4. Newsletter Check
    // Has unsubscribe header or sent from mailing lists / noreply newsletter style addresses
    const isNewsletter = email.hasUnsubscribeHeader || 
                         fromLower.includes('newsletter') || 
                         fromLower.includes('news@') || 
                         fromLower.includes('info@') ||
                         fromLower.includes('noreply@') ||
                         fromLower.includes('digest@');
                         
    if (isNewsletter && !categorized) {
      appState.categories.newsletter.push(email);
      categorized = true;
    }

    // 5. Promotions Check
    const isPromo = promoKeywords.some(keyword => subjectLower.includes(keyword));
    if (isPromo && !categorized) {
      appState.categories.promotions.push(email);
      categorized = true;
    }
  });

  // Update Category Cards in UI
  updateCategoryCardUI('otp', appState.categories.otp);
  updateCategoryCardUI('newsletter', appState.categories.newsletter);
  updateCategoryCardUI('social', appState.categories.social);
  updateCategoryCardUI('promotions', appState.categories.promotions);
  updateCategoryCardUI('large', appState.categories.large);
  updateCategoryCardUI('old', appState.categories.old);
  
  // Total Scanned Badge
  document.getElementById('tab-count-all').textContent = appState.allEmails.length;
}

function updateCategoryCardUI(category, list) {
  const countEl = document.getElementById(`count-${category}`);
  const sizeEl = document.getElementById(`size-${category}`);
  
  countEl.textContent = list.length;
  
  const totalBytes = list.reduce((acc, curr) => acc + curr.size, 0);
  sizeEl.textContent = formatBytes(totalBytes);
}

// ----------------------------------------------------
// FILTERING & SEARCHING
// ----------------------------------------------------

function applyFilters() {
  const searchQuery = tableSearch.value.trim().toLowerCase();
  
  // 1. Filter by Active Tab Category
  let list = [];
  if (appState.activeTab === 'all') {
    list = [...appState.allEmails];
  } else {
    list = [...appState.categories[appState.activeTab]];
  }

  // 2. Filter by search query
  if (searchQuery) {
    list = list.filter(email => {
      return email.subject.toLowerCase().includes(searchQuery) ||
             email.from.toLowerCase().includes(searchQuery);
    });
  }

  appState.filteredEmails = list;
  updateSelectionIndicator();
  renderTable();
}

// ----------------------------------------------------
// RENDERING TABLE & PAGINATION
// ----------------------------------------------------

function renderTable() {
  emailsTbody.innerHTML = '';
  const total = appState.filteredEmails.length;

  if (total === 0) {
    emailsTbody.innerHTML = `
      <tr>
        <td colspan="5" class="text-center empty-row">
          <div class="no-data-msg">
            <i data-lucide="mail-search"></i>
            <p>No matching emails found.</p>
          </div>
        </td>
      </tr>
    `;
    lucide.createIcons();
    updatePaginationUI(0);
    masterSelect.checked = false;
    return;
  }

  const startIdx = (appState.currentPage - 1) * appState.pageSize;
  const endIdx = Math.min(startIdx + appState.pageSize, total);
  const paginatedList = appState.filteredEmails.slice(startIdx, endIdx);

  // Check if all items on the CURRENT paginated page are selected
  const allPageItemsSelected = paginatedList.every(email => appState.selectedUids.has(email.uid));
  masterSelect.checked = allPageItemsSelected;

  paginatedList.forEach(email => {
    const isSelected = appState.selectedUids.has(email.uid);
    const row = document.createElement('tr');
    if (isSelected) row.classList.add('selected-row');

    // Create custom badges for category classifications
    const badges = [];
    if (email.isBlocked) {
      badges.push('<span class="badge" style="background: rgba(244, 63, 94, 0.12); color: var(--danger); border: 1px solid rgba(244, 63, 94, 0.2);">Blocked</span>');
    }
    if (appState.categories.otp.some(e => e.uid === email.uid)) {
      badges.push('<span class="badge badge-otp">OTP</span>');
    }
    if (appState.categories.large.some(e => e.uid === email.uid)) {
      badges.push('<span class="badge badge-large">Large</span>');
    }
    if (appState.categories.old.some(e => e.uid === email.uid)) {
      badges.push('<span class="badge badge-old">Old</span>');
    }
    if (appState.categories.newsletter.some(e => e.uid === email.uid)) {
      badges.push('<span class="badge badge-newsletter">Newsletter</span>');
    }
    if (appState.categories.social.some(e => e.uid === email.uid)) {
      badges.push('<span class="badge badge-social">Social</span>');
    }
    if (appState.categories.promotions.some(e => e.uid === email.uid)) {
      badges.push('<span class="badge badge-promotions">Promo</span>');
    }

    const senderHtml = email.isBlocked
      ? `<div class="email-sender" style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;" title="${escapeHtml(email.from)}">
          <span class="sender-name-text">${escapeHtml(email.fromName || email.fromAddress || email.from)}</span>
          <div style="display: flex; gap: 0.25rem; align-items: center; flex-shrink: 0;">
            <i data-lucide="ban" style="width: 0.8rem; height: 0.8rem; color: var(--danger);" title="Blocked Sender"></i>
          </div>
         </div>`
      : `<div class="email-sender" style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;" title="${escapeHtml(email.from)}">
          <span class="sender-name-text">${escapeHtml(email.fromName || email.fromAddress || email.from)}</span>
          <div class="sender-actions">
            <button class="icon-btn select-sender-btn" data-email="${escapeHtml(email.fromAddress)}" style="width: 1.25rem; height: 1.25rem; border-radius: 4px; padding: 0;" title="Select all from this sender">
              <i data-lucide="check-square" style="width: 0.75rem; height: 0.75rem;"></i>
            </button>
            <button class="icon-btn block-sender-btn" data-email="${escapeHtml(email.fromAddress)}" style="width: 1.25rem; height: 1.25rem; border-radius: 4px; padding: 0;" title="Block Sender">
              <i data-lucide="ban" style="width: 0.75rem; height: 0.75rem;"></i>
            </button>
          </div>
         </div>`;

    row.innerHTML = `
      <td>
        <label class="custom-checkbox">
          <input type="checkbox" class="row-select" data-uid="${email.uid}" ${isSelected ? 'checked' : ''}>
          <span class="checkmark"></span>
        </label>
      </td>
      <td>
        <span class="email-date">${formatDate(email.date)}</span>
      </td>
      <td>
        ${senderHtml}
      </td>
      <td>
        <div class="email-subject-wrap">
          <span class="email-subject" title="${escapeHtml(email.subject)}">${escapeHtml(email.subject)}</span>
          <div class="subject-actions">
            <button class="icon-btn select-subject-btn" data-subject="${escapeHtml(email.subject)}" style="width: 1.25rem; height: 1.25rem; border-radius: 4px; padding: 0;" title="Select all with this subject">
              <i data-lucide="list-checks" style="width: 0.75rem; height: 0.75rem;"></i>
            </button>
            <button class="icon-btn filter-subject-btn" data-subject="${escapeHtml(email.subject)}" style="width: 1.25rem; height: 1.25rem; border-radius: 4px; padding: 0;" title="Filter by this subject">
              <i data-lucide="search" style="width: 0.75rem; height: 0.75rem;"></i>
            </button>
          </div>
          <div class="badges-wrap" style="display: flex; gap: 0.25rem;">
            ${badges.join('')}
          </div>
        </div>
      </td>
      <td class="text-right">
        <span class="email-size">${formatBytes(email.size)}</span>
      </td>
    `;

    // Row selection handler
    const checkbox = row.querySelector('.row-select');
    checkbox.addEventListener('change', (e) => {
      const uid = parseInt(e.target.dataset.uid, 10);
      if (e.target.checked) {
        appState.selectedUids.add(uid);
        row.classList.add('selected-row');
      } else {
        appState.selectedUids.delete(uid);
        row.classList.remove('selected-row');
      }
      updateSelectionIndicator();
      
      // Update master checkbox check status
      const currentListUids = paginatedList.map(e => e.uid);
      const allSelected = currentListUids.every(id => appState.selectedUids.has(id));
      masterSelect.checked = allSelected;
    });

    // Block sender button click handler
    const blockBtn = row.querySelector('.block-sender-btn');
    if (blockBtn) {
      blockBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const emailToBlock = blockBtn.dataset.email;
        blockSender(emailToBlock);
      });
    }

    // Select all from sender click handler
    const selectSenderBtn = row.querySelector('.select-sender-btn');
    if (selectSenderBtn) {
      selectSenderBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sender = selectSenderBtn.dataset.email;
        selectEmailsBySender(sender);
      });
    }

    // Select all with subject click handler
    const selectSubjectBtn = row.querySelector('.select-subject-btn');
    if (selectSubjectBtn) {
      selectSubjectBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const subject = selectSubjectBtn.dataset.subject;
        selectEmailsBySubject(subject);
      });
    }

    // Filter by subject click handler
    const filterSubjectBtn = row.querySelector('.filter-subject-btn');
    if (filterSubjectBtn) {
      filterSubjectBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const subject = filterSubjectBtn.dataset.subject;
        tableSearch.value = subject;
        appState.currentPage = 1;
        applyFilters();
      });
    }

    emailsTbody.appendChild(row);
  });

  // Initialize dynamic row action icons
  lucide.createIcons();

  updatePaginationUI(total);
}

function updatePaginationUI(total) {
  paginatedTotal.textContent = total;
  
  if (total === 0) {
    paginatedStart.textContent = 0;
    paginatedEnd.textContent = 0;
    prevPageBtn.disabled = true;
    nextPageBtn.disabled = true;
    pagesContainer.innerHTML = '';
    return;
  }

  const startIdx = (appState.currentPage - 1) * appState.pageSize;
  paginatedStart.textContent = startIdx + 1;
  paginatedEnd.textContent = Math.min(startIdx + appState.pageSize, total);

  const totalPages = Math.ceil(total / appState.pageSize);
  prevPageBtn.disabled = appState.currentPage === 1;
  nextPageBtn.disabled = appState.currentPage === totalPages;

  // Build page numbers
  pagesContainer.innerHTML = '';
  
  let startPage = Math.max(1, appState.currentPage - 2);
  let endPage = Math.min(totalPages, startPage + 4);
  if (endPage - startPage < 4) {
    startPage = Math.max(1, endPage - 4);
  }

  for (let i = startPage; i <= endPage; i++) {
    const pageBtn = document.createElement('button');
    pageBtn.classList.add('page-num');
    if (i === appState.currentPage) pageBtn.classList.add('active');
    pageBtn.textContent = i;
    pageBtn.addEventListener('click', () => {
      appState.currentPage = i;
      renderTable();
    });
    pagesContainer.appendChild(pageBtn);
  }
}

// ----------------------------------------------------
// SELECTION TACTICS
// ----------------------------------------------------

function toggleMasterSelection(checked) {
  const startIdx = (appState.currentPage - 1) * appState.pageSize;
  const endIdx = Math.min(startIdx + appState.pageSize, appState.filteredEmails.length);
  const paginatedList = appState.filteredEmails.slice(startIdx, endIdx);

  paginatedList.forEach(email => {
    if (checked) {
      appState.selectedUids.add(email.uid);
    } else {
      appState.selectedUids.delete(email.uid);
    }
  });

  // Re-render only rows (saving API calls)
  renderTable();
  updateSelectionIndicator();
}

function toggleCategorySelection(category, checked) {
  const emails = appState.categories[category] || [];
  emails.forEach(email => {
    if (checked) {
      appState.selectedUids.add(email.uid);
    } else {
      appState.selectedUids.delete(email.uid);
    }
  });

  applyFilters();
}

function updateSelectionIndicator() {
  const count = appState.selectedUids.size;
  selectedCountBadge.textContent = count;
  
  // Calculate size of selected emails
  let bytes = 0;
  appState.selectedUids.forEach(uid => {
    const email = appState.allEmails.find(e => e.uid === uid);
    if (email) bytes += email.size;
  });

  selectedSizeBadge.textContent = formatBytes(bytes);

  // Manage sweep button state
  if (count > 0) {
    sweepBtn.disabled = false;
    sweepBtn.classList.remove('disabled');
  } else {
    sweepBtn.disabled = true;
    sweepBtn.classList.add('disabled');
  }

  // Sync Category Checkboxes.
  // If all emails in a category are selected, check the category checkbox.
  Object.keys(categorySelectors).forEach(category => {
    const list = appState.categories[category];
    if (!list || list.length === 0) {
      categorySelectors[category].checked = false;
      return;
    }
    const allSelected = list.every(e => appState.selectedUids.has(e.uid));
    categorySelectors[category].checked = allSelected;
  });

  // "Select all matching" banner logic
  const totalFiltered = appState.filteredEmails.length;
  // If some are selected, and we haven't selected ALL filtered emails
  if (count > 0 && count < totalFiltered) {
    selectAllFilteredBtn.classList.remove('hidden');
    filteredCountBadge.textContent = totalFiltered;
  } else {
    selectAllFilteredBtn.classList.add('hidden');
  }
}

// Quick selection actions & Quick Sweep by Sender helper functions

function selectEmailsBySender(sender) {
  if (!sender) return;
  const senderLower = sender.toLowerCase();
  let count = 0;
  appState.allEmails.forEach(email => {
    if (email.fromAddress.toLowerCase() === senderLower) {
      appState.selectedUids.add(email.uid);
      count++;
    }
  });
  renderTable();
  updateSelectionIndicator();
  showToast(`Selected all ${count} emails from ${sender}.`, 'success');
}

function selectEmailsBySubject(subject) {
  if (!subject) return;
  const subjectLower = subject.toLowerCase();
  let count = 0;
  appState.allEmails.forEach(email => {
    if (email.subject.toLowerCase() === subjectLower) {
      appState.selectedUids.add(email.uid);
      count++;
    }
  });
  renderTable();
  updateSelectionIndicator();
  showToast(`Selected all ${count} emails with subject "${subject}".`, 'success');
}

function handleSelectAllFiltered() {
  const total = appState.filteredEmails.length;
  appState.filteredEmails.forEach(email => {
    appState.selectedUids.add(email.uid);
  });
  renderTable();
  updateSelectionIndicator();
  showToast(`Selected all ${total} matching emails.`, 'success');
}

async function handleQuickSweepSubmit(e) {
  e.preventDefault();
  const query = quickSweepInput.value.trim().toLowerCase();
  if (!query) return;

  // Find matches from sender address or domain name
  const matches = appState.allEmails.filter(email => {
    const fromAddress = email.fromAddress.toLowerCase();
    return fromAddress.includes(query);
  });

  if (matches.length === 0) {
    showToast(`No emails found matching sender or domain: "${query}"`, 'info');
    return;
  }

  // Add matching email UIDs to selections
  matches.forEach(email => {
    appState.selectedUids.add(email.uid);
  });

  renderTable();
  updateSelectionIndicator();
  quickSweepInput.value = '';

  // Prompt sweep confirmation modal
  openSweepModal();
  showToast(`Selected ${matches.length} emails matching "${query}".`, 'success');
}

// ----------------------------------------------------
// SWEEPING / BULK DELETION FLOW
// ----------------------------------------------------

function openSweepModal() {
  const count = appState.selectedUids.size;
  if (count === 0) return;

  modalSelectedCount.textContent = count;
  
  let bytes = 0;
  appState.selectedUids.forEach(uid => {
    const email = appState.allEmails.find(e => e.uid === uid);
    if (email) bytes += email.size;
  });
  modalSelectedSize.textContent = formatBytes(bytes);

  sweepModal.classList.add('active');
}

function closeSweepModal() {
  sweepModal.classList.remove('active');
}

async function triggerSweep() {
  closeSweepModal();
  progressModal.classList.add('active');

  const uidsArray = Array.from(appState.selectedUids);
  const total = uidsArray.length;
  
  sweepProgressFill.style.width = '0%';
  sweepProgressPercent.textContent = '0%';
  progressStatus.textContent = 'Preparing batch operations...';
  progressCounts.textContent = `Processed 0 of ${total} emails`;

  const batchSize = 100; // Chunk size to avoid standard HTTP/IMAP gateway timeouts
  let processed = 0;
  let errors = 0;

  for (let i = 0; i < total; i += batchSize) {
    const batch = uidsArray.slice(i, i + batchSize);
    progressStatus.textContent = `Moving batch ${Math.floor(i / batchSize) + 1} to [Gmail]/Trash...`;

    try {
      const res = await fetch('/api/delete', {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ uids: batch })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Trashing chunk failed.');
      }
      
      processed += batch.length;
    } catch (err) {
      console.error(err);
      errors += batch.length;
    }

    // Update Progress UI
    const percent = Math.min(100, Math.round((processed / total) * 100));
    sweepProgressFill.style.width = `${percent}%`;
    sweepProgressPercent.textContent = `${percent}%`;
    progressCounts.textContent = `Processed ${processed} of ${total} emails`;
  }

  // Complete cleanup state
  setTimeout(async () => {
    progressModal.classList.remove('active');
    
    if (errors > 0) {
      showToast(`Finished sweep. Successfully trashed ${processed} emails. Failed to trash ${errors} emails.`, 'error');
    } else {
      showToast(`Successfully moved ${processed} emails to Trash!`, 'success');
    }

    // Refresh inbox scanning automatically to sync lists
    switchView('loading-view');
    resetLoadingSteps();
    
    updateLoadingStep('step-connect', 'completed', 'SSL connection established.');
    updateLoadingStep('step-auth', 'completed', 'Authentication successful.');
    setLoadingProgress(50);
    updateLoadingStep('step-lock', 'active', 'Re-opening mailbox...');
    
    try {
      const limit = document.getElementById('scan-limit').value;
      updateLoadingStep('step-fetch', 'active', `Syncing remaining emails...`);
      setLoadingProgress(70);

      const scanRes = await fetch(`/api/scan?limit=${limit}`, {
        headers: getAuthHeaders(),
      });

      const scanData = await scanRes.json();
      if (!scanRes.ok || !scanData.success) {
        throw new Error(scanData.error || 'Error refreshing mailbox.');
      }

      updateLoadingStep('step-lock', 'completed', 'Mailbox synced.');
      updateLoadingStep('step-fetch', 'completed', 'Scanning complete.');
      setLoadingProgress(100);

      appState.allEmails = scanData.messages;
      runCategorization();
      appState.selectedUids.clear();
      appState.allEmails.forEach(email => {
        if (email.isBlocked) {
          appState.selectedUids.add(email.uid);
        }
      });
      appState.currentPage = 1;
      applyFilters();

      setTimeout(() => {
        switchView('dashboard-view');
      }, 500);

    } catch (e) {
      showToast(`Error refreshing mailbox: ${e.message}. Please login again.`, 'error');
      switchView('auth-view');
    }

  }, 800);
}

// ----------------------------------------------------
// UI HELPERS & UTILITIES
// ----------------------------------------------------

function switchView(viewId) {
  const sections = document.querySelectorAll('.view-section');
  sections.forEach(sec => {
    sec.classList.remove('active');
  });

  const activeSec = document.getElementById(viewId);
  if (activeSec) {
    activeSec.classList.add('active');
  }
}

function getAuthHeaders() {
  return {
    'x-gmail-user': appState.email,
    'x-gmail-pass': appState.password
  };
}

function resetLoadingSteps() {
  const steps = ['step-connect', 'step-auth', 'step-lock', 'step-fetch'];
  steps.forEach(id => {
    const el = document.getElementById(id);
    el.className = 'loading-step';
    el.innerHTML = `<i data-lucide="circle-dashed"></i> ${el.textContent}`;
  });
  lucide.createIcons();
}

function updateLoadingStep(id, state, text) {
  const el = document.getElementById(id);
  el.className = `loading-step ${state}`;
  
  let iconName = 'circle-dashed';
  if (state === 'completed') {
    iconName = 'check-circle-2';
  } else if (state === 'active') {
    iconName = 'loader-2';
  }

  el.innerHTML = `<i data-lucide="${iconName}"></i> ${text}`;
  lucide.createIcons();
}

function setLoadingProgress(percent) {
  document.getElementById('loading-progress').style.width = `${percent}%`;
  document.getElementById('loading-percent').textContent = `${percent}%`;
}

// Byte formatter
function formatBytes(bytes, decimals = 1) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

// Date formatter
function formatDate(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;
  
  // Format to standard localized string
  return date.toLocaleDateString(undefined, { 
    month: 'short', 
    day: 'numeric', 
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// HTML escape helper
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Toast notification helper
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = 'info';
  if (type === 'success') icon = 'check-circle';
  if (type === 'error') icon = 'alert-octagon';

  toast.innerHTML = `
    <i data-lucide="${icon}"></i>
    <span>${message}</span>
  `;
  
  container.appendChild(toast);
  lucide.createIcons();

  // Show animation
  setTimeout(() => toast.classList.add('show'), 10);

  // Auto remove
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}
