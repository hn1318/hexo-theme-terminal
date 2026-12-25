import {terminal} from "../terminal.js";

const PROGRESS_ID = "pjax-progress";
const CONTENT_SELECTOR = "main.content";
const NAV_ROOT_SELECTOR = ".navigation-menu-inner";
const ENTER_ANIMATION_MS = 360;
const PROGRESS_DONE_MS = 180;

let enterTimer = null;
let progressTimer = null;

function ensureProgressBar() {
    let bar = document.getElementById(PROGRESS_ID);
    if (bar) return bar;

    bar = document.createElement("div");
    bar.id = PROGRESS_ID;
    bar.className = "is-hidden";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    return bar;
}

function startProgress() {
    const bar = ensureProgressBar();
    if (progressTimer) {
        window.clearTimeout(progressTimer);
        progressTimer = null;
    }
    bar.classList.remove("is-hidden", "is-done");
    // Restart the CSS transition from 0 on every navigation.
    void bar.offsetWidth;
    bar.classList.add("is-loading");
}

function finishProgress() {
    const bar = ensureProgressBar();
    bar.classList.remove("is-loading");
    bar.classList.add("is-done");
    if (progressTimer) window.clearTimeout(progressTimer);
    progressTimer = window.setTimeout(() => {
        bar.classList.remove("is-done");
        bar.classList.add("is-hidden");
        progressTimer = null;
    }, PROGRESS_DONE_MS);
}

function playContentEnter() {
    const content = document.querySelector(CONTENT_SELECTOR);
    if (!content) return;

    content.classList.remove("pjax-entering");
    void content.offsetWidth;
    content.classList.add("pjax-entering");

    if (enterTimer) window.clearTimeout(enterTimer);
    enterTimer = window.setTimeout(() => {
        content.classList.remove("pjax-entering");
        enterTimer = null;
    }, ENTER_ANIMATION_MS);
}

function normalizePath(pathname) {
    let path = pathname || "/";
    try {
        path = decodeURI(path);
    } catch {
        // Keep the raw path when it is not valid URI encoding.
    }
    path = path.replace(/\/index\.html$/, "/");
    if (!path.startsWith("/")) path = `/${path}`;
    return path;
}

function getLinkPath(anchor) {
    if (!anchor) return "";
    try {
        const url = new URL(anchor.href, window.location.origin);
        if (url.origin !== window.location.origin) return "";
        return normalizePath(url.pathname);
    } catch {
        return "";
    }
}

function isPathActive(linkPath, currentPath) {
    if (!linkPath) return false;
    if (linkPath === "/") return currentPath === "/";
    const base = linkPath.endsWith("/") ? linkPath : `${linkPath}/`;
    return currentPath === linkPath || currentPath === base || currentPath.startsWith(base);
}

function syncActiveNav() {
    const root = document.querySelector(NAV_ROOT_SELECTOR);
    if (!root) return;

    const currentPath = normalizePath(window.location.pathname);

    root.querySelectorAll("a[href]").forEach(anchor => {
        anchor.removeAttribute("aria-current");
    });
    root.querySelectorAll(":scope > li").forEach(item => {
        const links = Array.from(item.querySelectorAll("a[href]"));
        const matched = links.filter(anchor => isPathActive(getLinkPath(anchor), currentPath));

        item.classList.toggle("is-active", matched.length > 0);
        matched.forEach(anchor => anchor.setAttribute("aria-current", "page"));
    });
}

function setupPjaxEvents() {
    ensureProgressBar();

    document.addEventListener("pjax:send", () => {
        document.documentElement.classList.add("is-pjax-loading");
        startProgress();
    });

    document.addEventListener("pjax:complete", () => {
        document.documentElement.classList.remove("is-pjax-loading");
        finishProgress();
        playContentEnter();
        syncActiveNav();
    });

    document.addEventListener("pjax:error", () => {
        document.documentElement.classList.remove("is-pjax-loading");
        finishProgress();
    });
}

function initPageNav() {
    setupPjaxEvents();
    syncActiveNav();
}

terminal.registerInitFunc(initPageNav);
terminal.registerRefresh(syncActiveNav);
