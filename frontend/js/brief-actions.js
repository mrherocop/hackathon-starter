/**
 * Brief Actions Module
 * Handles copy, download, and inline editing of brief fields and labels.
 */
export class BriefActions {
    constructor(state, render, toast) {
        this.state = state;
        this.render = render;
        this.toast = toast;
        this.editingEl = null;
        this.originalText = null;
        this.fieldName = null;
        this.editKind = null;
        this.bindEvents();
    }

    bindEvents() {
        const copyBtn = document.getElementById("copy-brief-btn");
        if (copyBtn) {
            copyBtn.addEventListener("click", () => this.copyBrief());
        }

        const downloadBtn = document.getElementById("download-brief-btn");
        if (downloadBtn) {
            downloadBtn.addEventListener("click", () => this.downloadBrief());
        }

        document.addEventListener("click", (e) => {
            if (e.target.closest(".brief-edit-input")) return;
            const editableField = e.target.closest('.brief-field[data-editable="true"]');
            if (editableField) {
                this.startEdit(editableField, "value");
                return;
            }
            const editableLabel = e.target.closest(".brief-field-label[data-field]");
            if (editableLabel) {
                this.startEdit(editableLabel, "label");
            }
        });

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
                this.cancelEdit();
                return;
            }
            if ((e.key === "Enter" || e.key === " ") && !e.target.closest(".brief-edit-input")) {
                const editableField = e.target.closest('.brief-field[data-editable="true"]');
                if (editableField) {
                    e.preventDefault();
                    this.startEdit(editableField, "value");
                    return;
                }
                const editableLabel = e.target.closest(".brief-field-label[data-field]");
                if (editableLabel) {
                    e.preventDefault();
                    this.startEdit(editableLabel, "label");
                }
            }
        });
    }

    startEdit(el, kind) {
        if (this.editingEl) return;

        const fieldName = el.dataset.field;
        const currentValue = kind === "value"
            ? (this.state.editedBriefFields[fieldName] ?? el.dataset.rawValue ?? el.textContent.trim())
            : (this.state.editedBriefLabels[fieldName] ?? el.textContent.trim());

        this.editingEl = el;
        this.originalText = currentValue;
        this.fieldName = fieldName;
        this.editKind = kind;

        const input = document.createElement("input");
        input.type = "text";
        input.value = currentValue;
        input.className = "brief-edit-input";
        input.setAttribute("aria-label", `Edit ${fieldName} ${kind}`);

        el.textContent = "";
        el.appendChild(input);
        input.focus();
        input.select();

        input.addEventListener("blur", () => this.saveEdit());
        input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                this.saveEdit();
            }
        });
    }

    saveEdit() {
        if (!this.editingEl) return;
        const input = this.editingEl.querySelector(".brief-edit-input");
        if (!input) {
            this.cleanupEdit();
            return;
        }

        const newText = input.value.trim();
        if (newText && newText !== this.originalText) {
            if (this.editKind === "value") {
                this.state.editedBriefFields[this.fieldName] = newText;
                const field = this.state.brief?.fields?.find((f) => f.decision_id === this.fieldName);
                const oldVal = field ? field.value : this.originalText;
                const oldStatus = field ? field.status : "Missing";
                if (field) {
                    field.value = newText;
                    field.status = "Needs confirmation";
                }
                this.state.changeLog.push({
                    label: field?.label || this.fieldName,
                    oldStatus,
                    newStatus: "Edited",
                    oldValue: oldVal,
                    newValue: newText,
                    source: "user_edit",
                    time: new Date().toLocaleTimeString(),
                });
            } else {
                this.state.editedBriefLabels[this.fieldName] = newText;
                const field = this.state.brief?.fields?.find((f) => f.decision_id === this.fieldName);
                if (field) field.label = newText;
            }
            this.cleanupEdit();
            this.render.brief(this.state);
            if (typeof this.render.onStateChange === "function") {
                this.render.onStateChange();
            }
            this.toast.show("Brief updated");
        } else {
            const restore = this.originalText;
            this.cleanupEdit();
            this.render.brief(this.state);
            if (!restore) return;
        }
    }

    cancelEdit() {
        if (!this.editingEl) return;
        this.cleanupEdit();
        this.render.brief(this.state);
    }

    cleanupEdit() {
        this.editingEl = null;
        this.originalText = null;
        this.fieldName = null;
        this.editKind = null;
    }

    async copyBrief() {
        const brief = this.state.brief;
        if (!brief || !brief.fields) {
            this.toast.show("No brief to copy");
            return;
        }

        const text = this.formatBriefPlainText(brief);
        try {
            await navigator.clipboard.writeText(text);
            this.toast.show("Brief copied to clipboard");
        } catch (err) {
            this.toast.show("Copy failed: " + err.message);
        }
    }

    formatBriefPlainText(brief) {
        const generatedDate = this.state.generatedDate || new Date().toISOString().split("T")[0];
        const lines = [
            "PROJECT BRIEF",
            "=============",
            "Draft. Items marked To be confirmed were not stated by the client.",
            `Generated: ${generatedDate}`,
            "",
        ];
        for (const field of brief.fields || []) {
            const label = this.state.editedBriefLabels[field.decision_id] || field.label;
            const value = this.state.editedBriefFields[field.decision_id] || field.value;
            const tag = this.state.editedBriefFields[field.decision_id] ? "edited" : field.status;
            lines.push(`${label}: ${value} (${tag})`);
        }
        lines.push("", "Confirmed Checklist:");
        if (brief.checklist && brief.checklist.length > 0) {
            for (const item of brief.checklist) {
                lines.push(`- ${item}`);
            }
        } else {
            lines.push("- No confirmed items yet");
        }
        return lines.join("\n");
    }

    downloadBrief() {
        const brief = this.state.brief;
        if (!brief || !brief.fields) {
            this.toast.show("No brief to download");
            return;
        }

        const text = this.formatBriefForCopy(brief);
        const blob = new Blob([text], { type: "text/markdown" });
        const url = URL.createObjectURL(blob);
        const date = new Date().toISOString().split("T")[0];

        const a = document.createElement("a");
        a.href = url;
        a.download = `brief-${date}.md`;
        a.click();

        URL.revokeObjectURL(url);
        this.toast.show(`Brief downloaded as brief-${date}.md`);
    }

    formatBriefForCopy(brief) {
        const generatedDate = this.state.generatedDate || new Date().toISOString().split("T")[0];
        const lines = [
            "# Project Brief\n",
            "> Draft. Items marked To be confirmed were not stated by the client.\n",
            `*Generated: ${generatedDate}*\n`,
        ];

        for (const field of brief.fields || []) {
            const label = this.state.editedBriefLabels[field.decision_id] || field.label;
            const value = this.state.editedBriefFields[field.decision_id] || field.value;
            const tag = this.state.editedBriefFields[field.decision_id] ? "edited" : field.status;
            lines.push(`- **${label}:** ${value} (${tag})`);
        }

        lines.push("\n## Confirmed Checklist");
        if (brief.checklist && brief.checklist.length > 0) {
            for (const item of brief.checklist) {
                lines.push(`- [x] ${item}`);
            }
        } else {
            lines.push("- No confirmed items yet");
        }

        lines.push("\n---\n*Generated by BriefReady*");
        return lines.join("\n");
    }
}
