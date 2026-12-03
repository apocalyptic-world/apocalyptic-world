/**
 * MC levels and perks.
 *
 *   $player.level      1..MAX_LEVEL
 *   $player.xp         XP inside the current level
 *   $player.perkPoints unspent points (1 per level)
 *   $player.perkRanks  { perkId: rank }   (not $player.perks: pre-0.93 saves used that for conditions)
 *
 * XP comes from setup.perks.addXp(amount) / <<xp amount>>. Each perk lives in a tree gated by one MC stat; a rank
 * needs that stat at `needs` and an MC level from RANK_LEVEL. Effects read setup.perks.val(id): the value of the
 * owned rank, or 0. Not "conditions" (timed status effects, js/scripts.js) and never named like an NPC skill/trait.
 */
setup.perks = {
    MAX_LEVEL: 30,
    RANK_LEVEL: [1, 8, 16],   /* MC level needed for rank 1 / 2 / 3 */

    TREES: {
        survivor: { title: 'Survivor', stat: 'endurance', statName: 'Endurance' },
        engineer: { title: 'Engineer', stat: 'int', statName: 'Intelligence' },
        leader: { title: 'Leader', stat: 'reputation', statName: 'Reputation' },
        lover: { title: 'Lover', stat: 'sexp', statName: 'Sex experience' }
    },

    /* values: the effect at each rank; text(v): what a rank does */
    LIST: {
        light_eater: { tree: 'survivor', title: 'Light Eater', needs: 5, values: [20, 10],
            text: (v) => 'A night without food costs ' + v + ' hunger instead of 30' },
        iron_stomach: { tree: 'survivor', title: 'Iron Stomach', needs: 10, values: [50],
            text: () => 'Bad food never makes you sick, and other sickness is half as likely' },
        keen_eye: { tree: 'survivor', title: 'Keen Eye', needs: 15, values: [15, 30],
            text: (v) => '+' + v + '% chance to find something when exploring and scavenging' },
        field_medic: { tree: 'survivor', title: 'Field Medic', needs: 20, values: [1],
            text: () => 'A bandage also cures "beaten", and bleeding gives you one more day' },
        second_wind: { tree: 'survivor', title: 'Second Wind', needs: 30, values: [30],
            text: (v) => 'Once a day: catch your breath for +' + v + ' energy (sidebar, under your level)' },

        grease_monkey: { tree: 'engineer', title: 'Grease Monkey', needs: 10, values: [25, 50],
            text: (v) => 'Your car takes ' + v + '% less damage and breaks down ' + v + '% less often' },
        siphon_expert: { tree: 'engineer', title: 'Siphon Expert', needs: 20, values: [25, 50],
            text: (v) => '+' + v + '% fuel when you siphon or find fuel' },
        handyman: { tree: 'engineer', title: 'Handyman', needs: 30, values: [20, 40],
            text: (v) => 'Building and crafting cost ' + v + '% less energy' },
        tinkerer: { tree: 'engineer', title: 'Tinkerer', needs: 50, values: [1],
            text: () => 'Once a day you can repair the car without spending parts' },
        scrapper: { tree: 'engineer', title: 'Scrapper', needs: 70, values: [25],
            text: (v) => v + '% chance that crafting gives back one of its materials' },

        inspiring: { tree: 'leader', title: 'Inspiring', needs: 10, values: [1, 2],
            text: (v) => 'Guests get +' + v + ' happiness every day' },
        foreman: { tree: 'leader', title: 'Foreman', needs: 20, values: [10, 20],
            text: (v) => 'Guest jobs produce +' + v + '% more' },
        haggler: { tree: 'leader', title: 'Haggler', needs: 40, values: [10, 20],
            text: (v) => 'You buy ' + v + '% cheaper and sell for ' + v + '% more' },
        diplomat: { tree: 'leader', title: 'Diplomat', needs: 60, values: [50],
            text: (v) => 'Settlements like you ' + v + '% faster' },
        big_house: { tree: 'leader', title: 'Big House', needs: 100, values: [2, 4],
            text: (v) => '+' + v + ' guest house places' },

        stamina: { tree: 'lover', title: 'Stamina', needs: 5, values: [20, 40],
            text: (v) => 'Sex costs you ' + v + '% less energy' },
        smooth_talker: { tree: 'lover', title: 'Smooth Talker', needs: 15, values: [10, 20],
            text: (v) => '+' + v + '% chance when you ask someone for sex or a date' },
        generous_lover: { tree: 'lover', title: 'Generous Lover', needs: 30, values: [50],
            text: (v) => 'Partners gain ' + v + '% more relationship from sex with you' },
        virile: { tree: 'lover', title: 'Virile', needs: 50, values: [1],
            text: () => 'Choose your fertility: normal, boosted (double) or none (sidebar, under your level)' },
        insatiable: { tree: 'lover', title: 'Insatiable', needs: 80, values: [1],
            text: () => 'Going to bed horny no longer costs you energy' }
    },

    /** XP needed to go from `level` to the next one: 50, 75, 100, … */
    xpToNext(level) {
        return 50 + 25 * (level - 1);
    },

    p() {
        const p = variables().player;
        p.level ??= 1;
        p.xp ??= 0;
        p.perkPoints ??= 0;
        p.perkRanks ??= {};
        return p;
    },

    rank(id) {
        return variables().player?.perkRanks?.[id] ?? 0;
    },

    /** The owned rank's value, or 0 without the perk. */
    val(id) {
        const r = setup.perks.rank(id);
        return r ? setup.perks.LIST[id].values[r - 1] : 0;
    },

    statValue(tree) {
        return Number(variables().player[setup.perks.TREES[tree].stat] ?? 0);
    },

    /** What stops the next rank: null when it can be taken now. */
    blocker(id) {
        const P = setup.perks, def = P.LIST[id], p = P.p(), next = P.rank(id) + 1;
        if (next > def.values.length) return 'Max rank';
        if (P.statValue(def.tree) < def.needs) return 'Needs ' + P.TREES[def.tree].statName + ' ' + def.needs;
        if (p.level < P.RANK_LEVEL[next - 1]) return 'Rank ' + next + ' needs level ' + P.RANK_LEVEL[next - 1];
        if (p.perkPoints < 1) return 'No perk points';
        return null;
    },

    take(id) {
        const P = setup.perks;
        if (P.blocker(id)) return false;
        const p = P.p();
        p.perkRanks[id] = P.rank(id) + 1;
        p.perkPoints -= 1;
        return true;
    },

    /** Adds XP and levels up (popup + perk point per level). Returns the levels gained. */
    addXp(amount, reason) {
        const P = setup.perks, p = P.p();
        amount = Math.round((Number(amount) || 0) * (100 + setup.loyalty.xpPct()) / 100); /* Good Company companion */
        if (amount <= 0 || p.level >= P.MAX_LEVEL) return 0;
        p.xp += amount;
        let gained = 0;
        while (p.level < P.MAX_LEVEL && p.xp >= P.xpToNext(p.level)) {
            p.xp -= P.xpToNext(p.level);
            p.level += 1;
            p.perkPoints += 1;
            gained += 1;
        }
        if (p.level >= P.MAX_LEVEL) p.xp = 0;
        if (gained) {
            setup.notify('<strong>Level ' + p.level + '!</strong> +' + gained + ' perk point' + (gained > 1 ? 's' : '') + '. Open your level in the sidebar.', 5000, 'level-up');
            if (typeof UIBar !== 'undefined' && UIBar.update) UIBar.update();
        }
        return gained;
    },

    /** XP once per key (a new partner, a new act with someone, a first-time event). */
    addXpOnce(key, amount, reason) {
        const p = setup.perks.p();
        p.xpOnce ??= {};
        if (p.xpOnce[key]) return 0;
        p.xpOnce[key] = true;
        return setup.perks.addXp(amount, reason);
    },

    /* ---------- Survivor ---------- */

    /** A search/find chance with Keen Eye on top (events: setup.percentageChance(setup.perks.findChance(60))). */
    findChance(pct) {
        return Math.min(100, Number(pct) + setup.perks.val('keen_eye'));
    },

    /** Keen Eye on an empty search: sometimes a small scavenged find after all. Returns the text, or ''. */
    keenEyeFind() {
        const pct = setup.perks.val('keen_eye');
        if (!pct || !setup.percentageChance(pct)) return '';
        const item = either(setup.items.scavenging.filter((i) => i !== 'book' && i !== 'necklace_cheap'));
        const count = randomInteger(1, 2);
        variables().backpack.pickup(item, count);
        return 'Your keen eye caught something the others would have missed: <strong>' + count + ' ' + (Item.get(item)?.name ?? item) + '</strong>.';
    },

    /* ---------- Engineer ---------- */

    /** Car damage (and breakdown risk) after Grease Monkey and a Pit Crew companion (rounded, never below 0). */
    carDamage(n) {
        return Math.max(0, Math.round(Number(n) * (100 - setup.perks.val('grease_monkey')) / 100 * setup.loyalty.carMult()));
    },

    /** Fuel found or siphoned after Siphon Expert (whole cans round up when the perk adds anything). */
    fuel(n, cans) {
        const pct = setup.perks.val('siphon_expert') + setup.loyalty.fuelPct(); /* + Pit Crew companion */
        if (!pct) return Number(n);
        const x = Number(n) * (100 + pct) / 100;
        return cans ? Math.ceil(x) : Math.round(x);
    },

    /** Siphon Expert on a single found fuel can: 25/50% chance of a second one (picked up here). */
    extraCan() {
        const pct = setup.perks.val('siphon_expert');
        if (!pct || !setup.percentageChance(pct)) return false;
        variables().backpack.pickup('fuel', 1);
        return true;
    },

    /** Building / crafting energy after Handyman. */
    buildEnergy(n) {
        return Math.round(Number(n) * (100 - setup.perks.val('handyman')) / 100);
    },

    /** After a workbench build: crafting XP, and Scrapper's chance to get one material back. */
    afterCraft(required, mult) {
        setup.perks.addXp(10 * (mult || 1), 'crafting');
        const pct = setup.perks.val('scrapper'), keys = Object.keys(required ?? {});
        if (!pct || !keys.length || !setup.percentageChance(pct)) return;
        const key = either(keys);
        variables().backpack.pickup(key, 1);
        setup.notify('Scrapper: you saved <strong>1 ' + (Item.get(key)?.name ?? key) + '</strong>.', 3000);
    },

    /* ---------- Leader ---------- */

    isGuest(npc) {
        return !!npc && (variables().guests ?? []).some((g) => g === npc || (npc.id && g.id === npc.id));
    },

    /** Foreman: a guest's job output +10/20%. Small counts round up by chance so +10% of 1 still shows up. */
    foreman(amount, npc) {
        const pct = setup.perks.val('foreman');
        if (!pct || !amount || amount < 1 || !setup.perks.isGuest(npc)) return amount;
        const x = amount * (100 + pct) / 100, whole = Math.floor(x);
        return whole + (Math.random() < x - whole ? 1 : 0);
    },

    /** Haggler: what the MC pays / gets. */
    buyPrice(p) {
        const pct = setup.perks.val('haggler') + setup.loyalty.discount(); /* + Charmer companion */
        return pct ? Math.max(1, Math.ceil(Number(p) * (100 - pct) / 100)) : Number(p);
    },
    sellPrice(p) {
        const pct = setup.perks.val('haggler');
        return pct ? Math.floor(Number(p) * (100 + pct) / 100) : Number(p);
    },

    /* ---------- Lover ---------- */

    /** Stamina: the MC's energy cost for sex. */
    sexEnergy(n) {
        return Math.max(1, Math.round(Number(n) * (100 - setup.perks.val('stamina')) / 100));
    },

    /** Generous Lover: a partner's relationship gain from sex with the MC (losses unchanged). */
    loverRel(n) {
        n = Number(n);
        return n > 0 && setup.perks.rank('generous_lover') ? Math.round(n * (100 + setup.perks.val('generous_lover')) / 100) : n;
    },

    /* ---------- daily actions (Second Wind, Tinkerer) ---------- */

    usedToday(key) {
        return (variables().player.perkUsed?.[key] ?? -1) === variables().game.day;
    },

    useToday(key) {
        const p = variables().player;
        p.perkUsed ??= {};
        p.perkUsed[key] = variables().game.day;
    },

    /* ---------- old saves ---------- */

    /**
     * A level for a save from before levels existed, from how far it got: days played, stats and story progress.
     * About 25 XP a day early on, the same rates as live play gives.
     */
    backfillXp(v) {
        const pl = v.player, st = pl.stats ?? {};
        const days = Math.min(v.game?.day ?? 0, 300);
        const people = (st.people_killed ?? 0) + (st.people_captured ?? 0) + (st.slaves_sold ?? 0);
        const achievements = Object.keys(pl.achievements ?? {}).length;
        return Math.round(days * 20 + Math.min(people, 200) * 5 + Math.min(pl.sexp ?? 0, 300) * 3 + achievements * 15);
    },

    /** Called from onSaveLoad for every history moment; gives an old save its level once. */
    migrate(v) {
        const pl = v?.player;
        if (!pl || typeof pl.level !== 'undefined') return;
        let level = 1, xp = setup.perks.backfillXp(v);
        while (level < setup.perks.MAX_LEVEL && xp >= setup.perks.xpToNext(level)) {
            xp -= setup.perks.xpToNext(level);
            level += 1;
        }
        Object.assign(pl, { level, xp: level >= setup.perks.MAX_LEVEL ? 0 : xp, perkPoints: level - 1, perkRanks: pl.perkRanks ?? {} });
        if (level > 1) pl.levelWelcome = true;
    }
};
