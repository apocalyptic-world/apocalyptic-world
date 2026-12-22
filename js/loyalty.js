/**
 * Companion loyalty: guests grow loyal by going out with the MC (trips, fights, companion trip events).
 *
 *   npc.loyalty        0..100 (guests only; basement NPCs have obedience instead)
 *   npc.loyaltyToday   [day, gained that day] for the daily cap
 *   npc.companionBonus id from BONUSES, set once when loyalty first reaches 100 ("Devoted"), never changes after
 *   $player.loyaltyQueue  ids of guests who just became Devoted; their popup opens on the next hub screen
 *
 * A bonus works only while that guest is with the MC: fight bonuses need them fighting beside the MC
 * ($fight.allies), the others need them in the party (companions). Not "perks" (MC levels, js/perks.js).
 */
setup.loyalty = {
    MAX: 100,
    DAILY_CAP: 10,
    UNHAPPY: -50,        /* below this happiness a guest stops gaining (losses still count) */
    DEVOTED_XP: 25,

    GAIN: { foot: 2, car: 3, fightWon: 5, fightLost: 2 },

    /* companion trip events: choice -> loyalty */
    EVENTS: {
        watch: { key: 'watchChoice', alone: 5, split: 2, her: -3 },
        ration: { key: 'rationChoice', her: 8, split: 4, self: -5 },
        drive: { key: 'droveChoice', yes: 5, partial: 2, no: 0 },
        siphon: { key: 'siphonChoice', all: 0, half: 2, none: 4 }
    },

    RANKS: [
        { min: 100, title: 'Devoted' },
        { min: 50, title: 'Loyal' },
        { min: 25, title: 'Trusted' },
        { min: 0, title: 'Wary' }
    ],

    /* a guest gets a random one of those they qualify for (bonusFor); good_company only when none fits */
    BONUSES: {
        bodyguard: { title: 'Bodyguard', test: (n) => (n.skills ?? []).includes('fighter'),
            text: '25% chance to take a hit meant for you in fights',
            line: 'Anyone who wants you has to get through me first.' },
        bruiser: { title: 'Bruiser', test: (n) => (n.strength ?? 0) >= 60,
            text: 'Hits 25% harder in fights',
            line: 'Next time someone jumps us, leave the big one to me.' },
        scout: { title: 'Scout', test: (n) => (n.skills ?? []).includes('scavenger'),
            text: 'Spots ambushes: enemy archers never get their first shot, and ambushes on the road happen half as often',
            line: 'I\'ll walk point from now on. Nobody sneaks up on us.' },
        combat_nurse: { title: 'Combat Nurse', test: (n) => (n.skills ?? []).includes('doctor'),
            text: 'Patches you up once per fight (+25 HP when you drop below 40), and "Your body hurts" lasts a day less',
            line: 'Stop bleeding on everything. Come here, let me look at that.' },
        pit_crew: { title: 'Pit Crew', test: (n) => (n.skills ?? []).includes('mechanic'),
            text: 'Your car breaks down half as often and takes half the damage, and you get +50% fuel when you siphon',
            line: 'Keep her fed and I\'ll keep her running. The car, I mean.' },
        forager: { title: 'Forager', test: (n) => ['woodcraft', 'gardener', 'cook'].some((s) => (n.skills ?? []).includes(s)),
            text: '30% chance to bring back 1 food from every trip',
            line: 'I\'ll keep an eye out for food on the way. Nobody goes hungry on my watch.' },
        charmer: { title: 'Charmer', test: (n) => (n.beauty ?? 0) >= 80 || (n.skills ?? []).includes('shopkeeper'),
            text: 'Traders sell to you 10% cheaper',
            line: 'Let me do the talking next time we trade. They never say no to me.' },
        good_company: { title: 'Good Company', test: () => true,
            text: '+10% XP for you',
            line: 'I\'m glad it\'s you I\'m out here with.' }
    },

    HUB_PASSAGES: ['Outside', 'Garage', 'Wood cabin', 'Bedroom', 'Basement', 'Settlement', 'Underground city', 'Garage - World'],

    /* ---------- reading ---------- */

    value(npc) {
        return Number(npc?.loyalty ?? 0) || 0;
    },

    rank(npc) {
        const v = setup.loyalty.value(npc);
        return setup.loyalty.RANKS.find((r) => v >= r.min).title;
    },

    isDevoted(npc) {
        return !!npc?.companionBonus && !!setup.loyalty.BONUSES[npc.companionBonus];
    },

    bonusOf(npc) {
        return setup.loyalty.isDevoted(npc) ? setup.loyalty.BONUSES[npc.companionBonus] : null;
    },

    /** A random bonus out of the ones this guest qualifies for; Good Company only when nothing else fits. */
    bonusFor(npc) {
        const fits = Object.keys(setup.loyalty.BONUSES).filter((id) => id !== 'good_company' && setup.loyalty.BONUSES[id].test(npc));
        return fits.length ? fits[Math.floor(Math.random() * fits.length)] : 'good_company';
    },

    icon(id) {
        return setup.ImagePath + 'game/loyalty/' + id + '.png';
    },

    /** Guests in the MC's party right now (companions that are guests). */
    party() {
        return setup.companions.list().filter((n) => setup.companions.listOf(n) === 'guest');
    },

    /** The first party guest whose bonus is `id`, or undefined. */
    inParty(id) {
        return setup.loyalty.party().find((n) => n.companionBonus === id);
    },

    /** The first fighting ally (index in fight.allies) whose bonus is `id`, or -1. */
    allyIndex(fight, id) {
        return (fight?.allies ?? []).findIndex((a) => a && a.companionBonus === id && (a.hp ?? 0) > 0);
    },

    /* ---------- gaining ---------- */

    /**
     * Changes a guest's loyalty. Gains stop at DAILY_CAP a day and while the guest is very unhappy; losses always count.
     * Returns the change made.
     */
    gain(npc, amount) {
        const L = setup.loyalty;
        amount = Math.round(Number(amount) || 0);
        if (!npc || !amount || !setup.perks.isGuest(npc)) return 0;
        const day = variables().game?.day ?? 0;
        const before = L.value(npc);
        if (amount > 0) {
            if ((npc.happy ?? 0) < L.UNHAPPY || before >= L.MAX) return 0;
            const today = (npc.loyaltyToday?.[0] === day) ? npc.loyaltyToday[1] : 0;
            amount = Math.min(amount, L.DAILY_CAP - today, L.MAX - before);
            if (amount <= 0) return 0;
            npc.loyaltyToday = [day, today + amount];
        } else {
            amount = Math.max(amount, -before);
            if (!amount) return 0;
        }
        npc.loyalty = before + amount;
        if (npc.loyalty >= L.MAX && !L.isDevoted(npc)) L.devote(npc, true);
        return amount;
    },

    /** Same gain for every guest in a list of NPCs or ids (each guest once). */
    gainAll(list, amount) {
        const seen = new Set();
        for (const item of list ?? []) {
            const id = (item && typeof item === 'object') ? (item.id ?? item.key) : item;
            const npc = id ? setup.getNpcById(id) : undefined;
            if (!npc || seen.has(npc.id)) continue;
            seen.add(npc.id);
            setup.loyalty.gain(npc, amount);
        }
    },

    /** A trip with the party: 'foot' or 'car'. Also Forager finds. */
    trip(type) {
        const L = setup.loyalty, party = L.party();
        L.gainAll(party, L.GAIN[type] ?? 0);
        for (const npc of party) {
            if (npc.companionBonus === 'forager' && setup.percentageChance(30)) {
                variables().backpack.pickup('food', 1);
                setup.notify(setup.displayName(npc) + ' foraged <strong>1 food</strong> on the way.', 3000);
            }
        }
    },

    /** End of a fight: everyone who fought beside the MC (still standing, beaten or retreated). */
    fightEnd(fight, won) {
        const L = setup.loyalty;
        const allies = [].concat(fight?.allies ?? [], fight?.defeatedAllies ?? [], fight?.retreatedAllies ?? []);
        L.gainAll(allies, won ? L.GAIN.fightWon : L.GAIN.fightLost);
    },

    /** A companion trip event choice (setup.companionEvents.record). */
    fromEvent(npcId, event, extra) {
        const def = setup.loyalty.EVENTS[event];
        if (!def) return;
        const amount = def[extra?.[def.key]] ?? 0;
        if (amount && npcId) setup.loyalty.gain(setup.getNpcById(npcId), amount);
    },

    /** Loyalty reached 100: the bonus is fixed now. announce = popup + XP + counter (live play, not the cheat menu). */
    devote(npc, announce) {
        const L = setup.loyalty;
        npc.companionBonus = L.bonusFor(npc);
        if (!announce) return;
        const v = variables();
        v.player.stats ??= {};
        v.player.stats.companions_devoted = (v.player.stats.companions_devoted ?? 0) + 1;
        v.player.loyaltyQueue ??= [];
        if (!v.player.loyaltyQueue.includes(npc.id)) v.player.loyaltyQueue.push(npc.id);
        setup.perks.addXp(L.DEVOTED_XP, 'devoted');
    },

    /** Cheat menu: any value; 100+ makes them Devoted (no popup), below 100 takes the bonus away. */
    cheatSet(npc, value) {
        const L = setup.loyalty;
        npc.loyalty = Math.round(Number(value) || 0);
        if (npc.loyalty >= L.MAX) {
            if (!L.isDevoted(npc)) L.devote(npc, false);
        } else {
            delete npc.companionBonus;
        }
    },

    /* ---------- bonuses ---------- */

    /** Bruiser: a fighting ally's damage. */
    allyHit(ally, dmg) {
        return ally?.companionBonus === 'bruiser' ? Math.round(dmg * 1.25) : dmg;
    },

    /** Bodyguard: index (string, like the target keys) of the ally who steps in front of the MC, or null. */
    guardFor(fight) {
        const i = setup.loyalty.allyIndex(fight, 'bodyguard');
        if (i < 0 || !setup.percentageChance(25)) return null;
        return String(i);
    },

    /** Combat Nurse: once per fight, +25 HP when the MC is hurt below 40 (and still standing). */
    nurse(fight) {
        if (!fight || fight.nursed || fight.hp <= 0 || fight.hp >= 40 || !(fight.enemies ?? []).length) return;
        const i = setup.loyalty.allyIndex(fight, 'combat_nurse');
        if (i < 0) return;
        fight.nursed = true;
        fight.hp = Math.min(fight.hp + 25, 100);
        fight.messages.push(fight.allies[i].name + ' pulled you back and patched you up (+25 HP)');
    },

    /** Combat Nurse: "beaten" lasts a day less. */
    conditionDays(id) {
        return id === 'beaten' && setup.loyalty.inParty('combat_nurse') ? -1 : 0;
    },

    /** Scout: true = this ambush was spotted and avoided (50%). Shows who spotted it. */
    scoutAvoids() {
        const npc = setup.loyalty.inParty('scout');
        if (!npc || !setup.percentageChance(50)) return false;
        setup.notify(setup.displayName(npc) + ' spotted an ambush ahead, and you went around it.', 4000);
        return true;
    },

    /** Pit Crew: car damage/breakdown risk multiplier. */
    carMult() {
        return setup.loyalty.inParty('pit_crew') ? 0.5 : 1;
    },

    /** Pit Crew: extra fuel %. */
    fuelPct() {
        return setup.loyalty.inParty('pit_crew') ? 50 : 0;
    },

    /** Charmer: % off what the MC buys. */
    discount() {
        return setup.loyalty.inParty('charmer') ? 10 : 0;
    },

    /** Good Company: % extra MC XP. */
    xpPct() {
        return setup.loyalty.inParty('good_company') ? 10 : 0;
    },

    /* ---------- devoted popup ---------- */

    /** From PassageReady: on a hub screen, opens one popup for every guest who became Devoted since the last one. */
    announce() {
        const v = variables();
        const queue = v.player?.loyaltyQueue;
        if (!queue?.length || !setup.loyalty.HUB_PASSAGES.includes(State.passage)) return;
        const ids = queue.filter((id) => setup.loyalty.isDevoted(id ? setup.getNpcById(id) : undefined));
        delete v.player.loyaltyQueue;
        if (!ids.length) return;
        setup.loyalty.showing = ids;
        $(document).one(':passagedisplay', () => setTimeout(() => {
            Dialog.setup('Devoted', 'loyalty-devoted');
            Dialog.wiki(Story.get('Companion devoted').processText());
            Dialog.open();
        }, 200));
    },

    /* ---------- old saves ---------- */

    /** Once: guests start with +5 per companion trip event already had with them (at most 50). */
    migrate(v) {
        const pl = v?.player;
        if (!pl || pl.loyaltyMigrated) return;
        pl.loyaltyMigrated = true;
        for (const g of v.guests ?? []) {
            if (!g?.id || typeof g.loyalty !== 'undefined') continue;
            const seen = Object.values(pl.companionMemory?.[g.id]?.seen ?? {}).reduce((a, b) => a + (Number(b) || 0), 0);
            if (seen) g.loyalty = Math.min(seen * 5, 50);
        }
    }
};
