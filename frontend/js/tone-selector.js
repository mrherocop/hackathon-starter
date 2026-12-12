/**
 * Tone Selector Module
 * Handles Professional / Friendly / Direct tone formatting for brief display
 */
export class ToneSelector {
    constructor(state, render, toast) {
        this.state = state;
        this.render = render;
        this.toast = toast;
        this.currentTone = 'professional';
        this.selectElement = document.getElementById('tone-selector');
        this.bindEvents();
    }

    bindEvents() {
        if (this.selectElement) {
            this.selectElement.addEventListener('change', (e) => {
                this.setTone(e.target.value);
            });
        }
    }

    setTone(tone) {
        if (!['professional', 'friendly', 'direct'].includes(tone)) {
            return;
        }

        this.currentTone = tone;
        this.state.briefTone = tone;

        // Re-render brief with new tone
        this.render.brief(this.state);

        // Update select element
        if (this.selectElement) {
            this.selectElement.value = tone;
        }

        this.toast.show(`Tone: ${tone.charAt(0).toUpperCase() + tone.slice(1)}`);
    }

    getTone() {
        return this.currentTone;
    }

    /**
     * Apply tone formatting to a brief field value
     * @param {string} fieldName - The brief field name
     * @param {string} value - The raw value
     * @returns {string} - Tone-formatted value
     */
    formatValue(fieldName, value) {
        if (!value) return value;

        switch (this.currentTone) {
            case 'friendly':
                return this.friendlyFormat(fieldName, value);
            case 'direct':
                return this.directFormat(fieldName, value);
            case 'professional':
            default:
                return this.professionalFormat(fieldName, value);
        }
    }

    professionalFormat(fieldName, value) {
        // Professional: clear, structured, formal
        const formats = {
            project_type: v => `Project Type: ${v}`,
            core_goal: v => `Objective: ${v}`,
            target_audience: v => `Target Audience: ${v}`,
            key_features: v => Array.isArray(v) ? v.map(f => `• ${f}`).join('\n') : `• ${v}`,
            tech_stack: v => `Technology Stack: ${v}`,
            timeline: v => `Timeline: ${v}`,
            budget_range: v => `Budget: ${v}`,
            notes: v => `Notes: ${v}`
        };
        return formats[fieldName] ? formats[fieldName](value) : value;
    }

    friendlyFormat(fieldName, value) {
        // Friendly: conversational, warm, approachable
        const formats = {
            project_type: v => `We're building a ${v.toLowerCase()}`,
            core_goal: v => `Our goal: ${v}`,
            target_audience: v => `For: ${v}`,
            key_features: v => Array.isArray(v)
                ? v.map(f => `✨ ${f}`).join('\n')
                : `✨ ${v}`,
            tech_stack: v => `We'll use: ${v}`,
            timeline: v => `We're aiming for: ${v}`,
            budget_range: v => `Budget range: ${v}`,
            notes: v => `By the way: ${v}`
        };
        return formats[fieldName] ? formats[fieldName](value) : value;
    }

    directFormat(fieldName, value) {
        // Direct: concise, action-oriented, minimal
        const formats = {
            project_type: v => v,
            core_goal: v => v,
            target_audience: v => v,
            key_features: v => Array.isArray(v) ? v.join(', ') : v,
            tech_stack: v => v,
            timeline: v => v,
            budget_range: v => v,
            notes: v => v
        };
        return formats[fieldName] ? formats[fieldName](value) : value;
    }

    /**
     * Get the label for a field in current tone
     */
    getFieldLabel(fieldName) {
        const labels = {
            professional: {
                project_type: 'Project Type',
                core_goal: 'Objective',
                target_audience: 'Target Audience',
                key_features: 'Key Features',
                tech_stack: 'Technology Stack',
                timeline: 'Timeline',
                budget_range: 'Budget',
                notes: 'Notes'
            },
            friendly: {
                project_type: 'What we\'re building',
                core_goal: 'Our goal',
                target_audience: 'Who it\'s for',
                key_features: 'What it does',
                tech_stack: 'Tools we\'ll use',
                timeline: 'When it\'s ready',
                budget_range: 'Budget range',
                notes: 'Extra notes'
            },
            direct: {
                project_type: 'Type',
                core_goal: 'Goal',
                target_audience: 'Audience',
                key_features: 'Features',
                tech_stack: 'Stack',
                timeline: 'Timeline',
                budget_range: 'Budget',
                notes: 'Notes'
            }
        };
        return labels[this.currentTone]?.[fieldName] || fieldName;
    }
}