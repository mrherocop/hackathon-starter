/**
 * BriefReady - Frontend JavaScript
 * Vanilla ES modules, no bundler
 */

// API base URL
const API_BASE = "/api";

// DOM Elements
const requestInput = document.getElementById("request-input");
const charCount = document.getElementById("char-count");
const analyseBtn = document.getElementById("analyse-btn");
const inputError = document.getElementById("input-error");
const aiOptIn = document.getElementById("ai-opt-in");
const resultsSection = document.getElementById("results-section");
const newAnalysisBtn = document.getElementById("new-analysis-btn");
const maskedTextEl = document.getElementById("masked-text");
const pointsTableBody = document.querySelector("#points-table tbody");
const hiddenScopeCard = document.getElementById("hidden-scope-card");
const hiddenScopeList = document.getElementById("hidden-scope-list");
const questionsList = document.getElementById("questions-list");
const briefFields = document.getElementById("brief-fields");
const checklistItems = document.getElementById("checklist-items");

// State
let currentSessionId = generateSessionId();
let currentResponse = null;

// Initialize
document.addEventListener("DOMContentLoaded", init);

function init() {
    // Input validation
    requestInput.addEventListener("input", handleInputChange);

    // Analyse button
    analyseBtn.addEventListener("click", handleAnalyse);

    // New analysis button
    newAnalysisBtn.addEventListener("click", handleNewAnalysis);

    // Initial char count
    updateCharCount();
}

function generateSessionId() {
    return "session-" + Date.now() + "-" + Math.random().toString(36).substr(2, 9);
}

function handleInputChange() {
    updateCharCount();
    validateInput();
}

function updateCharCount() {
    const length = requestInput.value.length;
    charCount.textContent = `${length} / 5000 characters`;

    // Update warning/error states
    charCount.classList.remove("warning", "error");
    if (length > 4500) {
        charCount.classList.add("warning");
    }
    if (length > 5000) {
        charCount.classList.add("error");
    }
}

function validateInput() {
    const text = requestInput.value.trim();
    const length = requestInput.value.length;

    if (length === 0) {
        setInputError("");
        analyseBtn.disabled = true;
        return false;
    }

    if (length > 5000) {
        setInputError("Request text exceeds 5000 character limit");
        analyseBtn.disabled = true;
        return false;
    }

    setInputError("");
    analyseBtn.disabled = false;
    return true;
}

function setInputError(message) {
    if (message) {
        inputError.textContent = message;
        inputError.classList.remove("hidden");
    } else {
        inputError.classList.add("hidden");
    }
}

async function handleAnalyse() {
    if (!validateInput()) return;

    const text = requestInput.value.trim();
    setLoading(true);
    setInputError("");

    try {
        const response = await fetch(`${API_BASE}/analyse`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                text,
                session_id: currentSessionId,
                domain: "web",
                ai_opt_in: false,
            }),
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || `HTTP ${response.status}`);
        }

        currentResponse = data;
        renderResults(data);
        showResults();
    } catch (error) {
        console.error("Analyse error:", error);
        setInputError(error.message || "Analysis failed. Please try again.");
    } finally {
        setLoading(false);
    }
}

function setLoading(loading) {
    if (loading) {
        analyseBtn.classList.add("loading");
        analyseBtn.disabled = true;
        analyseBtn.textContent = "Analysing...";
    } else {
        analyseBtn.classList.remove("loading");
        analyseBtn.disabled = false;
        analyseBtn.textContent = "Analyse Request";
    }
}

function showResults() {
    requestInput.value = "";
    updateCharCount();
    validateInput();
    resultsSection.classList.remove("hidden");
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function handleNewAnalysis() {
    currentSessionId = generateSessionId();
    currentResponse = null;
    resultsSection.classList.add("hidden");
    requestInput.focus();
}

// Rendering functions
function renderResults(data) {
    renderMaskedText(data);
    renderPoints(data.points);
    renderHiddenScope(data.hidden_scope);
    renderQuestions(data.questions);
    renderBrief(data.brief);
}

function renderMaskedText(data) {
    // Use textContent only - never innerHTML (security rule)
    maskedTextEl.textContent = data.masked_text;

    // Highlight redactions in the masked text display
    if (data.redactions && data.redactions.length > 0) {
        // We'll just show the plain masked text for simplicity
        // Could add highlighting by creating text nodes with spans
    }
}

function renderPoints(points) {
    // Clear table
    pointsTableBody.innerHTML = "";

    // Sort: Confirmed first, then Unclear, Needs confirmation, Missing
    const statusOrder = {
        "Confirmed": 0,
        "Unclear": 1,
        "Needs confirmation": 2,
        "Missing": 3,
    };

    const sortedPoints = [...points].sort((a, b) => {
        return (statusOrder[a.verification_status] || 99) - (statusOrder[b.verification_status] || 99);
    });

    for (const point of sortedPoints) {
        const row = document.createElement("tr");

        // Decision ID
        const decisionCell = document.createElement("td");
        decisionCell.textContent = point.decision_id;
        decisionCell.style.fontFamily = "var(--font-mono)";
        decisionCell.style.fontSize = "var(--font-size-xs)";
        row.appendChild(decisionCell);

        // Status badge
        const statusCell = document.createElement("td");
        const statusBadge = document.createElement("span");
        statusBadge.className = `status-badge status-${point.verification_status.toLowerCase().replace(" ", "-")}`;
        statusBadge.textContent = point.verification_status;
        statusCell.appendChild(statusBadge);
        row.appendChild(statusCell);

        // Extracted value
        const valueCell = document.createElement("td");
        valueCell.textContent = point.extracted_value || "—";
        if (point.extracted_value) {
            valueCell.style.fontFamily = "var(--font-mono)";
            valueCell.style.fontSize = "var(--font-size-xs)";
        } else {
            valueCell.style.color = "var(--color-text-light)";
        }
        row.appendChild(valueCell);

        // Source text span
        const sourceCell = document.createElement("td");
        if (point.exact_text_span) {
            const span = document.createElement("span");
            span.className = "source-span";
            span.textContent = point.exact_text_span.text;
            sourceCell.appendChild(span);
        } else {
            sourceCell.textContent = "—";
            sourceCell.style.color = "var(--color-text-light)";
        }
        row.appendChild(sourceCell);

        // Note
        const noteCell = document.createElement("td");
        noteCell.textContent = point.note || "—";
        noteCell.style.fontSize = "var(--font-size-sm)";
        noteCell.style.color = "var(--color-text-muted)";
        row.appendChild(noteCell);

        pointsTableBody.appendChild(row);
    }
}

function renderHiddenScope(hiddenScope) {
    if (!hiddenScope || hiddenScope.length === 0) {
        hiddenScopeCard.classList.add("hidden");
        return;
    }

    hiddenScopeCard.classList.remove("hidden");
    hiddenScopeList.innerHTML = "";

    for (const item of hiddenScope) {
        const li = document.createElement("li");

        const triggerDiv = document.createElement("div");
        triggerDiv.className = "hidden-scope-trigger";
        triggerDiv.textContent = `Trigger: "${item.trigger_span.text}"`;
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

        hiddenScopeList.appendChild(li);
    }
}

function renderQuestions(questions) {
    questionsList.innerHTML = "";

    for (const question of questions) {
        const li = document.createElement("li");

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
                const optionSpan = document.createElement("span");
                optionSpan.className = "question-option";
                optionSpan.textContent = option;
                optionsDiv.appendChild(optionSpan);
            }
            li.appendChild(optionsDiv);
        }

        questionsList.appendChild(li);
    }
}

function renderBrief(brief) {
    briefFields.innerHTML = "";
    checklistItems.innerHTML = "";

    // Sort fields: Confirmed first
    const statusOrder = {
        "Confirmed": 0,
        "Unclear": 1,
        "Needs confirmation": 2,
        "Missing": 3,
    };

    const sortedFields = [...brief.fields].sort((a, b) => {
        return (statusOrder[a.status] || 99) - (statusOrder[b.status] || 99);
    });

    for (const field of sortedFields) {
        const dt = document.createElement("dt");
        dt.textContent = field.label;
        briefFields.appendChild(dt);

        const dd = document.createElement("dd");
        dd.className = `status-${field.status.toLowerCase().replace(" ", "-")}`;
        dd.textContent = field.value;
        briefFields.appendChild(dd);
    }

    // Checklist
    if (brief.checklist && brief.checklist.length > 0) {
        for (const item of brief.checklist) {
            const li = document.createElement("li");
            li.textContent = item;
            checklistItems.appendChild(li);
        }
    } else {
        const li = document.createElement("li");
        li.textContent = "No confirmed items yet";
        li.style.color = "var(--color-text-light)";
        li.style.fontStyle = "italic";
        checklistItems.appendChild(li);
    }
}