/*
 * Kitchen management: the cook offers to tailor the household's food to its needs, and the MC sets the balance.
 * Opened by the cook's proposal in the kitchen ('Kitchen manage - cook proposal'), changed later from her NPC view.
 * The choice only takes effect while a cook who could have proposed it is on the kitchen assignment (balance() vs
 * chosenBalance()); without one, meals are ordinary and the settings wait for the next skilled cook.
 * $player.baseManagement.kitchenManage = {
 *     balance: 'standard' | 'scarcity' | 'abundance',
 *     extraPortions: [job keys],   // assignments picked for bigger servings (instructors are 'instructor'); kept when the
 *                                  // balance changes, so abundance remembers them, but only used under abundance
 *     scarcityDays,                // hardship built up by rationing: +1 a night while rationing, -SCARCITY.RECOVER after
 *     rationSaved,                 // food rationing has saved this stretch (mealsSaved), for the morning report
 *     introDay, changedDay
 * }
 * Abundance: everyone on a chosen assignment eats EXTRA_FOOD_DRAIN instead of FOOD_DRAIN each night (Widget - sleep),
 * gains EXTRA_HAPPY, and gets that assignment's EXTRA bonus where the job rolls (js/sleep/processNpc.js, Sleep - forest,
 * Sleep - quarry, Widget - fight, Fight cage, Widget slaves, js/nurseryOvernight.js). Only while there is food in the
 * stores, and not for hoarders, who live off their own stash.
 * Scarcity: while rationing, guests and slaves eat less (SCARCITY.GUEST_DRAIN / SLAVE_DRAIN), and the hardship builds
 * with scarcityDays: lost happiness, worn-down stats, job penalties, and from SCARCITY.SOCIAL_WEEK strained ties
 * (strainTies). Once proper meals are back, the happiness and stat losses and the strain stop at once (nothing comes
 * back by itself), but the job penalties fade with the counter: they last while it is at STRENGTH_PENALTY_WEEK or more,
 * where extra portions only cancel them out. Below that, abundance works as normal. Extra portions for more than half
 * of the household speed the recovery up (recoveryRate). Hoarders are left out here too.
 */
setup.kitchenManage = {
    /* Nights a cook works the kitchen before she has watched the stores long enough to bring it up */
    INTRO_KITCHEN_DAYS: 7,
    /* How far each NPC's food meter drops a night (they eat 1 food when it reaches 10) */
    FOOD_DRAIN: 30,
    EXTRA_FOOD_DRAIN: 45,
    EXTRA_HAPPY: 2,
    /* What an extra portion does for each assignment, on top of EXTRA_HAPPY */
    EXTRA: {
        hunterYieldMultiplier: 2,       // chance a hunt brings something back
        gardenDaysFaster: 1,            // nights between harvests
        scavengingStrength: 20,         // strength counted for the didn't-come-home odds
        scavengingItemChance: 50,       // percent chance of one more item
        forestStrength: 30,             // strength counted for the didn't-come-home and animal attack odds
        forestWood: 1,
        quarryItems: 1,
        milkDaysFaster: 1,              // nights between packs of milk
        combatStrength: 10,             // guards and companions, can go past the usual cap (also the fight cage)
        combatEndurance: 10,
        marketBeauty: 5,                // slave companions, for the slave market's price only
        streetsStrength: 10,            // strength counted for the odds of being killed
        caretakerBurnoutCut: 10         // percentage points off the nightly burnout chance
    },
    /* EXTRA bonuses that turn into penalties of the same size from SCARCITY.STRENGTH_PENALTY_WEEK */
    PENALTY_KEYS: ['scavengingStrength', 'forestStrength', 'streetsStrength', 'combatStrength', 'quarryItems', 'milkDaysFaster', 'gardenDaysFaster'],
    /* Weeks count from scarcity day 1 (days 1-7 are week 1). The loss chances are scarcityDays percent a night. */
    SCARCITY: {
        RECOVER: 2,                     // scarcity days lost each night once rationing stops
        RECOVER_MOST: 3,                // with extra portions for more than half of the household
        RECOVER_ALL: 4,                 // with extra portions for all of it
        GUEST_DRAIN: 0.66,              // share of FOOD_DRAIN while rationing
        SLAVE_DRAIN: 0.5,
        HAPPY_PER_WEEK: 2,              // nightly happiness lost: this times the week (2 in week 1, 4 in week 2, ...)
        // Slaves lose more on top (slaveExtraHappy): 1 from week 3, and each step lasts twice as long as the last (2 from week 7, 3 from week 13)
        WEAR_WEEK: 2,                   // -1 strength or endurance, weighted by their values (the higher one is likelier), never below 1
        STRENGTH_PENALTY_WEEK: 3,       // PENALTY_KEYS bonuses become penalties for everyone on those assignments (also while recovering)
        HUNT_PENALTY: 0.75,             // and hunters' chance of bringing something back is multiplied by this (huntChance)
        WEAR_BOTH_WEEK: 4,              // strength and endurance rolled separately, each -1, never below 1
        BEAUTY_WEEK: 5,                 // -1 beauty, never below 1
        BEAUTY_LOSS_CAP: 20,            // most beauty one stretch of hardship can take
        SOCIAL_WEEK: 4,                 // competing for food strains ties between guests and slaves (strainTies)
        CLASH_DIVISOR: 4,               // a grudge's nightly clash chance is its dislike divided by this
        STRAIN_WINDOW_PER_WEEK: 4,      // friendships this many points a week above their line can slip
        STRAIN_CHANCE_PER_WEEK: 3,      // percent a week that they do, each night
        NUN_LIFT_WEEK: 2,               // each nun's nightly happiness lift loses 0 to (week - 1), never below 0 (nunLiftCut)
        EARNINGS_BEAUTY: { strip_club: 6, streets: 15 } // per week, beauty counted for earnings
    },
    /* Shown next to each assignment on the extra portions list as "Better spirits, and <text>.": what the food does for the job */
    EFFECT_TEXT: {
        hunter: 'more energy for successful hunts',
        garden: 'more energy to bring the harvest in sooner',
        scavenging: 'stronger for safer trips and more finds',
        forest: 'stronger for safer work in the woods and more wood',
        quarry: 'stronger to haul more stone and coal',
        milk_barn: 'better nourished so milk comes in sooner',
        guard: 'stronger and tougher in a fight',
        companion: 'stronger and tougher in a fight, and slaves look their healthiest at market',
        streets: 'stronger to look after themselves out there',
        caretaker: 'more energy to keep up with the children'
    },
    /*
     * Sharpening the kitchen equipment ('Kitchen manage - sharpen', from the cook's help menu): once a day, for METAL
     * and an hour. For DAYS nights, food the household brings in (garden, hunters, forest berries) goes BOOST percent
     * further. Sharpening again while it lasts restarts the count from tonight with the new roll (unused nights are
     * lost) and keeps the higher BOOST. Stored as kitchenManage.sharpen = { nightsLeft, boost, day, carry }.
     * The Handyman perk adds HANDYMAN_DAYS to the nights, and from rank 2 HANDYMAN_BOOST to the boost. Drunk doubles the
     * cut chance (DRUNK_CUT, up to DRUNK_CUT_MAX), here and in the prep work.
     */
    SHARPEN: {
        METAL: 1,
        MIN_ENDURANCE: 30,
        MINUTES: 60,
        DAYS: [4, 8],
        BOOST: [10, 20],
        HANDYMAN_DAYS: [1, 2],
        HANDYMAN_BOOST: [5, 10],
        DRUNK_CUT: 2,
        DRUNK_CUT_MAX: 90,
        COOK_HAPPY: [2, 4],
        COOK_RELATIONSHIP: [4, 6],
        CUT_BASE: 100,                  // percent chance of a cut: CUT_BASE - CUT_PER_INT x intelligence, CUT_MIN to CUT_MAX
        CUT_PER_INT: 2,
        CUT_MIN: 10,
        CUT_MAX: 50
    },
    /*
     * "Ask where she needs help" (cook's help menu): one task at random from those whose item is in the cabin, which
     * uses it up ('Kitchen help - <task>' passages). Twice a day: once before noon, once from noon on (kitchenManage.help
     * = { day, slots: [] }). The cook gains COOK_HAPPY and COOK_RELATIONSHIP whatever happens.
     * Each task can lead into the MC's sex scene (kitchen, or the shower after the dishes) when she can be his partner.
     */
    HELP: {
        MINUTES: 30,
        COOK_HAPPY: [1, 2],
        COOK_RELATIONSHIP: [3, 4],
        WARMING_RELATIONSHIP: [1, 2],   // more when the sexChance roll fails: she's warming up to him
        FIRE_STRENGTH: 50,             // the MC's strength for the shirt to come off by the stoves
        TASKS: { fire: 'wood', dishes: 'towel', prep: 'knife' },
        ITEM_LABELS: { wood: 'wood', towel: 'a towel', knife: 'a knife' }
    },
    BALANCES: ['standard', 'scarcity', 'abundance'],
    BALANCE_LABELS: {
        standard: 'Keep the current balance',
        scarcity: 'Stretch the supplies',
        abundance: 'Extra portions for chosen workers'
    },
    /* Same names as the Household Roster */
    JOB_LABELS: {
        kitchen: 'Kitchen', maid: 'Maid', mistress: 'Mistress', milkwarden: 'Milk warden', shop: 'Shopkeeper',
        school: 'Teacher', garage: 'Mechanic', attendant: 'Attendant', hospital: 'Doctor', instructor: 'Instructor',
        church: 'Nun', companion: 'Companion', hunter: 'Hunter', garden: 'Garden', guard: 'Guard', librarian: 'Librarian',
        caretaker: 'Nursery caretaker', people_hunter: 'People hunter', milk_barn: 'Milk barn', scavenging: 'Scavenging',
        forest: 'Forest', quarry: 'Quarry', streets: 'Streets', nightclub: 'Nightclub', strip_club: 'Strip club'
    },

    settings: function () {
        return variables().player?.baseManagement?.kitchenManage ?? null;
    },

    isActive: function () {
        return !!this.settings();
    },

    /** The approach the MC picked, kept whether or not anyone can carry it out */
    chosenBalance: function () {
        return this.settings()?.balance ?? 'standard';
    },

    /** Someone on the kitchen assignment who could have proposed it (canPropose: cook skill, adult, not feral) */
    hasManagingCook: function () {
        return setup.relationshipBetween.household().some(npc => npc.assignedTo === 'kitchen' && this.canPropose(npc));
    },

    /** The approach in effect: the chosen one while a cook with the skill works the kitchen, otherwise ordinary meals */
    balance: function () {
        return this.hasManagingCook() ? this.chosenBalance() : 'standard';
    },

    hasExtraPortions: function (job) {
        return this.balance() === 'abundance' && this.isPicked(job);
    },

    /** Picked for extra portions, whatever the balance is now */
    isPicked: function (job) {
        return (this.settings()?.extraPortions ?? []).includes(job);
    },

    isHoarder: function (npc) {
        return (npc.traits ?? []).includes('hoarder');
    },

    rationing: function () {
        return this.balance() === 'scarcity';
    },

    scarcityDays: function () {
        return this.settings()?.scarcityDays ?? 0;
    },

    /** Hardship built up: while rationing, and while the household recovers afterwards */
    inScarcity: function () {
        return this.scarcityDays() > 0;
    },

    /** The job penalties are on: from STRENGTH_PENALTY_WEEK, rationing or recovering */
    penaltiesOn: function () {
        return this.scarcityWeek() >= this.SCARCITY.STRENGTH_PENALTY_WEEK;
    },

    /** 1 for scarcity days 1-7, 2 for 8-14, ...; 0 with none */
    scarcityWeek: function () {
        return Math.ceil(this.scarcityDays() / 7);
    },

    /** Nightly happiness lost to hardship, before personality */
    scarcityHappy: function (isSlave) {
        const S = this.SCARCITY;
        const week = this.scarcityWeek();
        if (!week) return 0;
        return S.HAPPY_PER_WEEK * week + (isSlave ? this.slaveExtraHappy(week) : 0);
    },

    /** The slaves' extra nightly loss: step n starts at week n * (n + 1) + 1 (weeks 3, 7, 13, ...), none before */
    slaveExtraHappy: function (week) {
        let extra = 0;
        while (week >= (extra + 1) * (extra + 2) + 1) extra++;
        return extra;
    },

    /**
     * How much of a nun's nightly happiness lift to the guests the thin portions take tonight: 0 to (week - 1) from
     * NUN_LIFT_WEEK, only while rationing. The general lift only, not her focus impacts (setup.churchNightly).
     */
    nunLiftCut: function () {
        const week = this.scarcityWeek();
        return this.rationing() && week >= this.SCARCITY.NUN_LIFT_WEEK ? randomInteger(0, week - 1) : 0;
    },

    /** Beauty counted for strip club or street earnings while rationing */
    earningsBeauty: function (npc, job) {
        return this.rationing() && !this.isHoarder(npc) ? (this.SCARCITY.EARNINGS_BEAUTY[job] ?? 0) * this.scarcityWeek() : 0;
    },

    /** A cook who can talk the MC through it: cook skill, adult, not feral */
    canPropose: function (npc) {
        return !!npc && (npc.skills ?? []).includes('cook') && setup.getAge(npc) >= 18 && !(npc.traits ?? []).includes('feral');
    },

    /** The kitchen worker the Kitchen-room passage shows (guest first, then slave), if she is a cook who could propose */
    cookHere: function () {
        const v = variables();
        const guest = setup.getNpcsForLocation(v.guests ?? [], 'kitchen')[0];
        const npc = guest ?? setup.getNpcsForLocation(v.slaves ?? [], 'kitchen')[0];
        return this.canPropose(npc) ? npc : null;
    },

    /** The proposal waits until a cook has worked the kitchen a while, and fires on the next visit while she is there */
    introDue: function () {
        if (this.isActive() || !timeBetween('08:00', '22:00')) return false;
        const cook = this.cookHere();
        return !!cook && (cook.stats?.kitchen ?? 0) >= this.INTRO_KITCHEN_DAYS;
    },

    /** "Offer to help around the kitchen" on the cook's NPC view, while she is at work in the kitchen */
    canOfferHelp: function (npc) {
        return this.isActive()
            && npc.assignedTo === 'kitchen'
            && npc.location === 'kitchen'
            && this.canPropose(npc)
            && timeBetween('08:00', '22:00');
    },

    /**
     * The assignment key extra portions go by, grouped like the Household Roster: instructor-* as 'instructor', and
     * companions (guest or slave) as 'companion', since <<assignedTo>> clears their job. Returns null for no assignment.
     */
    jobKey: function (npc, companionIds = setup.companions.set()) {
        let job = npc.assignedTo || null;
        if (setup.eveningSchool.isInstructor(npc)) job = 'instructor';
        if (!job && companionIds.has(npc.id)) job = 'companion';
        return job && job !== 'none' ? job : null;
    },

    /** Assignments with someone on them: [{ key, label, guests, slaves }] sorted by label */
    assignments: function () {
        const v = variables();
        const companionIds = setup.companions.set();
        const groups = {};
        const add = (npc, type) => {
            const job = this.jobKey(npc, companionIds);
            if (!job) return;
            groups[job] ??= { key: job, label: this.JOB_LABELS[job] ?? job, guests: 0, slaves: 0 };
            groups[job][type]++;
        };
        (v.guests ?? []).forEach(npc => add(npc, 'guests'));
        (v.slaves ?? []).forEach(npc => add(npc, 'slaves'));
        return Object.values(groups).sort((a, b) => a.label.localeCompare(b.label));
    },

    /** "Better spirits, and more energy for successful hunts." for the extra portions list; "Better spirits." for jobs with only the happiness */
    effectText: function (job) {
        return 'Better spirits' + (this.EFFECT_TEXT[job] ? ', and ' + this.EFFECT_TEXT[job] : '') + '.';
    },

    /** Whether this NPC eats an extra portion: abundance, on a chosen assignment, food in the stores, and not a hoarder */
    eatsExtra: function (npc, companionIds) {
        return !!npc
            && this.hasExtraPortions(this.jobKey(npc, companionIds))
            && !this.isHoarder(npc)
            && setup.cabinInventory.has('food');
    },

    /** Whether the extra portion pays off (happiness and EXTRA bonuses): eaten, and no job penalties left to make up for */
    getsExtra: function (npc) {
        return this.eatsExtra(npc) && !this.penaltiesOn();
    },

    /**
     * An EXTRA bonus for this NPC on one of jobs: the bonus with extra portions, otherwise 0. While the job penalties
     * are on, PENALTY_KEYS take minus the bonus instead, which an extra portion cancels out (back to 0).
     */
    bonus: function (npc, key, jobs) {
        if (!npc || ![].concat(jobs).includes(this.jobKey(npc))) return 0;
        if (this.penaltiesOn()) {
            const penalized = this.PENALTY_KEYS.includes(key) && !this.isHoarder(npc) && !this.eatsExtra(npc);
            return penalized ? -this.EXTRA[key] : 0;
        }
        return this.getsExtra(npc) ? this.EXTRA[key] : 0;
    },

    /** Scarcity days the household gets back tonight: faster with extra portions for most or all of it (hoarders aside) */
    recoveryRate: function () {
        const S = this.SCARCITY;
        const companionIds = setup.companions.set();
        const people = setup.relationshipBetween.household().filter(npc => !this.isHoarder(npc));
        const fed = people.filter(npc => this.eatsExtra(npc, companionIds)).length;
        if (people.length && fed === people.length) return S.RECOVER_ALL;
        return fed > people.length / 2 ? S.RECOVER_MOST : S.RECOVER;
    },

    /**
     * A hunter's chance of bringing something back: doubled with extra portions (EXTRA.hunterYieldMultiplier). While the
     * job penalties are on it's cut to SCARCITY.HUNT_PENALTY of itself instead, which an extra portion cancels out. Not
     * through bonus(): a multiplier can't be turned negative. Gentler than the bonus so weeks of rationing still save food.
     */
    huntChance: function (npc, pct) {
        if (!npc || this.jobKey(npc) !== 'hunter') return pct;
        if (this.penaltiesOn()) return this.isHoarder(npc) || this.eatsExtra(npc) ? pct : pct * this.SCARCITY.HUNT_PENALTY;
        return this.getsExtra(npc) ? pct * this.EXTRA.hunterYieldMultiplier : pct;
    },

    combatStrength: function (npc) {
        return this.bonus(npc, 'combatStrength', ['guard', 'companion']);
    },

    combatEndurance: function (npc) {
        return this.bonus(npc, 'combatEndurance', ['guard', 'companion']);
    },

    /** Beauty counted by <<slaveValue>> for a slave companion at her healthiest */
    marketBeauty: function (npc) {
        return setup.companions.listOf(npc) === 'slave' ? this.bonus(npc, 'marketBeauty', 'companion') : 0;
    },

    /** Nightly food meter drop. Read before the NPC eats, so the stores check matches the meal. */
    foodDrain: function (npc, isSlave) {
        if (this.rationing()) return Math.round(this.FOOD_DRAIN * (isSlave ? this.SCARCITY.SLAVE_DRAIN : this.SCARCITY.GUEST_DRAIN));
        return this.eatsExtra(npc) ? this.EXTRA_FOOD_DRAIN : this.FOOD_DRAIN;
    },

    /**
     * Food one NPC's rationing saves a night, on average: she eats 1 food when her meter is at 10 or below and it goes
     * back to 100, so a meal lasts ceil(90 / drain) nights. Meals come in lumps, so this is the share, not tonight's count.
     */
    mealsSaved: function (isSlave) {
        const nights = drain => Math.ceil(90 / drain);
        const rationed = Math.round(this.FOOD_DRAIN * (isSlave ? this.SCARCITY.SLAVE_DRAIN : this.SCARCITY.GUEST_DRAIN));
        return 1 / nights(this.FOOD_DRAIN) - 1 / nights(rationed);
    },

    /** Called from processNpc for each guest and slave: the happiness from a full plate, or what rationing takes */
    nightly: function (npc, isSlave) {
        if (this.isHoarder(npc)) return;
        if (!this.rationing()) {
            // the beauty cap is for one stretch of hardship, which ends when the counter is back to 0
            if (!this.inScarcity()) delete npc.scarcityBeautyLost;
            if (this.getsExtra(npc)) {
                npc.happy = Math.min(100, (npc.happy ?? 0) + setup.personality.happyGain(npc, this.EXTRA_HAPPY));
            }
            return;
        }
        const S = this.SCARCITY;
        const days = this.scarcityDays();
        const week = this.scarcityWeek();
        const lost = this.night ??= { endurance: [], strength: [], beauty: [] };
        // Under 5s don't eat from the stores, so there's nothing to save on them
        if (setup.getAge(npc) >= 5) this.nightSaved = (this.nightSaved ?? 0) + this.mealsSaved(isSlave);
        npc.happy = Math.max(-100, (npc.happy ?? 0) - setup.personality.happyLoss(npc, this.scarcityHappy(isSlave)));
        const wear = stat => {
            npc[stat]--;
            lost[stat].push(npc.name);
        };
        const canWear = stat => (npc[stat] ?? 0) > 1;
        if (week >= S.WEAR_BOTH_WEEK) {
            ['strength', 'endurance'].forEach(stat => {
                if (canWear(stat) && setup.percentageChance(days)) wear(stat);
            });
        } else if (week >= S.WEAR_WEEK && setup.percentageChance(days)) {
            // One loss, landing on strength or endurance in proportion to their values (100 to 10 is 10:1 for strength)
            const stats = ['strength', 'endurance'].filter(canWear);
            const total = stats.reduce((sum, stat) => sum + npc[stat], 0);
            let pick = Math.random() * total;
            const hit = stats.find(stat => (pick -= npc[stat]) < 0) ?? stats[stats.length - 1];
            if (hit) wear(hit);
        }
        if (week >= S.BEAUTY_WEEK && !variables().player?.cheatFreezeBeauty && (npc.scarcityBeautyLost ?? 0) < S.BEAUTY_LOSS_CAP
            && (npc.beauty ?? 0) > 1 && setup.percentageChance(days)) {
            npc.beauty--;
            // the wash fade never drops beauty below baseBeauty, so it goes down with it
            if (typeof npc.baseBeauty === 'number' && npc.baseBeauty > 1) npc.baseBeauty--;
            npc.scarcityBeautyLost = (npc.scarcityBeautyLost ?? 0) + 1;
            lost.beauty.push(npc.name);
        }
    },

    /** Start of the night (Widget - sleep), before anyone is processed: moves the hardship count and says how things stand */
    beginNight: function () {
        this.night = { endurance: [], strength: [], beauty: [] };
        this.nightFood = 0;
        this.nightSaved = 0;
        const km = this.settings();
        if (!km) return;
        // A new stretch of hardship starts the food saved count over (km.rationSaved, shown by reportSaved)
        if (this.rationing() && !(km.scarcityDays > 0)) km.rationSaved = 0;
        const recovery = this.rationing() ? 0 : this.recoveryRate();
        km.scarcityDays = this.rationing() ? (km.scarcityDays ?? 0) + 1 : Math.max(0, (km.scarcityDays ?? 0) - recovery);
        const days = km.scarcityDays;
        const abundance = this.balance() === 'abundance';
        if (this.chosenBalance() !== 'standard' && !this.hasManagingCook()) {
            setup.sleepMessages.addJob('<span class="warning">Without a skilled cook in the kitchen, the meals were the usual ones, and your food approach ('
                + this.BALANCE_LABELS[this.chosenBalance()] + ') is on hold.</span>', 'kitchen');
        }
        if (this.rationing()) {
            const happy = this.scarcityHappy(false);
            const slaveHappy = this.scarcityHappy(true);
            setup.sleepMessages.addJob('Rationing, day ' + days + ': the thin portions are wearing on everyone. <strong>(Happiness -' + happy
                + (slaveHappy > happy ? ', slaves -' + slaveHappy : '') + ')</strong>', 'kitchen');
        } else if (this.penaltiesOn()) {
            setup.sleepMessages.addJob('The household is eating properly again, but the hardest workers haven\'t got their strength back yet.'
                + (abundance ? ' Extra portions are making up the difference for the chosen workers.' : '')
                + (recovery > this.SCARCITY.RECOVER ? ' With so many well fed, everyone is recovering faster.' : ''), 'kitchen');
        } else if (abundance && !setup.cabinInventory.has('food') && (km.extraPortions ?? []).length) {
            setup.sleepMessages.addJob('<span class="warning">There was no food to spare, so nobody got extra portions last night.</span>', 'kitchen');
        }
    },

    /**
     * While rationing, from SCARCITY.SOCIAL_WEEK, once a night: people competing for too little food turn on each other.
     * Grudges: each side's dislike / CLASH_DIVISOR is its own percent chance of a clash (at most one a pair), and a clash
     * costs both sides the same 1 to scarcityDays. Friendships within STRAIN_WINDOW_PER_WEEK x week of their line (FRIENDS
     * or CLOSE_FRIENDS) have STRAIN_CHANCE_PER_WEEK x week percent to lose 1 to scarcityDays on that side, which can drop
     * them a level or further (a pair that clashed tonight is left at that). Teens and up, no hoarders.
     */
    strainTies: function () {
        const S = this.SCARCITY;
        const week = this.scarcityWeek();
        if (!this.rationing() || week < S.SOCIAL_WEEK) return;
        const RB = setup.relationshipBetween;
        const T = setup.eveningSchoolSocial.TUNING;
        const days = this.scarcityDays();
        const strainWindow = S.STRAIN_WINDOW_PER_WEEK * week;
        const strainChance = S.STRAIN_CHANCE_PER_WEEK * week;
        const people = RB.household().filter(npc => npc?.id !== undefined && !this.isHoarder(npc)
            && setup.getAge(npc) >= setup.workSocial.TUNING.MIN_AGE);
        const stats = npc => ((npc.relationshipBetween ??= { stats: {}, likes: null, dislikes: [] }).stats ??= {});
        const lower = (from, to, amount) => {
            const s = stats(from);
            s[to.id] = Math.max(-100, (s[to.id] ?? 0) - amount);
        };
        const quarrels = [];
        const messages = [];
        for (const { a, b, before } of RB.pairsBefore(people)) {
            let changed = false;
            // Enemies already at -100 on both sides have nothing left to lose, so they aren't reported every night
            const bottomed = before.ab <= -100 && before.ba <= -100;
            const clash = !bottomed && [before.ab, before.ba].some(value => value < 0 && setup.percentageChance(-value / S.CLASH_DIVISOR));
            if (clash) {
                const amount = randomInteger(1, days);
                lower(a, b, amount);
                lower(b, a, amount);
                quarrels.push(a.name + ' and ' + b.name);
                changed = true;
            } else {
                for (const [from, to, value] of [[a, b, before.ab], [b, a, before.ba]]) {
                    const tier = RB.tier(value);
                    if (tier <= 0) continue;
                    const line = tier === 2 ? T.CLOSE_FRIENDS : T.FRIENDS;
                    if (value - line <= strainWindow && setup.percentageChance(strainChance)) {
                        lower(from, to, randomInteger(1, days));
                        changed = true;
                    }
                }
            }
            if (!changed) continue;
            // New grudges are announced the usual way; a friendship that slipped a level is announced here
            messages.push(...RB.milestones(a, b, '', before, 'the rationing'));
            const was = Math.min(RB.tier(before.ab), RB.tier(before.ba));
            const now = Math.max(0, Math.min(RB.tier(stats(a)[b.id] ?? 0), RB.tier(stats(b)[a.id] ?? 0)));
            if (was > 0 && now < was) {
                messages.push(setup.displayName(a) + ' and ' + setup.displayName(b) + ' are no longer '
                    + (was === 2 ? 'close friends' : 'friends') + '. The struggle for resources has come between them.');
                // So rebuilding the friendship is announced again
                const memA = a.relationshipBetween.esTier?.[b.id];
                const memB = b.relationshipBetween.esTier?.[a.id];
                if (memA) memA.pos = Math.min(memA.pos, now);
                if (memB) memB.pos = Math.min(memB.pos, now);
            }
        }
        if (quarrels.length) {
            const label = quarrels.length + (quarrels.length === 1 ? ' quarrel' : ' quarrels');
            setup.sleepMessages.addJob('Tempers flared over the short rations: ' + setup.nurseryOvernight.hoverLabel(quarrels, label)
                + ' broke out between people who already had little love for each other.', 'kitchen');
        }
        messages.forEach(msg => setup.sleepMessages.addJob(msg, 'kitchen'));
    },

    /** While rationing: the food the thin portions saved tonight, and over this stretch, so the player can weigh it against the hardship */
    reportSaved: function () {
        const saved = this.nightSaved ?? 0;
        this.nightSaved = 0;
        const km = this.settings();
        if (!km || !this.rationing() || saved <= 0) return;
        km.rationSaved = (km.rationSaved ?? 0) + saved;
        setup.sleepMessages.addJob('Rationing stretched the stores: about <strong class="iitem">' + (Math.round(saved * 10) / 10)
            + ' food</strong> saved tonight, <strong>' + Math.round(km.rationSaved) + '</strong> since the rationing began.', 'kitchen');
    },

    /** After the guests and slaves are processed: one line for each stat hardship wore down, names on hover */
    endNight: function () {
        this.applySharpening();
        this.reportSaved();
        this.strainTies();
        const labels = { endurance: 'Endurance', strength: 'Strength', beauty: 'Beauty' };
        Object.entries(this.night ?? {}).forEach(([stat, names]) => {
            if (!names.length) return;
            const who = setup.nurseryOvernight.hoverLabel(names, names.length + (names.length === 1 ? ' person' : ' people'));
            setup.sleepMessages.addJob('Going hungry wore ' + who + ' down. <strong>(' + labels[stat] + ' -1)</strong>', 'kitchen');
        });
        this.night = null;
    },

    /** The help tasks the cabin has the item for */
    helpTasks: function () {
        return Object.keys(this.HELP.TASKS).filter(task => setup.cabinInventory.has(this.HELP.TASKS[task]));
    },

    /** 'morning' before noon, 'afternoon' from noon on: the MC can help once in each */
    helpSlot: function () {
        return variables().gameDate.getHours() < 12 ? 'morning' : 'afternoon';
    },

    helpSlotUsed: function () {
        const help = this.settings()?.help;
        return !!help && help.day === variables().game.day && (help.slots ?? []).includes(this.helpSlot());
    },

    /** Why the MC can't ask where she needs help, or '' when he can */
    helpBlockedBy: function () {
        if (this.helpSlotUsed()) return this.helpSlot() === 'morning' ? 'Already helped this morning' : 'Already helped this afternoon';
        if (this.helpTasks().length) return '';
        const items = Object.values(this.HELP.TASKS).map(item => this.HELP.ITEM_LABELS[item]);
        return 'Need ' + items.slice(0, -1).join(', ') + ' or ' + items[items.length - 1];
    },

    /** Picks a task, uses up its item, takes up this half of the day and pleases the cook. Returns { task, happy, relationship } for the passage. */
    startHelp: function (cook) {
        const H = this.HELP;
        const day = variables().game.day;
        const km = this.settings();
        if (km.help?.day !== day) km.help = { day, slots: [] };
        km.help.slots.push(this.helpSlot());
        const task = this.helpTasks().random();
        setup.cabinInventory.drop(H.TASKS[task], 1);
        const happy = setup.personality.happyGain(cook, randomInteger(...H.COOK_HAPPY));
        const relationship = randomInteger(...H.COOK_RELATIONSHIP);
        cook.happy = Math.min(100, (cook.happy ?? 0) + happy);
        cook.relationship = Math.min(100, (cook.relationship ?? 0) + relationship);
        return { task, happy, relationship };
    },

    /** The cook can be the MC's partner by the game's rules and settings (adult, attracted, no belt, gay/trans settings) */
    helpPartnerOk: function (cook) {
        return setup.churchEncounters.mcOk(cook);
    },

    /**
     * The sexChance roll behind a task's lead-in. On a miss she's still warming up to the MC: WARMING_RELATIONSHIP
     * more, added to help (startHelp's result) so the passage shows the total.
     */
    helpRoll: function (cook, help) {
        if (setup.percentageChance(setup.sexChance(cook))) return true;
        const warming = randomInteger(...this.HELP.WARMING_RELATIONSHIP);
        cook.relationship = Math.min(100, (cook.relationship ?? 0) + warming);
        help.relationship += warming;
        return false;
    },

    /** Sets up the MC's sex scene with the cook at place ('kitchen' or 'shower'), coming back to the kitchen afterwards; the passage then calls <<fuck $tmpGirl>> */
    helpPrepareSex: function (cook, place) {
        setup.churchEncounters.prepareMc([cook], place, 'Kitchen-room');
    },

    /** Why the MC can't sharpen the equipment right now, or '' when he can */
    sharpenBlockedBy: function () {
        const v = variables();
        const S = this.SHARPEN;
        if (this.settings()?.sharpen?.day === v.game.day) return 'Already done today';
        if (!setup.cabinInventory.has('metal', S.METAL)) return 'Need ' + S.METAL + ' metal';
        if ((v.player.endurance ?? 0) < S.MIN_ENDURANCE) return 'Need endurance ' + S.MIN_ENDURANCE + '+';
        return '';
    },

    /** Percent chance the MC cuts himself while sharpening or doing prep work; doubled while drunk */
    cutChance: function () {
        const S = this.SHARPEN;
        const pct = Math.clamp(S.CUT_BASE - S.CUT_PER_INT * (variables().player.int ?? 0), S.CUT_MIN, S.CUT_MAX);
        return setup.conditionHas('drunk') ? Math.min(S.DRUNK_CUT_MAX, pct * S.DRUNK_CUT) : pct;
    },

    /**
     * The MC sharpens the equipment with the cook: uses the metal, rolls the nights and the boost, and pleases her.
     * Returns { nights, boost, raised, shortened, cut, handyman, happy, relationship } for the passage. The caller adds the time and the bleeding.
     */
    sharpen: function (cook) {
        const S = this.SHARPEN;
        const km = this.settings();
        const old = km.sharpen ?? {};
        const active = (old.nightsLeft ?? 0) > 0;
        const handymanRank = setup.perks.rank('handyman');
        const handyman = handymanRank > 0;
        const nights = randomInteger(...S.DAYS) + (handyman ? randomInteger(...S.HANDYMAN_DAYS) : 0);
        const roll = randomInteger(...S.BOOST) + (handymanRank >= 2 ? randomInteger(...S.HANDYMAN_BOOST) : 0);
        const boost = active ? Math.max(old.boost, roll) : roll;
        km.sharpen = { nightsLeft: nights, boost, day: variables().game.day, carry: active ? (old.carry ?? 0) : 0 };
        setup.cabinInventory.drop('metal', S.METAL);
        const happy = setup.personality.happyGain(cook, randomInteger(...S.COOK_HAPPY));
        const relationship = randomInteger(...S.COOK_RELATIONSHIP);
        cook.happy = Math.min(100, (cook.happy ?? 0) + happy);
        cook.relationship = Math.min(100, (cook.relationship ?? 0) + relationship);
        return {
            nights, boost, handyman: handymanRank, happy, relationship,
            raised: active && roll > old.boost,
            shortened: active && nights < old.nightsLeft,
            cut: setup.percentageChance(this.cutChance())
        };
    },

    /** Food the household brought in tonight (garden, hunters, forest berries), for the sharpened equipment's share */
    foodGathered: function (count) {
        if (count > 0) this.nightFood = (this.nightFood ?? 0) + count;
    },

    /** End of the night: the sharpened equipment's extra food from what came in, fractions carried over, and the wear */
    applySharpening: function () {
        const sharp = this.settings()?.sharpen;
        const gathered = this.nightFood ?? 0;
        this.nightFood = 0;
        if (!sharp || (sharp.nightsLeft ?? 0) <= 0) return;
        if (gathered && setup.relationshipBetween.household().some(npc => npc.assignedTo === 'kitchen')) {
            const share = (sharp.carry ?? 0) + gathered * sharp.boost / 100;
            const extra = Math.floor(share);
            sharp.carry = Math.round((share - extra) * 100) / 100;
            if (extra) {
                setup.cabinInventory.pickup('food', extra);
                const totals = State.temporary.totals;
                if (totals) totals.food = (totals.food ?? 0) + extra;
                setup.sleepMessages.addJob('With the sharpened equipment, the cook got more out of what the household brought in. <strong class="iitem">+'
                    + extra + ' food</strong>', 'kitchen');
            }
        }
        sharp.nightsLeft--;
        if (!sharp.nightsLeft) {
            sharp.carry = 0;
            setup.sleepMessages.addJob('The kitchen equipment has gone dull again.', 'kitchen');
        }
    },

    /** "2 guests, 1 slave" */
    countText: function (group) {
        const part = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
        return [group.guests && part(group.guests, 'guest'), group.slaves && part(group.slaves, 'slave')].filter(Boolean).join(', ');
    },

    /** Store the MC's choice. jobs only counts for abundance; other balances keep the last picks. */
    choose: function (balance, jobs = []) {
        const v = variables();
        v.player.baseManagement ??= {};
        const km = v.player.baseManagement.kitchenManage ??= { introDay: v.game.day };
        km.balance = balance;
        km.extraPortions = balance === 'abundance' ? [...jobs] : (km.extraPortions ?? []);
        km.changedDay = v.game.day;
        return km;
    }
};
