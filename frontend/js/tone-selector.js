/**
 * Tone Selector Module
 * Handles Professional / Friendly / Direct tone formatting for brief display.
 */
export class ToneSelector {
    constructor(state, render, toast) {
        this.state = state;
        this.render = render;
        this.toast = toast;
        this.currentTone = "professional";
        this.selectElement = document.getElementById("tone-selector");
        this.bindEvents();
    }

    bindEvents() {
        if (this.selectElement) {
            this.selectElement.addEventListener("change", (e) => {
                this.setTone(e.target.value);
            });
        }
    }

    setTone(tone) {
        if (!["professional", "friendly", "direct"].includes(tone)) {
            return;
        }
        this.currentTone = tone;
        this.state.briefTone = tone;
        this.render.brief(this.state);
        if (this.selectElement) {
            this.selectElement.value = tone;
        }
        this.toast.show(`Tone: ${tone.charAt(0).toUpperCase() + tone.slice(1)}`);
    }

    getTone() {
        return this.currentTone;
    }

    formatValue(fieldName, value, status) {
        if (!value || value === "To be confirmed" || status !== "Confirmed") {
            return value || "To be confirmed";
        }
        if (this.currentTone === "friendly") {
            return `Confirmed as: ${value}`;
        }
        if (this.currentTone === "direct") {
            return value;
        }
        return value;
    }

    getFieldLabel(decisionId, fallbackLabel) {
        const directLabels = {
            "core.deliverable": "Deliverable",
            "core.deadline": "Deadline",
            "core.budget": "Budget",
            "core.revisions": "Revisions",
            "core.content_owner": "Content",
            "core.definition_of_done": "Done criteria",
            "core.scope_boundary": "Excluded",
            "web.page_count": "Pages",
            "web.features": "Features",
            "web.design_style": "Style",
            "web.tech_stack": "Stack",
        };
        const friendlyLabels = {
            "core.deliverable": "What we are building",
            "core.deadline": "Target launch",
            "core.budget": "Budget range",
            "core.revisions": "Revision rounds",
            "core.content_owner": "Who provides content",
            "core.definition_of_done": "What done looks like",
            "core.scope_boundary": "What is out of scope",
            "web.page_count": "Number of pages",
            "web.features": "Features needed",
            "web.design_style": "Look and feel",
            "web.tech_stack": "Tech stack",
        };
        if (this.currentTone === "friendly" && friendlyLabels[decisionId]) {
            return friendlyLabels[decisionId];
        }
        if (this.currentTone === "direct" && directLabels[decisionId]) {
            return directLabels[decisionId];
        }
        return fallbackLabel || decisionId;
    }
}
