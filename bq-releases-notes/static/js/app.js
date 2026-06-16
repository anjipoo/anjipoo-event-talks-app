// Global App State
let appData = null;
let currentFilter = "all";
let currentSearch = "";
let currentView = "compact"; // compact (timeline) vs detailed (grid)

// Tweet Composer State
let selectedItem = null;
let selectedDate = null;
let selectedLink = null;
let selectedTemplate = "bulletin";
let selectedHashtags = [];

// DOM Elements
const elements = {
    btnRefresh: document.getElementById('btn-refresh'),
    syncTime: document.getElementById('sync-time'),
    searchInput: document.getElementById('search-input'),
    btnClearSearch: document.getElementById('btn-clear-search'),
    filterBtns: document.querySelectorAll('.filter-btn'),
    feedFilterTitle: document.getElementById('feed-filter-title'),
    feedResultsCount: document.getElementById('feed-results-count'),
    loadingState: document.getElementById('loading-state'),
    emptyState: document.getElementById('empty-state'),
    notesFeed: document.getElementById('notes-feed'),
    warningBanner: document.getElementById('warning-banner'),
    warningMessage: document.getElementById('warning-message'),
    btnResetFilters: document.getElementById('btn-reset-filters'),
    
    // View toggles
    btnViewCompact: document.getElementById('btn-view-compact'),
    btnViewDetailed: document.getElementById('btn-view-detailed'),
    
    // Composer Modal
    composerModal: document.getElementById('composer-modal'),
    btnCloseComposer: document.getElementById('btn-close-composer'),
    composerOriginalType: document.getElementById('composer-original-type'),
    composerOriginalDate: document.getElementById('composer-original-date'),
    composerOriginalText: document.getElementById('composer-original-text'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCounter: document.getElementById('char-counter'),
    progressRingBar: document.getElementById('progress-ring-bar'),
    lengthWarning: document.getElementById('length-warning'),
    btnCopyTweet: document.getElementById('btn-copy-tweet'),
    btnLaunchTweet: document.getElementById('btn-launch-tweet'),
    templateChips: document.querySelectorAll('.template-chip'),
    tagChips: document.querySelectorAll('.tag-chip'),
    
    // Toast
    toast: document.getElementById('toast'),
    toastIcon: document.getElementById('toast-icon'),
    toastMessage: document.getElementById('toast-message')
};

// -------------------------------------------------------------
// App Initialization & Event Listeners
// -------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
    setupEventListeners();
});

function setupEventListeners() {
    // Refresh / Sync button
    elements.btnRefresh.addEventListener('click', () => {
        fetchReleases(true);
    });

    // Search bar functionality
    elements.searchInput.addEventListener('input', (e) => {
        currentSearch = e.target.value.toLowerCase().trim();
        elements.btnClearSearch.style.display = currentSearch.length > 0 ? 'block' : 'none';
        filterAndRender();
    });

    elements.btnClearSearch.addEventListener('click', () => {
        elements.searchInput.value = '';
        currentSearch = '';
        elements.btnClearSearch.style.display = 'none';
        elements.searchInput.focus();
        filterAndRender();
    });

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
        // Press '/' to search
        if (e.key === '/' && document.activeElement !== elements.searchInput) {
            e.preventDefault();
            elements.searchInput.focus();
            elements.searchInput.select();
        }
        // Press 'Escape' to clear search and close modal
        if (e.key === 'Escape') {
            if (elements.composerModal.style.display !== 'none') {
                closeComposer();
            } else if (document.activeElement === elements.searchInput) {
                elements.searchInput.blur();
            }
        }
    });

    // Category button filters
    elements.filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            elements.filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.category;
            filterAndRender();
        });
    });

    // Empty state reset button
    elements.btnResetFilters.addEventListener('click', () => {
        elements.searchInput.value = '';
        currentSearch = '';
        elements.btnClearSearch.style.display = 'none';
        elements.filterBtns.forEach(b => b.classList.remove('active'));
        document.querySelector('[data-category="all"]').classList.add('active');
        currentFilter = "all";
        filterAndRender();
    });

    // View toggles
    elements.btnViewCompact.addEventListener('click', () => {
        setViewMode('compact');
    });
    elements.btnViewDetailed.addEventListener('click', () => {
        setViewMode('detailed');
    });

    // Composer Modal actions
    elements.btnCloseComposer.addEventListener('click', closeComposer);
    elements.composerModal.addEventListener('click', (e) => {
        if (e.target === elements.composerModal) closeComposer();
    });

    elements.tweetTextarea.addEventListener('input', () => {
        updateCharacterLimit();
    });

    // Template chips selector
    elements.templateChips.forEach(chip => {
        chip.addEventListener('click', () => {
            elements.templateChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            selectedTemplate = chip.dataset.template;
            refreshComposerText();
        });
    });

    // Hashtag chips selector
    elements.tagChips.forEach(chip => {
        chip.addEventListener('click', () => {
            const tag = chip.dataset.hashtag;
            chip.classList.toggle('active');
            
            if (chip.classList.contains('active')) {
                selectedHashtags.push(tag);
            } else {
                selectedHashtags = selectedHashtags.filter(t => t !== tag);
            }
            refreshComposerText();
        });
    });

    // Copy Tweet button
    elements.btnCopyTweet.addEventListener('click', () => {
        const text = elements.tweetTextarea.value;
        navigator.clipboard.writeText(text).then(() => {
            showToast("Copied to clipboard!", "check-circle");
            
            // Temporary success icon state
            const origHTML = elements.btnCopyTweet.innerHTML;
            elements.btnCopyTweet.innerHTML = `<i data-lucide="check"></i><span>Copied!</span>`;
            lucide.createIcons();
            
            setTimeout(() => {
                elements.btnCopyTweet.innerHTML = origHTML;
                lucide.createIcons();
            }, 2000);
        }).catch(err => {
            showToast("Failed to copy text.", "alert-triangle");
        });
    });

    // Post to X button
    elements.btnLaunchTweet.addEventListener('click', () => {
        const text = encodeURIComponent(elements.tweetTextarea.value);
        const url = `https://twitter.com/intent/tweet?text=${text}`;
        window.open(url, '_blank');
        closeComposer();
        showToast("Posting to X...", "twitter");
    });
}

// -------------------------------------------------------------
// Data Fetching & Sync Backend
// -------------------------------------------------------------
async function fetchReleases(forceRefresh = false) {
    toggleLoadingState(true);
    elements.warningBanner.style.display = 'none';

    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`Server responded with ${response.status}`);
        }
        
        appData = await response.json();
        
        // Display warnings if any
        if (appData.warning) {
            elements.warningMessage.textContent = appData.warning;
            elements.warningBanner.style.display = 'flex';
            lucide.createIcons();
        }
        
        updateDashboard(appData);
        filterAndRender();
        
        if (forceRefresh) {
            showToast("Synchronized successfully!", "check-circle");
        }
    } catch (error) {
        console.error("Error fetching release notes:", error);
        elements.warningMessage.textContent = `Error loading updates: ${error.message}. Please try again later.`;
        elements.warningBanner.style.display = 'flex';
        toggleLoadingState(false);
        lucide.createIcons();
    }
}

function toggleLoadingState(isLoading) {
    if (isLoading) {
        elements.loadingState.style.display = 'flex';
        elements.notesFeed.style.display = 'none';
        elements.emptyState.style.display = 'none';
        elements.btnRefresh.classList.add('loading');
        elements.btnRefresh.disabled = true;
    } else {
        elements.loadingState.style.display = 'none';
        elements.btnRefresh.classList.remove('loading');
        elements.btnRefresh.disabled = false;
    }
}

// -------------------------------------------------------------
// UI Updates & Dashboard Render
// -------------------------------------------------------------
function updateDashboard(data) {
    // Sync time format
    const fetchedDate = new Date(data.fetched_at * 1000);
    const timeString = fetchedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    elements.syncTime.textContent = `Today at ${timeString} ${data.from_cache ? '(Cached)' : '(Live)'}`;

    // Stat badge counts
    const stats = data.stats;
    document.getElementById('count-all').textContent = stats.total_items;
    document.getElementById('count-feature').textContent = stats.categories.Feature || 0;
    document.getElementById('count-issue').textContent = stats.categories.Issue || 0;
    document.getElementById('count-breaking').textContent = stats.categories.Breaking || 0;
    document.getElementById('count-announcement').textContent = stats.categories.Announcement || 0;
    document.getElementById('count-change').textContent = stats.categories.Change || 0;
}

function setViewMode(mode) {
    currentView = mode;
    if (mode === 'compact') {
        elements.btnViewCompact.classList.add('active');
        elements.btnViewDetailed.classList.remove('active');
        elements.notesFeed.className = 'notes-feed timeline-view';
    } else {
        elements.btnViewCompact.classList.remove('active');
        elements.btnViewDetailed.classList.add('active');
        elements.notesFeed.className = 'notes-feed grid-view';
    }
    filterAndRender();
}

// -------------------------------------------------------------
// Filtering & Feed Rendering
// -------------------------------------------------------------
function filterAndRender() {
    if (!appData || !appData.entries) return;

    toggleLoadingState(false);
    
    // Update Header Filter Label
    let categoryName = currentFilter === 'all' ? 'All Release Notes' : `${currentFilter}s`;
    elements.feedFilterTitle.textContent = categoryName;

    let totalMatchedItems = 0;
    const filteredEntries = [];

    // Filter data
    appData.entries.forEach(entry => {
        const matchedItems = entry.items.filter(item => {
            // Category check
            const matchesCategory = currentFilter === 'all' || item.type === currentFilter;
            
            // Search query check
            const matchesSearch = !currentSearch || 
                                 item.type.toLowerCase().includes(currentSearch) || 
                                 item.body_text.toLowerCase().includes(currentSearch) ||
                                 entry.date.toLowerCase().includes(currentSearch);
            
            return matchesCategory && matchesSearch;
        });

        if (matchedItems.length > 0) {
            totalMatchedItems += matchedItems.length;
            filteredEntries.push({
                ...entry,
                items: matchedItems
            });
        }
    });

    // Update result description
    if (currentSearch) {
        elements.feedResultsCount.textContent = `Found ${totalMatchedItems} updates matching "${currentSearch}"`;
    } else {
        elements.feedResultsCount.textContent = `Showing ${totalMatchedItems} release updates`;
    }

    // Toggle empty state vs list
    if (totalMatchedItems === 0) {
        elements.notesFeed.style.display = 'none';
        elements.emptyState.style.display = 'flex';
    } else {
        elements.notesFeed.style.display = currentView === 'compact' ? 'flex' : 'grid';
        elements.emptyState.style.display = 'none';
        renderFeedList(filteredEntries);
    }
}

function renderFeedList(entries) {
    elements.notesFeed.innerHTML = '';

    entries.forEach(entry => {
        // Group container
        const groupDiv = document.createElement('div');
        groupDiv.className = 'date-group';

        // Sticky Header for date
        const stickyHeader = document.createElement('div');
        stickyHeader.className = 'date-header-sticky';
        
        stickyHeader.innerHTML = `
            <div class="date-badge-wrapper">
                <div class="timeline-dot"></div>
                <span class="date-text">${entry.date}</span>
            </div>
        `;
        groupDiv.appendChild(stickyHeader);

        // Group Items Wrapper
        const itemsWrapper = document.createElement('div');
        itemsWrapper.className = 'date-group-items';

        entry.items.forEach(item => {
            const card = document.createElement('article');
            card.className = 'release-card';
            
            // Determine icon for category
            let badgeIcon = 'sparkles';
            if (item.type === 'Issue') badgeIcon = 'alert-circle';
            else if (item.type === 'Breaking') badgeIcon = 'zap';
            else if (item.type === 'Announcement') badgeIcon = 'megaphone';
            else if (item.type === 'Change') badgeIcon = 'git-compare';
            else if (item.type === 'Update') badgeIcon = 'layers';

            const badgeClass = `badge-${item.type.toLowerCase()}`;

            card.innerHTML = `
                <div class="card-header">
                    <div class="card-badge-container">
                        <span class="card-badge ${badgeClass}">
                            <i data-lucide="${badgeIcon}"></i>
                            ${item.type}
                        </span>
                    </div>
                    <div class="card-actions">
                        ${entry.link ? `
                            <a href="${entry.link}" target="_blank" class="link-doc" title="View official release documentation page">
                                <i data-lucide="external-link"></i>
                            </a>
                        ` : ''}
                    </div>
                </div>
                <div class="card-body">
                    ${item.body_html}
                </div>
                <div class="card-footer">
                    <span class="card-footer-left">${entry.date}</span>
                    <button class="btn-tweet-action" title="Share update on X (Twitter)">
                        <svg viewBox="0 0 24 24" fill="currentColor" class="btn-x-icon">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        <span>Tweet Update</span>
                    </button>
                </div>
            `;

            // Wire up the Tweet button
            const tweetBtn = card.querySelector('.btn-tweet-action');
            tweetBtn.addEventListener('click', () => {
                openComposer(item, entry.date, entry.link);
            });

            itemsWrapper.appendChild(card);
        });

        groupDiv.appendChild(itemsWrapper);
        elements.notesFeed.appendChild(groupDiv);
    });

    // Initialize Lucide icons on newly rendered items
    lucide.createIcons();
}

// -------------------------------------------------------------
// Tweet Composer Dialog & Sharing Engine
// -------------------------------------------------------------
function openComposer(item, date, link) {
    selectedItem = item;
    selectedDate = date;
    selectedLink = link;
    selectedTemplate = "bulletin";
    selectedHashtags = ["#BigQuery", "#GoogleCloud"];

    // Fill details in original preview
    elements.composerOriginalType.className = `badge badge-${item.type.toLowerCase()}`;
    elements.composerOriginalType.textContent = item.type;
    elements.composerOriginalDate.textContent = date;
    elements.composerOriginalText.textContent = item.body_text;

    // Reset chip states
    elements.templateChips.forEach(chip => {
        chip.classList.toggle('active', chip.dataset.template === selectedTemplate);
    });

    elements.tagChips.forEach(chip => {
        const tag = chip.dataset.hashtag;
        const shouldBeActive = selectedHashtags.includes(tag);
        chip.classList.toggle('active', shouldBeActive);
    });

    // Populate and format textarea content
    refreshComposerText();

    // Show Modal
    elements.composerModal.style.display = 'flex';
    document.body.style.overflow = 'hidden'; // Lock main scroll
    elements.tweetTextarea.focus();
}

function closeComposer() {
    elements.composerModal.style.display = 'none';
    document.body.style.overflow = 'auto'; // Release main scroll
}

function refreshComposerText() {
    if (!selectedItem) return;

    let typeEmoji = "📢";
    if (selectedItem.type === "Feature") typeEmoji = "🚀";
    if (selectedItem.type === "Issue") typeEmoji = "⚠️";
    if (selectedItem.type === "Breaking") typeEmoji = "💥";
    if (selectedItem.type === "Announcement") typeEmoji = "📣";
    if (selectedItem.type === "Change") typeEmoji = "🔄";

    const tagsString = selectedHashtags.length > 0 ? "\n\n" + selectedHashtags.join(" ") : "";
    
    // URL rules in X: Any link occupies exactly 23 characters.
    const xLinkLength = 23;
    
    let prefix = "";
    let suffix = "";

    // Set template formatting
    switch (selectedTemplate) {
        case "bulletin":
            prefix = `${typeEmoji} BigQuery ${selectedItem.type} (${selectedDate}):\n"`;
            suffix = `"\n\nDetails: `;
            break;
        case "exciting":
            prefix = `🔥 Exciting GCP update! ${typeEmoji}\n\n`;
            suffix = `\n\nRead here: `;
            break;
        case "professional":
            prefix = `Google Cloud has released a new BigQuery ${selectedItem.type.toLowerCase()} update:\n\n`;
            suffix = `\n\nRead more: `;
            break;
        case "minimal":
            prefix = `${typeEmoji} `;
            suffix = `\n`;
            break;
    }

    // Let's compute maximum allowed characters for the update body text
    // Limit (280) = prefix length + body length + suffix length + xLinkLength (23) + tags length
    const totalFixedLength = prefix.length + suffix.length + xLinkLength + tagsString.length;
    const maxBodyLength = 280 - totalFixedLength - 2; // small cushion

    let body = selectedItem.body_text;
    if (body.length > maxBodyLength) {
        body = body.slice(0, maxBodyLength - 3) + "...";
    }

    // Construct final tweet
    let finalTweet = "";
    if (selectedTemplate === "minimal") {
        finalTweet = `${prefix}${body} ${selectedLink}${tagsString}`;
    } else {
        finalTweet = `${prefix}${body}${suffix}${selectedLink}${tagsString}`;
    }

    elements.tweetTextarea.value = finalTweet;
    updateCharacterLimit();
}

/**
 * Calculates exact Twitter-compliant length taking into account that
 * all links in Twitter count as 23 characters regardless of length.
 */
function getTweetLength(text) {
    const urlRegex = /https?:\/\/[^\s]+/g;
    const urls = text.match(urlRegex) || [];
    let baseLength = text.replace(urlRegex, '').length;
    // Add 23 chars for each URL
    return baseLength + (urls.length * 23);
}

function updateCharacterLimit() {
    const text = elements.tweetTextarea.value;
    const length = getTweetLength(text);
    
    elements.charCounter.textContent = `${length} / 280`;

    // Update progress ring calculation
    const maxChars = 280;
    const circleRadius = 14;
    const circumference = 2 * Math.PI * circleRadius; // ~87.96
    
    // Set dasharray
    elements.progressRingBar.style.strokeDasharray = `${circumference} ${circumference}`;
    
    // Calculate percentage filled
    const percentage = Math.min(length / maxChars, 1);
    const strokeDashoffset = circumference - (percentage * circumference);
    elements.progressRingBar.style.strokeDashoffset = strokeDashoffset;

    // Change coloring based on length
    if (length > maxChars) {
        elements.progressRingBar.style.stroke = "var(--accent-red)";
        elements.charCounter.style.color = "var(--accent-red)";
        elements.lengthWarning.style.display = "flex";
        elements.btnLaunchTweet.disabled = true;
    } else if (length > maxChars - 20) {
        elements.progressRingBar.style.stroke = "var(--accent-orange)";
        elements.charCounter.style.color = "var(--accent-orange)";
        elements.lengthWarning.style.display = "none";
        elements.btnLaunchTweet.disabled = false;
    } else {
        elements.progressRingBar.style.stroke = "var(--accent-blue)";
        elements.charCounter.style.color = "var(--text-secondary)";
        elements.lengthWarning.style.display = "none";
        elements.btnLaunchTweet.disabled = false;
    }
}

// -------------------------------------------------------------
// Toast Messages & Helpers
// -------------------------------------------------------------
function showToast(message, iconName = "check-circle") {
    // Update elements
    elements.toastMessage.textContent = message;
    elements.toastIcon.setAttribute('data-lucide', iconName);
    
    // Add toast type styles
    if (iconName === "alert-triangle") {
        elements.toast.className = "toast toast-error";
    } else if (iconName === "check-circle") {
        elements.toast.className = "toast toast-success";
    } else {
        elements.toast.className = "toast";
    }

    lucide.createIcons();

    // Show toast
    elements.toast.style.display = 'flex';
    
    // Clear previous timeout if exists
    if (window.toastTimeout) {
        clearTimeout(window.toastTimeout);
    }

    // Hide toast after 3 seconds
    window.toastTimeout = setTimeout(() => {
        elements.toast.style.display = 'none';
    }, 3000);
}
