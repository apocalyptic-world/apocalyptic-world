/**
 * Bandit Girls: Cass, Pip and Lola block the road (on foot or by car) and want caps. Pay, fight or seduce them; they
 * remember it the next time. After two nights with the MC, Cass turns up at the gate and asks to stay.
 *
 * State: $player.banditGirls = {
 *   girls    { cass, pip, lola } NPCs, made at the first meeting
 *   met      number of meetings, lastDay the day of the last one
 *   mood     how the last meeting ended: 'paid' | 'lost' | 'released' | 'slept' | 'refused'
 *   nights   nights with Cass, price this meeting's toll, back where the trip started ('Outside' | 'Garage')
 *   with     names of the girls in the current scene
 *   over     why the gang is gone: 'broken' (one killed or captured) | 'joined' | 'sent_away' | 'baby'
 * }
 * Triggers: Explore.tw, Car - Explore.tw, <<wakeUp>> (Cass at the gate). Passages: views/explore/Explore event - bandit girls.tw
 */
setup.banditGirls = {
    MIN_DAY: 10,
    GAP: 10,
    GATE_AFTER: 3,

    state() { return (variables().player.banditGirls ??= { met: 0, nights: 0 }); },
    girl(key) { return this.state().girls?.[key]; },

    ready() {
        const s = this.state(), v = variables();
        if (s.over || v.game.day < this.MIN_DAY || (s.lastDay !== undefined && v.game.day < s.lastDay + this.GAP)) return false;
        this.checkBabies();
        return !s.over;
    },

    /** a girl the MC got pregnant has already come to the gate on her own (Event - Stranger returns): the gang is done */
    checkBabies() {
        const s = this.state(), waiting = variables().pregnantStrangers ?? [];
        for (const g of Object.values(s.girls ?? {})) {
            if (g.pregnancy_encounter_day !== undefined && !waiting.some(w => w && w.id === g.id)) s.over = 'baby';
        }
    },

    /** turns a fresh <<newgirl>> into one of the three */
    cast(npc, key) {
        const LOOKS = {
            cass: { name: 'Cass', race: 'white', naturalHair: 'ginger', hair: 'ginger', eyes: 'green', age: 35, strength: 45 },
            pip: { name: 'Pip', race: 'white', naturalHair: 'blonde', hair: 'blonde', eyes: 'blue', age: 25, strength: 25 },
            lola: { name: 'Lola', race: 'latina', naturalHair: 'black', hair: 'black', eyes: 'brown', age: 30, strength: 40 }
        };
        const { age, ...look } = LOOKS[key];
        const g = Object.assign(clone(npc), look);
        g.birthDate = setup.getBirthDate(age);
        g.likesGuys = true;
        g.virgin = false;
        g.relationship = 10;
        g.traits = (g.traits ?? []).filter(t => !['feral', 'pacifist', 'infertile'].includes(t));
        g.pregnancy_encounter_place = 'bandits';
        delete g.location;
        delete g.chastityBelt;
        (this.state().girls ??= {})[key] = g;
    },

    meet(back) {
        const s = this.state(), v = variables();
        s.met++;
        s.lastDay = v.game.day;
        s.back = back;
        s.price = Math.max(30, Math.min(300, Math.round((v.player.money ?? 0) * 0.3 / 5) * 5));
    },

    chance() {
        const s = this.state(), p = variables().player;
        const bonus = s.mood === 'slept' ? 40 : s.mood === 'lost' ? -10 : 0;
        return Math.max(10, Math.min(90, 30 + Math.floor((p.sexp ?? 0) / 2) + (setup.perks.val('smooth_talker') ?? 0) + bonus));
    },

    /** copies for a fight, so hp and fight flags stay off the stored girls */
    enemies() {
        return ['cass', 'lola', 'pip'].map(k => {
            const g = clone(this.girl(k));
            if (k === 'cass') g.inventory = { knife: 1 };
            return g;
        });
    },

    /** after a won fight: true when all three walked away from it */
    allFree() {
        const ids = Object.values(this.state().girls).map(g => g.id), f = variables().prevFight;
        const gone = [...(f?.killedEnemies ?? []), ...(variables().slaves ?? [])].some(n => n && ids.includes(n.id));
        if (gone) this.state().over = 'broken';
        return !gone;
    },

    /** the sex menu works on $tmpGirl / $tmpGirl2: take what happened there back to the stored girls */
    sync() {
        const s = this.state(), v = variables();
        for (const n of [v.tmpGirl, v.tmpGirl2]) {
            const key = n && Object.keys(s.girls).find(k => s.girls[k].id === n.id);
            if (key) s.girls[key] = clone(n);
        }
    },

    gateReady() {
        const s = this.state(), v = variables();
        if (s.over || s.nights < 2 || v.game.day < s.lastDay + this.GATE_AFTER || !setup.guestRoom.hasRoom()) return false;
        this.checkBabies();
        return !s.over;
    },

    join() {
        const s = this.state(), v = variables(), g = clone(s.girls.cass);
        if (g.pregnancy !== undefined && g.pregnancy_encounter_day !== undefined) {
            g.pregnancy = Math.min(260, Math.max(0, v.game.day - g.pregnancy_encounter_day));
        }
        v.pregnantStrangers = (v.pregnantStrangers ?? []).filter(w => w && w.id !== g.id);
        delete g.pregnancy_encounter_day;
        delete g.pregnancy_encounter_place;
        delete g.location;
        g.capture = false;
        g.relationship = Math.max(g.relationship ?? 0, 50);
        g.happy = Math.max(g.happy ?? 0, 40);
        v.guests.push(g);
        setup.npc.addHistory(g, 'invited');
        s.over = 'joined';
    }
};
