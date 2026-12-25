import {terminal} from "../terminal.js";
import {getMessage} from "../utils/messages.js";

const RESOURCE_KEY = "moment";
const RESOURCE_GROUP = "moment.halo.run";
const RESOURCE_PLURAL = "moments";
const UPVOTED_NAMES_STORAGE_KEY = `walker.upvoted.${RESOURCE_KEY}.names`;
const UPVOTE_BUTTON_SELECTOR = ".moment-upvote-btn";
const UPVOTE_COUNT_SELECTOR = `.upvote-count[data-${RESOURCE_KEY}-name]`;
const MOMENT_ACTION_SELECTOR = "[data-moment-action]";
const UPVOTE_API = "/apis/api.halo.run/v1alpha1/trackers/upvote";

let upvotedNames = readUpvotedNames();
const pendingUpvoteNames = new Set();
let actionListenerRegistered = false;
let lightboxElement = null;
let lightboxImages = [];
let lightboxIndex = 0;

function getUpvoteApi() {
    const configured = window.TerminalThemeConfig?.moments?.upvoteApi;
    return typeof configured === "string" ? configured.trim() : "";
}

function readUpvotedNames() {
    try {
        const names = JSON.parse(localStorage.getItem(UPVOTED_NAMES_STORAGE_KEY) || "[]");
        return Array.isArray(names) ? names : [];
    } catch {
        return [];
    }
}

function saveUpvotedNames() {
    try {
        localStorage.setItem(UPVOTED_NAMES_STORAGE_KEY, JSON.stringify(upvotedNames));
    } catch {
        // Ignore storage quota / privacy mode errors.
    }
}

function upvoted(id) {
    return upvotedNames.includes(id);
}

function recordUpvote(name) {
    if (upvoted(name)) return;
    upvotedNames = [...upvotedNames, name];
    saveUpvotedNames();
}

function findUpvoteCountNode(name) {
    return [...document.querySelectorAll(UPVOTE_COUNT_SELECTOR)]
        .find(node => node.dataset[`${RESOURCE_KEY}Name`] === name);
}

function incrementUpvoteCount(name) {
    const upvoteNode = findUpvoteCountNode(name);
    if (!upvoteNode) return;

    const upvoteCount = Number.parseInt(upvoteNode.textContent || "0", 10) || 0;
    upvoteNode.textContent = String(upvoteCount + 1);
}

function syncLocalUpvoteCounts() {
    document.querySelectorAll(UPVOTE_BUTTON_SELECTOR).forEach(button => {
        const name = button.dataset.momentName;
        const countNode = findUpvoteCountNode(name);
        if (!countNode) return;

        const baseCount = Number.parseInt(button.dataset.count || "0", 10) || 0;
        countNode.textContent = String(baseCount + (upvoted(name) ? 1 : 0));
    });
}

function syncUpvotedButtons() {
    const hasRemoteApi = !!getUpvoteApi();

    document.querySelectorAll(UPVOTE_BUTTON_SELECTOR).forEach(btn => {
        const name = btn.dataset.momentName;
        const pending = pendingUpvoteNames.has(name);

        btn.classList.toggle("active", upvoted(name));
        btn.disabled = pending;
        btn.setAttribute("aria-busy", String(pending));
    });

    if (!hasRemoteApi) {
        syncLocalUpvoteCounts();
    }
}

function finishUpvote(name) {
    pendingUpvoteNames.delete(name);
    syncUpvotedButtons();
}

function sendRemoteUpvote(name) {
    pendingUpvoteNames.add(name);
    syncUpvotedButtons();

    const xhr = new XMLHttpRequest();
    xhr.open("POST", getUpvoteApi() || UPVOTE_API);
    xhr.setRequestHeader("Content-Type", "application/json");

    xhr.onload = () => {
        try {
            if (xhr.status >= 200 && xhr.status < 300) {
                recordUpvote(name);
                incrementUpvoteCount(name);
            }
        } finally {
            finishUpvote(name);
        }
    };

    function handleRequestError() {
        finishUpvote(name);
        alert(getMessage("networkError", "Network error. Please try again."));
    }

    xhr.onerror = handleRequestError;
    xhr.ontimeout = handleRequestError;
    xhr.onabort = () => finishUpvote(name);

    try {
        xhr.send(JSON.stringify({group: RESOURCE_GROUP, plural: RESOURCE_PLURAL, name: name}));
    } catch {
        handleRequestError();
    }
}

function handleUpvote(name) {
    if (!name) return;
    if (upvoted(name) || pendingUpvoteNames.has(name)) return;

    if (!getUpvoteApi()) {
        recordUpvote(name);
        syncUpvotedButtons();
        return;
    }

    sendRemoteUpvote(name);
}

function showComment(name) {
    const section = document.getElementById(`${name}`);
    if (!section) return;
    section.classList.toggle("active");
}

function createLightbox() {
    const overlay = document.createElement("div");
    overlay.id = "terminal-lightbox";
    overlay.className = "terminal-lightbox";
    overlay.hidden = true;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");

    const backdrop = document.createElement("div");
    backdrop.className = "terminal-lightbox-backdrop";
    backdrop.dataset.lightboxAction = "close";

    const figure = document.createElement("figure");
    figure.className = "terminal-lightbox-figure";

    const image = document.createElement("img");
    image.className = "terminal-lightbox-image";
    image.alt = "";
    figure.appendChild(image);

    const close = document.createElement("button");
    close.type = "button";
    close.className = "terminal-lightbox-close";
    close.dataset.lightboxAction = "close";
    close.setAttribute("aria-label", "Close");
    close.textContent = "✕";

    const prev = document.createElement("button");
    prev.type = "button";
    prev.className = "terminal-lightbox-nav terminal-lightbox-prev";
    prev.dataset.lightboxAction = "prev";
    prev.setAttribute("aria-label", "Previous image");
    prev.textContent = "‹";

    const next = document.createElement("button");
    next.type = "button";
    next.className = "terminal-lightbox-nav terminal-lightbox-next";
    next.dataset.lightboxAction = "next";
    next.setAttribute("aria-label", "Next image");
    next.textContent = "›";

    const counter = document.createElement("div");
    counter.className = "terminal-lightbox-counter";

    overlay.append(backdrop, figure, close, prev, next, counter);
    overlay.addEventListener("click", event => {
        const actionTarget = event.target.closest("[data-lightbox-action]");
        if (!actionTarget) return;
        const action = actionTarget.dataset.lightboxAction;
        if (action === "close") closeLightbox();
        if (action === "prev") stepLightbox(-1);
        if (action === "next") stepLightbox(1);
    });

    document.body.appendChild(overlay);
    return overlay;
}

function updateLightbox() {
    if (!lightboxElement || !lightboxImages.length) return;
    const image = lightboxElement.querySelector(".terminal-lightbox-image");
    const counter = lightboxElement.querySelector(".terminal-lightbox-counter");
    const prev = lightboxElement.querySelector(".terminal-lightbox-prev");
    const next = lightboxElement.querySelector(".terminal-lightbox-next");
    const current = lightboxImages[lightboxIndex];

    image.src = current.url;
    image.alt = current.alt || "";
    counter.textContent = `${lightboxIndex + 1} / ${lightboxImages.length}`;

    const single = lightboxImages.length <= 1;
    prev.hidden = single;
    next.hidden = single;
}

function openLightbox(link) {
    const gallery = link.dataset.gallery;
    if (!gallery) return;

    const links = [...document.querySelectorAll(`.glightbox[data-gallery="${CSS.escape(gallery)}"]`)];
    lightboxImages = links.map(item => ({
        url: item.getAttribute("href") || "",
        alt: item.querySelector("img")?.getAttribute("alt") || ""
    })).filter(item => item.url);
    if (!lightboxImages.length) return;

    lightboxIndex = Math.max(0, links.indexOf(link));
    if (lightboxIndex >= lightboxImages.length) lightboxIndex = 0;

    if (!lightboxElement) {
        lightboxElement = createLightbox();
    }
    lightboxElement.hidden = false;
    lightboxElement.classList.add("active");
    document.documentElement.classList.add("lightbox-open");
    updateLightbox();
    lightboxElement.querySelector(".terminal-lightbox-close")?.focus();
}

function closeLightbox() {
    if (!lightboxElement || lightboxElement.hidden) return;
    lightboxElement.hidden = true;
    lightboxElement.classList.remove("active");
    document.documentElement.classList.remove("lightbox-open");
    const image = lightboxElement.querySelector(".terminal-lightbox-image");
    if (image) image.removeAttribute("src");
}

function stepLightbox(direction) {
    if (!lightboxImages.length) return;
    lightboxIndex = (lightboxIndex + direction + lightboxImages.length) % lightboxImages.length;
    updateLightbox();
}

function handleMomentAction(event) {
    const galleryLink = event.target.closest(".glightbox");
    if (galleryLink) {
        event.preventDefault();
        openLightbox(galleryLink);
        return;
    }

    const actionNode = event.target.closest(MOMENT_ACTION_SELECTOR);
    if (!actionNode) return;

    const action = actionNode.dataset.momentAction;
    if (action === "upvote") {
        handleUpvote(actionNode.dataset.momentName);
        return;
    }

    if (action === "toggle-comment") {
        showComment(actionNode.dataset.commentTarget);
    }
}

function handleLightboxKeydown(event) {
    if (!lightboxElement || lightboxElement.hidden) return;
    if (event.key === "Escape") {
        event.preventDefault();
        closeLightbox();
    } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepLightbox(-1);
    } else if (event.key === "ArrowRight") {
        event.preventDefault();
        stepLightbox(1);
    }
}

function registerMomentActions() {
    if (actionListenerRegistered) return;

    document.addEventListener("click", handleMomentAction);
    document.addEventListener("keydown", handleLightboxKeydown);
    document.addEventListener("pjax:complete", closeLightbox);
    actionListenerRegistered = true;
}

terminal.registerInitFunc(registerMomentActions);
terminal.registerRefresh(syncUpvotedButtons);
