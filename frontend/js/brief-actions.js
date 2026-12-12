/**
 * Brief Actions Module
 * Handles copy, download, and inline editing of brief fields
 */
export class BriefActions {
    constructor(state, render, toast) {
        this.state = state;
        this.render = render;
        this.toast = toast;
        this.bindEvents();
    }

    bindEvents() {
        // Copy brief button
        const copyBtn = document.getElementById('copy-brief-btn');
        if (copyBtn) {
            copyBtn.addEventListener('click', () => this.copyBrief());
        }

        // Download brief button
        const downloadBtn = document.getElementById('download-brief-btn');
        if (downloadBtn) {
            downloadBtn.addEventListener('click', () => this.downloadBrief());
        }

        // Inline editing for brief fields
        document.addEventListener('click', (e) => {
            const editable = e.target.closest('.brief-field[data-editable="true"]');
            if (editable) {
                this.startEdit(editable);
            }
        });

        // Handle blur/enter to save edit
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.cancelEdit();
            }
        });
    }

    startEdit(el) {
        if (this.editingEl) return; // Only one edit at a time

        const fieldName = el.dataset.field;
        const currentText = el.textContent.trim();

        // Store original
        this.editingEl = el;
        this.originalText = currentText;
        this.fieldName = fieldName;

        // Replace with input
        const input = document.createElement('input');
        input.type = 'text';
        input.value = currentText;
        input.className = 'brief-edit-input';
        input.dataset.field = fieldName;

        el.textContent = '';
        el.appendChild(input);
        input.focus();
        input.select();

        // Save on blur or Enter
        input.addEventListener('blur', () => this.saveEdit());
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.saveEdit();
            }
        });
    }

    saveEdit() {
        if (!this.editingEl) return;

        const input = this.editingEl.querySelector('.brief-edit-input');
        if (!input) return;

        const newText = input.value.trim();

        if (newText !== this.originalText) {
            // Update state
            this.state.editedBriefFields[this.fieldName] = newText;

            // Update UI with user-edit badge
            this.editingEl.textContent = newText;
            this.editingEl.classList.add('user-edited');

            const badge = document.createElement('span');
            badge.className = 'user-edit-badge';
            badge.textContent = 'user edit';
            this.editingEl.appendChild(badge);

            // Re-render brief to keep in sync
            this.render.brief(this.state);
            this.toast.show('Field updated');
        } else {
            this.editingEl.textContent = this.originalText;
        }

        this.cleanupEdit();
    }

    cancelEdit() {
        if (!this.editingEl) return;
        this.editingEl.textContent = this.originalText;
        this.cleanupEdit();
    }

    cleanupEdit() {
        this.editingEl = null;
        this.originalText = null;
        this.fieldName = null;
    }

    async copyBrief() {
        const brief = this.state.brief;
        if (!brief) {
            this.toast.show('No brief to copy');
            return;
        }

        const text = this.formatBriefForCopy(brief);

        try {
            await navigator.clipboard.writeText(text);
            this.toast.show('Brief copied to clipboard');
        } catch (err) {
            this.toast.show('Copy failed: ' + err.message);
        }
    }

    downloadBrief() {
        const brief = this.state.brief;
        if (!brief) {
            this.toast.show('No brief to download');
            return;
        }

        const text = this.formatBriefForCopy(brief);
        const blob = new Blob([text], { type: 'text/markdown' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = 'brief.md';
        a.click();

        URL.revokeObjectURL(url);
        this.toast.show('Brief downloaded as brief.md');
    }

    formatBriefForCopy(brief) {
        const lines = ['# Project Brief\n'];

        if (brief.project_type) {
            lines.push(`**Project Type:** ${brief.project_type}\n`);
        }
        if (brief.core_goal) {
            lines.push(`**Core Goal:** ${brief.core_goal}\n`);
        }
        if (brief.target_audience) {
            lines.push(`**Target Audience:** ${brief.target_audience}\n`);
        }
        if (brief.key_features && brief.key_features.length) {
            lines.push('**Key Features:**');
            brief.key_features.forEach(f => lines.push(`- ${f}`));
            lines.push('');
        }
        if (brief.tech_stack) {
            lines.push(`**Tech Stack:** ${brief.tech_stack}\n`);
        }
        if (brief.timeline) {
            lines.push(`**Timeline:** ${brief.timeline}\n`);
        }
        if (brief.budget_range) {
            lines.push(`**Budget Range:** ${brief.budget_range}\n`);
        }
        if (brief.notes) {
            lines.push(`**Notes:** ${brief.notes}\n`);
        }

        lines.push('---\n');
        lines.push('*Generated by BriefReady*');

        return lines.join('\n');
    }
}