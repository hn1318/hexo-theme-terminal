import {terminal} from "../terminal.js";

const SECTION_ID = "plugin-links-apply-section";
const FORM_ID = "link-application-form";
const DEFAULT_CAPTCHA_EXPIRE_TIME = 5 * 60 * 1000;

let captchaTimer = null;
let listenersRegistered = false;

function getSection() {
    return document.getElementById(SECTION_ID);
}

function clearCaptchaTimer() {
    if (!captchaTimer) return;

    clearTimeout(captchaTimer);
    captchaTimer = null;
}

function getCaptchaExpireTime(section) {
    const seconds = Number(section?.dataset.captchaExpireSeconds);
    return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : DEFAULT_CAPTCHA_EXPIRE_TIME;
}

function refreshCaptcha() {
    const section = getSection();
    if (!section) {
        clearCaptchaTimer();
        return;
    }

    const captcha = section.querySelector("#link-application-captcha");
    const overlay = section.querySelector("#captcha-expired-overlay");

    if (!captcha || !overlay) {
        clearCaptchaTimer();
        return;
    }

    const refreshUrl = section.dataset.captchaRefreshUrl || captcha.getAttribute("src") || "";
    if (!refreshUrl) return;

    const separator = refreshUrl.includes("?") ? "&" : "?";
    captcha.src = `${refreshUrl}${separator}t=${Date.now()}`;
    overlay.style.display = "none";

    clearCaptchaTimer();

    captchaTimer = setTimeout(() => {
        overlay.style.display = "flex";
        captchaTimer = null;
    }, getCaptchaExpireTime(section));
}

function showMessage(type, text) {
    const message = document.getElementById("link-application-message");
    if (!message) return;

    message.textContent = text;
    message.dataset.type = type;
    message.hidden = false;
}

function hideMessage() {
    const message = document.getElementById("link-application-message");
    if (!message) return;

    message.hidden = true;
    message.textContent = "";
    delete message.dataset.type;
}

function resolveSubmissionResult(response, resultUrl) {
    const applied = resultUrl.searchParams.get("applied");
    const urlMessage = resultUrl.searchParams.get("message");

    if (applied === "success") return { success: true };
    if (applied) return { success: false, message: urlMessage };

    if (response.ok) return { success: true };
    return { success: false, message: urlMessage };
}

async function parseResponseBody(response) {
    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    if (contentType.includes("application/json")) {
        try {
            return await response.json();
        } catch {
            return null;
        }
    }
    return null;
}

async function submitApplication(form) {
    const section = getSection();
    if (!section) return;

    const submitButton = form.querySelector('[type="submit"]');

    hideMessage();

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.setAttribute("aria-busy", "true");
    }

    try {
        const response = await fetch(form.action, {
            method: (form.method || "POST").toUpperCase(),
            body: new FormData(form),
            credentials: "same-origin",
            headers: { Accept: "application/json, text/html;q=0.9, */*;q=0.8" },
        });

        const resultUrl = new URL(response.url, window.location.href);
        const result = resolveSubmissionResult(response, resultUrl);
        const body = await parseResponseBody(response);

        let success = result.success;
        let errorMessage = result.message;

        if (body && typeof body === "object") {
            if (body.applied === "success" || body.ok === true || body.success === true) {
                success = true;
            } else if (body.ok === false || body.success === false || body.applied || body.error || body.errors) {
                success = false;
                errorMessage = body.message ||
                    (typeof body.error === "string" ? body.error : "") ||
                    errorMessage;
            }
        }

        if (success) {
            showMessage("success", section.dataset.successMessage);
            form.reset();
        } else {
            showMessage(
                "error",
                errorMessage || section.dataset.errorMessage
            );
        }
    } catch {
        showMessage(
            "error",
            section.dataset.errorMessage
        );
    } finally {
        refreshCaptcha();

        const captchaCode = form.querySelector('[name="captchaCode"]');
        if (captchaCode) {
            captchaCode.value = "";
        }

        if (submitButton) {
            submitButton.disabled = false;
            submitButton.removeAttribute("aria-busy");
        }
    }
}

function handleSubmit(event) {
    const form = event.target.closest(`#${FORM_ID}`);
    if (!form) return;

    event.preventDefault();
    submitApplication(form);
}

function handleClick(event) {
    const target = event.target.closest(
        '[data-link-apply-action="refresh-captcha"]'
    );

    if (!target) return;
    if (!target.closest(`#${SECTION_ID}`)) return;

    refreshCaptcha();
}

function registerLinkApplicationActions() {
    if (listenersRegistered) return;

    document.addEventListener("submit", handleSubmit);
    document.addEventListener("click", handleClick);

    listenersRegistered = true;
}

function initLinkApplication() {
    clearCaptchaTimer();

    if (!getSection()) return;

    refreshCaptcha();
}

terminal.registerInitFunc(registerLinkApplicationActions);
terminal.registerRefresh(initLinkApplication);
