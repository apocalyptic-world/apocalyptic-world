/**
 * Interrogation: now and then a defeated random enemy "knows something". Tie them up,
 * bring them to the basement and make them talk (Threaten / Beat / Bribe / Seduce).
 * What they give up: nothing, caps, a stash lead, a bandit camp lead (raid it) or a hostile
 * settlement on the world map. Liars hand out fake leads.
 * Leads live in $game.leads and are followed from the Outside page.
 */
setup.interrogation = {
    INTEL_CHANCE: 30,      /* % of won fights against random enemies where one of them knows something */
    MIN_DAY: 8,
    LEAD_DAYS: 7,          /* a lead goes cold after this many days */
    MAX_LEADS: 3,
    BRIBE_CAPS: 30,
    BRIBE_FOOD: 5,
    BEAT_PASS_OUT: 15,
    BEAT_DIES: 5,
    LEAD_ENERGY: 20,
    LEAD_HOURS: 2,
    CAMP_XP: 30,
    CAMP_GOLD_MAG: 25,
    HOSTILE_TYPES: ['raider_camp', 'prison_colony', 'biker_gang', 'scavenger_den', 'cult_compound'],
    /* weights of what a talking captive gives up */
    OUTCOMES: { nothing: 15, caps: 20, stash: 25, camp: 25, settlement: 15 },

    /** Fight - won: maybe mark one living random enemy (the Leader if there is one) as knowing something. */
    rollIntel(defeated, day) {
        if ((day ?? 0) < this.MIN_DAY || !setup.percentageChance(this.INTEL_CHANCE)) return null;
        const pool = (defeated ?? []).filter(e => e.wasRolled && !e.killed && !e.cantKill && setup.getAge(e) >= 18);
        if (!pool.length) return null;
        const npc = pool.find(e => e.archetype === 'leader') ?? pool.random();
        npc.knowsIntel = true;
        return npc;
    },

    /** Odds (%) that the captive tells the truth for each approach. */
    odds(approach, npc) {
        const p = State.variables.player;
        const sub = npc.sub ?? 0;
        if (approach === 'threaten') return Math.min(85, 30 + Math.floor((p.strength ?? 0) / 10) + Math.floor(Math.max(p.reputation ?? 0, 0) / 5) + Math.floor(sub / 4));
        if (approach === 'beat') return Math.min(90, 55 + Math.floor((p.strength ?? 0) / 8));
        if (approach === 'bribe') return 75;
        if (approach === 'seduce') return Math.min(85, 30 + Math.floor((p.sexp ?? 0) / 2) + (setup.perks.val('smooth_talker') ?? 0));
        return 0;
    },

    canSeduce(npc) {
        return [0, 2].includes(npc.gender) && (npc.likesGuys ?? true);
    },

    askedToday(npc) {
        return npc.intelAskedDay === (State.variables.game.day ?? 0);
    },

    /**
     * One attempt. Returns { result: 'truth'|'lie'|'silent'|'out'|'dead', outcome?, lead?, caps?, settlement? }.
     * 'silent' and 'out' leave the intel for tomorrow; 'truth' and 'lie' use it up.
     */
    attempt(approach, npc) {
        npc.intelAskedDay = State.variables.game.day ?? 0;
        if (approach === 'beat') {
            if (setup.percentageChance(this.BEAT_DIES)) return { result: 'dead' };
            if (setup.percentageChance(this.BEAT_PASS_OUT)) return { result: 'out' };
        }
        if (setup.percentageChance(this.odds(approach, npc))) {
            delete npc.knowsIntel;
            return Object.assign({ result: 'truth' }, this.reveal(npc));
        }
        /* failed: they either keep quiet or feed you a lie (bribed people lie less) */
        if (setup.percentageChance(approach === 'bribe' ? 30 : 50)) {
            delete npc.knowsIntel;
            const type = setup.percentageChance(50) ? 'stash' : 'camp';
            return { result: 'lie', outcome: type, lead: this.addLead(type, npc, true) };
        }
        return { result: 'silent' };
    },

    pickOutcome() {
        const entries = Object.entries(this.OUTCOMES);
        let r = Math.random() * entries.reduce((a, [, w]) => a + w, 0);
        for (const [k, w] of entries) {
            r -= w;
            if (r < 0) return k;
        }
        return 'nothing';
    },

    /** The truth: apply what they gave up. */
    reveal(npc) {
        const outcome = this.pickOutcome();
        if (outcome === 'caps') {
            const caps = randomInteger(30, 80);
            State.variables.player.money += caps;
            return { outcome, caps };
        }
        if (outcome === 'stash' || outcome === 'camp') return { outcome, lead: this.addLead(outcome, npc, false) };
        if (outcome === 'settlement') {
            const g = State.variables.game;
            const wasLocked = !g.worldMapUnlocked;
            const s = this.revealHostile();
            return s ? { outcome, settlement: { name: s.name, unlockedMap: wasLocked && !!g.worldMapUnlocked, noVehicle: !g.worldMapUnlocked } } : { outcome: 'camp', lead: this.addLead('camp', npc, false) };
        }
        if (setup.percentageChance(50)) {
            const zone = setup.expedition.revealZone();
            if (zone) return { outcome: 'zone', zone: setup.expedition.ZONES[zone].name };
        }
        return { outcome: 'nothing' };
    },

    /**
     * An undiscovered hostile settlement, or a new one; unlocks the world map when it was still locked.
     * Without the garage the map stays locked (nothing to drive there): the settlement is still discovered,
     * so it is waiting on the map once the car's first-settlement event opens it.
     */
    revealHostile() {
        const g = State.variables.game;
        const day = g.day ?? 1;
        const list = setup.settlements.getAll();
        let s = list.find(x => !x.discovered && !x.destroyed && this.HOSTILE_TYPES.includes(x.type));
        if (!s) {
            if (list.length >= 20) return null; /* the map is full: reveal() turns this into a camp lead */
            s = setup.settlements.add({ type: this.HOSTILE_TYPES.random() });
        }
        if (s.relationship > -60) s.relationship = -65;
        setup.settlements.discover(s, day);
        setup.settlements.logEvent(s, 'Location given up by a captive under questioning');
        setup.settlements.save(setup.settlements.getAll());
        if (!g.worldMapUnlocked && (g.location.garage ?? false)) {
            g.worldMapUnlocked = true;
            g.location.world = true;
        }
        return s;
    },

    leads() {
        const g = State.variables.game;
        g.leads ??= [];
        const day = g.day ?? 0;
        g.leads = g.leads.filter(l => l.expires >= day);
        return g.leads;
    },

    addLead(type, npc, fake) {
        const list = this.leads();
        const day = State.variables.game.day ?? 0;
        const lead = { id: 'lead_' + randomInteger(100000, 999999), type, from: npc?.name ?? 'a captive', day, expires: day + this.LEAD_DAYS, fake: !!fake };
        list.push(lead);
        while (list.length > this.MAX_LEADS) list.shift();
        return lead;
    },

    get(id) {
        return this.leads().find(l => l.id === id) ?? null;
    },

    remove(id) {
        const g = State.variables.game;
        g.leads = (g.leads ?? []).filter(l => l.id !== id);
    },

    label(lead) {
        return lead.type === 'camp' ? 'Bandit camp' : 'Hidden stash';
    },

    daysLeft(lead) {
        return Math.max(0, lead.expires - (State.variables.game.day ?? 0));
    },

    /** Stash loot: caps plus a few supplies; a spare magazine now and then. Returns HTML lines. */
    stashLoot() {
        const v = State.variables;
        const caps = randomInteger(20, 60);
        v.player.money += caps;
        const lines = [caps + ' caps'];
        const pool = [['food', 3, 6], ['rope', 1, 3], ['bandage', 1, 2], ['cloth', 2, 4], ['metal', 2, 5], ['glass', 1, 3], ['fuel', 1, 1]];
        for (const [item, min, max] of pool.shuffle().slice(0, randomInteger(2, 3))) {
            const n = randomInteger(min, max);
            v.backpack.pickup(item, n);
            lines.push(n + ' ' + (Item.get(item)?.name ?? item.replace(/_/g, ' ')).trim());
        }
        const mag = setup.magazines.maybeFind(10);
        if (mag) lines.push('an old magazine, ' + mag.text);
        return lines;
    },

    /** Camp loot after the raid. Returns HTML lines. */
    campLoot() {
        const v = State.variables;
        const caps = randomInteger(60, 150);
        v.player.money += caps;
        const lines = [caps + ' caps'];
        const pool = [['food', 5, 10], ['bullet_revolver', 5, 12], ['rope', 2, 4], ['bandage', 2, 3], ['metal', 4, 8], ['fuel', 1, 2], ['knife', 1, 1]];
        for (const [item, min, max] of pool.shuffle().slice(0, randomInteger(3, 4))) {
            const n = randomInteger(min, max);
            v.backpack.pickup(item, n);
            lines.push(n + ' ' + (Item.get(item)?.name ?? item.replace(/_/g, ' ')).trim());
        }
        const mag = setup.magazines.maybeFind(this.CAMP_GOLD_MAG, true);
        if (mag) lines.push('an old magazine, ' + mag.text);
        return lines;
    }
};
