/**
 * Combat training at the fireplace: small, focused classes run by the MC, a step up from the group workout.
 *
 *   $player.quests.combatTraining   set by the proposal scene (Combat training - proposal); unlocks the classes
 *   $player.combatTrainingToday     { day, sessions, students }: classes run today (for the daily limits)
 *   npc.fightCage.fightTraining     classes taken (not pacifists); shown in NPC info under the fight cage stats
 *
 * The same people can train in several classes a day; the MC's endurance is the limit (dailyLimit).
 *
 * Fight training plus fight cage wins reaching FIGHTER_TOTAL gives a FIGHTER_CHANCE % roll for the Fighter skill,
 * after each class and after each cage fight (fighterRoll).
 */
setup.combatTraining = {
    ENERGY: 50,
    MIN_INT: 10,
    MIN_STRENGTH: 30,
    MIN_ENDURANCE: 10,
    MIN_GROUP: 2,
    ADULT_CAP: 100,
    STUDENT_CAP: 50,
    FIGHTER_TOTAL: 50,
    FIGHTER_CHANCE: 30,
    GATE_DAYS: 90,
    /* Proposal speaker: guards and companions are this many times as likely as anyone else */
    SPEAKER_FAVOR: 4,
    /* Jobs nobody can be called away from while on shift: outside the settlement, the day school teacher, and milkers.
       Everyone else working in the settlement can be called over; night workers (hunters) are home in the day. */
    ON_DUTY_JOBS: ['forest', 'quarry', 'overseer', 'scavenging', 'people_hunter', 'streets', 'nightclub', 'strip_club', 'school', 'milk_barn'],
    HOURS: { from: '08:00', to: '22:00' },
    STUDENT_HOURS: { from: '15:00', to: '19:00' },

    /* ---------- the MC ---------- */

    /** Rank 50 or better in the cage, or strength 100, with 5 fights won; or 50 fights won. Intelligence 10 either way. */
    mcQualified() {
        const p = variables().player;
        const won = p.stats?.fights_won ?? 0;
        const fighter = (p.fighter_rank ?? 100) <= 50 || (p.strength ?? 0) >= 100;
        return (p.int ?? 0) >= this.MIN_INT && ((fighter && won >= 5) || won >= 50);
    },

    isUnlocked() {
        return !!variables().player.quests?.combatTraining;
    },

    /** Most participants in one class: intelligence / 5 */
    maxGroup() {
        return Math.floor((variables().player.int ?? 0) / 5);
    },

    /** Classes a day: 1 under endurance 50, 2 from 50, 3 from 100, and so on. Student classes count toward it. */
    dailyLimit() {
        return Math.floor(Math.max(0, variables().player.endurance ?? 0) / 50) + 1;
    },

    today() {
        const p = variables().player;
        const day = variables().game.day;
        if (p.combatTrainingToday?.day !== day) {
            p.combatTrainingToday = { day: day, sessions: 0, students: 0 };
        }
        return p.combatTrainingToday;
    },

    sessionsLeft() {
        return Math.max(0, this.dailyLimit() - this.today().sessions);
    },

    /* ---------- who can train ---------- */

    hasSchool() {
        return !!variables().player.quests?.school_built;
    },

    /** School-age children (5 to 17), healthy */
    schoolKids() {
        return this.hasSchool() ? setup.nurseryEncounters.healthyKids(5, 17) : [];
    },

    /** Adults who could be offered a class: guests, plus slaves in the MC's party */
    adultCandidates() {
        const v = variables();
        const slaveCompanions = setup.companions.list().filter((n) => setup.companions.listOf(n) === 'slave');
        return (v.guests ?? []).concat(slaveCompanions).filter((n) => n?.id && setup.getAge(n) >= 18);
    },

    isGuard(npc) {
        return npc?.assignedTo === 'guard';
    },

    isCompanion(npc) {
        return setup.companions.has(npc);
    },

    /** Has the strength and endurance to start (adults only) */
    meetsBasics(npc) {
        return (npc.strength ?? 0) >= this.MIN_STRENGTH && (npc.endurance ?? 0) >= this.MIN_ENDURANCE;
    },

    /** Somewhere else or unfit right now: '' when free */
    busy(npc) {
        if (typeof npc.sick !== 'undefined') return 'Sick or hurt';
        if (setup.baseManagement.pregnantPrivilege.wantsRation(npc)) return 'Pregnant (privilege)';
        if (this.ON_DUTY_JOBS.includes(npc.assignedTo) && setup.isAtWork(npc, variables().weather)) return 'At work';
        if (setup.eveningSchool.attends(npc)) return 'In evening class'; /* instructors and students alike */
        return '';
    },

    /** null when this NPC can join a class of this mode ('guests' or 'students'), else why not */
    blocker(npc, mode) {
        if (mode === 'students') return null;
        const busy = this.busy(npc);
        if (busy) return busy;
        if ((npc.strength ?? 0) < this.MIN_STRENGTH) return 'Needs strength ' + this.MIN_STRENGTH;
        if ((npc.endurance ?? 0) < this.MIN_ENDURANCE) return 'Needs endurance ' + this.MIN_ENDURANCE;
        return null;
    },

    /** Everyone listed for this mode, those who can train first: [{ npc, blocker }] */
    roster(mode) {
        const list = mode === 'students' ? this.schoolKids() : this.adultCandidates();
        const rows = list.map((npc) => ({ npc: npc, blocker: this.blocker(npc, mode) }));
        return rows.filter((r) => !r.blocker).concat(rows.filter((r) => r.blocker));
    },

    available(mode) {
        return this.roster(mode).filter((r) => !r.blocker).map((r) => r.npc);
    },

    /* ---------- starting a class ---------- */

    studentsOffered() {
        return this.schoolKids().length > 0;
    },

    studentHours() {
        return timeBetween(this.STUDENT_HOURS.from, this.STUDENT_HOURS.to);
    },

    /** '' when a class of this mode can start now, else why not */
    cantStart(mode) {
        const p = variables().player;
        if (!this.mcQualified()) return 'You need to be a proven fighter (cage rank 50 or strength 100, and 5 fights won; or 50 fights won) with intelligence ' + this.MIN_INT;
        if (!timeBetween(this.HOURS.from, this.HOURS.to) || !hasTime(1)) return 'Time between ' + this.HOURS.from + ' - ' + this.HOURS.to;
        if ((p.energy ?? 0) < this.ENERGY) return 'Energy ' + this.ENERGY;
        if (!this.sessionsLeft()) return 'You have run as many classes as you can today (' + this.dailyLimit() + ')';
        if (mode === 'students') {
            if (!this.studentHours()) return 'Students only after school, ' + this.STUDENT_HOURS.from + ' - ' + this.STUDENT_HOURS.to;
            if (this.today().students) return 'One class for the students a day';
        }
        if (this.maxGroup() < this.MIN_GROUP) return 'Intelligence ' + (this.MIN_GROUP * 5);
        if (this.available(mode).length < this.MIN_GROUP) return 'At least ' + this.MIN_GROUP + ' ' + (mode === 'students' ? 'students' : 'guests') + ' who can train';
        return '';
    },

    /** '' when the fireplace link can be used for some class */
    cantStartAny() {
        const adults = this.cantStart('guests');
        if (!adults || !this.studentsOffered()) return adults;
        return this.cantStart('students') ? adults : '';
    },

    /** Checks a picked group: '' when it can train, else why not */
    checkGroup(ids, mode) {
        ids = [...new Set((ids ?? []).map(String))];
        const max = this.maxGroup();
        if (ids.length < this.MIN_GROUP) return 'Pick at least ' + this.MIN_GROUP + '.';
        if (ids.length > max) return 'You can only handle ' + max + ' at once.';
        const cant = this.cantStart(mode);
        if (cant) return cant + '.';
        const free = this.available(mode).map((n) => String(n.id));
        const off = ids.find((id) => !free.includes(id));
        return off ? 'Someone picked can no longer train.' : '';
    },

    /* ---------- the class ---------- */

    /* Personality traits that matter in class (listed in the picker) */
    CLASS_TRAITS: ['confident', 'energetic', 'organized', 'resilient', 'nervous', 'sensitive', 'careless', 'cautious'],
    /* Personality: extra points (percent chance each) */
    TRAIT_BONUS: 20,
    /* nervous (strength + training) and sensitive (strength + endurance): percent chance to lose what they earned */
    TRAIT_LOSS: 10,
    /* Injury: (class size / max class size) * this, rolled once per class plus once per careless participant */
    INJURY_CHANCE: 10,
    INJURY_DAYS: [1, 3],
    /* A hurt student, and each of their parents, loses this much happiness and relationship with the MC */
    STUDENT_UPSET: [4, 8],

    has(npc, trait) {
        return setup.personality.has(npc, trait);
    },

    /**
     * One participant's points before caps: base 1 each (no fight training for pacifists), personality bonuses,
     * then nervous / sensitive may throw some away. Returns { strength, endurance, training, timid, fragile }.
     */
    points(npc) {
        const pts = { strength: 1, endurance: 1, training: this.isPacifist(npc) ? 0 : 1, timid: false, fragile: false };
        const bonus = () => setup.percentageChance(this.TRAIT_BONUS) ? 1 : 0;
        if (this.has(npc, 'confident')) { pts.strength += bonus(); pts.training += bonus(); }
        if (this.has(npc, 'energetic')) pts.strength += bonus();
        if (this.has(npc, 'organized')) pts.training += bonus();
        if (this.has(npc, 'resilient')) pts.endurance += bonus();
        if (this.isPacifist(npc)) pts.training = 0;
        if (this.has(npc, 'nervous') && setup.percentageChance(this.TRAIT_LOSS)) {
            pts.timid = true;
            pts.strength = 0;
            pts.training = 0;
        }
        if (this.has(npc, 'sensitive') && setup.percentageChance(this.TRAIT_LOSS)) {
            pts.fragile = true;
            pts.strength = 0;
            pts.endurance = 0;
        }
        return pts;
    },

    /** Adds up to n points to a stat, stopping at cap (a stat already over it is left alone). Returns the points added. */
    raise(npc, stat, n, cap) {
        const before = npc[stat] ?? 0;
        const added = Math.max(0, Math.min(n, cap - before));
        if (added) npc[stat] = before + added;
        return added;
    },

    /** Percent chance of an injury on each roll */
    injuryChance(size) {
        return size / Math.max(1, this.maxGroup()) * this.INJURY_CHANCE;
    },

    /**
     * Injury rolls for a class (after the gains: the injured keep them). One roll, plus one per careless participant;
     * each hit lands on a random participant. A cautious one rolls the chance again and gets away if it misses.
     * A careless one hit makes a second pick: someone else picked goes down with them.
     * Returns [{ npc, by, days, upset }] and the cautious who got away, as { injuries, dodged }.
     */
    injuries(people, mode) {
        const chance = this.injuryChance(people.length);
        const rolls = 1 + people.filter((n) => this.has(n, 'careless')).length;
        const injuries = [], dodged = [];
        /* True when npc is newly hurt (someone already hurt, or who already got away, is left alone) */
        const hurt = (npc, by) => {
            if (injuries.some((i) => i.npc === npc) || dodged.includes(npc)) return false;
            if (this.has(npc, 'cautious') && !setup.percentageChance(chance)) {
                dodged.push(npc);
                return false;
            }
            injuries.push(Object.assign({ npc: npc, by: by ?? null }, this.injure(npc, mode)));
            return true;
        };
        for (let i = 0; i < rolls; i++) {
            if (!setup.percentageChance(chance)) continue;
            const npc = people.random();
            if (hurt(npc) && this.has(npc, 'careless')) {
                const other = people.random();
                if (other !== npc) hurt(other, npc);
            }
        }
        return { injuries: injuries, dodged: dodged };
    },

    /** Hurts one participant: sick days for adults; a student and their parents are upset with the MC instead. */
    injure(npc, mode) {
        if (mode !== 'students') {
            const days = randomInteger(...this.INJURY_DAYS);
            npc.sick = { days: days, desc: 'hurt in combat training', id: 'combat_training' };
            return { days: days, upset: [] };
        }
        const upset = [npc].concat(setup.nurseryEncounters.parents(npc)).map((n) => ({
            npc: n,
            happy: this.lower(n, 'happy'),
            relationship: this.lower(n, 'relationship')
        }));
        return { days: 0, upset: upset };
    },

    /** Takes STUDENT_UPSET off a stat, not below -100. Returns the (negative) change. */
    lower(npc, stat) {
        const before = npc[stat] ?? 0;
        npc[stat] = Math.max(before - randomInteger(...this.STUDENT_UPSET), Math.min(before, -100));
        return npc[stat] - before;
    },

    /**
     * Runs a class: everyone's gains, then the injury rolls. Returns
     * { people: [{ npc, strength, endurance, training, timid, fragile, fighter }], mc: { strength, endurance }, injuries, dodged },
     * or null if the group can't train. Energy and the hour are the passage's.
     */
    run(ids, mode) {
        if (this.checkGroup(ids, mode)) return null;
        ids = [...new Set(ids.map(String))];
        const v = variables();
        const cap = mode === 'students' ? this.STUDENT_CAP : this.ADULT_CAP;
        const people = [];
        const free = this.available(mode);
        for (const id of ids) {
            const npc = free.find((n) => String(n.id) === id);
            if (!npc) continue;
            const pts = this.points(npc);
            const gain = { npc: npc, strength: 0, endurance: 0, training: pts.training, timid: pts.timid, fragile: pts.fragile, fighter: false };
            gain.strength = this.raise(npc, 'strength', pts.strength, cap);
            gain.endurance = this.raise(npc, 'endurance', pts.endurance, cap);
            if (pts.training) {
                npc.fightCage ??= {};
                npc.fightCage.fightTraining = (npc.fightCage.fightTraining ?? 0) + pts.training;
                gain.fighter = this.fighterRoll(npc);
            }
            if (mode !== 'students') {
                npc.quests ??= {};
                npc.quests.lastInteractionDay = v.game.day;
            }
            people.push(gain);
        }
        const hurt = this.injuries(people.map((g) => g.npc), mode);
        const p = v.player;
        const mc = { strength: false, endurance: false };
        if ((p.strength ?? 0) < this.ADULT_CAP) {
            p.strength = (p.strength ?? 0) + 1;
            mc.strength = true;
        }
        if ((p.endurance ?? 0) < this.ADULT_CAP) {
            p.endurance = (p.endurance ?? 0) + 1;
            mc.endurance = true;
        }
        const today = this.today();
        today.sessions++;
        if (mode === 'students') today.students++;
        return { people: people, mc: mc, injuries: hurt.injuries, dodged: hurt.dodged };
    },

    /* ---------- the Fighter skill ---------- */

    isPacifist(npc) {
        return (npc?.traits ?? []).includes('pacifist');
    },

    /** Fight cage wins plus fight training */
    fighterProgress(npc) {
        return (npc?.fightCage?.fightsWon ?? 0) + (npc?.fightCage?.fightTraining ?? 0);
    },

    /** At FIGHTER_TOTAL or more, a FIGHTER_CHANCE % roll to learn Fighter. Used here and after cage fights. True when learned. */
    fighterRoll(npc) {
        if (!npc || this.isPacifist(npc) || (npc.skills ?? []).includes('fighter')) return false;
        if (this.fighterProgress(npc) < this.FIGHTER_TOTAL || !setup.percentageChance(this.FIGHTER_CHANCE)) return false;
        npc.skills ??= [];
        npc.skills.push('fighter');
        return true;
    },

    /* ---------- the proposal ---------- */

    /**
     * Fires once, entering the fireplace from the cabin, 90 days after the gate went up.
     * The gate scenes name the settlement ($game.cabinName) and set gateDoneDay together, but saves from before
     * gateDoneDay existed only have the name: those count from day 0, as the base attack events do.
     */
    proposalDue() {
        const v = variables();
        return !this.isUnlocked()
            && !!v.game.cabinName && v.game.day >= (v.player.quests?.gateDoneDay ?? 0) + this.GATE_DAYS
            && timeBetween(this.HOURS.from, this.HOURS.to)
            && this.mcQualified()
            && this.speakers().length > 0;
    },

    /** Guests who could bring it up: adults at home who could take the class, and can talk (not feral) */
    speakers() {
        return (variables().guests ?? []).filter((n) => n?.id && setup.getAge(n) >= 18
            && !(n.traits ?? []).includes('feral') && !this.blocker(n, 'guests'));
    },

    /** A speaker, guards and companions favored */
    pickSpeaker() {
        const pool = this.speakers();
        if (!pool.length) return null;
        const weight = (n) => (this.isGuard(n) || this.isCompanion(n)) ? this.SPEAKER_FAVOR : 1;
        let roll = Math.random() * pool.reduce((sum, n) => sum + weight(n), 0);
        return pool.find((n) => (roll -= weight(n)) < 0) ?? pool[pool.length - 1];
    }
};
