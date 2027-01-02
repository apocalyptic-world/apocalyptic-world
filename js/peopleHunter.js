/*
 * People hunter job (guests only), one hunter at a time. The Policies page picks how she works
 * ($player.baseManagement.peopleHunterMode):
 *
 * Slave hunter ('slave', the default): roams the land and now and then brings a woman back to the basement.
 *   - needs 100 submission, 40+ relationship, 40+ strength and a knife
 *   - level 2 (80+ strength, 80+ relationship, scavenger skill) hunts more often and catches prettier women
 *   - 4% (level 2: 6%) a night, one catch at a time, uses up a rope per catch, nothing when the basement is full
 *   - a quarter of the catches come from a discovered settlement, which costs 5 relationship with it
 *   - catches are flagged `hunted` and sell at half price until trained (submission 80+), see <<slaveValue>>
 *
 * Bandit hunter ('bandit'): patrols the woods and the roads and catches the bandits who prey on your people.
 *   - needs 70+ relationship, 40+ strength and a knife, a sword or a crossbow with arrows
 *   - level 2: 80+ strength, 80+ relationship and the woodcraft skill
 *   - 4% (level 2: 6%) a night to catch a bandit (50% men, 35% women, 15% trans women; 60/40 without trans content).
 *     A catch uses up a rope. Men go to the basement or to the city for 10-35 caps ($player.baseManagement.banditMalesTo),
 *     everyone else to the basement. No rope, or no cell for her: the bandit is driven off.
 *   - catches come in like captured fighters (relationship -100, maybe some submission), know something
 *     (Interrogation) and sell at half price until trained
 *   - a quarter of the catches come from a hostile, unfriendly or neutral settlement: -5 relationship with it
 *   - while she's on patrol, when a hostile settlement demands a woman, tries an abduction or grabs a scavenger,
 *     she stops it 50% of the time (75% with binoculars); level 2 does the same for the forest threats (toll ambush,
 *     kidnapping, assault, toll demand). A stopped attack is reported in the morning, and she catches one of the
 *     attackers with a chance equal to her strength, at most 90% (setup.peopleHunter.intercepts)
 *   - level 2: 15% of the bandits she takes had a captive with them, beauty 65-90
 *     ('People hunter - rescued captive' the next morning)
 *
 * Both: 3% a night to come home hurt; the capture risk by hostile settlements runs in setup.sleep.processNpc.
 * The nightly work runs in the 'sleepPeopleHunter' include.
 */
setup.peopleHunter = {
    JOB: 'people_hunter',
    CATCH_CHANCE: { 1: 4, 2: 6 },
    INJURY_CHANCE: 3,
    SETTLEMENT_SHARE: 25,
    SETTLEMENT_RELATIONSHIP: -5,
    TRAINED_SUB: 80,
    BANDIT_RELATIONSHIP: 70,
    RESCUE_CHANCE: 15,
    CAPTIVE_BEAUTY: [65, 90],
    INTERCEPT_CATCH_MAX: 90,   /* % to catch an attacker she stopped: her strength, at most this */
    CITY_REWARD: [10, 35],

    /** The approach picked on the Policies page: 'slave' or 'bandit' */
    mode: function () {
        return variables().player?.baseManagement?.peopleHunterMode === 'bandit' ? 'bandit' : 'slave';
    },

    isBandit: function () {
        return this.mode() === 'bandit';
    },

    /** Where caught bandit men go: 'basement' or 'city' */
    malesTo: function () {
        return variables().player?.baseManagement?.banditMalesTo === 'city' ? 'city' : 'basement';
    },

    label: function (mode) {
        return (mode ?? this.mode()) === 'bandit' ? 'Bandit hunter' : 'Slave hunter';
    },

    meetsRequirements: function (npc, mode) {
        mode = mode ?? this.mode();
        if (!npc || setup.getAge(npc) < 18 || (npc.traits ?? []).includes('feral') || (npc.strength ?? 0) < 40) {
            return false;
        }
        return mode === 'bandit'
            ? (npc.relationship ?? 0) >= this.BANDIT_RELATIONSHIP
            : (npc.sub ?? 0) >= 100 && (npc.relationship ?? 0) >= 40;
    },

    requirementsText: function (mode) {
        return (mode ?? this.mode()) === 'bandit'
            ? 'Needs 70 relationship, 40 strength and a knife, sword or crossbow with arrows'
            : 'Needs 100 submission, 40 relationship, 40 strength and a knife';
    },

    level2Text: function (mode) {
        return 'Level 2 needs 80+ strength, 80+ relationship and the ' + ((mode ?? this.mode()) === 'bandit' ? 'woodcraft' : 'scavenger') + ' skill';
    },

    level: function (npc, mode) {
        const skill = (mode ?? this.mode()) === 'bandit' ? 'woodcraft' : 'scavenger';
        return (npc.strength ?? 0) >= 80 && (npc.relationship ?? 0) >= 80 && (npc.skills ?? []).includes(skill) ? 2 : 1;
    },

    catchChance: function (npc, mode) {
        return this.CATCH_CHANCE[this.level(npc, mode)] * (1 + this.traitMod(npc, 'capture'));
    },

    /** Armed for the approach: a knife, or for bandits also a sword or a crossbow with arrows */
    hasWeapon: function (npc, mode) {
        const has = function (id) { return setup.npcInventoryHas(npc, id); };
        if ((mode ?? this.mode()) !== 'bandit') {
            return has('knife');
        }
        return has('knife') || has('sword') || (has('crossbow') && has('arrow'));
    },

    /** The assigned hunter, or null */
    hunter: function () {
        return (variables().guests ?? []).find(function (g) { return g?.assignedTo === 'people_hunter'; }) ?? null;
    },

    /** The hunter while she doesn't qualify for the other approach: the policy can't be switched until she's unassigned */
    lockedBy: function () {
        const h = this.hunter();
        return h && !this.meetsRequirements(h, this.isBandit() ? 'slave' : 'bandit') ? h : null;
    },

    /** The bandit hunter out on patrol (armed, not hurt), or null */
    onPatrol: function () {
        const h = this.isBandit() ? this.hunter() : null;
        return h && !h.sick && this.meetsRequirements(h, 'bandit') && this.hasWeapon(h, 'bandit') ? h : null;
    },

    patrolLevel: function () {
        const h = this.onPatrol();
        return h ? this.level(h, 'bandit') : 0;
    },

    /*
     * Personality traits (js/personality.js) on the job, as changes to the base odds:
     *   injury: points on the 3% a night to come home hurt
     *   intercept: points on the 50% (75% with binoculars) to stop an attack (bandit hunter)
     *   capture: share more or less on the nightly catch chance (4%/6%); x60 as points on the catch after an intercept
     *   rescue: points on the 15% to free a bandit's captive (bandit hunter, level 2)
     * Resilient heals a night faster for every night hurt (setup.sleep.processNpc), shown on the roster only.
     */
    TRAIT_MODS: {
        cautious:      { injury: -1.5, intercept: -15 },
        nervous:       { injury: 2, capture: -0.25 },
        careless:      { injury: 3 },
        confident:     { injury: -1, capture: 0.25 },
        organized:     { injury: -1, intercept: 15 },
        curious:       { injury: 1, intercept: 10, rescue: 10 },
        compassionate: { capture: -0.25, rescue: 10 }
    },

    /** Sum of the trait changes of one kind for this hunter */
    traitMod: function (npc, kind) {
        let sum = 0;
        for (const [key, mods] of Object.entries(this.TRAIT_MODS)) {
            if (mods[kind] && setup.personality.has(npc, key)) {
                sum += mods[kind];
            }
        }
        return sum;
    },

    /** Chance (%) a night to come home hurt */
    injuryChance: function (npc) {
        return Math.max(0.5, this.INJURY_CHANCE + this.traitMod(npc, 'injury'));
    },

    /** Chance (%) to stop an attack: 50, 75 with binoculars, then her traits */
    interceptChance: function (h) {
        const base = setup.npcInventoryHas(h, 'binoculars') ? 75 : 50;
        return Math.max(10, Math.min(95, base + this.traitMod(h, 'intercept')));
    },

    /** Chance (%) to catch one of the attackers she stopped: her strength with her traits, at most 90 */
    interceptCatchChance: function (h) {
        return Math.max(0, Math.min(this.INTERCEPT_CATCH_MAX, (h.strength ?? 0) + this.traitMod(h, 'capture') * 60));
    },

    /** Chance (%) a bandit she takes had a captive with them (level 2) */
    rescueChance: function (h) {
        return this.RESCUE_CHANCE + this.traitMod(h, 'rescue');
    },

    /** Household Roster: what a personality trait does in this job, for the approach picked now; null when nothing */
    traitImpact: function (key) {
        const bandit = this.isBandit();
        if (key === 'resilient') {
            return { text: 'Heals about twice as fast when hurt on the job', neg: false };
        }
        const m = this.TRAIT_MODS[key];
        if (!m) {
            return null;
        }
        const parts = [];
        let good = 0, bad = 0;
        if (m.injury) {
            parts.push((m.injury < 0 ? 'Hurt less often' : 'Hurt more often') + ' (' + (this.INJURY_CHANCE + m.injury) + '% a night instead of ' + this.INJURY_CHANCE + '%)');
            m.injury < 0 ? good++ : bad++;
        }
        if (m.capture) {
            const pct = Math.round(Math.abs(m.capture) * 100);
            parts.push((m.capture > 0 ? 'catches ' + pct + '% more often' : 'catches ' + pct + '% less often') + (bandit ? ', and is ' + (m.capture > 0 ? 'likelier' : 'less likely') + ' to catch an attacker she stopped' : ''));
            m.capture > 0 ? good++ : bad++;
        }
        if (bandit && m.intercept) {
            parts.push((m.intercept > 0 ? 'stops more attacks (+' : 'stops fewer attacks (') + m.intercept + '%)');
            m.intercept > 0 ? good++ : bad++;
        }
        if (bandit && m.rescue) {
            parts.push('finds more captives (+' + m.rescue + '% at level 2)');
            good++;
        }
        if (!parts.length) {
            return null;
        }
        const text = parts.join('; ');
        return { text: text.charAt(0).toUpperCase() + text.slice(1), neg: bad > 0 && good === 0 };
    },

    /* Attacks a bandit hunter can stop. stop: she drove them off; caught: she got hold of one (the catch result
       follows as its own sentence). forest: level 2 only. male: a lone attacker the scene describes as a man,
       so the one she catches is a man too. */
    THREATS: {
        womanDemand: {
            stop: function (h, s) { return h.name + ' stopped riders from ' + s.name + ' on the road and turned them back. They were carrying a demand that you hand over a woman, and it never reached you.'; },
            caught: function (h, s) { return h.name + ' stopped riders from ' + s.name + ' on the road and dragged one of them out of the saddle before the rest fled. They were carrying a demand that you hand over a woman, and it never reached you.'; },
            log: 'Messengers demanding a woman were turned back by the player\'s bandit hunter.'
        },
        abduction: {
            stop: function (h, s) { return h.name + ' spotted a raiding party from ' + s.name + ' creeping toward the settlement to snatch one of your people, and drove them off before they got close.'; },
            caught: function (h, s) { return h.name + ' spotted a raiding party from ' + s.name + ' creeping toward the settlement to snatch one of your people, and drove them off before they got close. One of them didn\'t get away.'; },
            log: 'A raid to abduct someone was turned back by the player\'s bandit hunter.'
        },
        scavenger: {
            stop: function (h, s, w) { return h.name + ' was shadowing ' + w.name + '\'s scavenging route when riders from ' + s.name + ' tried to grab ' + setup.pronounceWho(w) + ', and drove them off.'; },
            caught: function (h, s, w) { return h.name + ' was shadowing ' + w.name + '\'s scavenging route when riders from ' + s.name + ' tried to grab ' + setup.pronounceWho(w) + '. ' + ucfirst(setup.pronounceWhat(h)) + ' drove them off, all but one.'; },
            log: 'Riders sent to grab one of the player\'s scavengers were driven off by the player\'s bandit hunter.'
        },
        kidnap: {
            forest: true,
            stop: function (h, s, w) { return h.name + ' caught two strangers trying to drag ' + w.name + ' off the forest path and chased them off.'; },
            caught: function (h, s, w) { return h.name + ' caught two strangers trying to drag ' + w.name + ' off the forest path. One of them got away, the other didn\'t.'; }
        },
        assault: {
            forest: true, male: true,
            stop: function (h, s, w) { return h.name + ' stepped in when a stranger went after ' + w.name + ' in the forest, and chased him off before he could lay a hand on ' + setup.pronounceWho(w) + '.'; },
            caught: function (h, s, w) { return h.name + ' stepped in when a stranger went after ' + w.name + ' in the forest, and caught him before he could lay a hand on ' + setup.pronounceWho(w) + '.'; }
        },
        toll: {
            forest: true, male: true,
            stop: function (h, s, w) { return h.name + ' found an armed stranger waiting on the forest path to shake ' + w.name + ' down for caps, and sent him packing before he could make his demand.'; },
            caught: function (h, s, w) { return h.name + ' found an armed stranger waiting on the forest path to shake ' + w.name + ' down for caps, and caught him before he could make his demand.'; }
        },
        ambush: {
            forest: true, male: true,
            stop: function (h, s, w) { return h.name + ' was waiting in the trees when the toll man came back for ' + w.name + ', and drove him out of the woods for good.'; },
            caught: function (h, s, w) { return h.name + ' was waiting in the trees when the toll man came back for ' + w.name + ', and caught him.'; }
        }
    },

    /*
     * Tonight's patrol state: the workers she saved (sleepForest: none of the later threats hits a saved worker),
     * and whether the quiet night message is due (endNight). Tied to the morning report, which the sleep widget
     * makes new every night: keying it by the day number left last run's state behind when a save was loaded
     * or the night replayed on the same day.
     */
    _night: { report: null, quiet: null, busy: false, saved: [], missed: [], blamed: [] },

    night: function () {
        const report = setup.sleepMessages.get();
        if (this._night.report !== report) {
            this._night = { report: report, quiet: null, busy: false, saved: [], missed: [], blamed: [] };
        }
        return this._night;
    },

    MISSED_BETWEEN: [5, 10],   /* relationshipBetween a worker loses toward the bandit hunter who could have stopped an attack and didn't */
    SAVED_BETWEEN: [3, 6],     /* ...and gains toward the one who stopped it */

    /** Shifts worker's relationshipBetween toward the hunter by a roll in [low, high] (negative for a loss), with milestone lines */
    towardHunter: function (h, worker, low, high) {
        const rb = setup.relationshipBetween;
        const before = rb.pairBefore(worker, h);
        worker.relationshipBetween ??= { stats: {}, likes: null, dislikes: [] };
        worker.relationshipBetween.stats ??= {};
        const stats = worker.relationshipBetween.stats;
        stats[h.id] = Math.clamp((stats[h.id] ?? 0) + window.randomInteger(low, high), -100, 100);
        for (const msg of rb.milestones(worker, h, '', before, 'patrol')) {
            setup.sleepMessages.addJob(msg, 'household');
        }
    },

    /**
     * An attack on worker got past the bandit hunter on patrol: named in the quiet night message ("might disagree"),
     * and, if she had a chance to stop it (blame), the worker holds it against her. Once a night each.
     */
    missed: function (h, worker, blame) {
        const n = this.night();
        if (!worker?.id || worker === h || worker.id === h.id) {
            return;
        }
        if (!n.missed.includes(worker.id)) {
            n.missed.push(worker.id);
        }
        if (blame && !n.blamed.includes(worker.id)) {
            n.blamed.push(worker.id);
            this.towardHunter(h, worker, -this.MISSED_BETWEEN[1], -this.MISSED_BETWEEN[0]);
        }
    },

    savedTonight: function (worker) {
        return this.night().saved.includes(worker?.id);
    },

    /** End of the guest loop (Widget - sleep): the quiet night message, unless she stopped an attack tonight */
    endNight: function () {
        const n = this.night();
        if (n.quiet && !n.busy) {
            /* workers an attack got through to tonight (missed) */
            const names = n.missed.map(id => setup.getNpcById(id)).filter(Boolean).map(npc => setup.displayName(npc));
            const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
            setup.sleepMessages.addJob(n.quiet + ' patrolled the woods and the roads. No sign of bandits today.'
                + (list ? ' <em>(' + list + ' might disagree!)</em>' : ''), 'people_hunter');
        }
    },

    /**
     * An attack just fired: settlement woman demand or abduction (setup.settlements.dailyUpdateAll), scavenger
     * capture (setup.sleep.processNpc) or a forest threat (sleepForest, level 2 only). A bandit hunter on patrol
     * stops it 50% of the time (75% with binoculars), and then catches one of them with a chance equal to her
     * strength, at most 90%. Reports in the morning messages; true when stopped.
     * s: the settlement behind it (or null), worker: the worker it was aimed at (or null)
     */
    intercepts: function (kind, s, worker) {
        const threat = this.THREATS[kind];
        const h = this.onPatrol();
        if (!threat || !h) {
            return false;
        }
        /* a level 1 hunter doesn't cover the forest: no chance to stop it there */
        const chance = !(threat.forest && this.level(h, 'bandit') < 2);
        if (!chance || !setup.percentageChance(this.interceptChance(h))) {
            /* callers check this last, so the attack goes ahead; the worker only blames her if she had a chance */
            if (worker) {
                this.missed(h, worker, chance);
            }
            return false;
        }
        /* the usual cooldowns, as if the attack had played out */
        const g = variables().game;
        if (kind === 'ambush') {
            delete g.forest_toll_ambush_day; /* the toll man won't try again */
        } else if (kind === 'kidnap') {
            g.forest_kidnap_day = g.day;
        } else if (kind === 'toll') {
            g.forest_toll_day = g.day;
        }
        if (worker) {
            this.night().saved.push(worker.id);
            if (worker !== h && worker.id !== h.id) {
                this.towardHunter(h, worker, this.SAVED_BETWEEN[0], this.SAVED_BETWEEN[1]); /* grateful */
            }
        }
        if (s && threat.log) {
            setup.settlements.logEvent(s, threat.log);
            setup.settlements.save(setup.settlements.getAll());
        }
        this.night().busy = true;
        let text;
        if (setup.percentageChance(this.interceptCatchChance(h))) {
            text = threat.caught(h, s, worker) + ' ' + this.catchBandit(h, { settlement: s, gender: threat.male ? 1 : undefined });
        } else {
            text = threat.stop(h, s, worker);
        }
        setup.sleepMessages.addJob(text, 'people_hunter');
        return true;
    },

    /** Automatization (Bedrom - auto_morning): a slave hunter always carries just a knife; a bandit hunter follows the job weapons setting */
    fixedWeapons: function () {
        return this.isBandit() ? null : ['knife'];
    },

    basementHasRoom: function () {
        const v = variables();
        return !!(v.game.location?.basement ?? false) && (v.slaves ?? []).length < (v.basementLimit ?? 0);
    },

    /** Rope she carries: she's out in the field, so nothing comes from storage (automatization restocks her) */
    hasRope: function (npc) {
        return !!setup.npcInventoryHas(npc, 'rope');
    },

    /** Uses up the rope for one catch */
    useRope: function (npc) {
        setup.npcInventoryRemove(npc, 'rope', 1);
    },

    /** Beauty of a slave hunter's catch: 30-60, level 2 up to 75, level 2 with binoculars 5% of the time 80-90 */
    rollBeauty: function (npc, lvl) {
        lvl = lvl ?? this.level(npc);
        if (lvl === 2 && setup.npcInventoryHas(npc, 'binoculars') && setup.percentageChance(5)) {
            return window.randomInteger(80, 90);
        }
        return window.randomInteger(30, lvl === 2 ? 75 : 60);
    },

    /**
     * A discovered settlement the catch was taken from (a quarter of the time), or null.
     * Bandits only come from hostile, unfriendly or neutral settlements.
     */
    pickSettlement: function (bandits) {
        if (!setup.percentageChance(this.SETTLEMENT_SHARE)) {
            return null;
        }
        const options = setup.settlements.getAll().filter(function (s) {
            return s.discovered && !s.destroyed && (!bandits || s.relationship < 20);
        });
        return options.length ? options[window.randomInteger(0, options.length - 1)] : null;
    },

    /** Half price at the market while she is untrained */
    isUntrainedCatch: function (npc) {
        return !!npc?.hunted && (npc.sub ?? 0) < this.TRAINED_SUB;
    },

    /* ── Bandit hunter ─────────────────────────────────────────────────────── */

    /** 50% men, 35% women, 15% trans women; 60/40 without trans content */
    banditGender: function () {
        const r = Math.random() * 100;
        if (settings.transEnabled) {
            return r < 50 ? 1 : r < 85 ? 0 : 2;
        }
        return r < 60 ? 1 : 0;
    },

    /** gender: force one (an attacker the forest scenes describe as a man), or leave it to banditGender */
    newBandit: function (gender) {
        const npc = setup.humans.newAdult({ gender: gender ?? this.banditGender(), now: variables().gameDate });
        npc.strength = window.randomInteger(30, 60);
        npc.traits = (npc.traits ?? []).filter(function (t) { return t !== 'pacifist'; });
        npc.origin = 'Bandit';
        return npc;
    },

    /** Locked up like a captured fighter (<<fightEnd>>), knows something worth asking about (Interrogation) */
    lockUp: function (npc, settlement) {
        npc.relationship = -100;
        if (setup.percentageChance(5) && !npc.traits.includes('sadistic')) {
            npc.traits.push('sadistic');
        }
        if (setup.percentageChance(50)) {
            npc.sub = (npc.sub ?? 0) + window.randomInteger(30, 50);
        }
        npc.hunted = true;
        npc.knowsIntel = true;
        setup.npc.addHistory(npc, 'captured', settlement ? { reason: 'bandit', place: settlement.name } : { reason: 'bandit' });
        variables().slaves.push(npc);
        const st = (variables().player.stats ??= {});
        st.people_captured = (st.people_captured ?? 0) + 1;
    },

    /** The bandit's captive, freed by a level 2 hunter: a woman (a trans woman 25% of the time with trans content),
        as pretty as the women bandits go after */
    newCaptive: function () {
        const gender = settings.transEnabled && setup.percentageChance(25) ? 2 : 0;
        const npc = setup.humans.newAdult({ gender: gender, now: variables().gameDate });
        npc.beauty = window.randomInteger(this.CAPTIVE_BEAUTY[0], this.CAPTIVE_BEAUTY[1]);
        npc.origin = 'Bandit captive';
        return npc;
    },

    /** The rescued captive waiting for the morning, or null (dropped when the hunter is gone) */
    pendingRescue: function () {
        const g = variables().game;
        if (!g.banditRescue) {
            return null;
        }
        if (!setup.getNpcById(g.banditRescue.hunterId)) {
            delete g.banditRescue;
            return null;
        }
        return g.banditRescue;
    },

    /**
     * The hunter got hold of a bandit: rope, then the basement or the city (men, by policy); with no rope or no
     * free cell the bandit is let go. A level 2 hunter may free the bandit's captive.
     * opts.settlement: the settlement the bandit rode for (undefined: a quarter of the time a hostile, unfriendly
     * or neutral one), opts.gender: force the bandit's gender.
     * Returns the morning report sentences that follow the one saying she caught someone.
     */
    catchBandit: function (h, opts) {
        opts = opts ?? {};
        const v = variables();
        const bandit = this.newBandit(opts.gender);
        const him = setup.pronounceWho(bandit);
        const He = ucfirst(setup.pronounceWhat(bandit));
        const who = setup.pronounceWhat(h);
        const toCity = bandit.gender === setup.GENDER.MAN && this.malesTo() === 'city';
        if (!this.hasRope(h)) {
            return 'With no rope to tie ' + him + ' up, ' + who + ' just drove ' + him + ' off.';
        }
        if (!toCity && !this.basementHasRoom()) {
            return 'With no free cell in the basement, ' + who + ' had to let ' + him + ' go.';
        }
        this.useRope(h);
        const settlement = opts.settlement !== undefined ? opts.settlement : this.pickSettlement(true);
        if (settlement) {
            setup.settlements.modifyRelationship(settlement, this.SETTLEMENT_RELATIONSHIP, 'One of their raiders was caught by your bandit hunter');
            setup.settlements.save(setup.settlements.getAll());
        }
        let text;
        if (toCity) {
            const caps = window.randomInteger(this.CITY_REWARD[0], this.CITY_REWARD[1]);
            v.player.money += caps;
            text = ucfirst(who) + ' turned <strong>' + bandit.name + '</strong> in at the city for <strong>' + caps + ' caps</strong>.';
        } else {
            this.lockUp(bandit, settlement);
            text = ucfirst(who) + ' locked <strong>' + bandit.name + '</strong> in the basement. ' + He + ' might know something worth asking about.';
        }
        if (settlement) {
            text += ' ' + He + ' was one of <strong>' + settlement.name + '</strong>\'s raiders - they won\'t be happy about it.';
        }
        if (this.level(h, 'bandit') === 2 && !v.game.banditRescue && setup.percentageChance(this.rescueChance(h))) {
            v.game.banditRescue = { npc: this.newCaptive(), hunterId: h.id, banditName: bandit.name, banditGender: bandit.gender };
            text += ' <strong>' + ucfirst(who) + ' also found someone ' + bandit.name + ' had tied up, and brought her home.</strong>';
        }
        return text;
    },

    /** One night of patrol for the bandit hunter. Messages go to the morning report; a quiet night waits for endNight. */
    banditNight: function (npc) {
        const msg = function (text) { setup.sleepMessages.addJob(text, 'people_hunter'); };
        if (!this.hasWeapon(npc, 'bandit')) {
            msg(npc.name + ' stayed home: a bandit hunter needs a knife, a sword or a crossbow with arrows.');
            return;
        }
        npc.stats ??= {};
        npc.stats.people_hunter = (npc.stats.people_hunter ?? 0) + 1;

        if (setup.percentageChance(this.injuryChance(npc))) {
            const days = window.randomInteger(2, 4);
            npc.sick = { days: days, desc: 'hurt fighting bandits', id: 'hunting' };
            setup.sleepMessages.addMain('<span class="warning">' + npc.name + ' came back from patrol hurt and needs ' + days + ' days to recover.</span>');
            return;
        }
        if (!setup.percentageChance(this.catchChance(npc, 'bandit'))) {
            this.night().quiet = npc.name;
            return;
        }
        this.night().busy = true;
        msg(npc.name + ' caught a bandit on the trail. ' + this.catchBandit(npc));
    }
};
