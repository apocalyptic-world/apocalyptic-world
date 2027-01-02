/**
 * Repeatable home sex events (0.94): Night Shift, She's Watching, Rivals, The Painter.
 * All use generic adult guests (never characters or slaves) and hand over to the normal sex system.
 *
 * State: $player.sexEvents = {
 *   last: { nightShift, watching, rivals, painter }   day each event last ran
 *   watcher: { id, name, day }                         the guest who watched at the door (She's Watching #2 waits for her)
 *   grudge: { [npcId]: day }                           the woman the MC turned down in Rivals
 *   paintings: [{ id, name, pose, day }]               The Painter: newest one hangs over the bed
 * }
 * Triggers: Wood cabin.tw (Night Shift, Rivals, The Painter), Bedroom.tw (She's Watching).
 */
setup.sexEvents = {
    GAP: { nightShift: 6, watching: 6, rivals: 8, painter: 25 },
    GRUDGE_DAYS: 10,
    PAINTER_MIN_DAY: 25,

    PAINT_POSES: {
        chaise: { label: 'Reclining on the bed', text: 'lying on her side across the bed, one arm under her head, nothing on but the lamplight' },
        bath: { label: 'At the wash tub', text: 'standing in the wash tub with her back half turned, wringing out her hair' },
        chair: { label: 'In the chair by the fire', text: 'sitting in the chair by the fire with one knee drawn up, looking straight out of the canvas' }
    },

    state() {
        const p = variables().player;
        p.sexEvents ??= {};
        p.sexEvents.last ??= {};
        p.sexEvents.grudge ??= {};
        p.sexEvents.paintings ??= [];
        return p.sexEvents;
    },

    ready(key) {
        const last = this.state().last[key];
        return last === undefined || variables().game.day >= last + (this.GAP[key] ?? 7);
    },

    mark(key) {
        this.state().last[key] = variables().game.day;
    },

    /** an adult guest woman who is home, free and would sleep with the MC */
    eligible(g, minRel = 40) {
        if (!g || g.gender !== setup.GENDER.WOMAN || !(g.likesGuys ?? false) || (g.relationship ?? 0) < minRel) return false;
        if (setup.getAge(g) < 18 || typeof g.sick !== 'undefined' || g.location === 'school') return false;
        if ((g.traits ?? []).includes('feral') || g.chastityBelt === true) return false;
        return setup.Tangle.eligible(g);
    },

    /** $guests indices passing eligible(), optionally only the ones not at work */
    women(minRel = 40, homeOnly = true) {
        const v = variables();
        const out = [];
        (v.guests ?? []).forEach((g, i) => {
            if (!this.eligible(g, minRel)) return;
            if (homeOnly && setup.isAtWork && setup.isAtWork(g, v.weather)) return;
            out.push(i);
        });
        return out;
    },

    guestIndexById(id) {
        return (variables().guests ?? []).findIndex(g => g && g.id === id);
    },

    addRel(npc, n) {
        npc.relationship = Math.max(0, Math.min((npc.relationship ?? 0) + n, 100));
    },

    addHorny(npc, n) {
        npc.horny = Math.max(0, Math.min((npc.horny ?? 0) + n, 100));
    },

    /* ---------- Night Shift ---------- */

    /** women on guard duty tonight (guards are always home, so no work check) */
    nightShiftGuards() {
        const v = variables();
        return setup.getPersonsForLocation(v.guests ?? [], 'guard').filter(i => this.eligible(v.guests[i], 40));
    },

    /** the guard of this Night Shift, found by id: the sex scene and fights clear $guestId. Also sets $guestId back. */
    nightShiftGirl() {
        const i = this.guestIndexById(this.state().nightShiftId);
        if (i < 0) return null;
        variables().guestId = i;
        return variables().guests[i];
    },

    nightShiftReady() {
        return this.ready('nightShift') && this.nightShiftGuards().length > 0;
    },

    /* ---------- She's Watching ---------- */

    /** a partner (rel 50+) and a different woman to watch (rel 30+, any taste: watching is not sleeping with him) */
    watchingPick() {
        const partners = this.women(50);
        if (!partners.length) return null;
        const partner = partners.random();
        const watchers = this.women(30).filter(i => i !== partner);
        if (!watchers.length) return null;
        return { partner, watcher: watchers.random() };
    },

    /** the second half: the woman who watched last time is now the one behind a door */
    watcherIndex() {
        const w = this.state().watcher;
        if (!w) return -1;
        const i = this.guestIndexById(w.id);
        return i >= 0 && this.eligible(variables().guests[i], 30) ? i : -1;
    },

    watchingReady() {
        return this.ready('watching') && (this.watcherIndex() >= 0 || this.women(50).length >= 1 && this.women(30).length >= 2);
    },

    rememberWatcher(npc) {
        this.state().watcher = { id: npc.id, name: npc.name, day: variables().game.day };
    },

    forgetWatcher() {
        delete this.state().watcher;
    },

    /* ---------- Rivals ---------- */

    grudge(npc) {
        const d = this.state().grudge[npc.id];
        return d !== undefined && variables().game.day < d + this.GRUDGE_DAYS;
    },

    setGrudge(npc) {
        this.state().grudge[npc.id] = variables().game.day;
    },

    clearGrudge(npc) {
        delete this.state().grudge[npc.id];
    },

    /** two women rel 50+; one who holds a grudge goes first so she can say so */
    rivalsPick() {
        const list = this.women(50);
        if (list.length < 2) return null;
        const v = variables();
        const sore = list.filter(i => this.grudge(v.guests[i]));
        const a = sore.length ? sore.random() : list.random();
        const b = list.filter(i => i !== a).random();
        return { a, b };
    },

    rivalsReady() {
        return this.ready('rivals') && this.women(50).length >= 2;
    },

    /* ---------- The Painter ---------- */

    painterReady() {
        return variables().game.day >= this.PAINTER_MIN_DAY && this.ready('painter') && this.women(40).length > 0;
    },

    paintings() {
        return this.state().paintings;
    },

    /** the newest painting hangs over the bed, the older ones lean against the wall */
    hanging() {
        const p = this.paintings();
        return p.length ? p[p.length - 1] : null;
    },

    paint(npc, pose) {
        this.paintings().push({ id: npc.id, name: npc.name, pose, day: variables().game.day });
    }
};
