import {terminal} from "../terminal.js";

const LANGUAGE_STORAGE_KEY = "terminal-language";
const MESSAGE_KEYS = {
    currentColorScheme: "header.color_scheme.current",
    currentAppearance: "header.appearance.current",
    appearanceLight: "header.appearance.light",
    appearanceDark: "header.appearance.dark",
    appearanceSystem: "header.appearance.system",
    showToc: "toc.show",
    hideToc: "toc.hide",
    networkError: "moment.network_error",
    copyCode: "code.copy",
    copiedCode: "code.copied",
    copyFailed: "code.copy_failed"
};
const SEARCH_KEYS = {
    placeholder: "search.placeholder",
    empty: "search.empty",
    loading: "search.loading",
    error: "search.error",
    hint: "search.hint",
    navigate: "search.navigate",
    select: "search.select",
    close: "search.close"
};
const TEXT_ATTRIBUTE_BINDINGS = [
    ["data-i18n-aria-label", "aria-label"],
    ["data-i18n-placeholder", "placeholder"],
    ["data-i18n-title", "title"],
    ["data-i18n-alt", "alt"]
];

function getI18nConfig() {
    return window.TerminalThemeConfig?.i18n || {};
}

function getLanguages() {
    const languages = getI18nConfig().languages;
    return Array.isArray(languages) ? languages : [];
}

function normalizeLanguage(code) {
    if (!code) return "";
    const lower = String(code).toLowerCase();
    const matched = getLanguages().find(item => String(item.code).toLowerCase() === lower);
    return matched ? matched.code : "";
}

function getDefaultLanguage() {
    const configured = normalizeLanguage(getI18nConfig().defaultLanguage);
    if (configured) return configured;
    return getLanguages()[0]?.code || "en";
}

function getStoredLanguage() {
    try {
        return normalizeLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
    } catch {
        return "";
    }
}

export function getCurrentLanguage() {
    return getStoredLanguage() || getDefaultLanguage();
}

function getDictionary(language) {
    const {dict = {}, defaultLanguage} = getI18nConfig();
    const fallback = dict[getDefaultLanguage()] || dict[defaultLanguage] || {};
    return Object.assign({}, fallback, dict[language] || {});
}

export function translate(key, fallback) {
    const value = getDictionary(getCurrentLanguage())[key];
    return value == null ? fallback : value;
}

function applyDomTranslations(dict) {
    document.querySelectorAll("[data-i18n]").forEach(element => {
        const value = dict[element.getAttribute("data-i18n")];
        if (value != null) element.textContent = value;
    });

    TEXT_ATTRIBUTE_BINDINGS.forEach(([sourceAttr, targetAttr]) => {
        document.querySelectorAll(`[${sourceAttr}]`).forEach(element => {
            const value = dict[element.getAttribute(sourceAttr)];
            if (value != null) element.setAttribute(targetAttr, value);
        });
    });
}

function applyConfigTranslations(dict) {
    const config = window.TerminalThemeConfig;
    if (!config) return;

    if (config.messages) {
        Object.keys(MESSAGE_KEYS).forEach(messageKey => {
            const value = dict[MESSAGE_KEYS[messageKey]];
            if (value != null) config.messages[messageKey] = value;
        });
    }

    if (config.search) {
        Object.keys(SEARCH_KEYS).forEach(searchKey => {
            const value = dict[SEARCH_KEYS[searchKey]];
            if (value != null) config.search[searchKey] = value;
        });
    }
}

export function applyLanguage(language) {
    const activeLanguage = normalizeLanguage(language) || getDefaultLanguage();
    const dict = getDictionary(activeLanguage);

    document.documentElement.lang = activeLanguage;
    document.documentElement.dataset.language = activeLanguage;
    applyDomTranslations(dict);
    applyConfigTranslations(dict);
    syncLanguagePickers(activeLanguage, dict);
    return activeLanguage;
}

function syncLanguagePickers(activeLanguage = getCurrentLanguage(), dict = getDictionary(activeLanguage)) {
    const currentName = (getLanguages().find(item => item.code === activeLanguage) || {}).name || activeLanguage;
    const label = dict["header.language.open"] || "Switch language";

    document.querySelectorAll(".language-picker").forEach(picker => {
        const trigger = picker.querySelector(".language-trigger");
        if (trigger) {
            const description = `${label}: ${currentName}`;
            trigger.setAttribute("aria-label", description);
            trigger.title = description;
        }

        picker.querySelectorAll(".language-option").forEach(option => {
            option.setAttribute("aria-selected", String(option.dataset.language === activeLanguage));
        });
    });
}

function setLanguageMenuOpen(picker, open) {
    const trigger = picker.querySelector(".language-trigger");
    const menu = picker.querySelector(".language-menu");
    if (!trigger || !menu) return;

    trigger.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
}

function focusLanguageOption(picker, direction) {
    const options = Array.from(picker.querySelectorAll(".language-option"));
    if (!options.length) return;

    const selectedIndex = options.findIndex(option => option.getAttribute("aria-selected") === "true");
    const fallbackIndex = direction === "last" ? options.length - 1 : 0;
    options[selectedIndex >= 0 ? selectedIndex : fallbackIndex].focus();
}

function selectLanguage(language) {
    const normalized = normalizeLanguage(language);
    if (!normalized) return;

    try {
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
    } catch {
        // Ignore storage failures (private mode, quota, etc.).
    }

    // Switching is applied in place (no reload) so PJAX navigation stays seamless.
    applyLanguage(normalized);
}

function registerLanguagePicker() {
    document.querySelectorAll(".language-picker").forEach(picker => {
        const trigger = picker.querySelector(".language-trigger");
        const menu = picker.querySelector(".language-menu");
        if (!trigger || !menu) return;

        syncLanguagePickers();

        trigger.addEventListener("click", function () {
            const open = trigger.getAttribute("aria-expanded") !== "true";
            setLanguageMenuOpen(picker, open);
            if (open) focusLanguageOption(picker, "first");
        });

        trigger.addEventListener("keydown", function (event) {
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
            event.preventDefault();
            setLanguageMenuOpen(picker, true);
            focusLanguageOption(picker, event.key === "ArrowUp" ? "last" : "first");
        });

        menu.addEventListener("click", function (event) {
            const option = event.target.closest(".language-option");
            if (!option || !menu.contains(option)) return;

            setLanguageMenuOpen(picker, false);
            selectLanguage(option.dataset.language);
        });

        menu.addEventListener("keydown", function (event) {
            const options = Array.from(menu.querySelectorAll(".language-option"));
            const currentIndex = options.indexOf(document.activeElement);

            if (event.key === "Escape") {
                event.preventDefault();
                setLanguageMenuOpen(picker, false);
                trigger.focus();
                return;
            }

            if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
            event.preventDefault();

            let nextIndex = currentIndex;
            if (event.key === "Home") nextIndex = 0;
            if (event.key === "End") nextIndex = options.length - 1;
            if (event.key === "ArrowDown") nextIndex = (currentIndex + 1) % options.length;
            if (event.key === "ArrowUp") nextIndex = (currentIndex - 1 + options.length) % options.length;
            options[nextIndex].focus();
        });

        picker.addEventListener("focusout", function (event) {
            if (!picker.contains(event.relatedTarget)) {
                setLanguageMenuOpen(picker, false);
            }
        });

        document.addEventListener("click", function (event) {
            if (!picker.contains(event.target)) {
                setLanguageMenuOpen(picker, false);
            }
        });
    });
}

function refreshTranslations() {
    const language = applyLanguage(getCurrentLanguage());
    // Toast/status labels created by other modules read from the config object.
    return language;
}

refreshTranslations();
terminal.registerInitFunc(registerLanguagePicker);
terminal.registerRefresh(refreshTranslations);
