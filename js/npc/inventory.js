setup.npcInventoryMultipleItems = [
    'arrow'
];

setup.npcInventoryAdd = function (npc, item, amount = 1) {
    npc.inventory ??= {};
    npc.inventory[item] ??= 0;
    npc.inventory[item] += amount;
};

setup.npcInventoryRemove = function (npc, item, amount = 1) {
    npc.inventory[item] -= amount;
    if (npc.inventory[item] <= 0) {
        delete npc.inventory[item];
    }
};

setup.npcInventoryHas = function (npc, item) {
    const person = clone(npc);
    return (person.inventory ?? {})[item] ??= 0;
};

setup.npcInventoryCount = function (npc, item) {
    return setup.npcInventoryHas(npc, item);
};

setup.npcInventoryList = function (npc) {
    const person = clone(npc);
    const items = Object.keys(person.inventory ?? {});

    return items;
};

/* Percent chance a drink finishes the NPC's own bottle, by how happy they are: the unhappy drink deeper. Home and work alike. */
setup.bottleFinishChance = { very_happy: 20, happy: 30, normal: 35, sad: 40, very_sad: 50 };
/* At the bar jobs, patrons buy some of the drinks, so the NPC's own bottle goes half as fast */
setup.BAR_BOTTLE_SHARE = 0.5;

/** Whether this drink finished the bottle. share scales the chance (BAR_BOTTLE_SHARE where patrons pay for some rounds). */
setup.bottleFinished = function (npc, share = 1) {
    return setup.percentageChance((setup.bottleFinishChance[setup.getNpcHappyLevel(npc)] ?? 35) * share);
};

/* Xanax and alcohol: anyone on xanax (npc.onXanax, see sleepNpcInventory) feels every drink harder */
setup.XANAX_DRUNK_BONUS = [20, 25];

setup.onXanax = function (npc) {
    return (npc?.onXanax ?? 0) > 0;
};

/** Extra drunk a single drink adds on top of xanax (0 if not on it) */
setup.xanaxDrunkBonus = function (npc) {
    return setup.onXanax(npc) ? window.randomInteger(setup.XANAX_DRUNK_BONUS[0], setup.XANAX_DRUNK_BONUS[1]) : 0;
};

/** Drunk gained from one drink: the base amount, plus the xanax bonus */
setup.drunkGain = function (npc, base) {
    return base + setup.xanaxDrunkBonus(npc);
};

/**
 * Blackouts: someone who went to bed drunk and on xanax has (drunk)% chance of blacking out,
 * and that night's skill learning (job experience, evening class) is lost.
 * Rolled once a night in beginNight, before processNpc resets drunk; xanax is still today's count then.
 */
setup.xanaxBlackout = {
    out: new Set(),

    /* notices held back until flush(), so each one closes its job's section after the day's results */
    pending: [],

    beginNight: function () {
        const v = variables();
        this.out = new Set();
        this.pending = [];
        for (const npc of (v.guests ?? []).concat(v.slaves ?? [])) {
            if (setup.onXanax(npc) && (npc.drunk ?? 0) > 0 && setup.percentageChance(npc.drunk)) {
                this.out.add(npc.id);
            }
        }
    },

    /**
     * True if npc blacked out tonight; queues the job message saying what was lost (posted by flush).
     * jobMaxed: pass it for on-the-job experience (true or false). True means the experience has already
     * earned everything it can (skill learned, bonus at its cap), so nothing worth reporting is lost
     * and no message is posted. Leave it out for anything else (evening class).
     */
    lost: function (npc, what, tag, jobMaxed) {
        if (!this.out.has(npc.id)) return false;
        const isJob = typeof jobMaxed !== 'undefined';
        if (jobMaxed) return true;
        this.pending.push({ tag: tag, message: 'At the end of the day, ' + npc.name + ' blacked out from the combination of xanax and alcohol. ' +
            (isJob ? 'No experience' : 'Nothing') + ' from the day\'s ' + what + ' stuck.' });
        return true;
    },

    /** Posts the queued notices; called once at the end of the night, after every job has added its results */
    flush: function () {
        for (const entry of this.pending) {
            setup.sleepMessages.addJob(entry.message, entry.tag);
        }
        this.pending = [];
    }
};

/** A drink at work, from their own bottle. share as for setup.bottleFinished. */
setup.npcDrink = function (npc, share = 1) {
    if (!setup.npcInventoryHas(npc, 'alcohol')) return;
    if (npc.pregnancy >= 7) return;
    const drunkCap = npc.happy >= 50 ? 55 : npc.happy >= 0 ? 60 : 70;
    if ((npc.drunk ?? 0) > drunkCap) return;
    const drinkChance = npc.happy >= 50 ? 5 : npc.happy >= 0 ? 15 : 45;
    if (!setup.percentageChance(drinkChance)) return;
    npc.drunk = Math.min(99, (npc.drunk ?? 0) + setup.drunkGain(npc, Math.floor(Math.random() * 36) + 20));
    npc.happy = Math.min(100, npc.happy + (npc.drunk <= 50 ? 1 : npc.drunk <= 75 ? 2 : npc.drunk < 95 ? 0 : -5));
    if (setup.bottleFinished(npc, share)) {
        setup.npcInventoryRemove(npc, 'alcohol');
    }
};