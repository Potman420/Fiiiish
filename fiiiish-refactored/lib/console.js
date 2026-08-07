/**
 * Debug Console Module
 * Handles logging, command execution, and console UI interactions
 */

"use strict";

const Con = {
    out: null,
    inp: null,
    el: null,
    filters: { info: true, warn: true, error: true, test: true },
    history: [],
    hIdx: -1,
    commands: {},

    init() {
        this.out = document.getElementById('consoleOut');
        this.inp = document.getElementById('consoleIn');
        this.el = document.getElementById('console');

        // Filter checkboxes
        document.querySelectorAll('#consoleFilters input').forEach(cb => {
            cb.addEventListener('change', () => {
                this.filters[cb.dataset.f] = cb.checked;
                this.applyFilters();
            });
        });

        // Buttons
        document.getElementById('consoleClear').addEventListener('click', () => this.clear());
        document.getElementById('consoleClose').addEventListener('click', () => this.hide());
        document.getElementById('consoleOpen').addEventListener('click', () => this.show());

        // Quick command buttons
        document.querySelectorAll('#consoleQuick button').forEach(b => {
            b.addEventListener('click', () => this.exec(b.dataset.cmd));
        });

        // Input handling
        this.inp.addEventListener('keydown', e => {
            if (e.key === 'Enter') {
                const v = this.inp.value;
                this.inp.value = '';
                if (v.trim()) {
                    this.history.push(v);
                    this.hIdx = this.history.length;
                    this.exec(v);
                }
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (this.hIdx > 0) {
                    this.hIdx--;
                    this.inp.value = this.history[this.hIdx] || '';
                }
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (this.hIdx < this.history.length) {
                    this.hIdx++;
                    this.inp.value = this.history[this.hIdx] || '';
                }
            }
        });

        // Global shortcuts
        window.addEventListener('keydown', e => {
            if (e.key === '`' || e.key === '~' || e.key === 'F2') {
                e.preventDefault();
                this.toggle();
            }
        });

        // Error handlers
        window.addEventListener('error', e => this.log('error', 'UNCAUGHT: ' + e.message + ' (line ' + e.lineno + ')'));
        window.addEventListener('unhandledrejection', e => this.log('error', 'PROMISE: ' + ((e.reason && e.reason.message) || e.reason)));
    },

    show() {
        this.el.classList.remove('hidden');
        document.getElementById('consoleOpen').classList.add('hidden');
    },

    hide() {
        this.el.classList.add('hidden');
        document.getElementById('consoleOpen').classList.remove('hidden');
    },

    toggle() {
        this.el.classList.contains('hidden') ? this.show() : this.hide();
    },

    clear() {
        this.out.innerHTML = '';
    },

    applyFilters() {
        for (const f in this.filters)
            this.out.classList.toggle('hide-' + f, !this.filters[f]);
    },

    log(level, msg) {
        const d = document.createElement('div');
        d.className = 'cl c-' + level;
        const t = new Date().toTimeString().slice(0, 8);
        d.textContent = '[' + t + '] ' + msg;
        this.out.appendChild(d);
        while (this.out.children.length > 400) this.out.firstChild.remove();
        this.out.scrollTop = this.out.scrollHeight;
        (level === 'error' ? console.error : level === 'warn' ? console.warn : console.log)('[ECOSYS][' + level + ']', msg);
    },

    info(m) { this.log('info', m); },
    warn(m) { this.log('warn', m); },
    error(m) { this.log('error', m); },
    test(m) { this.log('test', m); },

    cmd(name, desc, fn) {
        this.commands[name] = { desc, fn };
    },

    exec(input) {
        this.log('info', '› ' + input);
        const parts = input.trim().split(/\s+/);
        const name = (parts.shift() || '').toLowerCase();
        if (!name) return;
        const c = this.commands[name];
        if (!c) {
            this.error('Unknown command "' + name + '". Type "help".');
            return;
        }
        try {
            const r = c.fn(parts);
            if (r !== undefined && r !== '') this.info(String(r));
        } catch (e) {
            this.error('Command "' + name + '" failed: ' + e.message);
            if (e.stack) this.error('   at ' + (e.stack.split('\n')[1] || '').trim());
        }
    }
};
