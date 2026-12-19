/**
 * Good outcomes for capable scavengers: instead of going missing they come home at dawn with a story.
 *
 * State: $player.scavengerBack = {
 *   waiting  true while the morning event is due (set overnight, cleared when it opens or at the next sleep)
 *   id, type the guest and what happened: 'place' | 'orphan' | 'captive' | 'drunk'
 *   last     day the event last opened (GAP days between two)
 *   sober    { [npcId]: true } guests punished for drinking: they never come home drunk again
 * }
 * Rolled in js/sleep/processNpc.js, opened from <<wakeUp>>, shown in views/cabin/Event - Scavenger back.tw.
 */
setup.scavengerBack = {
    CAPABLE: 60,    // setup.fight.scavengerCapability needed
    CHANCE: 3,      // % per night and capable scavenger, on top of the nights they would have gone missing
    GAP: 7,

    state() {
        const p = variables().player;
        p.scavengerBack ??= {};
        p.scavengerBack.sober ??= {};
        return p.scavengerBack;
    },

    waiting() { return !!this.state().waiting && !!this.npc(); },

    npc() {
        const id = this.state().id;
        return id ? (variables().guests ?? []).find(g => g && g.id === id) : undefined;
    },

    /** the outcomes that fit this guest and what the settlement has built */
    types(npc) {
        const v = variables(), loc = v.game.location ?? {};
        const out = ['place'];
        if (loc.nursery ?? false) out.push('orphan');
        if (((loc.basement ?? false) && v.slaves.length < v.basementLimit) || setup.guestRoom.hasRoom()) out.push('captive');
        if ((loc.underground ?? false) && !this.state().sober[npc.id]) out.push('drunk');
        return out;
    },

    /** Picks an outcome for tomorrow morning. False when none can run now. */
    start(npc) {
        const s = this.state(), v = variables();
        if (s.waiting || (s.last !== undefined && v.game.day < s.last + this.GAP)) return false;
        if (setup.getAge(npc) < 18 || (npc.traits ?? []).includes('feral')) return false;
        s.waiting = true;
        s.id = npc.id;
        s.type = this.types(npc).random();
        return true;
    },

    roll(npc) { return setup.percentageChance(this.CHANCE) && this.start(npc); },

    /** the event opened */
    open() {
        const s = this.state();
        s.waiting = false;
        s.last = variables().game.day;
        delete s.loot;
        delete s.kid;
        delete s.girl;
    },

    /** a settlement to put on the map (only once the player can get to the world map), or null */
    findSettlement() {
        const loc = variables().game.location ?? {};
        if (!(loc.garage && loc.world) || !setup.percentageChance(50)) return null;
        return setup.settlements.revealSettlement();
    },

    /** what the cellar held; going there together brings home more */
    takeLoot(together) {
        const loot = { food: randomInteger(together ? 4 : 2, together ? 8 : 4) };
        const kinds = [...setup.items.scavenging].sort(() => Math.random() - 0.5).slice(0, together ? 3 : 2);
        for (const k of kinds) loot[k] = randomInteger(together ? 2 : 1, together ? 4 : 2);
        for (const k in loot) setup.cabinInventory.pickup(k, loot[k]);
        this.state().loot = loot;
    },

    lootText() {
        return Object.entries(this.state().loot ?? {}).map(([k, n]) => n + ' ' + Item.get(k).name).join(', ');
    },

    /** relationship, happiness and loyalty in one go */
    react(npc, rel, happy, loyalty = 0) {
        npc.relationship = Math.max(-100, Math.min((npc.relationship ?? 0) + rel, 100));
        npc.happy = Math.max(-100, Math.min((npc.happy ?? 0) + happy, 100));
        setup.loyalty.gain(npc, loyalty);
    }
};
