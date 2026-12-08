/**
 * Work social sweep: once a night, guests and slaves whose days cross at work form, deepen, sour and
 * escalate relationships, by the night school rules (setup.eveningSchoolSocial: traits, momentum,
 * friend circles, plateau, best friends). Replaces the old flat +1 a night between colleagues.
 *
 * Who meets whom (link): the same assignment (or both MC wives, or both companions) like classmates;
 * tangent assignments (TANGENTS: jobs that hand each other work) at a lower rate; guards, nuns and the
 * mistress reach across the household; nursery parents meet the teacher and the caretakers.
 * Only the same group amplifies a shift (night school's "same class" rule).
 * Octavia's warriors are one group of their own at her camp; the one who comes along on a visit of Octavia's
 * also meets the settlement, beside the guards and companions, and seeks out her own family (VISIT_KIN).
 *
 * Calibrated with the household simulator in memory/social-sim (work_sim.js): ~33 encounters a night
 * in a 41-adult household; ~2 close friends per NPC after a year, ~7 after four.
 */
setup.workSocial = {
    TUNING: {
        // Chance that a pair meets tonight: BASE x link x age/family context x sqrt(mA x mB), clamped
        BASE: 0.033,
        SAME: 11.45,      // same group: like night school classmates
        HIGH: 3.8,        // high-likelihood tangent
        MODERATE: 1.45,   // moderate-likelihood tangent
        WIDE: 1.0,        // household-wide reach
        VISIT_KIN: 5,     // a warrior visiting with Octavia and her family in the settlement (FAMILY still applies on top)
        P_MIN: 0.02,      // floor once either side knows the other
        P_MIN_NEW: 0.005, // floor for strangers
        P_MAX: 0.6,
        MIN_AGE: 13,      // teens bond too (platonic: setLike and the wedding matcher are adults only)
    },

    /* Assignments that hand each other work. 'instructor' is any night school instructor, 'companion' anyone with the MC. */
    TANGENTS: {
        HIGH: [
            ['kitchen', 'garden'], ['kitchen', 'hunter'], ['kitchen', 'milkwarden'], ['kitchen', 'shop'], ['kitchen', 'maid'],
            ['shop', 'scavenging'], ['shop', 'garden'], ['shop', 'hunter'],
            ['milkwarden', 'milk_barn'], ['forest', 'hunter'], ['garage', 'scavenging'],
            ['mistress', 'attendant'], ['mistress', 'people_hunter'],
            ['school', 'caretaker'], ['school', 'librarian'], ['instructor', 'librarian'],
            ['strip_club', 'nightclub'], ['church', 'hospital'],
            ['companion', 'guard'], ['companion', 'garage'],
            ['warrior', 'guard'], ['warrior', 'companion'], // only a warrior visiting with Octavia (see link)
        ],
        MODERATE: [
            ['shop', 'forest'], ['shop', 'quarry'], ['shop', 'milkwarden'],
            ['forest', 'quarry'], ['garden', 'milk_barn'],
            ['streets', 'strip_club'], ['streets', 'nightclub'],
            ['maid', 'attendant'], ['maid', 'caretaker'],
            ['hospital', 'caretaker'], ['hospital', 'guard'],
            ['librarian', 'caretaker'],
            ['people_hunter', 'guard'], ['people_hunter', 'hunter'],
        ],
    },

    /* Jobs without an entry in setup.outsideWorkHours: kept home by illness or a day off */
    DEFAULT_BLOCKED: ['sick', 'dayOff'],

    /* Milestone message endings and NPC view sources, by kind of link */
    PLACE: {
        job: ' while working together',
        companion: ' while traveling together',
        wives: ' as fellow wives',
        household: ' around the settlement',
        warriors: " at Octavia's camp",
        visit: ' during a visit with Octavia',
    },

    WEEKDAYS: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],

    /** Octavia's warriors, living at her camp */
    warriors: function () {
        return (variables().characters?.octavia?.quests?.warriors ?? []).filter(w => w?.id);
    },

    /**
     * The id of the warrior who came along on Octavia's visit last night, or null. The sweep runs with the clock already
     * at 8:00 the next morning, so the visit is on if yesterday was one of her days (the window PassageReady uses).
     * A 'random' choice nobody has seen yet is settled here, as PassageReady would, so the morning shows the same warrior.
     */
    visitingWarriorId: function () {
        const v = variables();
        const octavia = v.characters?.octavia;
        if (!octavia?.quests?.emberclaw_ready_day || !v.gameDate) return null;
        const yesterday = this.WEEKDAYS[(v.gameDate.getDay() + 6) % 7];
        if (![octavia.visitDay1, octavia.visitDay2].includes(yesterday)) return null;
        const choice = octavia.visitWarriorId ?? 'none';
        if (choice === 'none') return null;
        const warriors = this.warriors();
        if (!octavia.visitWarriorResolvedId && choice === 'random' && warriors.length) {
            octavia.visitWarriorResolvedId = setup.getRandomElement(warriors).id;
        }
        const id = octavia.visitWarriorResolvedId ?? (choice === 'random' ? null : choice);
        return warriors.some(w => String(w.id) === String(id)) ? id : null;
    },

    // Last sweep, for a Dev Tool page: { encounters, shifts: { id: count }, messages: [] }
    lastRun: null,

    _tangents: null,

    /** 'HIGH', 'MODERATE' or null for two different groups */
    tangent: function (a, b) {
        if (!this._tangents) {
            this._tangents = new Map();
            for (const tier of ['MODERATE', 'HIGH']) {
                for (const [x, y] of this.TANGENTS[tier]) this._tangents.set([x, y].sort().join('|'), tier);
            }
        }
        return this._tangents.get([a, b].sort().join('|')) ?? null;
    },

    /** Did this NPC work today? Illness, a day off, the pregnancy policy and the weather keep people home (setup.workBlocked, the rules of setup.isAtWork without the hours). */
    worked: function (npc, job) {
        const blocked = setup.outsideWorkHours?.[job]?.blockedBy ?? this.DEFAULT_BLOCKED;
        return !setup.workBlocked(npc, job, variables().weather, blocked);
    },

    /** The group an NPC worked in today, or null (no job, or stayed home) */
    group: function (npc) {
        if (setup.companions.has(npc)) {
            return typeof npc.sick === 'undefined' ? 'companion' : null;
        }
        const job = npc.assignedTo;
        if (!job || !this.worked(npc, job)) return null;
        return job.startsWith('instructor-') ? 'instructor' : job;
    },

    isMcWife: function (npc) {
        return npc.family?.husband === 'mc';
    },

    /** { mult, same, kind, via } for a pair: the strongest of their links, or null if their days don't cross */
    link: function (a, b) {
        const T = this.TUNING;
        const ga = a.group;
        const gb = b.group;
        let best = null;
        const take = (mult, same, kind, via) => {
            if (!best || mult > best.mult) best = { mult, same, kind, via };
        };

        // Octavia's warriors are one unit at the camp; of them, only tonight's visitor reaches the settlement
        if (ga === 'warrior' || gb === 'warrior') {
            if (ga === gb) return { mult: T.SAME, same: true, kind: 'warriors', via: "training together at Octavia's camp" };
            const visitor = ga === 'warrior' ? a : b;
            const host = visitor === a ? b : a;
            if (!visitor.visiting) return null;
            const tier = host.group ? this.tangent('warrior', host.group) : null;
            if (tier) take(T[tier], false, 'visit', 'a visit with Octavia (' + host.group + ')');
            if (setup.eveningSchoolSocial._isKin(visitor, host)) take(T.VISIT_KIN, false, 'visit', 'a family visit with Octavia');
            return best;
        }

        // Instructors already meet every night at night school (eveningSchoolSocial INSTRUCTOR_PAIR)
        if (ga && ga === gb && ga !== 'instructor') {
            if (ga === 'companion') take(T.SAME, true, 'companion', 'traveling together');
            else take(T.SAME, true, 'job', 'working together (' + ga + ')');
        }
        if (a.wife && b.wife) take(T.SAME, true, 'wives', 'being wives together');
        if (ga && gb && ga !== gb) {
            const tier = this.tangent(ga, gb);
            if (tier) take(T[tier], false, 'household', 'crossing paths at work (' + ga + ', ' + gb + ')');
        }
        const caresForKids = g => g === 'school' || g === 'caretaker';
        if ((a.parent && caresForKids(gb)) || (b.parent && caresForKids(ga))) take(T.HIGH, false, 'household', 'the nursery');
        // Guards reach everyone, nuns every guest, the mistress every slave
        const reaches = (x, y) => x.group === 'guard' || (x.group === 'church' && y.type === 'guest') || (x.group === 'mistress' && y.type === 'slave');
        if (reaches(a, b) || reaches(b, a)) take(T.WIDE, false, 'household', 'crossing paths around the settlement');
        return best;
    },

    /**
     * Run tonight's sweep. Call after the night's processNpc, before sleepRelationship (setLike).
     * options.quiet: collect milestone messages in the result without posting them (Dev Tool runs).
     */
    sweep: function (options) {
        const quiet = !!(options && options.quiet);
        const T = this.TUNING;
        const es = setup.eveningSchoolSocial;
        const v = variables();
        const parents = new Set();
        for (const child of v.nursery ?? []) {
            for (const id of [child.family?.mother, child.family?.father]) if (id && id !== 'mc') parents.add(String(id));
        }

        const people = [];
        for (const [list, type] of [[v.guests ?? [], 'guest'], [v.slaves ?? [], 'slave']]) {
            for (const npc of list) {
                if (!npc?.id || setup.getAge(npc) < T.MIN_AGE) continue;
                const p = { npc, id: npc.id, type, role: 'worker', group: this.group(npc), wife: this.isMcWife(npc), parent: parents.has(String(npc.id)) };
                p.cls = p.group ?? (p.wife ? 'wives' : null);
                // Everyone at home takes part: guards and nuns reach people without a job too (see link)
                people.push(p);
            }
        }
        const visitorId = this.visitingWarriorId();
        for (const npc of this.warriors()) {
            const visiting = visitorId !== null && String(npc.id) === String(visitorId);
            people.push({ npc, id: npc.id, type: 'warrior', role: 'worker', group: 'warrior', cls: 'warrior', wife: false, parent: false, visiting });
        }
        const run = { encounters: 0, shifts: {}, messages: [] };
        this.lastRun = run;
        if (people.length < 2) return run;

        // The night school rules, with "same class" read as this pair sharing a group. personal() and shift() ask up to
        // four times per encounter, so the pair being judged answers from its link, worked out once in the loop below.
        const self = this;
        const rules = Object.create(es);
        rules._people = new Map(people.map(p => [p.id, p]));
        let current = null; // { a, b, link }
        rules._sameClass = (x, y) => {
            if (current && ((x === current.a && y === current.b) || (x === current.b && y === current.a))) return current.link.same;
            return !!self.link(x, y)?.same;
        };
        for (const p of people) rules._prepare(p, people);

        const changed = [];
        for (let i = 0; i < people.length; i++) {
            for (let j = i + 1; j < people.length; j++) {
                const a = people[i];
                const b = people[j];
                const link = this.link(a, b);
                if (!link) continue;
                current = { a, b, link };

                let context = link.mult;
                context *= 1 + es.TUNING.AGE_BONUS * Math.max(0, 1 - Math.abs(a.age - b.age) / es.TUNING.AGE_SPAN);
                if (rules._isKin(a, b)) context *= es.TUNING.FAMILY;
                const chance = T.BASE * context * Math.sqrt(rules.personal(a, b) * rules.personal(b, a));
                const strangers = typeof es._stats(a.npc).stats[b.id] === 'undefined' && typeof es._stats(b.npc).stats[a.id] === 'undefined';
                if (Math.random() >= Math.min(T.P_MAX, Math.max(strangers ? T.P_MIN_NEW : T.P_MIN, chance))) continue;
                run.encounters++;

                // Both sides judge the same encounter from the values they had going in
                const deltaA = rules.shift(a, b);
                const deltaB = rules.shift(b, a);
                const before = setup.relationshipBetween.pairBefore(a.npc, b.npc);
                if (rules._apply(a, b, deltaA)) run.shifts[a.id] = (run.shifts[a.id] ?? 0) + 1;
                if (rules._apply(b, a, deltaB)) run.shifts[b.id] = (run.shifts[b.id] ?? 0) + 1;
                if (deltaA || deltaB) changed.push([a, b, before, link]);
            }
        }

        for (const [a, b, before, link] of changed) {
            const category = link.kind === 'job' ? a.group : (['companion', 'warriors'].includes(link.kind) ? link.kind : 'household');
            for (const msg of setup.relationshipBetween.milestones(a.npc, b.npc, this.PLACE[link.kind], before, link.via)) {
                run.messages.push(msg);
                if (!quiet) setup.sleepMessages.addJob(msg, category);
            }
        }
        return run;
    },
};
