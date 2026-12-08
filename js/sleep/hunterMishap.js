/**
 * Hunting accidents: each hunter who went out tonight has a (drunk / 3)% chance, plus 10% if careless, to shoot
 * one of the other hunters out with her by accident, who is laid up for 3-5 days and thinks 3-5 less of her
 * (1-2 if the shooter is compassionate, or the one shot resilient or friendly). Neither of them brings their
 * haul home: it's taken back out of the stores and their hunting lines in the morning report.
 *
 * processNpc records who went out (went) and what each brought back (brought); resolve() runs after the guest
 * loop, so the injury isn't ticked down tonight. Drunk is read from setup.slumberParty's snapshot, as processNpc
 * resets it. The messages go in the morning report's hunter section, with the other hunting news.
 */
setup.hunterMishap = {
    DRUNK_DIVISOR: 3,
    CARELESS: 10,
    DAYS: [3, 5],
    GRUDGE: [3, 5],
    GRUDGE_SOFT: [1, 2],

    out: [],
    hauls: {},

    /** Call before the nightly NPC loops. */
    beginNight: function () {
        this.out = [];
        this.hauls = {};
    },

    /** processNpc: npc went out hunting tonight */
    went: function (npc) {
        this.out.push(npc.id);
    },

    /** processNpc: what npc brought home, already in the stores, and the morning report line that says so */
    brought: function (npc, item, count, message) {
        this.hauls[npc.id] = { item, count, message };
    },

    /** After the guest loop and its removals */
    resolve: function () {
        const hunters = this.out
            .map(id => (variables().guests ?? []).find(g => g.id === id))
            .filter(Boolean);
        this.out = [];
        const accidents = [];
        if (hunters.length >= 2) {
            for (const shooter of hunters) {
                if (typeof shooter.sick !== 'undefined') continue;
                const drunk = setup.slumberParty.drunkOf(shooter);
                const careless = setup.personality.has(shooter, 'careless');
                if (!setup.percentageChance(drunk / this.DRUNK_DIVISOR + (careless ? this.CARELESS : 0))) continue;
                const targets = hunters.filter(h => h.id !== shooter.id && typeof h.sick === 'undefined');
                if (!targets.length) continue;
                const victim = targets[randomInteger(0, targets.length - 1)];
                const days = randomInteger(this.DAYS[0], this.DAYS[1]);
                victim.sick = { days: days, desc: 'shot by accident on the hunt', id: 'hunting_accident' };
                const how = drunk > 0 && careless ? 'went hunting drunk and careless' : drunk > 0 ? 'went hunting drunk' : 'got careless on the hunt';
                accidents.push({ shooter, victim, days, how });
            }
        }
        // Rolled first, so a hunter in two accidents loses her haul once and it's told with the first
        const lostBy = {};
        for (const { shooter, victim } of accidents) {
            for (const npc of [shooter, victim]) {
                if (!(npc.id in lostBy)) lostBy[npc.id] = this.takeBack(npc);
            }
        }
        for (const { shooter, victim, days, how } of accidents) {
            const lost = [shooter, victim].map(npc => {
                const text = lostBy[npc.id];
                lostBy[npc.id] = null;
                return text ? npc.name + '\'s ' + text : null;
            }).filter(Boolean);
            setup.sleepMessages.addJob('<span class="warning">' + shooter.name + ' ' + how + ' and shot ' + victim.name
                + ' by accident. ' + ucfirst(setup.pronounceWhat(victim)) + ' will need ' + days + ' days to recover.'
                + (lost.length ? ' In the rush to get ' + setup.pronounceWho(victim) + ' home, ' + lost.join(' and ') + ' got left behind.' : '')
                + '</span>', 'hunter');
            this.grudge(victim, shooter);
        }
        this.hauls = {};
    },

    /** Takes npc's haul back out of the stores, tonight's totals and the morning report. Returns '3 food', or null if she had none. */
    takeBack: function (npc) {
        const haul = this.hauls[npc.id];
        if (!haul) return null;
        delete this.hauls[npc.id];
        // Some of it may already be eaten tonight; only what's still there can go
        const count = Math.min(haul.count, setup.cabinInventory.count(haul.item));
        if (count > 0) setup.cabinInventory.drop(haul.item, count);
        const totals = State.temporary.totals;
        if (totals) totals[haul.item] = (totals[haul.item] ?? 0) - haul.count;
        // The sharpened kitchen equipment only stretches food that made it home
        if (haul.item === 'food') setup.kitchenManage.nightFood = Math.max(0, (setup.kitchenManage.nightFood ?? 0) - haul.count);
        const lines = setup.sleepMessages.get()?.jobs?.hunter;
        const at = lines ? lines.indexOf(haul.message) : -1;
        if (at > -1) lines.splice(at, 1);
        return haul.count + ' ' + Item.get(haul.item).name;
    },

    /** victim thinks less of shooter: less if the shooter is remorseful (compassionate) or the victim forgiving (resilient, friendly) */
    grudge: function (victim, shooter) {
        const has = (npc, trait) => setup.personality.has(npc, trait);
        const soft = has(shooter, 'compassionate') || has(victim, 'resilient') || has(victim, 'friendly');
        const range = soft ? this.GRUDGE_SOFT : this.GRUDGE;
        const before = setup.relationshipBetween.pairBefore(shooter, victim);
        const rb = (victim.relationshipBetween ??= { stats: {}, likes: null, dislikes: [] });
        rb.stats ??= {};
        rb.stats[shooter.id] = Math.max(-100, (rb.stats[shooter.id] ?? 0) - randomInteger(range[0], range[1]));
        (rb.last ??= {})[shooter.id] = -1;
        if (has(shooter, 'compassionate')) {
            setup.sleepMessages.addJob(shooter.name + ' is wracked with guilt and has been at ' + victim.name + '\'s bedside since, doing everything ' + setup.pronounceWhat(shooter) + ' can to help.', 'hunter');
        }
        for (const msg of setup.relationshipBetween.milestones(shooter, victim, ' after the hunting accident', before, 'a hunting accident')) {
            setup.sleepMessages.addJob(msg, 'household');
        }
    },
};
