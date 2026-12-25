const MODAL_ID = "terminal-search-modal";
const INPUT_ID = "terminal-search-input";
const RESULTS_ID = "terminal-search-results";
const MAX_RESULTS = 20;

let indexPromise = null;
let indexEntries = null;
let results = [];
let activeIndex = -1;
let lastFocusedElement = null;
let searchTimer = null;
let listenersRegistered = false;

function getConfig() {
    return window.TerminalThemeConfig?.search || {};
}

function getModal() {
    return document.getElementById(MODAL_ID);
}

function getInput() {
    return document.getElementById(INPUT_ID);
}

function getResultsContainer() {
    return document.getElementById(RESULTS_ID);
}

function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getTokens(query) {
    return String(query || "")
        .toLowerCase()
        .split(/\s+/)
        .map(token => token.trim())
        .filter(Boolean);
}

function appendHighlighted(container, text, tokens) {
    const source = String(text || "");
    if (!tokens.length) {
        container.textContent = source;
        return;
    }

    const pattern = new RegExp(`(${tokens.map(escapeRegExp).join("|")})`, "gi");
    const parts = source.split(pattern);
    parts.forEach(part => {
        if (!part) return;
        if (tokens.includes(part.toLowerCase())) {
            const mark = document.createElement("mark");
            mark.textContent = part;
            container.appendChild(mark);
        } else {
            container.appendChild(document.createTextNode(part));
        }
    });
}

function loadIndex() {
    if (indexEntries) return Promise.resolve(indexEntries);
    if (indexPromise) return indexPromise;

    const config = getConfig();
    const indexUrl = config.indexUrl || "/search.json";
    indexPromise = fetch(indexUrl, { credentials: "same-origin" })
        .then(response => {
            if (!response.ok) throw new Error(`Search index request failed: ${response.status}`);
            return response.json();
        })
        .then(data => {
            indexEntries = Array.isArray(data) ? data : [];
            return indexEntries;
        })
        .catch(error => {
            indexPromise = null;
            throw error;
        });

    return indexPromise;
}

function setState(message, state = "hint") {
    const container = getResultsContainer();
    if (!container) return;
    container.replaceChildren();
    const element = document.createElement("div");
    element.className = `search-modal-state search-modal-state-${state}`;
    element.textContent = message;
    container.appendChild(element);
    results = [];
    activeIndex = -1;
}

function updateActiveResult(nextIndex) {
    const container = getResultsContainer();
    if (!container || !results.length) return;

    activeIndex = (nextIndex + results.length) % results.length;
    const items = Array.from(container.querySelectorAll(".search-result"));
    items.forEach((item, index) => {
        const selected = index === activeIndex;
        item.classList.toggle("active", selected);
        item.setAttribute("aria-selected", String(selected));
    });
    const activeItem = items[activeIndex];
    if (activeItem) {
        activeItem.scrollIntoView({ block: "nearest" });
    }
}

function renderResults(entries, tokens) {
    const container = getResultsContainer();
    const config = getConfig();
    if (!container) return;

    container.replaceChildren();
    results = entries.slice(0, MAX_RESULTS);
    activeIndex = -1;

    if (!results.length) {
        setState(config.empty || "No results found.", "empty");
        return;
    }

    results.forEach((entry, index) => {
        const link = document.createElement("a");
        link.className = "search-result";
        link.href = entry.url || "#";
        link.dataset.pjax = "";
        link.id = `terminal-search-result-${index}`;
        link.setAttribute("role", "option");
        link.setAttribute("aria-selected", "false");

        const header = document.createElement("div");
        header.className = "search-result-header";

        const title = document.createElement("span");
        title.className = "search-result-title";
        appendHighlighted(title, entry.title || "(untitled)", tokens);
        header.appendChild(title);

        const meta = document.createElement("span");
        meta.className = "search-result-meta";
        const metaParts = [];
        if (entry.date) metaParts.push(entry.date);
        if (Array.isArray(entry.categories) && entry.categories.length) {
            metaParts.push(entry.categories[0]);
        }
        if (Array.isArray(entry.tags) && entry.tags.length) {
            metaParts.push(entry.tags.slice(0, 3).map(tag => `#${tag}`).join(" "));
        }
        meta.textContent = metaParts.join(" :: ");
        header.appendChild(meta);
        link.appendChild(header);

        if (entry.excerpt) {
            const excerpt = document.createElement("div");
            excerpt.className = "search-result-excerpt";
            appendHighlighted(excerpt, entry.excerpt, tokens);
            link.appendChild(excerpt);
        }

        link.addEventListener("mouseenter", () => updateActiveResult(index));
        link.addEventListener("click", () => closeSearch());
        container.appendChild(link);
    });

    // Results live outside the PJAX-switched content, so bind them manually.
    window.terminalPjax?.refresh?.(container);
}

function search(query) {
    const config = getConfig();
    const container = getResultsContainer();
    if (!container) return;

    const tokens = getTokens(query);
    if (!tokens.length) {
        setState(config.hint || "Type keywords to search", "hint");
        return;
    }

    if (!indexEntries) {
        setState(config.loading || "Searching...", "loading");
    }

    loadIndex()
        .then(entries => {
            const input = getInput();
            if (!input || getTokens(input.value).join(" ") !== tokens.join(" ")) return;

            const matched = [];
            entries.forEach((entry, order) => {
                const title = String(entry.title || "").toLowerCase();
                const tags = (entry.tags || []).join(" ").toLowerCase();
                const categories = (entry.categories || []).join(" ").toLowerCase();
                const excerpt = String(entry.excerpt || "").toLowerCase();
                const content = String(entry.content || "").toLowerCase();
                const haystack = `${title}\n${tags}\n${categories}\n${excerpt}\n${content}`;
                if (!tokens.every(token => haystack.includes(token))) return;

                let score = 0;
                tokens.forEach(token => {
                    if (title.includes(token)) score += 12;
                    if (tags.includes(token)) score += 6;
                    if (categories.includes(token)) score += 4;
                    if (excerpt.includes(token)) score += 3;
                    if (content.includes(token)) score += 1;
                });
                matched.push({ entry, score, order });
            });

            matched.sort((a, b) => b.score - a.score || a.order - b.order);
            renderResults(matched.map(item => item.entry), tokens);
            if (results.length) updateActiveResult(0);
        })
        .catch(() => {
            setState(config.error || "Search failed. Please try again.", "error");
        });
}

function scheduleSearch() {
    const input = getInput();
    if (!input) return;
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => search(input.value), 120);
}

function openSearch() {
    const modal = getModal();
    const input = getInput();
    if (!modal || !input) return;

    lastFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modal.hidden = false;
    document.documentElement.classList.add("search-modal-open");

    const config = getConfig();
    if (!indexEntries && !input.value.trim()) {
        setState(config.loading || "Searching...", "loading");
    }

    window.setTimeout(() => {
        input.focus();
        input.select();
        if (!indexEntries) {
            loadIndex()
                .then(() => {
                    if (modal.hidden) return;
                    if (input.value.trim()) {
                        search(input.value);
                    } else {
                        setState(config.hint || "Type keywords to search", "hint");
                    }
                })
                .catch(() => {
                    if (!modal.hidden) {
                        setState(config.error || "Search failed. Please try again.", "error");
                    }
                });
        } else if (input.value.trim()) {
            search(input.value);
        } else {
            setState(config.hint || "Type keywords to search", "hint");
        }
    }, 0);
}

function closeSearch() {
    const modal = getModal();
    if (!modal || modal.hidden) return;

    modal.hidden = true;
    document.documentElement.classList.remove("search-modal-open");
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
        lastFocusedElement.focus();
    }
    lastFocusedElement = null;
}

function isEditableTarget(target) {
    if (!(target instanceof Element)) return false;
    if (target.isContentEditable) return true;
    return !!target.closest("input, textarea, select, [contenteditable='true']");
}

function handleGlobalKeydown(event) {
    const modal = getModal();
    const isOpen = modal && !modal.hidden;

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (isOpen) closeSearch();
        else openSearch();
        return;
    }

    if (!isOpen) {
        if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !isEditableTarget(event.target)) {
            event.preventDefault();
            openSearch();
        }
        return;
    }

    if (event.key === "Escape") {
        event.preventDefault();
        closeSearch();
    }
}

function handleInputKeydown(event) {
    if (event.key === "ArrowDown") {
        event.preventDefault();
        updateActiveResult(activeIndex + 1);
        return;
    }
    if (event.key === "ArrowUp") {
        event.preventDefault();
        updateActiveResult(activeIndex - 1);
        return;
    }
    if (event.key === "Home" && results.length) {
        event.preventDefault();
        updateActiveResult(0);
        return;
    }
    if (event.key === "End" && results.length) {
        event.preventDefault();
        updateActiveResult(results.length - 1);
        return;
    }
    if (event.key === "Enter" && results.length) {
        event.preventDefault();
        const container = getResultsContainer();
        const active = container?.querySelector(".search-result.active") || container?.querySelector(".search-result");
        if (active) active.click();
    }
}

function registerSearchListeners() {
    if (listenersRegistered) return;
    const modal = getModal();
    if (!modal) return;

    const input = getInput();
    input?.addEventListener("input", scheduleSearch);
    input?.addEventListener("keydown", handleInputKeydown);

    modal.addEventListener("click", event => {
        const closeTarget = event.target.closest("[data-search-close]");
        if (closeTarget) {
            event.preventDefault();
            closeSearch();
        }
    });

    document.addEventListener("keydown", handleGlobalKeydown);
    document.addEventListener("pjax:complete", closeSearch);
    listenersRegistered = true;
}

window.SearchWidget = {
    open: openSearch,
    close: closeSearch,
    isOpen: () => {
        const modal = getModal();
        return !!modal && !modal.hidden;
    }
};

registerSearchListeners();
