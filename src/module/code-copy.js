import {terminal} from "../terminal.js";
import {getMessage} from "../utils/messages.js";

const COPY_ICON = '<svg class="code-copy-glyph" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V5a2 2 0 0 1 2-2h10"></path></svg>';
const CHECK_ICON = '<svg class="code-copy-check" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l5 5L20 6"></path></svg>';
const FEEDBACK_DURATION = 1800;
const HEADER_LANGUAGES = new Set(["highlight", "figure", "hljs", "code"]);

function getCodeText(block) {
    const pre = block.querySelector("td.code pre")
        || Array.from(block.querySelectorAll("pre")).find(item => !item.closest(".gutter"))
        || block.querySelector("pre");
    if (!pre) return "";

    const lines = pre.querySelectorAll("span.line");
    let text;
    if (lines.length) {
        text = Array.from(lines).map(line => line.textContent).join("\n");
    } else {
        text = pre.textContent || "";
    }
    return text.replace(/\r\n/g, "\n").replace(/\n+$/, "");
}

function detectLanguage(block) {
    const figure = block.matches("figure.highlight") ? block : block.querySelector("figure.highlight");
    if (figure) {
        const tokens = Array.from(figure.classList).filter(token => !HEADER_LANGUAGES.has(token));
        if (tokens.length) return tokens[0];
    }

    const code = block.querySelector("pre code");
    const match = code && String(code.className || "").match(/(?:^|\s)language-(\S+)/);
    return match ? match[1] : "";
}

async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // Fall through to the legacy copy path.
        }
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();

    let copied = false;
    try {
        copied = document.execCommand("copy");
    } catch {
        copied = false;
    }
    textarea.remove();
    return copied;
}

function getLabels() {
    return {
        idle: getMessage("copyCode", "Copy"),
        copied: getMessage("copiedCode", "Copied"),
        failed: getMessage("copyFailed", "Copy failed")
    };
}

function setCopyState(button, state) {
    const labels = getLabels();
    const text = labels[state] || labels.idle;
    const label = button.querySelector(".code-copy-text");
    if (label) label.textContent = text;

    button.classList.toggle("is-copied", state === "copied");
    button.classList.toggle("is-failed", state === "failed");
    button.setAttribute("aria-label", text);
    button.title = text;
}

function createCopyButton(block) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "code-copy-btn";
    button.innerHTML = `${COPY_ICON}${CHECK_ICON}<span class="code-copy-text"></span>`;
    setCopyState(button, "idle");

    let resetTimer = null;
    button.addEventListener("click", async function () {
        const text = getCodeText(block);
        if (!text) return;
        const copied = await copyText(text);
        setCopyState(button, copied ? "copied" : "failed");

        if (resetTimer) window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
            setCopyState(button, "idle");
            resetTimer = null;
        }, FEEDBACK_DURATION);
    });

    return button;
}

function createToolbar(block) {
    const language = detectLanguage(block);
    const toolbar = document.createElement("div");
    toolbar.className = "code-block-toolbar";

    const label = document.createElement("span");
    label.className = "code-block-lang";
    label.textContent = language || "code";

    toolbar.append(label, createCopyButton(block));
    return toolbar;
}

function enhanceBlock(block) {
    if (!block || block.dataset.codeEnhanced === "true") return;
    block.dataset.codeEnhanced = "true";

    const toolbar = createToolbar(block);

    if (block.tagName === "PRE") {
        const wrapper = document.createElement("div");
        wrapper.className = "code-block";
        wrapper.dataset.codeEnhanced = "true";
        block.parentNode.insertBefore(wrapper, block);
        wrapper.appendChild(toolbar);
        wrapper.appendChild(block);
        return;
    }

    block.insertBefore(toolbar, block.firstChild);
}

function enhanceCodeBlocks() {
    const blocks = new Set();

    document.querySelectorAll(".post-body pre").forEach(pre => {
        if (pre.closest(".gutter")) return;
        const container = pre.closest("figure.highlight, .highlight, .code-block");
        blocks.add(container || pre);
    });

    blocks.forEach(enhanceBlock);
}

terminal.registerRefresh(enhanceCodeBlocks);
