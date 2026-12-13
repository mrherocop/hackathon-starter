/**
 * BriefReady - Frontend JavaScript
 * Vanilla ES modules, textContent-only DOM rendering
 */

import { MergeUI } from "./merge.js";
import { BriefActions } from "./brief-actions.js";
import { ToneSelector } from "./tone-selector.js";

const API_BASE = "/api";
const MOCK_MODE = new URLSearchParams(window.location.search).has("mock");
const REQUEST_TIMEOUT_MS = 25000;
const MAX_INPUT_CHARS = 5000;
const INITIAL_QUESTIONS_CAP = 7;

const GOLDEN_SAMPLE = "Build a modern website quickly.";

const PRESET_SAMPLES = {
    hedged: "Maybe we need a simple website, around 5 pages, budget roughly $1500, ideally done soon. Contact john@example.com.",
    negated: "Build a 5-page portfolio website in 3 weeks for $2000. Must have contact form, no login, no payments, and no admin dashboard.",
    ecommerce: "We need an online store for 50 products with shopping cart, Stripe checkout, and shipping calculator. Should be simple and affordable, maybe done soon. Call +1-555-234-5678.",
    hinglish: "One-page website chahiye shayad next week tak, budget around 15000 INR. Keep it clean and mobile friendly. UPI test@okaxis.",
};

const VAGUE_TERMS = [
    {
        term: "modern",
        kind: "vague",
        decision_id: "web.design_style",
        explanation: "'Modern' means different things to different people — could mean clean, trendy, minimal, or just 'not old'.",
        options: ["Clean & minimal", "Trendy/Current", "Bold typography", "Lots of whitespace", "Dark mode"],
    },
    {
        term: "clean",
        kind: "vague",
        decision_id: "web.design_style",
        explanation: "'Clean' is subjective — could mean minimal, uncluttered, well-organized, or lots of whitespace.",
        options: ["Minimal elements", "Lots of whitespace", "Clear hierarchy", "Simple navigation"],
    },
    {
        term: "simple",
        kind: "vague",
        decision_id: "core.scope_boundary",
        explanation: "'Simple' often hides complexity — a 'simple' website might still need auth, CMS, or payments.",
        options: ["Few pages", "No custom backend", "Standard components only", "No integrations"],
    },
    {
        term: "quickly",
        kind: "vague",
        decision_id: "core.deadline",
        explanation: "'Quickly' is relative — could mean days, weeks, or before an upcoming launch event.",
        options: ["Specific date", "1 week", "2 weeks", "1 month"],
    },
    {
        term: "fast",
        kind: "vague",
        decision_id: "core.deadline",
        explanation: "Similar to 'quickly' — needs a concrete target date or performance target.",
        options: ["Specific date", "1 week", "2 weeks", "1 month"],
    },
    {
        term: "asap",
        kind: "vague",
        decision_id: "core.deadline",
        explanation: "ASAP = As Soon As Possible, but without a date it is not actionable for scheduling.",
        options: ["Specific date", "1 week", "2 weeks", "1 month"],
    },
    {
        term: "urgent",
        kind: "vague",
        decision_id: "core.deadline",
        explanation: "'Urgent' signals priority but not a specific deadline.",
        options: ["Specific date", "1 week", "2 weeks", "1 month"],
    },
    {
        term: "soon",
        kind: "vague",
        decision_id: "core.deadline",
        explanation: "'Soon' is vague — define the target date.",
        options: ["Specific date", "1 week", "2 weeks", "1 month"],
    },
    {
        term: "affordable",
        kind: "vague",
        decision_id: "core.budget",
        explanation: "'Affordable' varies wildly by client — always ask for a concrete number range.",
        options: ["Under $500", "$500-$1,000", "$1,000-$3,000", "$3,000-$5,000", "Flexible"],
    },
    {
        term: "cheap",
        kind: "vague",
        decision_id: "core.budget",
        explanation: "'Cheap' is subjective and often signals mismatched budget expectations.",
        options: ["Under $500", "$500-$1,000", "MVP scope only", "Need to discuss"],
    },
    {
        term: "reasonable",
        kind: "vague",
        decision_id: "core.budget",
        explanation: "'Reasonable' means different things to different people — ask for a range.",
        options: ["Market rate", "Under $3,000", "$3,000-$10,000", "Flexible"],
    },
    {
        term: "maybe",
        kind: "hedge",
        decision_id: null,
        explanation: "'Maybe' indicates uncertainty — the requirement is not firm.",
        options: ["Yes, include it", "No, exclude it", "Decide later", "Only if budget allows"],
    },
    {
        term: "might",
        kind: "hedge",
        decision_id: null,
        explanation: "'Might' indicates possibility, not commitment.",
        options: ["Yes, include it", "No, exclude it", "Decide later", "Only if budget allows"],
    },
    {
        term: "could",
        kind: "hedge",
        decision_id: null,
        explanation: "'Could' indicates possibility, not a firm requirement.",
        options: ["Yes, include it", "No, exclude it", "Decide later", "Only if budget allows"],
    },
    {
        term: "should",
        kind: "hedge",
        decision_id: null,
        explanation: "'Should' is a recommendation, not a hard requirement.",
        options: ["Yes, required", "Nice to have", "Decide later", "Only if feasible"],
    },
    {
        term: "would like",
        kind: "hedge",
        decision_id: null,
        explanation: "'Would like' expresses desire, not a committed requirement.",
        options: ["Yes, include it", "Nice to have", "Decide later", "Only if budget allows"],
    },
    {
        term: "prefer",
        kind: "hedge",
        decision_id: null,
        explanation: "'Prefer' indicates preference, not a hard constraint.",
        options: ["Must have", "Strong preference", "Nice to have", "Flexible"],
    },
    {
        term: "ideally",
        kind: "hedge",
        decision_id: null,
        explanation: "'Ideally' describes the best case, not a firm requirement.",
        options: ["Must have", "Strong preference", "Nice to have", "Flexible"],
    },
    {
        term: "around",
        kind: "hedge",
        decision_id: null,
        explanation: "'Around' indicates approximation — ask for exact values or bounds.",
        options: ["Exact value needed", "Range is fine", "+/-10% tolerance", "+/-20% tolerance"],
    },
    {
        term: "approximately",
        kind: "hedge",
        decision_id: null,
        explanation: "'Approximately' indicates approximation — ask for exact values.",
        options: ["Exact value needed", "Range is fine", "+/-10% tolerance", "+/-20% tolerance"],
    },
    {
        term: "roughly",
        kind: "hedge",
        decision_id: null,
        explanation: "'Roughly' indicates approximation — ask for exact values.",
        options: ["Exact value needed", "Range is fine", "+/-10% tolerance", "+/-20% tolerance"],
    },
    {
        term: "shayad",
        kind: "hedge",
        decision_id: null,
        explanation: "Hindi/Urdu for 'maybe' — indicates uncertainty.",
        options: ["Yes, include it", "No, exclude it", "Decide later", "Only if budget allows"],
    },
    {
        term: "kaafi",
        kind: "vague",
        decision_id: null,
        explanation: "Hindi/Urdu for 'enough/quite' — vague degree modifier.",
        options: ["Define exact scope", "Moderate amount", "Sufficient for MVP", "Flexible"],
    },
    {
        term: "thoda",
        kind: "vague",
        decision_id: null,
        explanation: "Hindi/Urdu for 'a little/some' — vague quantity.",
        options: ["Define exact amount", "Small scope", "Minimal viable", "Flexible"],
    },
    {
        term: "zaroori",
        kind: "vague",
        decision_id: null,
        explanation: "Hindi/Urdu for 'necessary/important' — needs specifics on what is required.",
        options: ["Must have", "High priority", "Core feature", "Define specifics"],
    },
];

const VAGUE_TERM_MAP = new Map(VAGUE_TERMS.map((item) => [item.term.toLowerCase(), item]));

const STATUS_SYMBOLS = {
    Confirmed: "✓",
    Unclear: "?",
    Missing: "—",
    "Needs confirmation": "!",
};

// DOM Elements
const inputSection = document.getElementById("input-section");
const domainSelect = document.getElementById("domain-select");
const requestInput = document.getElementById("request-input");
const charCount = document.getElementById("char-count");
const editRequestBtn = document.getElementById("edit-request-btn");
const analyseBtn = document.getElementById("analyse-btn");
const inputError = document.getElementById("input-error");
const aiToggle = document.getElementById("ai-toggle");
const aiToggleText = document.getElementById("ai-toggle-text");
const clearDataBtn = document.getElementById("clear-data-btn");
const trySampleBtn = document.getElementById("try-sample-btn");
const offlineBanner = document.getElementById("offline-banner");
const resultsSection = document.getElementById("results-section");
const detectedDomainsEl = document.getElementById("detected-domains");
const newAnalysisBtn = document.getElementById("new-analysis-btn");
const redactionsSummaryEl = document.getElementById("redactions-summary");
const maskedTextEl = document.getElementById("masked-text");
const vagueExplainerEl = document.getElementById("vague-explainer");
const pointsSummaryEl = document.getElementById("points-summary");
const pointsTableBody = document.querySelector("#points-table tbody");
const hiddenScopeList = document.getElementById("hidden-scope-list");
const hiddenScopeTabBtn = document.getElementById("tab-hidden-scope-btn");
const questionsTabBtn = document.getElementById("tab-questions-btn");
const questionsList = document.getElementById("questions-list");
const questionCount = document.getElementById("question-count");
const undoNaBtn = document.getElementById("undo-na-btn");
const questionToneSelect = document.getElementById("question-tone-select");
const copyQuestionsBtn = document.getElementById("copy-questions-btn");
const briefGeneratedDateEl = document.getElementById("brief-generated-date");
const briefFields = document.getElementById("brief-fields");
const checklistItems = document.getElementById("checklist-items");
const changeLogSection = document.getElementById("change-log-section");
const changeLogList = document.getElementById("change-log-list");
const statusLine = document.getElementById("status-line");

// Tab elements
const tabNav = document.getElementById("tab-nav");
const tabListEl = document.querySelector(".tab-list") || tabNav;
const tabPanels = {
    points: document.getElementById("tab-points"),
    "hidden-scope": document.getElementById("tab-hidden-scope"),
    questions: document.getElementById("tab-questions"),
    brief: document.getElementById("tab-brief"),
};

// AI Preview Modal Elements
const aiPreviewModal = document.getElementById("ai-preview-modal");
const aiPreviewClose = document.getElementById("ai-preview-close");
const aiPreviewCancel = document.getElementById("ai-preview-cancel");
const aiPreviewSend = document.getElementById("ai-preview-send");
const aiPreviewMaskedText = document.getElementById("ai-preview-masked-text");
const aiPreviewRedactions = document.getElementById("ai-preview-redactions");
const aiPreviewQuestions = document.getElementById("ai-preview-questions");

// State
let currentSessionId = generateSessionId();
let currentResponse = null;
let aiOptIn = false;
let isAnalysing = false;
let activeTab = "points";
let activePointFilter = "all";
let selectedDecisionId = null;
let editingPointId = null;
let dismissedQuestions = new Set();
let questionUndoStack = [];
let selectedQuestionOptions = {};
let hiddenScopeDecisions = {};
let activeVagueTermKey = null;
let toneSelectorInstance = null;

// IndexedDB setup
const DB_NAME = "BriefReady";
const DB_VERSION = 1;
const STORE_NAME = "analyses";

async function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: "id" });
            }
        };
    });
}

async function saveAnalysisToDB(analysis) {
    if (!analysis) return false;
    try {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);
            const request = store.put({
                id: "latest",
                analysis,
                domain: appState.domain || null,
                selectedDomain: domainSelect?.value || "",
                editedBriefFields: appState.editedBriefFields || {},
                editedBriefLabels: appState.editedBriefLabels || {},
                editedPoints: appState.editedPoints || {},
                changeLog: appState.changeLog || [],
                briefTone: appState.briefTone || "professional",
                generatedDate: appState.generatedDate || null,
                dismissedQuestions: Array.from(dismissedQuestions),
                questionUndoStack: [...questionUndoStack],
                hiddenScopeDecisions: { ...hiddenScopeDecisions },
                selectedQuestionOptions: { ...selectedQuestionOptions },
                timestamp: Date.now(),
                sessionId: currentSessionId,
            });
            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
        });
    } catch (error) {
        console.warn("IndexedDB save failed:", error);
        return false;
    }
}

async function loadAnalysisFromDB() {
    try {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readonly");
            const store = tx.objectStore(STORE_NAME);
            const request = store.get("latest");
            request.onsuccess = () => resolve(request.result || null);
            request.onerror = () => reject(request.error);
        });
    } catch (error) {
        console.warn("IndexedDB load failed:", error);
        return null;
    }
}

async function clearAnalysisFromDB() {
    try {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);
            const request = store.delete("latest");
            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
        });
    } catch (error) {
        console.warn("IndexedDB clear failed:", error);
        return false;
    }
}

function generateSessionId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return `session-${crypto.randomUUID()}`;
    }
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
        return `session-${hex}`;
    }
    return `session-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

const Toast = {
    show(message) {
        const toast = document.getElementById("toast");
        if (toast) {
            toast.textContent = message;
            toast.classList.remove("hidden");
            clearTimeout(toast._timer);
            toast._timer = setTimeout(() => toast.classList.add("hidden"), 3000);
        }
    },
};

const appState = {
    domain: null,
    points: [],
    questions: [],
    hiddenScope: [],
    brief: null,
    editedBriefFields: {},
    editedBriefLabels: {},
    editedPoints: {},
    changeLog: [],
    briefTone: "professional",
    generatedDate: null,
    dismissedQuestions,
    currentResponse: null,
};

async function init() {
    if (requestInput && !requestInput.hasAttribute("maxlength")) {
        requestInput.setAttribute("maxlength", String(MAX_INPUT_CHARS));
    }

    syncAIToggleUI();
    updateOfflineBanner();
    window.addEventListener("online", updateOfflineBanner);
    window.addEventListener("offline", updateOfflineBanner);

    const mergeUI = new MergeUI(
        { merge: callMergeAPI },
        appState,
        {
            all: (state) => {
                currentResponse = state.currentResponse;
                appState.dismissedQuestions = dismissedQuestions;
                saveAnalysisToDB(currentResponse);
                renderResults(currentResponse);
            },
        }
    );

    const briefActions = new BriefActions(
        appState,
        {
            brief: (state) => {
                renderBrief(state.brief);
                renderChangeLog(state.changeLog);
            },
            onStateChange: () => {
                if (currentResponse) saveAnalysisToDB(currentResponse);
            },
        },
        Toast
    );

    toneSelectorInstance = new ToneSelector(
        appState,
        {
            brief: (state) => {
                renderBrief(state.brief);
                if (currentResponse) saveAnalysisToDB(currentResponse);
            },
        },
        Toast
    );

    window._mergeUI = mergeUI;
    window._briefActions = briefActions;
    window._toneSelector = toneSelectorInstance;
    window._appState = appState;

    // Restore latest analysis from IndexedDB while keeping a fresh random currentSessionId
    const saved = await loadAnalysisFromDB();
    if (saved && saved.analysis) {
        currentResponse = saved.analysis;
        appState.editedBriefFields = saved.editedBriefFields || {};
        appState.editedBriefLabels = saved.editedBriefLabels || {};
        appState.editedPoints = saved.editedPoints || {};
        appState.changeLog = Array.isArray(saved.changeLog) ? saved.changeLog : [];
        appState.briefTone = saved.briefTone || "professional";
        appState.generatedDate = saved.generatedDate || formatDisplayDate(new Date(saved.timestamp || Date.now()));
        dismissedQuestions = new Set(Array.isArray(saved.dismissedQuestions) ? saved.dismissedQuestions : []);
        appState.dismissedQuestions = dismissedQuestions;
        questionUndoStack = Array.isArray(saved.questionUndoStack) ? saved.questionUndoStack : [];
        hiddenScopeDecisions = saved.hiddenScopeDecisions || {};
        selectedQuestionOptions = saved.selectedQuestionOptions || {};

        if (toneSelectorInstance) {
            toneSelectorInstance.currentTone = appState.briefTone;
            if (toneSelectorInstance.selectElement) {
                toneSelectorInstance.selectElement.value = appState.briefTone;
            }
        }

        // Apply saved point edits onto currentResponse.points without auto-promoting status
        if (currentResponse.points && appState.editedPoints) {
            for (const p of currentResponse.points) {
                if (Object.prototype.hasOwnProperty.call(appState.editedPoints, p.decision_id)) {
                    p.extracted_value = appState.editedPoints[p.decision_id];
                    p.source = "user_edit";
                }
            }
        }

        if (domainSelect && typeof saved.selectedDomain === "string") {
            domainSelect.value = saved.selectedDomain;
        }
        updateAppStateFromResponse(currentResponse);
        if (!appState.domain && saved.domain) {
            appState.domain = saved.domain;
        }
        renderResults(currentResponse);
        showResults();

        const restoredMeta = {
            ...(currentResponse.meta || { engine: "rules", warnings: [] }),
            warnings: [
                ...((currentResponse.meta && currentResponse.meta.warnings) || []),
                "Restored previous analysis from this browser",
            ],
        };
        updateStatusLine(restoredMeta);
    }

    // Event bindings
    requestInput.addEventListener("input", handleInputChange);
    requestInput.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            handleAnalyse();
        }
    });

    domainSelect?.addEventListener("change", () => {
        appState.domain = domainSelect.value || null;
    });
    analyseBtn.addEventListener("click", handleAnalyse);
    editRequestBtn?.addEventListener("click", expandRequestInput);
    newAnalysisBtn.addEventListener("click", handleNewAnalysis);
    clearDataBtn.addEventListener("click", handleClearData);
    trySampleBtn.addEventListener("click", handleTrySample);

    document.querySelectorAll(".preset-btn[data-sample]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const key = btn.dataset.sample;
            if (!key || !PRESET_SAMPLES[key]) return;
            requestInput.value = PRESET_SAMPLES[key];
            handleInputChange();
            requestInput.focus();
            announce(`Loaded ${key} preset`);
        });
    });

    aiToggle.addEventListener("change", handleAIToggle);
    tabNav.addEventListener("click", handleTabClick);
    tabListEl?.addEventListener("keydown", handleTabKeydown);
    syncTabRovingFocus();

    document.querySelectorAll(".filter-btn[data-status]").forEach((btn) => {
        btn.addEventListener("click", () => {
            setPointFilter(btn.dataset.status || "all");
        });
    });
    syncFilterButtons();

    undoNaBtn?.addEventListener("click", handleUndoQuestionNA);
    copyQuestionsBtn.addEventListener("click", copyQuestions);

    aiPreviewClose.addEventListener("click", closeAIPreviewModal);
    aiPreviewCancel.addEventListener("click", closeAIPreviewModal);
    aiPreviewSend.addEventListener("click", sendToAIProvider);
    aiPreviewModal.addEventListener("click", (e) => {
        if (e.target === aiPreviewModal) closeAIPreviewModal();
    });
    aiPreviewModal.addEventListener("cancel", (e) => {
        e.preventDefault();
        closeAIPreviewModal();
    });
    aiPreviewModal.addEventListener("keydown", handleModalTabTrap);

    maskedTextEl.addEventListener("click", handleMaskedTextClick);
    maskedTextEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            const target = e.target.closest("mark.vague-mark, mark.highlight");
            if (target) {
                e.preventDefault();
                handleMaskedTextClick(e);
            }
        }
    });

    // Round 2: New event bindings
    const exportBriefBtn = document.getElementById("export-brief-btn");
    const shareBriefBtn = document.getElementById("share-brief-btn");
    const saveVersionBtn = document.getElementById("save-version-btn");
    const commandPalette = document.getElementById("command-palette");
    const commandPaletteInput = document.getElementById("command-palette-input");

    exportBriefBtn?.addEventListener("click", () => openExportModal());
    shareBriefBtn?.addEventListener("click", () => openShareModal());
    saveVersionBtn?.addEventListener("click", () => saveCurrentVersion());

    // Command palette
    document.addEventListener("keydown", (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "k") {
            e.preventDefault();
            openCommandPalette();
        }
    });
    commandPaletteInput?.addEventListener("input", filterCommandPalette);
    commandPaletteInput?.addEventListener("keydown", handleCommandPaletteKeydown);
    commandPalette?.addEventListener("click", (e) => {
        if (e.target === commandPalette) closeCommandPalette();
    });

    // Close modals on Escape
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            if (commandPalette?.open) closeCommandPalette();
        }
    });

    updateCharCount();
    validateInput();
    initCommandPalette();
}

function updateOfflineBanner() {
    if (!offlineBanner) return;
    const isOffline = navigator.onLine === false;
    offlineBanner.classList.toggle("hidden", !isOffline);
}

function syncAIToggleUI() {
    if (aiToggle) {
        aiToggle.checked = aiOptIn;
    }
    if (aiToggleText) {
        aiToggleText.textContent = aiOptIn ? "AI: on" : "AI: off";
    }
}

function formatDisplayDate(date = new Date()) {
    return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

function handleInputChange() {
    if (requestInput.value.length > MAX_INPUT_CHARS) {
        requestInput.value = requestInput.value.slice(0, MAX_INPUT_CHARS);
    }
    updateCharCount();
    validateInput();
}

function updateCharCount() {
    const length = requestInput.value.length;
    charCount.textContent = `${length} / ${MAX_INPUT_CHARS}`;
    charCount.classList.remove("warning", "error");
    if (length > 4500) charCount.classList.add("warning");
    if (length >= MAX_INPUT_CHARS) charCount.classList.add("error");
}

function validateInput({ clearError = true } = {}) {
    const trimmed = requestInput.value.trim();
    const length = requestInput.value.length;
    if (trimmed.length === 0) {
        if (clearError) setInputError("");
        analyseBtn.disabled = true;
        return false;
    }
    if (length > MAX_INPUT_CHARS) {
        setInputError(`Request text exceeds ${MAX_INPUT_CHARS} character limit`);
        analyseBtn.disabled = true;
        return false;
    }
    if (clearError) setInputError("");
    analyseBtn.disabled = isAnalysing;
    return true;
}

function setInputError(message) {
    if (message) {
        inputError.textContent = message;
        inputError.classList.remove("hidden");
    } else {
        inputError.textContent = "";
        inputError.classList.add("hidden");
    }
}

function validateAnalyseResponseShape(data) {
    if (!data || typeof data !== "object") return false;
    if (typeof data.masked_text !== "string") return false;
    if (!Array.isArray(data.points)) return false;
    if (!data.brief || typeof data.brief !== "object" || !Array.isArray(data.brief.fields)) return false;
    return true;
}

function classifyNetworkOrHTTPError(error, response) {
    if (error && error.name === "AbortError") {
        return "Request timed out — the server took too long to respond. Please try again.";
    }
    if (navigator.onLine === false) {
        return "You are offline — please reconnect and try again.";
    }
    if (response) {
        if (response.status === 422) {
            return error?.message || "Invalid request — please enter 1 to 5000 characters.";
        }
        if (response.status === 429) {
            return "Rate limit reached — please wait a minute before trying again.";
        }
        return error?.message || `Server error (HTTP ${response.status}). Please try again.`;
    }
    if (error instanceof SyntaxError) {
        return "Received a malformed response from the server. Please try again.";
    }
    if (error && (error.name === "TypeError" || /failed to fetch|network/i.test(error.message || ""))) {
        return "Unable to reach the server. Please check your connection or try again shortly.";
    }
    return error?.message || "Analysis failed. Please try again.";
}

async function executeAnalyseFetch(text, useAI, domain) {
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response = null;
    try {
        response = await callAnalyseAPI(text, useAI, domain, controller.signal);
        let data = null;
        try {
            data = await response.json();
        } catch {
            if (!response.ok) {
                throw Object.assign(new Error(`HTTP ${response.status}`), { response });
            }
            throw new SyntaxError("Malformed JSON response");
        }

        if (!response.ok) {
            const detail = data && typeof data.detail === "string" ? data.detail : `HTTP ${response.status}`;
            throw Object.assign(new Error(detail), { response });
        }

        if (!validateAnalyseResponseShape(data)) {
            throw new SyntaxError("Missing required fields in response");
        }

        return data;
    } catch (err) {
        if (!err.response && response) err.response = response;
        throw err;
    } finally {
        clearTimeout(timerId);
    }
}

async function handleAnalyse() {
    if (isAnalysing) return;
    if (!validateInput()) return;

    const text = requestInput.value.trim();
    const selectedDomain = domainSelect?.value || null;
    appState.domain = selectedDomain;
    setLoading(true);
    setInputError("");

    try {
        let data;
        let aiFallbackWarning = null;

        try {
            data = await executeAnalyseFetch(text, aiOptIn, selectedDomain);
        } catch (primaryError) {
            const status = primaryError?.response?.status;
            // If AI was requested and failed/timed out (not 422/429), fall back to rules-only
            if (aiOptIn && status !== 422 && status !== 429) {
                try {
                    data = await executeAnalyseFetch(text, false, selectedDomain);
                    aiFallbackWarning = "AI unavailable: rules only";
                } catch {
                    throw primaryError;
                }
            } else {
                throw primaryError;
            }
        }

        const meta = normalizeMeta(data.meta, aiOptIn, aiFallbackWarning);
        data.meta = meta;

        currentResponse = data;
        selectedDecisionId = null;
        editingPointId = null;
        activeVagueTermKey = null;
        dismissedQuestions = new Set();
        questionUndoStack = [];
        selectedQuestionOptions = {};
        hiddenScopeDecisions = {};
        appState.editedBriefFields = {};
        appState.editedBriefLabels = {};
        appState.editedPoints = {};
        appState.changeLog = [];
        appState.dismissedQuestions = dismissedQuestions;
        appState.generatedDate = formatDisplayDate(new Date());

        if (vagueExplainerEl) {
            vagueExplainerEl.textContent = "";
            vagueExplainerEl.classList.add("hidden");
        }

        // Cap initial ranked questions at 7
        if (Array.isArray(data.questions)) {
            data.questions = rankAndCapQuestions(data.questions, INITIAL_QUESTIONS_CAP);
        }

        setPointFilter("all");
        updateAppStateFromResponse(data);
        await saveAnalysisToDB(data);
        renderResults(data);
        showResults();
        updateStatusLine(meta);
    } catch (error) {
        console.error("Analyse error:", error);
        const friendly = classifyNetworkOrHTTPError(error, error?.response);
        setInputError(friendly);
        updateStatusLine({ engine: "rules", warnings: [friendly] });
    } finally {
        setLoading(false);
    }
}

function normalizeMeta(rawMeta, requestedAI, fallbackWarning) {
    const meta = {
        engine: rawMeta?.engine || "rules",
        warnings: Array.isArray(rawMeta?.warnings) ? [...rawMeta.warnings] : [],
        ai_latency_ms: rawMeta?.ai_latency_ms ?? null,
        ai_model: rawMeta?.ai_model ?? null,
    };

    const aiFailedModel =
        requestedAI &&
        meta.ai_model &&
        /ai error|rules-only/i.test(String(meta.ai_model));

    if (fallbackWarning || aiFailedModel) {
        meta.engine = "rules";
        if (!meta.warnings.some((w) => /ai unavailable/i.test(w))) {
            meta.warnings.push("AI unavailable: rules only");
        }
    }
    return meta;
}

function rankAndCapQuestions(questions, cap = INITIAL_QUESTIONS_CAP) {
    const priorityRank = { Blocking: 0, Important: 1, "Nice to have": 2 };
    const sorted = [...questions].sort(
        (a, b) => (priorityRank[a.priority] ?? 99) - (priorityRank[b.priority] ?? 99)
    );
    return sorted.slice(0, cap);
}

/**
 * Local 6-type PII masker matching backend masker rules:
 * UPI, email, phone (+91 & international), URL, @handle, 10+ digit numeric ID.
 * Returns { masked_text, redactions } with offsets referring to masked_text.
 */
function maskLocalPII(text) {
    if (!text) return { masked_text: text || "", redactions: [] };

    const patterns = [
        { kind: "upi", regex: /\b[a-zA-Z0-9.\-_]{1,64}@[a-zA-Z][a-zA-Z0-9]{2,20}(?!(?:[a-zA-Z0-9\-]|\.[a-zA-Z0-9]))/g },
        { kind: "email", regex: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g },
        { kind: "phone", regex: /(?:\+?91[\s-]?)?(?<!\d)(?:[6-9]\d{4}[\s-]?\d{5}|[6-9]\d{9})(?!\d)|(?:\+\d{1,3}[\s-]?(?:\(\d{1,4}\)[\s-]?)?(?:\d{1,4}[\s-]?){1,4}\d{1,4})/g },
        { kind: "url", regex: /\b(?:https?:\/\/|www\.)[^\s<>"{}|\\^`[\]]+/g },
        { kind: "handle", regex: /(?<!\w)@[a-zA-Z0-9_]{1,30}\b/g },
        { kind: "number", regex: /\b\d{10,}\b/g },
    ];

    const matches = [];
    for (const { kind, regex } of patterns) {
        regex.lastIndex = 0;
        let m;
        while ((m = regex.exec(text)) !== null) {
            const start = m.index;
            const end = start + m[0].length;
            if (end <= start) {
                regex.lastIndex += 1;
                continue;
            }
            const overlaps = matches.some((ex) => !(end <= ex.start || start >= ex.end));
            if (!overlaps) {
                matches.push({ start, end, kind, matched: m[0] });
            }
        }
    }

    matches.sort((a, b) => a.start - b.start);

    const parts = [];
    const redactions = [];
    const counters = {};
    let lastEnd = 0;
    let maskedOffset = 0;

    for (const m of matches) {
        const before = text.slice(lastEnd, m.start);
        parts.push(before);
        maskedOffset += before.length;

        counters[m.kind] = (counters[m.kind] || 0) + 1;
        const placeholder = `[${m.kind.toUpperCase()}_${counters[m.kind]}]`;
        parts.push(placeholder);

        const rStart = maskedOffset;
        const rEnd = maskedOffset + placeholder.length;
        redactions.push({
            kind: m.kind,
            placeholder,
            start: rStart,
            end: rEnd,
        });

        maskedOffset = rEnd;
        lastEnd = m.end;
    }

    parts.push(text.slice(lastEnd));
    return { masked_text: parts.join(""), redactions };
}

function buildLocalPreview(text) {
    const { masked_text, redactions } = maskLocalPII(text);
    const activeQs = (appState.questions || currentResponse?.questions || []).filter(
        (q) => !dismissedQuestions.has(q.decision_id)
    );
    return {
        masked_text,
        redactions,
        questions: activeQs,
    };
}

function buildMockAnalysis(rawText, domainOverride, useAI) {
    const { masked_text, redactions } = maskLocalPII(rawText);
    const lower = masked_text.toLowerCase();
    const nowIso = new Date().toISOString();

    const hasEcom = /\b(?:store|shop|ecommerce|e-commerce|cart|checkout|shipping|products)\b/i.test(lower);
    const hasWeb = hasEcom || /\b(?:website|site|web\s*app|webpage|landing\s*page|portfolio|blog|portal)\b/i.test(lower);
    const detected_domains = [];
    if (domainOverride) {
        detected_domains.push(domainOverride);
    } else if (hasEcom) {
        detected_domains.push("ecommerce");
    } else if (hasWeb) {
        detected_domains.push("web");
    }

    const hasHedge = /\b(?:maybe|around|approximately|roughly|perhaps|might|could|should|ideally|shayad|probably)\b/i.test(lower);

    function findSpan(regex) {
        const m = regex.exec(masked_text);
        if (!m) return null;
        return {
            text: m[0],
            start: m.index,
            end: m.index + m[0].length,
            origin: "request",
        };
    }

    const points = [];
    const missing = (id, note = "not mentioned in the request") => ({
        decision_id: id,
        exact_text_span: null,
        extracted_value: null,
        negation_status: false,
        modality: "none",
        verification_status: "Missing",
        confidence: 1.0,
        source: "rules",
        timestamp: nowIso,
        previous_values: [],
        note,
    });

    // core.deliverable
    const delivSpan = findSpan(/\b(?:online\s+store|e-commerce\s+site|portfolio\s+website|web\s*app|landing\s+page|website|site|store)\b/i);
    if (delivSpan) {
        const localWindow = masked_text.slice(Math.max(0, delivSpan.start - 20), Math.min(masked_text.length, delivSpan.end + 15)).toLowerCase();
        const isHedgedDeliv = /\b(?:maybe|perhaps|might|shayad)\b/.test(localWindow);
        points.push({
            decision_id: "core.deliverable",
            exact_text_span: delivSpan,
            extracted_value: delivSpan.text,
            negation_status: false,
            modality: isHedgedDeliv ? "ambiguous" : "required",
            verification_status: isHedgedDeliv ? "Unclear" : "Confirmed",
            confidence: isHedgedDeliv ? 0.65 : 1.0,
            source: "rules",
            timestamp: nowIso,
            previous_values: [],
            note: isHedgedDeliv ? "Hedged deliverable — needs confirmation" : "Explicit deliverable mentioned",
        });
    } else {
        points.push(missing("core.deliverable"));
    }

    // core.deadline
    const vagueDeadlineSpan = findSpan(/\b(?:quickly|fast|asap|urgent|soon|next\s+week(?:\s+tak)?)\b/i);
    const concreteDeadlineSpan = findSpan(/\b(?:in\s+)?\d+\s*(?:days?|weeks?|months?)\b/i);
    if (concreteDeadlineSpan && !hasHedge) {
        points.push({
            decision_id: "core.deadline",
            exact_text_span: concreteDeadlineSpan,
            extracted_value: concreteDeadlineSpan.text,
            negation_status: false,
            modality: "required",
            verification_status: "Confirmed",
            confidence: 0.95,
            source: "rules",
            timestamp: nowIso,
            previous_values: [],
            note: "Target timeline stated",
        });
    } else if (vagueDeadlineSpan || concreteDeadlineSpan) {
        const sp = vagueDeadlineSpan || concreteDeadlineSpan;
        points.push({
            decision_id: "core.deadline",
            exact_text_span: sp,
            extracted_value: sp.text,
            negation_status: false,
            modality: "ambiguous",
            verification_status: "Unclear",
            confidence: 0.7,
            source: "rules",
            timestamp: nowIso,
            previous_values: [],
            note: `Vague or hedged timeline '${sp.text}' — needs specific date`,
        });
    } else {
        points.push(missing("core.deadline"));
    }

    // core.budget
    const budgetSpan = findSpan(/(?:\$\s*[\d,]+(?:k)?|\b[\d,]+\s*(?:INR|USD|EUR|Rs\.?)\b)/i);
    if (budgetSpan) {
        const budgetWindow = masked_text.slice(Math.max(0, budgetSpan.start - 25), Math.min(masked_text.length, budgetSpan.end + 10)).toLowerCase();
        const isHedgedBudget = /\b(?:around|roughly|approximately|maybe|about|shayad)\b/.test(budgetWindow);
        points.push({
            decision_id: "core.budget",
            exact_text_span: budgetSpan,
            extracted_value: budgetSpan.text,
            negation_status: false,
            modality: isHedgedBudget ? "ambiguous" : "required",
            verification_status: isHedgedBudget ? "Unclear" : "Confirmed",
            confidence: isHedgedBudget ? 0.75 : 0.95,
            source: "rules",
            timestamp: nowIso,
            previous_values: [],
            note: isHedgedBudget ? "Approximate budget — confirm exact range" : "Budget stated",
        });
    } else {
        const vagueBudget = findSpan(/\b(?:affordable|cheap|reasonable)\b/i);
        if (vagueBudget) {
            points.push({
                decision_id: "core.budget",
                exact_text_span: vagueBudget,
                extracted_value: vagueBudget.text,
                negation_status: false,
                modality: "ambiguous",
                verification_status: "Unclear",
                confidence: 0.6,
                source: "rules",
                timestamp: nowIso,
                previous_values: [],
                note: `Vague budget term '${vagueBudget.text}' — needs number range`,
            });
        } else {
            points.push(missing("core.budget"));
        }
    }

    // Universal missing decisions
    points.push(missing("core.revisions"));
    points.push(missing("core.content_owner"));
    points.push(missing("core.definition_of_done"));
    points.push(missing("core.scope_boundary"));

    // Web / E-commerce domain decisions (only if web/ecommerce detected)
    if (detected_domains.length > 0) {
        const pageSpan = findSpan(/\b(?:one-page|\d+\s*[- ]?\s*pages?|\d+\s+products?)\b/i);
        if (pageSpan) {
            const pageWin = masked_text.slice(Math.max(0, pageSpan.start - 20), pageSpan.end).toLowerCase();
            const isHedgedPage = /\b(?:around|roughly|maybe|approximately)\b/.test(pageWin);
            points.push({
                decision_id: "web.page_count",
                exact_text_span: pageSpan,
                extracted_value: pageSpan.text,
                negation_status: false,
                modality: isHedgedPage ? "ambiguous" : "required",
                verification_status: isHedgedPage ? "Unclear" : "Confirmed",
                confidence: isHedgedPage ? 0.7 : 0.95,
                source: "rules",
                timestamp: nowIso,
                previous_values: [],
                note: isHedgedPage ? "Approximate page count — needs confirmation" : "Page/item count stated",
            });
        } else {
            points.push(missing("web.page_count"));
        }

        const negSpan = findSpan(/\bno\s+(?:login|payments?|admin\s+dashboard|auth)\b/i);
        const featSpan = findSpan(/\b(?:contact\s+form|shopping\s+cart|stripe\s+checkout|shipping\s+calculator|user\s+login|payment\s+integration|mobile\s+friendly)\b/i);
        if (negSpan) {
            points.push({
                decision_id: "web.features",
                exact_text_span: negSpan,
                extracted_value: negSpan.text,
                negation_status: true,
                modality: "optional",
                verification_status: "Unclear",
                confidence: 0.8,
                source: "rules",
                timestamp: nowIso,
                previous_values: [],
                note: `Negated feature '${negSpan.text}' — confirm explicit exclusion`,
            });
        } else if (featSpan) {
            points.push({
                decision_id: "web.features",
                exact_text_span: featSpan,
                extracted_value: featSpan.text,
                negation_status: false,
                modality: "required",
                verification_status: hasHedge ? "Unclear" : "Confirmed",
                confidence: 0.9,
                source: "rules",
                timestamp: nowIso,
                previous_values: [],
                note: hasHedge ? "Feature mentioned with hedge — confirm scope" : "Explicit feature mentioned",
            });
        } else {
            points.push(missing("web.features"));
        }

        const styleSpan = findSpan(/\b(?:modern|clean|simple|minimal)\b/i);
        if (styleSpan) {
            points.push({
                decision_id: "web.design_style",
                exact_text_span: styleSpan,
                extracted_value: styleSpan.text,
                negation_status: false,
                modality: "ambiguous",
                verification_status: "Unclear",
                confidence: 0.75,
                source: "rules",
                timestamp: nowIso,
                previous_values: [],
                note: `Vague style '${styleSpan.text}' — needs references`,
            });
        } else {
            points.push(missing("web.design_style"));
        }
    }

    const hidden_scope = [];
    if (delivSpan && /\b(?:website|store|site|app)\b/i.test(delivSpan.text)) {
        hidden_scope.push({
            trigger_span: delivSpan,
            implications: hasEcom
                ? ["product catalog management", "payment gateway fees & refunds", "order notifications", "responsive checkout"]
                : ["responsive design", "cross-browser testing", "basic SEO", "analytics setup"],
            status: "Needs confirmation",
            question: hasEcom
                ? "Should the store include tax/shipping rules, order emails, and refund workflows?"
                : "Should the website include responsive design, cross-browser testing, basic SEO, and analytics setup?",
        });
    }

    const labelMap = {
        "core.deliverable": "Deliverable",
        "core.deadline": "Deadline",
        "core.budget": "Budget",
        "core.revisions": "Revisions",
        "core.content_owner": "Content Owner",
        "core.definition_of_done": "Definition of Done",
        "core.scope_boundary": "Scope Boundary",
        "web.page_count": "Page Count",
        "web.features": "Features",
        "web.design_style": "Design Style",
    };

    const priorityMap = {
        "core.deliverable": "Blocking",
        "core.deadline": "Blocking",
        "core.content_owner": "Blocking",
        "web.page_count": "Blocking",
        "web.features": "Blocking",
        "core.budget": "Important",
        "core.definition_of_done": "Important",
        "core.revisions": "Important",
        "web.design_style": "Important",
        "core.scope_boundary": "Nice to have",
    };

    const questionTextMap = {
        "core.deliverable": "What exact deliverable should be built?",
        "core.deadline": "What is the target launch date or deadline?",
        "core.budget": "What is the budget range for this project?",
        "core.revisions": "How many rounds of revisions are included?",
        "core.content_owner": "Who will provide text, images, and brand assets?",
        "core.definition_of_done": "What does 'done' look like (acceptance criteria)?",
        "core.scope_boundary": "What is explicitly NOT included in this project?",
        "web.page_count": "How many pages or screens are needed?",
        "web.features": "Which specific features must be included vs excluded?",
        "web.design_style": "What design references or examples match the look you want?",
    };

    const optionsMap = {
        "core.deadline": ["Specific date", "1 week", "2 weeks", "1 month"],
        "core.budget": ["Under $500", "$500-$2,000", "$2,000-$5,000", "$5,000+"],
        "core.content_owner": ["Client provides all", "Freelancer creates", "Mix of both"],
        "web.page_count": ["1 page", "2-5 pages", "6-10 pages", "10+ pages"],
        "web.features": ["Contact form", "Auth/Login", "Payments", "CMS/Blog"],
        "web.design_style": ["Minimal", "Corporate", "Bold/Colorful", "Share links"],
        "core.revisions": ["1 round", "2 rounds", "3 rounds"],
    };

    const questions = points
        .filter((p) => p.verification_status !== "Confirmed")
        .map((p) => ({
            decision_id: p.decision_id,
            text: questionTextMap[p.decision_id] || `Could you clarify ${labelMap[p.decision_id] || p.decision_id}?`,
            priority: priorityMap[p.decision_id] || "Important",
            reason: p.verification_status === "Unclear"
                ? `Asked because '${p.extracted_value}' is unclear and needs confirmation.`
                : `Asked because '${labelMap[p.decision_id] || p.decision_id}' was not mentioned in the request.`,
            options: optionsMap[p.decision_id] || [],
            source: "rules",
        }));

    if (useAI) {
        questions.push({
            decision_id: "core.timeline_phases",
            text: "Should the project be delivered in phased milestones?",
            priority: "Nice to have",
            reason: "AI-suggested: Phased delivery reduces risk and clarifies expectations.",
            options: ["Weekly milestones", "Single delivery", "Not sure"],
            source: "ai",
        });
    }

    const fields = points.map((p) => ({
        decision_id: p.decision_id,
        label: labelMap[p.decision_id] || p.decision_id,
        value: p.verification_status === "Confirmed" && p.extracted_value ? p.extracted_value : "To be confirmed",
        status: p.verification_status,
    }));

    const checklist = fields
        .filter((f) => f.status === "Confirmed")
        .map((f) => `${f.label}: ${f.value}`);

    return {
        masked_text,
        redactions,
        detected_domains,
        points,
        hidden_scope,
        questions: rankAndCapQuestions(questions, INITIAL_QUESTIONS_CAP),
        brief: { fields, checklist },
        meta: {
            engine: useAI ? "rules+ai" : "rules",
            warnings: [],
            ai_model: useAI ? "mock-ai" : null,
        },
    };
}

async function callAnalyseAPI(text, useAI, domain, signal) {
    if (MOCK_MODE) {
        if (text === GOLDEN_SAMPLE) {
            const response = await fetch("/fixtures/analyse_example.json", { signal });
            const fixture = await response.json();
            if (useAI) {
                try {
                    const aiRes = await fetch("/mock/ai_preview_example.json", { signal });
                    const aiData = await aiRes.json();
                    const aiQuestions = (aiData.questions || []).filter((q) => q.source === "ai");
                    fixture.questions = rankAndCapQuestions([...(fixture.questions || []), ...aiQuestions], INITIAL_QUESTIONS_CAP);
                    fixture.meta = { engine: "rules+ai", warnings: [], ai_model: "mock-ai" };
                } catch {
                    fixture.meta = { engine: "rules+ai", warnings: [], ai_model: "mock-ai" };
                }
            }
            return new Response(JSON.stringify(fixture), {
                status: 200,
                headers: { "Content-Type": "application/json" },
            });
        }
        const mockData = buildMockAnalysis(text, domain, useAI);
        return new Response(JSON.stringify(mockData), {
            status: 200,
            headers: { "Content-Type": "application/json" },
        });
    }

    return fetch(`${API_BASE}/analyse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
            text,
            session_id: currentSessionId,
            domain: domain || null,
            ai_opt_in: useAI,
        }),
    });
}

async function callMergeAPI(payload) {
    if (MOCK_MODE) {
        const maskedReply = maskLocalPII(payload.reply_text).masked_text;
        const replyLower = maskedReply.toLowerCase();
        const isHedged = /\b(?:maybe|around|approximately|roughly|perhaps|might|could|shayad|quickly|soon|asap|affordable)\b/i.test(replyLower);

        const budgetMatch = maskedReply.match(/(?:\$\s*[\d,]+(?:\s*[-–]\s*\$?[\d,]+)?(?:k)?|\b[\d,]+(?:k)?\s*(?:inr|usd|eur|dollars?|rs\.?)\b)/i);
        const deadlineMatch = maskedReply.match(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:days?|weeks?|months?|years?)\b|\bnext\s+(?:week|month)\b/i);
        const pageMatch = maskedReply.match(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*[- ]?\s*pages?\b/i);
        const featureMatch = maskedReply.match(/\b(?:contact\s+form|user\s+login|login|auth|payments?|stripe|checkout|cart|blog|cms|search|booking|chat|analytics|seo)\b/i);
        const revisionMatch = maskedReply.match(/\b(?:\d+|one|two|three|unlimited)\s+revisions?\b/i);

        const updates = new Map();
        if (budgetMatch) {
            updates.set("core.budget", isHedged ? maskedReply.slice(0, 60) : budgetMatch[0]);
        }
        if (deadlineMatch) {
            updates.set("core.deadline", isHedged ? maskedReply.slice(0, 60) : deadlineMatch[0]);
        }
        if (pageMatch) {
            updates.set("web.page_count", isHedged ? maskedReply.slice(0, 60) : pageMatch[0]);
        }
        if (featureMatch) {
            updates.set("web.features", isHedged ? maskedReply.slice(0, 60) : featureMatch[0]);
        }
        if (revisionMatch) {
            updates.set("core.revisions", isHedged ? maskedReply.slice(0, 60) : revisionMatch[0]);
        }

        const updatedPoints = (appState.points || []).map((p) => {
            if (!updates.has(p.decision_id)) return p;
            const value = updates.get(p.decision_id);
            const nextStatus = isHedged ? "Unclear" : "Confirmed";
            return {
                ...p,
                verification_status: nextStatus,
                extracted_value: value,
                modality: isHedged ? "ambiguous" : "required",
                source: "reply",
                note: isHedged ? "Hedged reply — needs confirmation" : "Updated from client reply",
            };
        });

        const answeredCount = updatedPoints.filter((p) => p.source === "reply" && p.verification_status === "Confirmed").length;
        const confirmedIds = new Set(updatedPoints.filter((p) => p.verification_status === "Confirmed").map((p) => p.decision_id));
        const updatedQuestions = (appState.questions || []).filter((q) => !confirmedIds.has(q.decision_id));

        const updatedFields = (appState.brief?.fields || []).map((f) => {
            const match = updatedPoints.find((p) => p.decision_id === f.decision_id);
            if (match && match.source === "reply") {
                return {
                    ...f,
                    value: match.verification_status === "Confirmed" ? (match.extracted_value || f.value) : (match.extracted_value || "To be confirmed"),
                    status: match.verification_status,
                };
            }
            return f;
        });

        const updatedChecklist = updatedFields
            .filter((f) => f.status === "Confirmed")
            .map((f) => `${f.label}: ${f.value}`);

        return {
            merged_points: updatedPoints,
            updated_questions: updatedQuestions,
            brief: { fields: updatedFields, checklist: updatedChecklist },
            answered_count: answeredCount,
            total_questions: (appState.questions || []).length,
        };
    }

    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response = null;
    try {
        response = await fetch(`${API_BASE}/merge`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify(payload),
        });

        let data = null;
        try {
            data = await response.json();
        } catch {
            if (!response.ok) {
                throw Object.assign(new Error(`HTTP ${response.status}`), { response });
            }
            throw new SyntaxError("Malformed JSON response");
        }

        if (!response.ok) {
            const detail = data && typeof data.detail === "string" ? data.detail : `HTTP ${response.status}`;
            throw Object.assign(new Error(detail), { response });
        }
        return data;
    } catch (err) {
        if (!err.response && response) err.response = response;
        throw new Error(classifyNetworkOrHTTPError(err, err.response));
    } finally {
        clearTimeout(timerId);
    }
}

function updateAppStateFromResponse(data) {
    if (!data) return;
    appState.domain = (domainSelect && domainSelect.value) || data.detected_domains?.[0] || null;
    appState.points = data.points || [];
    appState.questions = data.questions || [];
    appState.hiddenScope = data.hidden_scope || [];
    appState.brief = data.brief || null;
    appState.dismissedQuestions = dismissedQuestions;
    appState.currentResponse = data;
}

function setLoading(loading) {
    isAnalysing = loading;
    if (loading) {
        analyseBtn.classList.add("loading");
        analyseBtn.disabled = true;
        analyseBtn.textContent = "Analysing…";
    } else {
        analyseBtn.classList.remove("loading");
        analyseBtn.textContent = "Analyse request";
        validateInput({ clearError: false });
    }
}

function showResults() {
    inputSection?.classList.add("compact");
    editRequestBtn?.classList.remove("hidden");
    analyseBtn?.classList.add("hidden");
    resultsSection.classList.remove("hidden");
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function expandRequestInput() {
    inputSection?.classList.remove("compact");
    editRequestBtn?.classList.add("hidden");
    analyseBtn?.classList.remove("hidden");
    validateInput();
    requestInput.focus();
}

function resetUIAndTransientState() {
    currentResponse = null;
    selectedDecisionId = null;
    editingPointId = null;
    activeVagueTermKey = null;
    dismissedQuestions = new Set();
    questionUndoStack = [];
    selectedQuestionOptions = {};
    hiddenScopeDecisions = {};
    appState.domain = null;
    if (domainSelect) domainSelect.value = "";
    appState.points = [];
    appState.questions = [];
    appState.hiddenScope = [];
    appState.brief = null;
    appState.editedBriefFields = {};
    appState.editedBriefLabels = {};
    appState.editedPoints = {};
    appState.changeLog = [];
    appState.generatedDate = null;
    appState.dismissedQuestions = dismissedQuestions;
    appState.currentResponse = null;

    aiOptIn = false;
    syncAIToggleUI();

    inputSection?.classList.remove("compact");
    editRequestBtn?.classList.add("hidden");
    analyseBtn?.classList.remove("hidden");
    resultsSection.classList.add("hidden");

    const mergeSection = document.getElementById("merge-section");
    if (mergeSection) mergeSection.hidden = true;

    const clientReply = document.getElementById("client-reply");
    if (clientReply) clientReply.value = "";

    for (const id of ["merge-error", "merge-success", "merge-follow-up"]) {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = "";
            el.classList.add("hidden");
        }
    }

    if (vagueExplainerEl) {
        vagueExplainerEl.textContent = "";
        vagueExplainerEl.classList.add("hidden");
    }

    if (undoNaBtn) {
        undoNaBtn.classList.add("hidden");
    }

    if (briefGeneratedDateEl) {
        briefGeneratedDateEl.textContent = "";
    }

    if (hiddenScopeTabBtn) {
        hiddenScopeTabBtn.textContent = "Needs confirmation";
    }
    if (questionsTabBtn) {
        questionsTabBtn.textContent = "Questions";
    }

    setPointFilter("all");
    switchTab("points");
}

function handleNewAnalysis() {
    currentSessionId = generateSessionId();
    resetUIAndTransientState();
    validateInput();
    requestInput.focus();
}

function handleTrySample() {
    requestInput.value = GOLDEN_SAMPLE;
    handleInputChange();
    requestInput.focus();
    announce("Sample request loaded");
}

async function handleClearData() {
    await clearAnalysisFromDB();
    requestInput.value = "";
    currentSessionId = generateSessionId();
    resetUIAndTransientState();
    updateCharCount();
    validateInput();
    statusLine.textContent = "";
    statusLine.classList.add("hidden");
    announce("Data cleared");
    Toast.show("Saved data cleared");
}

function handleAIToggle() {
    aiOptIn = aiToggle.checked;
    syncAIToggleUI();
    if (aiOptIn) {
        openAIPreviewModal();
    } else {
        announce("AI enhanced analysis disabled");
    }
}

function openAIPreviewModal() {
    const rawInput = requestInput.value.trim();
    const fallbackText = currentResponse?.masked_text || "";
    const text = rawInput || fallbackText;
    if (!text) {
        aiOptIn = false;
        syncAIToggleUI();
        Toast.show("Paste a request first to preview AI data");
        return;
    }

    let previewData;
    if (!rawInput && currentResponse) {
        previewData = {
            masked_text: currentResponse.masked_text,
            redactions: currentResponse.redactions || [],
            questions: (appState.questions || currentResponse.questions || []).filter(
                (q) => !dismissedQuestions.has(q.decision_id)
            ),
        };
    } else {
        const local = buildLocalPreview(rawInput);
        if (currentResponse && local.masked_text === currentResponse.masked_text) {
            previewData = {
                masked_text: currentResponse.masked_text,
                redactions: currentResponse.redactions || local.redactions,
                questions: (appState.questions || currentResponse.questions || []).filter(
                    (q) => !dismissedQuestions.has(q.decision_id)
                ),
            };
        } else {
            previewData = local;
        }
    }

    renderAIPreview(previewData, text);
    if (typeof aiPreviewModal.showModal === "function") {
        if (!aiPreviewModal.open) aiPreviewModal.showModal();
    } else {
        aiPreviewModal.setAttribute("open", "");
    }
    (aiPreviewSend || aiPreviewCancel || aiPreviewClose)?.focus();
}

function handleModalTabTrap(e) {
    if (e.key !== "Tab" || !aiPreviewModal.open) return;
    const focusables = Array.from(
        aiPreviewModal.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
    ).filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
    }
}

function closeAIPreviewModal() {
    if (aiPreviewModal.open && typeof aiPreviewModal.close === "function") {
        aiPreviewModal.close();
    } else {
        aiPreviewModal.removeAttribute("open");
    }
    aiOptIn = false;
    syncAIToggleUI();
    aiToggle?.focus();
}

async function sendToAIProvider() {
    if (aiPreviewModal.open && typeof aiPreviewModal.close === "function") {
        aiPreviewModal.close();
    } else {
        aiPreviewModal.removeAttribute("open");
    }
    aiOptIn = true;
    syncAIToggleUI();
    if (requestInput.value.trim()) {
        await handleAnalyse();
    } else {
        Toast.show("Paste or edit request text to re-analyse with AI");
        aiToggle?.focus();
    }
}

function renderAIPreview(data, fallbackText) {
    aiPreviewMaskedText.textContent = data.masked_text || currentResponse?.masked_text || fallbackText;

    aiPreviewRedactions.textContent = "";
    const redactions = data.redactions || [];
    if (redactions.length > 0) {
        for (const r of redactions) {
            const li = document.createElement("li");
            li.textContent = `${r.kind}: ${r.placeholder} (chars ${r.start}-${r.end})`;
            aiPreviewRedactions.appendChild(li);
        }
    } else {
        const li = document.createElement("li");
        li.textContent = "No PII detected";
        aiPreviewRedactions.appendChild(li);
    }

    aiPreviewQuestions.textContent = "";
    const qs = data.questions || [];
    if (qs.length > 0) {
        for (const q of qs) {
            const li = document.createElement("li");
            const div = document.createElement("div");
            div.className = "question-text";
            div.textContent = q.text;
            if (q.source === "ai") {
                const badge = document.createElement("span");
                badge.className = "ai-suggested-badge";
                badge.textContent = "AI-suggested";
                div.appendChild(badge);
            }
            li.appendChild(div);
            aiPreviewQuestions.appendChild(li);
        }
    } else {
        const li = document.createElement("li");
        li.textContent = "No pending questions — AI will review extracted decisions.";
        aiPreviewQuestions.appendChild(li);
    }
}

function updateStatusLine(meta) {
    statusLine.textContent = "";
    statusLine.classList.remove("hidden");

    const aiFailedModel = meta?.ai_model && /ai error|rules-only/i.test(String(meta.ai_model));
    const effectiveEngine = meta?.engine === "rules+ai" && !aiFailedModel ? "rules+ai" : "rules";

    const engineBadge = document.createElement("span");
    engineBadge.className = effectiveEngine === "rules+ai" ? "status-badge ai" : "status-badge engine";
    engineBadge.textContent = effectiveEngine === "rules+ai"
        ? `Analysed with: rules + AI${meta.ai_model ? ` (${meta.ai_model})` : ""}`
        : "Analysed with: rules only";
    statusLine.appendChild(engineBadge);

    const warnings = Array.isArray(meta?.warnings) ? [...meta.warnings] : [];
    if (aiFailedModel && !warnings.some((w) => /ai unavailable/i.test(w))) {
        warnings.push("AI unavailable: rules only");
    }

    for (const warning of warnings) {
        const warnBadge = document.createElement("span");
        warnBadge.className = "status-badge warning";
        warnBadge.textContent = warning;
        statusLine.appendChild(warnBadge);
    }
}

function handleTabClick(event) {
    const btn = event.target.closest(".tab-btn");
    if (!btn) return;
    const tabName = btn.dataset.tab;
    if (!tabName || tabName === activeTab) return;
    switchTab(tabName);
}

function handleTabKeydown(event) {
    const tabs = Array.from(tabNav.querySelectorAll(".tab-btn"));
    if (tabs.length === 0) return;
    const currentIndex = tabs.indexOf(document.activeElement);
    if (currentIndex === -1) return;

    let nextIndex = -1;
    if (event.key === "ArrowRight") {
        nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
        nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
        nextIndex = 0;
    } else if (event.key === "End") {
        nextIndex = tabs.length - 1;
    }

    if (nextIndex !== -1) {
        event.preventDefault();
        const nextBtn = tabs[nextIndex];
        switchTab(nextBtn.dataset.tab);
        nextBtn.focus();
    }
}

function syncTabRovingFocus() {
    tabNav.querySelectorAll(".tab-btn").forEach((b) => {
        const isTarget = b.dataset.tab === activeTab;
        b.tabIndex = isTarget ? 0 : -1;
    });
}

function switchTab(tabName) {
    tabNav.querySelectorAll(".tab-btn").forEach((b) => {
        const isTarget = b.dataset.tab === tabName;
        b.classList.toggle("active", isTarget);
        b.setAttribute("aria-selected", isTarget ? "true" : "false");
        b.tabIndex = isTarget ? 0 : -1;
    });

    Object.keys(tabPanels).forEach((key) => {
        const panel = tabPanels[key];
        const isTarget = key === tabName;
        panel.hidden = !isTarget;
        panel.classList.toggle("active", isTarget);
    });

    activeTab = tabName;
    announce(`Switched to ${tabName} tab`);
}

function renderResults(data) {
    if (!data) return;
    renderDetectedDomains(data.detected_domains || []);
    renderRedactionsSummary(data.redactions || []);
    renderMaskedText(data);
    renderPoints(data.points || [], data.brief?.fields || []);
    renderHiddenScope(data.hidden_scope || []);
    renderQuestions(data.questions || []);
    renderBrief(data.brief || null);
    renderChangeLog(appState.changeLog);

    const mergeSection = document.getElementById("merge-section");
    if (mergeSection) mergeSection.hidden = false;

    updateAppStateFromResponse(data);
}

function renderDetectedDomains(domains) {
    if (!detectedDomainsEl) return;
    detectedDomainsEl.textContent = "";
    for (const dom of domains) {
        const chip = document.createElement("span");
        chip.className = "domain-chip";
        chip.textContent = `Domain: ${dom}`;
        detectedDomainsEl.appendChild(chip);
    }
}

function renderRedactionsSummary(redactions) {
    if (!redactionsSummaryEl) return;
    redactionsSummaryEl.textContent = "";
    if (!redactions || redactions.length === 0) {
        const pill = document.createElement("span");
        pill.className = "redaction-pill";
        pill.textContent = "0 items hidden (none detected)";
        redactionsSummaryEl.appendChild(pill);
        return;
    }

    const kinds = [...new Set(redactions.map((r) => r.kind))];
    const summaryPill = document.createElement("span");
    summaryPill.className = "redaction-pill";
    summaryPill.textContent = `${redactions.length} item${redactions.length === 1 ? "" : "s"} hidden (${kinds.join(", ")})`;
    redactionsSummaryEl.appendChild(summaryPill);

    for (const r of redactions) {
        const pill = document.createElement("span");
        pill.className = "redaction-pill";
        pill.textContent = `${r.kind}: ${r.placeholder}`;
        redactionsSummaryEl.appendChild(pill);
    }
}

function findVagueSpans(text) {
    if (!text) return [];
    const spans = [];
    const placeholderRanges = [];
    const phRegex = /\[(?:EMAIL|PHONE|URL|UPI|HANDLE|NUMBER)_\d+\]/g;
    let phMatch;
    while ((phMatch = phRegex.exec(text)) !== null) {
        placeholderRanges.push([phMatch.index, phMatch.index + phMatch[0].length]);
    }

    for (const entry of VAGUE_TERMS) {
        const escaped = entry.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const rx = new RegExp(`(?<!\\w)${escaped}(?!\\w)`, "gi");
        let m;
        while ((m = rx.exec(text)) !== null) {
            const start = m.index;
            const end = start + m[0].length;
            const inPlaceholder = placeholderRanges.some(([ps, pe]) => start < pe && end > ps);
            if (!inPlaceholder) {
                spans.push({
                    start,
                    end,
                    termKey: entry.term.toLowerCase(),
                    matchedText: m[0],
                });
            }
        }
    }

    spans.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
    const nonOverlappingVague = [];
    let cursor = 0;
    for (const s of spans) {
        if (s.start >= cursor) {
            nonOverlappingVague.push(s);
            cursor = s.end;
        }
    }
    return nonOverlappingVague;
}

function renderMaskedText(data) {
    const text = data?.masked_text || "";
    maskedTextEl.textContent = "";
    if (!text) return;

    // Client-side Trust Gate check: only highlight spans where exact text matches slice(start, end)
    const pointSpans = (data.points || [])
        .filter((p) => {
            const s = p.exact_text_span;
            if (!s) return false;
            if (!Number.isInteger(s.start) || !Number.isInteger(s.end)) return false;
            if (s.start < 0 || s.end > text.length || s.start >= s.end) return false;
            return text.slice(s.start, s.end) === s.text;
        })
        .map((p) => ({
            decisionId: p.decision_id,
            start: p.exact_text_span.start,
            end: p.exact_text_span.end,
        }))
        .sort((a, b) => a.start - b.start || a.end - b.end);

    const vagueSpans = findVagueSpans(text);

    // Non-destructive sweep-line segmentation so overlapping spans never duplicate or drop text
    const boundaries = new Set([0, text.length]);
    for (const s of pointSpans) {
        boundaries.add(s.start);
        boundaries.add(s.end);
    }
    for (const v of vagueSpans) {
        boundaries.add(v.start);
        boundaries.add(v.end);
    }
    const sortedBounds = Array.from(boundaries).sort((a, b) => a - b);

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < sortedBounds.length - 1; i++) {
        const segStart = sortedBounds[i];
        const segEnd = sortedBounds[i + 1];
        if (segEnd <= segStart) continue;

        const slice = text.slice(segStart, segEnd);
        const coveringPoint =
            pointSpans.find((s) => s.decisionId === selectedDecisionId && s.start <= segStart && s.end >= segEnd) ||
            pointSpans.find((s) => s.start <= segStart && s.end >= segEnd);
        const coveringVague = vagueSpans.find((v) => v.start <= segStart && v.end >= segEnd);

        let contentNode;
        if (coveringVague) {
            const vagueMark = document.createElement("mark");
            vagueMark.className = "vague-mark";
            vagueMark.dataset.vagueTerm = coveringVague.termKey;
            vagueMark.dataset.matchedText = coveringVague.matchedText;
            vagueMark.tabIndex = 0;
            vagueMark.setAttribute("role", "button");
            vagueMark.setAttribute("aria-label", `Explain vague term ${coveringVague.matchedText}`);
            vagueMark.textContent = slice;
            contentNode = vagueMark;
        } else {
            const spanHolder = document.createDocumentFragment();
            appendTextWithRedactions(spanHolder, slice);
            contentNode = spanHolder;
        }

        if (coveringPoint) {
            const pointMark = document.createElement("mark");
            pointMark.className = coveringPoint.decisionId === selectedDecisionId ? "highlight active" : "highlight";
            pointMark.dataset.decisionId = coveringPoint.decisionId;
            pointMark.tabIndex = 0;
            pointMark.appendChild(contentNode);
            fragment.appendChild(pointMark);
        } else {
            fragment.appendChild(contentNode);
        }
    }

    maskedTextEl.appendChild(fragment);
}

function appendTextWithRedactions(parent, segment) {
    const parts = segment.split(/(\[(?:EMAIL|PHONE|URL|UPI|HANDLE|NUMBER)_\d+\])/);
    for (const part of parts) {
        if (!part) continue;
        if (/^\[(?:EMAIL|PHONE|URL|UPI|HANDLE|NUMBER)_\d+\]$/.test(part)) {
            const span = document.createElement("span");
            span.className = "redaction";
            span.textContent = part;
            parent.appendChild(span);
        } else {
            parent.appendChild(document.createTextNode(part));
        }
    }
}

function handleMaskedTextClick(event) {
    const vagueMark = event.target.closest("mark.vague-mark");
    if (vagueMark) {
        const termKey = vagueMark.dataset.vagueTerm;
        const matchedText = vagueMark.dataset.matchedText || vagueMark.textContent;
        const parentHighlight = vagueMark.closest("mark.highlight");
        if (parentHighlight && parentHighlight.dataset.decisionId) {
            selectPointRow(parentHighlight.dataset.decisionId, { keepVagueExplainer: true });
        }
        showVagueExplainer(termKey, matchedText);
        return;
    }

    const mark = event.target.closest("mark.highlight");
    if (mark) {
        const decisionId = mark.dataset.decisionId;
        selectPointRow(decisionId);
    }
}

function showVagueExplainer(termKey, matchedText) {
    if (!vagueExplainerEl) return;
    const entry = VAGUE_TERM_MAP.get((termKey || "").toLowerCase());
    if (!entry) return;

    activeVagueTermKey = entry.term.toLowerCase();
    vagueExplainerEl.textContent = "";
    vagueExplainerEl.classList.remove("hidden");

    const title = document.createElement("div");
    title.className = "vague-explainer-title";
    const strong = document.createElement("strong");
    strong.textContent = "Why this is vague: ";
    title.appendChild(strong);
    title.appendChild(document.createTextNode(`"${matchedText}" — ${entry.explanation}`));
    vagueExplainerEl.appendChild(title);

    if (entry.options && entry.options.length > 0) {
        const optsWrap = document.createElement("div");
        optsWrap.className = "vague-explainer-options";
        for (const option of entry.options) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "vague-option-btn";
            btn.textContent = option;
            btn.addEventListener("click", () => addSharperQuestionFromVagueTerm(entry, matchedText, option, btn));
            optsWrap.appendChild(btn);
        }
        vagueExplainerEl.appendChild(optsWrap);
    }
}

function addSharperQuestionFromVagueTerm(entry, matchedText, option, clickedBtn) {
    const slug = entry.term.toLowerCase().replace(/\W+/g, "_");
    const sharperId = entry.decision_id ? `${entry.decision_id}.vague_${slug}` : `vague.${slug}`;
    const decisionLabel = entry.decision_id
        ? entry.decision_id.split(".").pop().replace(/_/g, " ")
        : matchedText;

    const sharperQuestion = {
        decision_id: sharperId,
        text: entry.decision_id
            ? `Can you confirm "${option}" for ${decisionLabel} (instead of "${matchedText}")?`
            : `Regarding "${matchedText}": can you confirm "${option}"?`,
        priority: entry.decision_id === "core.deadline" ? "Blocking" : "Important",
        reason: `Asked because "${matchedText}" is vague — narrowed down to "${option}".`,
        options: entry.options,
        source: "rules",
    };

    const existingIdx = (appState.questions || []).findIndex((q) => q.decision_id === sharperId);
    if (existingIdx >= 0) {
        appState.questions[existingIdx] = sharperQuestion;
    } else {
        appState.questions = [sharperQuestion, ...(appState.questions || [])];
    }

    dismissedQuestions.delete(sharperId);
    appState.dismissedQuestions = dismissedQuestions;
    selectedQuestionOptions[sharperId] = option;

    if (currentResponse) {
        currentResponse.questions = appState.questions;
        saveAnalysisToDB(currentResponse);
    }

    if (vagueExplainerEl) {
        vagueExplainerEl.querySelectorAll(".vague-option-btn").forEach((b) => {
            b.classList.toggle("selected", b === clickedBtn);
        });
    }

    renderQuestions(appState.questions);
    announce(`Added sharper question for ${matchedText}`);
    Toast.show(`Added question: "${option}"`);
}

function selectPointRow(decisionId, options = {}) {
    selectedDecisionId = decisionId;
    if (!options.keepVagueExplainer && activeTab !== "points") {
        switchTab("points");
    }
    renderMaskedText(currentResponse);
    pointsTableBody.querySelectorAll("tr").forEach((tr) => {
        const isSel = tr.dataset.decisionId === decisionId;
        tr.classList.toggle("selected", isSel);
        if (isSel) tr.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    const activeMark = maskedTextEl.querySelector("mark.highlight.active");
    if (activeMark) {
        activeMark.scrollIntoView({ behavior: "smooth", block: "center" });
    }
}

function setPointFilter(status) {
    activePointFilter = status || "all";
    syncFilterButtons();
    if (currentResponse) {
        renderPoints(appState.points || currentResponse.points || [], appState.brief?.fields || []);
    }
}

function syncFilterButtons() {
    document.querySelectorAll(".filter-btn[data-status]").forEach((btn) => {
        const isMatch = (btn.dataset.status || "all") === activePointFilter;
        btn.classList.toggle("active", isMatch);
        btn.setAttribute("aria-pressed", isMatch ? "true" : "false");
    });
}

function formatDecisionLabel(decisionId, fieldLabelMap) {
    if (fieldLabelMap.has(decisionId)) return fieldLabelMap.get(decisionId);
    return decisionId.split(".").pop().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function renderPointsSummary(points) {
    if (!pointsSummaryEl) return;
    let confirmed = 0;
    let unclear = 0;
    let missing = 0;
    for (const p of points || []) {
        if (p.verification_status === "Confirmed") confirmed += 1;
        else if (p.verification_status === "Unclear") unclear += 1;
        else if (p.verification_status === "Missing") missing += 1;
    }
    pointsSummaryEl.textContent = `${confirmed} Confirmed · ${unclear} Unclear · ${missing} Missing`;
}

function renderPoints(points, briefFieldsList) {
    renderPointsSummary(points);
    pointsTableBody.textContent = "";
    const fieldLabelMap = new Map((briefFieldsList || []).map((f) => [f.decision_id, f.label]));

    const statusOrder = { Confirmed: 0, Unclear: 1, "Needs confirmation": 2, Missing: 3 };
    const filteredPoints = (points || []).filter(
        (p) => activePointFilter === "all" || p.verification_status === activePointFilter
    );
    const sortedPoints = [...filteredPoints].sort(
        (a, b) => (statusOrder[a.verification_status] ?? 99) - (statusOrder[b.verification_status] ?? 99)
    );

    for (const point of sortedPoints) {
        const label = formatDecisionLabel(point.decision_id, fieldLabelMap);
        const row = document.createElement("tr");
        row.dataset.decisionId = point.decision_id;
        row.tabIndex = 0;
        if (point.decision_id === selectedDecisionId) row.classList.add("selected");

        const handleSelect = () => {
            if (editingPointId === point.decision_id) return;
            if (point.exact_text_span) {
                selectPointRow(point.decision_id);
            } else {
                selectedDecisionId = point.decision_id;
                renderPoints(points, briefFieldsList);
                announce(`No source quote for ${label}`);
            }
        };

        row.addEventListener("click", (e) => {
            if (e.target.closest(".point-edit-btn, .point-edit-input")) return;
            handleSelect();
        });

        row.addEventListener("keydown", (e) => {
            if (e.target.closest(".point-edit-input")) return;
            if (e.key === "ArrowDown") {
                e.preventDefault();
                row.nextElementSibling?.focus();
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                row.previousElementSibling?.focus();
            } else if ((e.key === "Enter" || e.key === " ") && !e.target.closest("button")) {
                e.preventDefault();
                handleSelect();
            }
        });

        const decisionCell = document.createElement("td");
        decisionCell.textContent = label;
        row.appendChild(decisionCell);

        const statusCell = document.createElement("td");
        const statusBadge = document.createElement("span");
        statusBadge.className = `status-badge status-${point.verification_status.toLowerCase().replace(/\s+/g, "-")}`;
        const sym = document.createElement("span");
        sym.className = "status-symbol";
        sym.setAttribute("aria-hidden", "true");
        sym.textContent = STATUS_SYMBOLS[point.verification_status] || "•";
        statusBadge.appendChild(sym);
        statusBadge.appendChild(document.createTextNode(` ${point.verification_status}`));
        statusCell.appendChild(statusBadge);

        if (point.source === "reply" || point.source === "client_response") {
            const ansBadge = document.createElement("span");
            ansBadge.className = "client-answer-badge";
            ansBadge.textContent = "Client answer";
            statusCell.appendChild(ansBadge);
        }
        row.appendChild(statusCell);

        const valueCell = document.createElement("td");
        const editedVal = appState.editedPoints?.[point.decision_id];
        const currentVal = editedVal ?? point.extracted_value ?? "";

        if (editingPointId === point.decision_id) {
            const input = document.createElement("input");
            input.type = "text";
            input.className = "point-edit-input";
            input.value = currentVal;
            input.setAttribute("aria-label", `Edit value for ${label}`);

            let committed = false;
            const commit = () => {
                if (committed) return;
                committed = true;
                saveInlinePointEdit(point, label, input.value.trim());
            };
            const cancel = () => {
                if (committed) return;
                committed = true;
                editingPointId = null;
                renderPoints(appState.points, appState.brief?.fields || []);
            };

            input.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    commit();
                } else if (e.key === "Escape") {
                    e.preventDefault();
                    cancel();
                }
            });
            input.addEventListener("blur", commit);
            valueCell.appendChild(input);
            setTimeout(() => {
                input.focus();
                input.select();
            }, 0);
        } else {
            valueCell.appendChild(document.createTextNode(currentVal || "—"));
            if (point.modality && point.modality !== "none") {
                const modTag = document.createElement("span");
                modTag.className = "modality-tag";
                modTag.textContent = point.modality;
                valueCell.appendChild(modTag);
            }
            if (editedVal || point.source === "user_edit") {
                const editedBadge = document.createElement("span");
                editedBadge.className = "user-edit-badge";
                editedBadge.textContent = "edited";
                valueCell.appendChild(editedBadge);
            }
            const editBtn = document.createElement("button");
            editBtn.type = "button";
            editBtn.className = "point-edit-btn";
            editBtn.textContent = "Edit";
            editBtn.setAttribute("aria-label", `Edit ${label} value`);
            editBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                editingPointId = point.decision_id;
                renderPoints(appState.points, appState.brief?.fields || []);
            });
            valueCell.appendChild(editBtn);
        }
        row.appendChild(valueCell);

        const sourceCell = document.createElement("td");
        if (point.exact_text_span) {
            const span = document.createElement("span");
            span.className = "source-span";
            span.textContent = point.exact_text_span.text;
            sourceCell.appendChild(span);
        } else {
            sourceCell.textContent = "—";
        }
        row.appendChild(sourceCell);

        const noteCell = document.createElement("td");
        if (
            point.verification_status === "Missing" &&
            (!point.note || /^not mentioned in( the)? request$/i.test(point.note))
        ) {
            noteCell.textContent = "not mentioned in the request";
        } else {
            noteCell.textContent = point.note || "—";
        }
        row.appendChild(noteCell);

        pointsTableBody.appendChild(row);
    }
}

function saveInlinePointEdit(point, label, newValue) {
    editingPointId = null;
    const oldValue = appState.editedPoints?.[point.decision_id] ?? point.extracted_value ?? "To be confirmed";

    if (!newValue || newValue === oldValue) {
        renderPoints(appState.points, appState.brief?.fields || []);
        return;
    }

    // Preserve Trust Gate: NEVER auto-promote Missing/Unclear points to Confirmed or add to checklist
    appState.editedPoints[point.decision_id] = newValue;
    point.extracted_value = newValue;
    point.source = "user_edit";

    appState.editedBriefFields[point.decision_id] = newValue;
    const briefField = appState.brief?.fields?.find((f) => f.decision_id === point.decision_id);
    if (briefField) {
        briefField.value = newValue;
    }

    appState.changeLog.push({
        label,
        field: point.decision_id,
        oldStatus: point.verification_status,
        newStatus: "Edited",
        oldValue: oldValue || "To be confirmed",
        newValue,
        source: "user_edit",
        time: new Date().toLocaleTimeString(),
    });

    if (currentResponse) {
        currentResponse.points = appState.points;
        currentResponse.brief = appState.brief;
        saveAnalysisToDB(currentResponse);
    }

    renderPoints(appState.points, appState.brief?.fields || []);
    renderBrief(appState.brief);
    renderChangeLog(appState.changeLog);
    Toast.show(`Updated ${label}`);
}

function renderHiddenScope(hiddenScope) {
    const hiddenScopeCard = document.getElementById("hidden-scope-card");
    const count = (hiddenScope || []).length;
    if (hiddenScopeTabBtn) {
        hiddenScopeTabBtn.textContent = `Needs confirmation (${count})`;
    }

    if (!hiddenScope || count === 0) {
        hiddenScopeCard.classList.add("hidden");
        hiddenScopeList.textContent = "";
        return;
    }

    hiddenScopeCard.classList.remove("hidden");
    hiddenScopeList.textContent = "";

    hiddenScope.forEach((item, index) => {
        const li = document.createElement("li");

        const triggerDiv = document.createElement("div");
        triggerDiv.className = "hidden-scope-trigger";
        triggerDiv.appendChild(document.createTextNode('Trigger: "'));
        const highlight = document.createElement("span");
        highlight.className = "source-highlight";
        highlight.textContent = item.trigger_span.text;
        triggerDiv.appendChild(highlight);
        triggerDiv.appendChild(document.createTextNode('"'));
        li.appendChild(triggerDiv);

        if (item.implications && item.implications.length > 0) {
            const implUl = document.createElement("ul");
            implUl.className = "hidden-scope-implications";
            for (const impl of item.implications) {
                const implLi = document.createElement("li");
                implLi.textContent = impl;
                implUl.appendChild(implLi);
            }
            li.appendChild(implUl);
        }

        const questionDiv = document.createElement("div");
        questionDiv.className = "hidden-scope-question";
        questionDiv.textContent = item.question;
        li.appendChild(questionDiv);

        const actionsDiv = document.createElement("div");
        actionsDiv.className = "hidden-scope-actions";

        const decision = hiddenScopeDecisions[index];
        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = decision === "added" ? "btn btn-primary" : "btn btn-secondary";
        addBtn.textContent = decision === "added" ? "Added to questions" : "Add to my questions";
        addBtn.disabled = decision === "added";
        addBtn.addEventListener("click", () => {
            hiddenScopeDecisions[index] = "added";
            const exists = (appState.questions || []).some((q) => q.text === item.question);
            if (!exists) {
                appState.questions.push({
                    decision_id: `scope.${item.trigger_span.text.toLowerCase().replace(/\W+/g, "_")}`,
                    text: item.question,
                    priority: "Important",
                    reason: `Asked because "${item.trigger_span.text}" implies ${(item.implications || []).join(", ")}.`,
                    options: ["Include all", "Exclude for now", "Discuss in detail"],
                    source: "rules",
                });
                if (currentResponse) currentResponse.questions = appState.questions;
                renderQuestions(appState.questions);
            }
            if (currentResponse) saveAnalysisToDB(currentResponse);
            renderHiddenScope(hiddenScope);
            Toast.show("Added to client questions");
        });

        const skipBtn = document.createElement("button");
        skipBtn.type = "button";
        skipBtn.className = "btn btn-secondary";
        skipBtn.textContent = decision === "skipped" ? "Dismissed" : "N/A";
        skipBtn.disabled = decision === "skipped";
        skipBtn.addEventListener("click", () => {
            hiddenScopeDecisions[index] = "skipped";
            if (currentResponse) saveAnalysisToDB(currentResponse);
            renderHiddenScope(hiddenScope);
            Toast.show("Implied work marked N/A");
        });

        actionsDiv.appendChild(addBtn);
        actionsDiv.appendChild(skipBtn);
        li.appendChild(actionsDiv);

        hiddenScopeList.appendChild(li);
    });
}

function refreshMergeFollowUpIfActive() {
    const mergeSection = document.getElementById("merge-section");
    const followUpEl = document.getElementById("merge-follow-up");
    const mergeSuccessEl = document.getElementById("merge-success");
    const mergeTriggered =
        (followUpEl && (!followUpEl.classList.contains("hidden") || followUpEl.textContent.trim() !== "")) ||
        (mergeSuccessEl && !mergeSuccessEl.classList.contains("hidden"));
    if (mergeSection && !mergeSection.hidden && mergeTriggered && window._mergeUI) {
        window._mergeUI.showFollowUp(appState.questions || []);
    }
}

function handleUndoQuestionNA() {
    if (questionUndoStack.length === 0) return;
    const restoredId = questionUndoStack.pop();
    dismissedQuestions.delete(restoredId);
    appState.dismissedQuestions = dismissedQuestions;
    if (currentResponse) saveAnalysisToDB(currentResponse);
    renderQuestions(appState.questions || []);
    refreshMergeFollowUpIfActive();
    announce("Restored question");
    Toast.show("Question restored");
}

function renderQuestions(questions) {
    questionsList.textContent = "";
    const allQs = questions || [];
    const activeQs = allQs.filter((q) => !dismissedQuestions.has(q.decision_id));

    if (questionsTabBtn) {
        questionsTabBtn.textContent = `Questions (${activeQs.length})`;
    }
    if (undoNaBtn) {
        undoNaBtn.classList.toggle("hidden", questionUndoStack.length === 0);
    }

    if (allQs.length === 0) {
        questionCount.textContent = "No questions";
        return;
    }

    questionCount.textContent = `${activeQs.length} active of ${allQs.length} question${allQs.length !== 1 ? "s" : ""}`;

    // Omit N/A-dismissed items from #questions-list DOM so :empty shows "No open questions"
    for (const question of activeQs) {
        const li = document.createElement("li");
        li.className = "question";
        li.dataset.decisionId = question.decision_id;

        const headerDiv = document.createElement("div");
        headerDiv.className = "question-header";

        const metaDiv = document.createElement("div");
        metaDiv.className = "question-meta";

        const prioritySlug = (question.priority || "Important").toLowerCase().replace(/\s+/g, "-");
        const priorityBadge = document.createElement("span");
        priorityBadge.className = `priority-badge priority-${prioritySlug}`;
        priorityBadge.textContent = question.priority || "Important";
        metaDiv.appendChild(priorityBadge);

        if (question.source === "ai") {
            const aiBadge = document.createElement("span");
            aiBadge.className = "ai-suggested-badge";
            aiBadge.textContent = "AI-suggested";
            metaDiv.appendChild(aiBadge);
        }

        headerDiv.appendChild(metaDiv);

        const naBtn = document.createElement("button");
        naBtn.type = "button";
        naBtn.className = "question-na-btn";
        naBtn.textContent = "N/A";
        naBtn.setAttribute("aria-label", `Dismiss question about ${question.decision_id}`);
        naBtn.addEventListener("click", () => {
            dismissedQuestions.add(question.decision_id);
            questionUndoStack.push(question.decision_id);
            appState.dismissedQuestions = dismissedQuestions;
            if (currentResponse) saveAnalysisToDB(currentResponse);
            renderQuestions(allQs);
            refreshMergeFollowUpIfActive();
            announce("Question dismissed");
        });
        headerDiv.appendChild(naBtn);
        li.appendChild(headerDiv);

        const textDiv = document.createElement("div");
        textDiv.className = "question-text";
        textDiv.textContent = question.text;
        li.appendChild(textDiv);

        const reasonDiv = document.createElement("div");
        reasonDiv.className = "question-reason";
        reasonDiv.textContent = question.reason;
        li.appendChild(reasonDiv);

        if (question.options && question.options.length > 0) {
            const optionsDiv = document.createElement("div");
            optionsDiv.className = "question-options";
            for (const option of question.options) {
                const optionBtn = document.createElement("button");
                optionBtn.type = "button";
                const isSelected = selectedQuestionOptions[question.decision_id] === option;
                optionBtn.className = isSelected ? "question-option selected" : "question-option";
                optionBtn.textContent = option;
                optionBtn.addEventListener("click", () => resolveVagueOption(question, option));
                optionsDiv.appendChild(optionBtn);
            }
            li.appendChild(optionsDiv);
        }

        questionsList.appendChild(li);
    }
}

function resolveVagueOption(question, option) {
    selectedQuestionOptions[question.decision_id] = option;
    appState.editedBriefFields[question.decision_id] = option;

    const field = appState.brief?.fields?.find((f) => f.decision_id === question.decision_id);
    if (field) {
        const oldVal = field.value;
        const oldStatus = field.status;
        field.value = option;
        field.status = "Needs confirmation";
        appState.changeLog.push({
            label: field.label,
            field: question.decision_id,
            oldStatus,
            newStatus: "Resolved (tentative)",
            oldValue: oldVal,
            newValue: option,
            source: "Quick option",
            time: new Date().toLocaleTimeString(),
        });
    }

    renderQuestions(appState.questions);
    renderBrief(appState.brief);
    renderChangeLog(appState.changeLog);
    if (currentResponse) saveAnalysisToDB(currentResponse);
    Toast.show(`Selected "${option}" for ${field?.label || question.decision_id}`);
}

function renderBrief(brief) {
    if (!brief) {
        briefFields.textContent = "";
        checklistItems.textContent = "";
        if (briefGeneratedDateEl) briefGeneratedDateEl.textContent = "";
        return;
    }

    if (briefGeneratedDateEl) {
        if (!appState.generatedDate) {
            appState.generatedDate = formatDisplayDate(new Date());
        }
        briefGeneratedDateEl.textContent = `Generated: ${appState.generatedDate}`;
    }

    briefFields.textContent = "";
    checklistItems.textContent = "";

    const statusOrder = { Confirmed: 0, Unclear: 1, "Needs confirmation": 2, Missing: 3 };
    const sortedFields = [...(brief.fields || [])].sort(
        (a, b) => (statusOrder[a.status] ?? 99) - (statusOrder[b.status] ?? 99)
    );

    for (const field of sortedFields) {
        const dt = document.createElement("dt");
        dt.className = "brief-field-label";
        dt.dataset.field = field.decision_id;
        dt.tabIndex = 0;
        const customLabel = appState.editedBriefLabels[field.decision_id];
        dt.textContent = customLabel || window._toneSelector?.getFieldLabel?.(field.decision_id, field.label) || field.label;
        briefFields.appendChild(dt);

        const dd = document.createElement("dd");
        const editedVal = appState.editedBriefFields[field.decision_id];
        const effectiveValue = editedVal ?? field.value;
        const statusSlug = field.status.toLowerCase().replace(/\s+/g, "-");

        dd.className = `brief-field status-${statusSlug}`;
        dd.dataset.field = field.decision_id;
        dd.dataset.rawValue = effectiveValue;
        dd.dataset.editable = "true";
        dd.tabIndex = 0;
        dd.setAttribute("role", "button");
        dd.setAttribute("aria-label", `Edit ${dt.textContent}: ${effectiveValue}`);

        const formattedValue = editedVal
            ? editedVal
            : (window._toneSelector?.formatValue?.(field.decision_id, effectiveValue, field.status) || effectiveValue);
        dd.textContent = formattedValue;

        if (editedVal) {
            dd.classList.add("user-edited");
            const badge = document.createElement("span");
            badge.className = "user-edit-badge";
            badge.textContent = "edited";
            dd.appendChild(badge);
        }

        briefFields.appendChild(dd);
    }

    // Confirmed-only checklist
    const confirmedChecklist = Array.isArray(brief.checklist) ? brief.checklist : [];
    if (confirmedChecklist.length > 0) {
        for (const item of confirmedChecklist) {
            const li = document.createElement("li");
            li.textContent = item;
            checklistItems.appendChild(li);
        }
    } else {
        const li = document.createElement("li");
        li.textContent = "No confirmed items yet";
        checklistItems.appendChild(li);
    }
}

function renderChangeLog(entries) {
    if (!changeLogSection || !changeLogList) return;
    changeLogList.textContent = "";
    if (!entries || entries.length === 0) {
        changeLogSection.classList.add("hidden");
        return;
    }
    changeLogSection.classList.remove("hidden");
    for (const entry of entries) {
        const li = document.createElement("li");
        li.className = "change-log-item";
        const timePart = entry.time ? ` at ${entry.time}` : "";
        li.textContent = `${entry.label}: ${entry.oldValue} (${entry.oldStatus}) -> ${entry.newValue} (${entry.newStatus}) [${entry.source}${timePart}]`;
        changeLogList.appendChild(li);
    }
}

function copyQuestions() {
    const questions = (appState.questions || []).filter((q) => !dismissedQuestions.has(q.decision_id));
    if (questions.length === 0) {
        Toast.show("No active questions to copy");
        return;
    }

    const format = questionToneSelect?.value || "numbered";
    let text = "";

    if (format === "numbered") {
        text = questions.map((q, i) => `${i + 1}. ${q.text}`).join("\n");
    } else if (format === "whatsapp") {
        const lines = questions.map((q, i) => `*${i + 1}.* ${q.text}${q.priority === "Blocking" ? " _(Blocking)_" : ""}`);
        text = `Hi! Quick questions before we get started:\n\n${lines.join("\n")}`;
    } else if (format === "email") {
        const body = questions.map((q, i) => `${i + 1}. [${q.priority}] ${q.text}\n   (${q.reason})`).join("\n\n");
        text = `Hi,\n\nThanks for sharing your project details. Before I prepare the final plan, could you clarify these points?\n\n${body}\n\nBest regards`;
    } else if (format === "chat") {
        const body = questions.map((q, i) => `${i + 1}) ${q.text} [${q.priority}]`).join("\n");
        text = `Quick questions before we start:\n${body}`;
    } else {
        text = questions.map((q, i) => `${i + 1}. ${q.text}`).join("\n");
    }

    navigator.clipboard.writeText(text).then(() => {
        Toast.show(`Copied (${format} format)`);
        announce("Copied");
    }).catch(() => {
        Toast.show("Failed to copy questions");
    });
}

function announce(message) {
    const liveRegion = document.createElement("div");
    liveRegion.setAttribute("role", "status");
    liveRegion.setAttribute("aria-live", "polite");
    liveRegion.className = "visually-hidden";
    liveRegion.textContent = message;
    document.body.appendChild(liveRegion);
    setTimeout(() => liveRegion.remove(), 1000);
}

// ===== Round 2: Versioning, Export, Share, Command Palette =====

let commandPaletteCommands = [];
let commandPaletteFiltered = [];
let commandPaletteSelectedIndex = -1;

function initCommandPalette() {
    commandPaletteCommands = [
        { id: "new-analysis", name: "New Analysis", desc: "Start a fresh analysis", category: "Analysis", keys: "⌘N", action: handleNewAnalysis },
        { id: "analyse", name: "Analyse Request", desc: "Run analysis on current input", category: "Analysis", keys: "⌘Enter", action: () => { if (!analyseBtn.disabled) handleAnalyse(); } },
        { id: "save-version", name: "Save Version", desc: "Save current brief as a version", category: "Versioning", keys: "⌘S", action: saveCurrentVersion },
        { id: "version-history", name: "Show Version History", desc: "Open version history panel", category: "Versioning", keys: "⌘H", action: showVersionHistory },
        { id: "export-md", name: "Export as Markdown", desc: "Download brief as Markdown", category: "Export", keys: "", action: () => exportBrief("markdown") },
        { id: "export-html", name: "Export as HTML", desc: "Download brief as HTML", category: "Export", keys: "", action: () => exportBrief("html") },
        { id: "export-pdf", name: "Export as PDF", desc: "Download brief as PDF (via backend)", category: "Export", keys: "", action: () => exportBrief("pdf") },
        { id: "share", name: "Create Share Link", desc: "Generate shareable link for brief", category: "Share", keys: "", action: openShareModal },
        { id: "copy-brief", name: "Copy Brief", desc: "Copy brief to clipboard", category: "Brief", keys: "", action: () => window._briefActions?.copyBrief() },
        { id: "copy-questions", name: "Copy Questions", desc: "Copy questions to clipboard", category: "Questions", keys: "", action: copyQuestions },
        { id: "toggle-ai", name: "Toggle AI", desc: "Enable/disable AI enhancement", category: "AI", keys: "", action: () => { aiToggle.click(); } },
        { id: "clear-data", name: "Clear All Data", desc: "Clear saved analysis and start fresh", category: "Data", keys: "", action: handleClearData },
        { id: "try-sample", name: "Load Sample", desc: "Load golden sample request", category: "Analysis", keys: "", action: handleTrySample },
        { id: "focus-input", name: "Focus Input", desc: "Jump to request input field", category: "Navigation", keys: "⌘/", action: () => requestInput?.focus() },
    ];
    updateCommandPaletteHints();
}

function updateCommandPaletteHints() {
    const hintsEl = document.getElementById("command-palette-hints");
    if (hintsEl) {
        hintsEl.textContent = "⌘K to open • ↑↓ to navigate • Enter to select • Esc to close";
    }
}

function openCommandPalette() {
    const palette = document.getElementById("command-palette");
    if (!palette) return;
    commandPaletteFiltered = [...commandPaletteCommands];
    commandPaletteSelectedIndex = 0;
    renderCommandPaletteResults();
    if (typeof palette.showModal === "function") {
        if (!palette.open) palette.showModal();
    } else {
        palette.setAttribute("open", "");
    }
    const input = document.getElementById("command-palette-input");
    input?.focus();
    input?.select();
}

function closeCommandPalette() {
    const palette = document.getElementById("command-palette");
    if (palette?.open && typeof palette.close === "function") {
        palette.close();
    } else {
        palette?.removeAttribute("open");
    }
    const input = document.getElementById("command-palette-input");
    if (input) input.value = "";
    commandPaletteFiltered = [];
    commandPaletteSelectedIndex = -1;
}

function filterCommandPalette() {
    const input = document.getElementById("command-palette-input");
    const query = input?.value?.toLowerCase().trim() || "";
    if (!query) {
        commandPaletteFiltered = [...commandPaletteCommands];
    } else {
        commandPaletteFiltered = commandPaletteCommands.filter(cmd =>
            cmd.name.toLowerCase().includes(query) ||
            cmd.desc.toLowerCase().includes(query) ||
            cmd.category.toLowerCase().includes(query) ||
            cmd.keys.toLowerCase().includes(query)
        );
    }
    commandPaletteSelectedIndex = 0;
    renderCommandPaletteResults();
}

function renderCommandPaletteResults() {
    const resultsEl = document.getElementById("command-palette-results");
    if (!resultsEl) return;
    resultsEl.textContent = "";

    if (commandPaletteFiltered.length === 0) {
        const empty = document.createElement("div");
        empty.style.cssText = "padding: var(--space-4); text-align: center; color: var(--ink-muted);";
        empty.textContent = "No commands match";
        resultsEl.appendChild(empty);
        return;
    }

    let lastCategory = "";
    for (let i = 0; i < commandPaletteFiltered.length; i++) {
        const cmd = commandPaletteFiltered[i];
        if (cmd.category !== lastCategory) {
            const cat = document.createElement("div");
            cat.className = "command-category";
            cat.textContent = cmd.category;
            resultsEl.appendChild(cat);
            lastCategory = cmd.category;
        }

        const item = document.createElement("div");
        item.className = "command-item" + (i === commandPaletteSelectedIndex ? " selected" : "");
        item.dataset.index = i;
        item.innerHTML = `
            <div class="command-info">
                <span class="command-name">${cmd.name}</span>
                <span class="command-desc">${cmd.desc}</span>
            </div>
            ${cmd.keys ? `<kbd>${cmd.keys}</kbd>` : ""}
        `;
        item.addEventListener("click", () => executeCommand(cmd));
        item.addEventListener("mouseenter", () => { commandPaletteSelectedIndex = i; renderCommandPaletteResults(); });
        resultsEl.appendChild(item);
    }

    // Scroll selected into view
    const selected = resultsEl.querySelector(".command-item.selected");
    selected?.scrollIntoView({ block: "nearest" });
}

function handleCommandPaletteKeydown(e) {
    if (e.key === "ArrowDown") {
        e.preventDefault();
        commandPaletteSelectedIndex = Math.min(commandPaletteSelectedIndex + 1, commandPaletteFiltered.length - 1);
        renderCommandPaletteResults();
    } else if (e.key === "ArrowUp") {
        e.preventDefault();
        commandPaletteSelectedIndex = Math.max(commandPaletteSelectedIndex - 1, 0);
        renderCommandPaletteResults();
    } else if (e.key === "Enter") {
        e.preventDefault();
        if (commandPaletteFiltered[commandPaletteSelectedIndex]) {
            executeCommand(commandPaletteFiltered[commandPaletteSelectedIndex]);
        }
    } else if (e.key === "Escape") {
        e.preventDefault();
        closeCommandPalette();
    }
}

function executeCommand(cmd) {
    closeCommandPalette();
    try {
        cmd.action();
    } catch (err) {
        console.error("Command error:", err);
        Toast.show("Command failed: " + err.message);
    }
}

// Save current version
async function saveCurrentVersion() {
    if (!currentResponse) {
        Toast.show("No analysis to save");
        return;
    }

    const label = prompt("Version label (optional):", "Manual save");
    if (label === null) return; // User cancelled

    try {
        const payload = {
            session_id: currentResponse.meta?.session_id || currentSessionId,
            masked_text: currentResponse.masked_text,
            redactions: currentResponse.redactions || [],
            detected_domains: currentResponse.detected_domains || [],
            points: currentResponse.points || [],
            hidden_scope: currentResponse.hidden_scope || [],
            questions: currentResponse.questions || [],
            brief: currentResponse.brief,
            meta: currentResponse.meta,
            label: label || undefined,
            source: "manual",
        };

        const res = await fetch(`${API_BASE}/versions`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        if (!res.ok) throw new Error(await res.text());

        const version = await res.json();
        Toast.show(`Saved version ${version.version_id}`);
        renderVersionHistory();
    } catch (err) {
        Toast.show("Failed to save version: " + err.message);
    }
}

// Render version history panel
async function renderVersionHistory() {
    const versionList = document.getElementById("version-list");
    const versionHistorySection = document.getElementById("version-history-section");
    if (!versionList || !versionHistorySection || !currentResponse) return;

    const sessionId = currentResponse.meta?.session_id || currentSessionId;
    if (!sessionId) return;

    try {
        const res = await fetch(`${API_BASE}/versions?session_id=${sessionId}`);
        if (!res.ok) throw new Error(await res.text());

        const data = await res.json();
        versionList.textContent = "";

        if (!data.versions || data.versions.length === 0) {
            versionHistorySection.classList.add("hidden");
            return;
        }

        versionHistorySection.classList.remove("hidden");

        for (const version of data.versions) {
            const item = document.createElement("div");
            item.className = "version-item" + (version.version_id === data.current_version_id ? " current" : "");
            item.innerHTML = `
                <div class="version-main">
                    <span class="version-label">${version.version_meta?.label || "Untitled"}</span>
                    <div class="version-meta">
                        <span class="version-badge ${version.version_meta?.source || "manual"}">${version.version_meta?.source || "manual"}</span>
                        <span>${new Date(version.version_meta?.created_at).toLocaleString()}</span>
                        <span>${version.version_meta?.points_count || 0} points · ${version.version_meta?.confirmed_count || 0} confirmed · ${version.version_meta?.questions_count || 0} questions</span>
                    </div>
                </div>
                <div class="version-actions">
                    <button class="version-btn primary" data-action="load" data-version-id="${version.version_id}">${version.version_id === data.current_version_id ? "Current" : "Load"}</button>
                    <button class="version-btn" data-action="diff" data-version-id="${version.version_id}">Diff</button>
                    <button class="version-btn danger" data-action="delete" data-version-id="${version.version_id}">Delete</button>
                </div>
            `;
            versionList.appendChild(item);
        }

        // Bind actions
        versionList.querySelectorAll("[data-action]").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const action = e.currentTarget.dataset.action;
                const versionId = e.currentTarget.dataset.versionId;
                if (action === "load") loadVersion(versionId);
                else if (action === "diff") showDiff(versionId);
                else if (action === "delete") deleteVersion(versionId);
            });
        });

    } catch (err) {
        console.error("Failed to load versions:", err);
    }
}

function showVersionHistory() {
    renderVersionHistory();
    const section = document.getElementById("version-history-section");
    section?.scrollIntoView({ behavior: "smooth" });
}

// Load a specific version
async function loadVersion(versionId) {
    if (!currentResponse) return;
    const sessionId = currentResponse.meta?.session_id || currentSessionId;

    try {
        const res = await fetch(`${API_BASE}/versions/${versionId}?session_id=${sessionId}`);
        if (!res.ok) throw new Error(await res.text());

        const version = await res.json();
        currentResponse = version;
        updateAppStateFromResponse(version);
        renderResults(version);
        renderVersionHistory();
        Toast.show(`Loaded version ${versionId}`);
    } catch (err) {
        Toast.show("Failed to load version: " + err.message);
    }
}

// Show diff between versions
async function showDiff(versionId) {
    if (!currentResponse) return;
    const sessionId = currentResponse.meta?.session_id || currentSessionId;
    const currentVersionId = currentResponse.version_id || versionId;

    try {
        const res = await fetch(`${API_BASE}/diff`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                session_id: sessionId,
                from_version_id: versionId,
                to_version_id: currentVersionId,
            }),
        });
        if (!res.ok) throw new Error(await res.text());

        const diff = await res.json();
        renderDiff(diff, versionId, currentVersionId);
    } catch (err) {
        Toast.show("Failed to compute diff: " + err.message);
    }
}

function renderDiff(diff, fromId, toId) {
    const diffPanel = document.getElementById("version-diff-panel");
    const diffContent = document.getElementById("diff-content");
    const fromLabel = document.getElementById("diff-from-label");
    const toLabel = document.getElementById("diff-to-label");

    if (!diffPanel || !diffContent) return;

    fromLabel.textContent = fromId;
    toLabel.textContent = toId;
    diffPanel.classList.remove("hidden");
    diffContent.textContent = "";

    // Summary
    const summaryEl = document.createElement("div");
    summaryEl.className = "diff-summary";
    summaryEl.style.cssText = "padding: var(--space-3); background: var(--cornsilk); border: 1px solid var(--line); border-radius: var(--radius-control); margin-bottom: var(--space-3); font-size: var(--font-size-sm);";
    summaryEl.textContent = diff.summary || "No changes";
    diffContent.appendChild(summaryEl);

    // Field diffs section
    if (diff.field_diffs && diff.field_diffs.length > 0) {
        const section = document.createElement("div");
        section.className = "diff-section";
        section.innerHTML = `<h5 style="margin-bottom: var(--space-3); color: var(--ink);">Fields (${diff.field_diffs.length})</h5>`;

        const leftSide = document.createElement("div");
        leftSide.className = "diff-side";
        leftSide.innerHTML = `<div class="diff-side-header">From: ${fromId}</div>`;

        const rightSide = document.createElement("div");
        rightSide.className = "diff-side";
        rightSide.innerHTML = `<div class="diff-side-header">To: ${toId}</div>`;

        for (const fieldDiff of diff.field_diffs) {
            const fieldEl = document.createElement("div");
            fieldEl.className = `diff-field ${fieldDiff.change_type}`;

            let valuesHtml = "";
            if (fieldDiff.change_type === "added") {
                valuesHtml = `<div class="diff-field-new">+ ${escapeHtml(fieldDiff.new_value || "")}</div>`;
            } else if (fieldDiff.change_type === "removed") {
                valuesHtml = `<div class="diff-field-old">- ${escapeHtml(fieldDiff.old_value || "")}</div>`;
            } else if (fieldDiff.change_type === "modified") {
                valuesHtml = `
                    <div class="diff-field-old">- ${escapeHtml(fieldDiff.old_value || "")}</div>
                    <div class="diff-field-new">+ ${escapeHtml(fieldDiff.new_value || "")}</div>
                `;
            } else {
                valuesHtml = `<div class="diff-field-old">${escapeHtml(fieldDiff.old_value || "")}</div>`;
            }

            let statusHtml = "";
            if (fieldDiff.old_status && fieldDiff.new_status && fieldDiff.old_status !== fieldDiff.new_status) {
                statusHtml = `
                    <div class="diff-field-status">
                        <span class="status-badge status-${fieldDiff.old_status.toLowerCase().replace(/\s+/g, '-')}">${fieldDiff.old_status}</span>
                        <span>→</span>
                        <span class="status-badge status-${fieldDiff.new_status.toLowerCase().replace(/\s+/g, '-')}">${fieldDiff.new_status}</span>
                    </div>
                `;
            }

            fieldEl.innerHTML = `
                <div class="diff-field-label">${escapeHtml(fieldDiff.label)}</div>
                <div class="diff-field-values">${valuesHtml}</div>
                ${statusHtml}
            `;

            leftSide.appendChild(fieldEl.cloneNode(true));
            rightSide.appendChild(fieldEl);
        }

        const container = document.createElement("div");
        container.style.cssText = "display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4);";
        container.appendChild(leftSide);
        container.appendChild(rightSide);
        section.appendChild(container);
        diffContent.appendChild(section);
    }

    // Question diffs
    if ((diff.added_questions && diff.added_questions.length > 0) || (diff.removed_questions && diff.removed_questions.length > 0)) {
        const section = document.createElement("div");
        section.className = "diff-section";
        section.style.marginTop = "var(--space-6)";
        section.innerHTML = `<h5 style="margin-bottom: var(--space-3); color: var(--ink);">Questions</h5>`;

        if (diff.added_questions && diff.added_questions.length > 0) {
            const addedDiv = document.createElement("div");
            addedDiv.className = "diff-field added";
            addedDiv.style.marginBottom = "var(--space-3)";
            addedDiv.innerHTML = `<div class="diff-field-label">+ Added (${diff.added_questions.length})</div>`;
            for (const q of diff.added_questions) {
                const qEl = document.createElement("div");
                qEl.style.cssText = "padding: var(--space-2); background: var(--status-confirmed-bg); border-radius: var(--radius-control); margin-top: var(--space-1); font-size: var(--font-size-sm);";
                qEl.textContent = q.text;
                addedDiv.appendChild(qEl);
            }
            section.appendChild(addedDiv);
        }

        if (diff.removed_questions && diff.removed_questions.length > 0) {
            const removedDiv = document.createElement("div");
            removedDiv.className = "diff-field removed";
            removedDiv.innerHTML = `<div class="diff-field-label">- Removed (${diff.removed_questions.length})</div>`;
            for (const q of diff.removed_questions) {
                const qEl = document.createElement("div");
                qEl.style.cssText = "padding: var(--space-2); background: var(--status-missing-bg); border-radius: var(--radius-control); margin-top: var(--space-1); font-size: var(--font-size-sm);";
                qEl.textContent = q.text;
                removedDiv.appendChild(qEl);
            }
            section.appendChild(removedDiv);
        }

        diffContent.appendChild(section);
    }

    // Point diffs
    if ((diff.added_points && diff.added_points.length > 0) || (diff.removed_points && diff.removed_points.length > 0)) {
        const section = document.createElement("div");
        section.className = "diff-section";
        section.style.marginTop = "var(--space-6)";
        section.innerHTML = `<h5 style="margin-bottom: var(--space-3); color: var(--ink);">Points</h5>`;

        if (diff.added_points && diff.added_points.length > 0) {
            const addedDiv = document.createElement("div");
            addedDiv.className = "diff-field added";
            addedDiv.style.marginBottom = "var(--space-3)";
            addedDiv.innerHTML = `<div class="diff-field-label">+ Added (${diff.added_points.length})</div>`;
            for (const p of diff.added_points) {
                const pEl = document.createElement("div");
                pEl.style.cssText = "padding: var(--space-2); background: var(--status-confirmed-bg); border-radius: var(--radius-control); margin-top: var(--space-1); font-size: var(--font-size-sm);";
                const label = p.decision_id.split(".").pop().replace(/_/g, " ");
                pEl.textContent = `${label}: ${p.extracted_value || p.note || "—"} (${p.verification_status})`;
                addedDiv.appendChild(pEl);
            }
            section.appendChild(addedDiv);
        }

        if (diff.removed_points && diff.removed_points.length > 0) {
            const removedDiv = document.createElement("div");
            removedDiv.className = "diff-field removed";
            removedDiv.innerHTML = `<div class="diff-field-label">- Removed (${diff.removed_points.length})</div>`;
            for (const p of diff.removed_points) {
                const pEl = document.createElement("div");
                pEl.style.cssText = "padding: var(--space-2); background: var(--status-missing-bg); border-radius: var(--radius-control); margin-top: var(--space-1); font-size: var(--font-size-sm);";
                const label = p.decision_id.split(".").pop().replace(/_/g, " ");
                pEl.textContent = `${label}: ${p.extracted_value || p.note || "—"} (${p.verification_status})`;
                removedDiv.appendChild(pEl);
            }
            section.appendChild(removedDiv);
        }

        diffContent.appendChild(section);
    }

    diffPanel.scrollIntoView({ behavior: "smooth" });
}

function escapeHtml(text) {
    if (!text) return "";
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

async function deleteVersion(versionId) {
    if (!currentResponse) return;
    const sessionId = currentResponse.meta?.session_id || currentSessionId;

    if (!confirm("Delete this version? This action cannot be undone.")) return;

    try {
        const res = await fetch(`${API_BASE}/versions/${versionId}?session_id=${sessionId}`, {
            method: "DELETE",
        });
        if (!res.ok) throw new Error(await res.text());

        Toast.show(`Deleted version ${versionId}`);
        renderVersionHistory();
    } catch (err) {
        Toast.show("Failed to delete version: " + err.message);
    }
}

// Export brief
async function exportBrief(format, includeChecklist = true, includeChangelog = false) {
    if (!currentResponse) {
        Toast.show("No brief to export");
        return;
    }

    try {
        const payload = {
            version: currentResponse,
            format: format,
            include_checklist: includeChecklist,
            include_changelog: includeChangelog,
        };

        const res = await fetch(`${API_BASE}/export`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        if (!res.ok) throw new Error(await res.text());

        const data = await res.json();

        // Handle PDF (base64 encoded HTML) - open in new tab for print
        if (format === "pdf" && data.content_type === "application/pdf") {
            const htmlContent = atob(data.content);
            const printWindow = window.open("", "_blank");
            printWindow.document.write(htmlContent);
            printWindow.document.close();
            // Trigger print dialog after a short delay
            setTimeout(() => printWindow.print(), 500);
            Toast.show("PDF ready — use print dialog to save");
        } else {
            // Download
            const blob = new Blob([data.content], { type: data.content_type });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = data.filename;
            a.click();
            URL.revokeObjectURL(url);

            Toast.show(`Exported as ${format.toUpperCase()}`);
        }
    } catch (err) {
        Toast.show("Export failed: " + err.message);
    }
}

// Open export modal with format selection
function openExportModal() {
    if (!currentResponse) {
        Toast.show("No brief to export");
        return;
    }

    const modal = document.createElement("dialog");
    modal.className = "modal";
    modal.innerHTML = `
        <div class="modal-content">
            <header class="modal-header">
                <h2 class="section-title">Export Brief</h2>
                <button class="modal-close" type="button" aria-label="Close">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            </header>
            <div class="modal-body">
                <p class="modal-description">Choose export format and options</p>
                <div class="export-options">
                    <label class="export-option" data-format="markdown">
                        <input type="radio" name="export-format" value="markdown" checked>
                        <div>
                            <span class="export-option-label">Markdown (.md)</span>
                            <span class="export-option-desc">Plain text with formatting, ideal for docs</span>
                        </div>
                    </label>
                    <label class="export-option" data-format="html">
                        <input type="radio" name="export-format" value="html">
                        <div>
                            <span class="export-option-label">HTML (.html)</span>
                            <span class="export-option-desc">Styled document viewable in browser</span>
                        </div>
                    </label>
                    <label class="export-option" data-format="pdf">
                        <input type="radio" name="export-format" value="pdf">
                        <div>
                            <span class="export-option-label">PDF (.pdf)</span>
                            <span class="export-option-desc">Print-ready document</span>
                        </div>
                    </label>
                </div>
                <fieldset style="margin-top: var(--space-4); padding: var(--space-3); border: 1px solid var(--line); border-radius: var(--radius-control);">
                    <legend style="font-weight: 600; margin-bottom: var(--space-2);">Include</legend>
                    <label style="display: flex; align-items: center; gap: var(--space-2); cursor: pointer;">
                        <input type="checkbox" id="export-checklist" checked>
                        <span>Confirmed checklist</span>
                    </label>
                    <label style="display: flex; align-items: center; gap: var(--space-2); margin-top: var(--space-2); cursor: pointer;">
                        <input type="checkbox" id="export-changelog">
                        <span>Change log / Warnings</span>
                    </label>
                </fieldset>
                <div style="display: flex; gap: var(--space-2); justify-content: flex-end; margin-top: var(--space-4);">
                    <button class="btn btn-secondary" id="cancel-export">Cancel</button>
                    <button class="btn btn-primary" id="confirm-export">Export</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector("#confirm-export").addEventListener("click", () => {
        const format = modal.querySelector('input[name="export-format"]:checked')?.value || "markdown";
        const includeChecklist = modal.querySelector("#export-checklist")?.checked ?? true;
        const includeChangelog = modal.querySelector("#export-changelog")?.checked ?? false;
        modal.close();
        modal.remove();
        exportBrief(format, includeChecklist, includeChangelog);
    });

    modal.querySelector(".modal-close, #cancel-export").addEventListener("click", () => {
        modal.close();
        modal.remove();
    });
    modal.addEventListener("click", (e) => { if (e.target === modal) { modal.close(); modal.remove(); } });

    if (typeof modal.showModal === "function") modal.showModal();
    else modal.setAttribute("open", "");
}

// Open share modal
async function openShareModal() {
    if (!currentResponse) {
        Toast.show("No brief to share");
        return;
    }

    try {
        const payload = {
            version: currentResponse,
            expires_in_days: 7,
            allow_comments: false,
        };

        const res = await fetch(`${API_BASE}/share`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        if (!res.ok) throw new Error(await res.text());

        const data = await res.json();

        // Resolve relative URL to absolute using current origin
        const shareUrl = new URL(data.url, window.location.origin).href;

        // Show share modal with link
        const modal = document.createElement("dialog");
        modal.className = "modal";
        modal.innerHTML = `
            <div class="modal-content">
                <header class="modal-header">
                    <h2 class="section-title">Share Brief</h2>
                    <button class="modal-close" type="button" aria-label="Close">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                </header>
                <div class="modal-body share-modal-content">
                    <p class="modal-description">Share this link with your client. Expires in 7 days.</p>
                    <input type="text" class="share-link-input" value="${shareUrl}" readonly aria-label="Shareable link">
                    <div style="display: flex; gap: var(--space-2); justify-content: center;">
                        <button class="btn btn-primary" id="copy-share-link">Copy Link</button>
                        <button class="btn btn-secondary" id="close-share-modal">Close</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        modal.querySelector("#copy-share-link").addEventListener("click", () => {
            navigator.clipboard.writeText(shareUrl).then(() => Toast.show("Link copied!"));
        });
        modal.querySelector(".modal-close, #close-share-modal").addEventListener("click", () => {
            modal.close();
            modal.remove();
        });
        modal.addEventListener("click", (e) => { if (e.target === modal) { modal.close(); modal.remove(); } });

        if (typeof modal.showModal === "function") modal.showModal();
        else modal.setAttribute("open", "");

    } catch (err) {
        Toast.show("Share failed: " + err.message);
    }
}

// Hook into renderResults to show version history when on brief tab
const originalRenderResults = renderResults;
function renderResults(data) {
    originalRenderResults(data);
    // Show version history panel if on brief tab and we have versions
    if (activeTab === "brief" && data) {
        renderVersionHistory();
    }
}

// Hook into switchTab to load versions when switching to brief
const originalSwitchTab = switchTab;
function switchTab(tabName) {
    originalSwitchTab(tabName);
    if (tabName === "brief" && currentResponse) {
        renderVersionHistory();
    }
}

document.addEventListener("DOMContentLoaded", init);
