/*
 * Rough play in the MC's one-on-one sex scene (Mc fuck): spanking and choking.
 * Offered to masochists, slaves and guests who came to the basement of their own accord (basementVoluntary), once
 * her corruption reaches the action's minimum. The generic corruption gain in Mc fuck tops out at maxCorruption.
 * Eager partners (masochists, willing basement guests) get the eager numbers; slaves get the others.
 * Choking more than once a scene frightens her; from the third time she may black out (relationship loss, hospital)
 * or die. Named characters and strangers never die: they only black out.
 * Text and dialog: passage 'Mc fuck rough'.
 */
setup.roughSex = {
    ACTIONS: {
        spank: {
            title: 'Spank',
            icon: 'spanktemp',
            image: 'punish_paddle',
            minCorruption: 40,
            maxCorruption: 80,
            mcHorny: 5,
            eager: { horny: 10, sub: [1, 2] },
            other: { horny: 5, sub: [2, 4], happy: -3, relationship: -3 }
        },
        choke: {
            title: 'Choke',
            icon: 'choketemp',
            image: 'punish_choke',
            minCorruption: 45,
            maxCorruption: 90,
            mcHorny: 5,
            eager: { horny: 15, sub: [2, 3] },
            other: { horny: 10, sub: [3, 4] }
        }
    },

    /** Chance per use, in %, of picking up the masochist trait, once her submission is at least MASOCHIST_MIN_SUB */
    MASOCHIST_CHANCE: 5,
    MASOCHIST_MIN_SUB: 50,

    /** Each choke from the third on: (chokes - 2) * RISK_STEP % to black out, then the same again to die */
    RISK_STEP: 10,
    /** Relationship lost when she blacks out */
    BLACKOUT_RELATIONSHIP: [5, 10],

    /*
     * She trusts the MC to let go in time (maybe a mistake): the fear is part of the thrill, so she never fights him
     * off. These lines are her starting to worry it's getting dangerous, not demands.
     */
    /** Choke 2: she's had enough for now */
    SCARED_LINES: [
        '*gasping* That\'s exciting, but I think that\'s enough. I\'m getting scared.',
        '*breathing hard* Wow. My heart\'s pounding. Maybe that\'s enough for now? It\'s starting to scare me.',
        '*gasping* I know you\'d never let anything happen to me, but... I think that\'s enough. I\'m getting a little scared.',
        '*breathless* That was such a rush... but let\'s stop there, okay, %mc%? I\'m starting to get scared.',
        '*rubbing at the red marks* That was intense. I liked it, I really did, but I think that\'s enough. It\'s getting kind of scary.'
    ],
    /** Choke 3 on: she's worried now, but still trusts him to stop */
    PROTEST_LINES: [
        '*gasping* %mc%... I think that\'s enough now... please...',
        '*tapping your wrist* I trust you, I do, but... that\'s enough... okay?',
        '*wide-eyed* You\'ll stop, right? %mc%... I think it\'s too much...',
        '*barely a whisper* Please... I can\'t... I can\'t breathe...',
        '*clutching your arm* %mc%... I\'m really scared now...'
    ],

    isRough: function (action) {
        return Object.prototype.hasOwnProperty.call(this.ACTIONS, action);
    },

    isSlave: function (npc) {
        return !!npc && (variables().slaves ?? []).some(s => s === npc || (npc.id && s.id === npc.id));
    },

    /** Where she lives in the household, { list: 'guests' | 'slaves', index }, or null (characters, strangers) */
    householdIndex: function (npc) {
        if (!npc?.id) return null;
        const v = variables();
        for (const list of ['guests', 'slaves']) {
            const index = (v[list] ?? []).findIndex(n => n.id === npc.id);
            if (index !== -1) return { list, index };
        }
        return null;
    },

    /** Masochists and guests who chose the basement take it as play */
    isEager: function (npc) {
        return (npc?.traits ?? []).includes('masochist') || !!npc?.basementVoluntary;
    },

    /** Whether the action's button shows in the scene */
    available: function (npc, action) {
        const a = this.ACTIONS[action];
        if (!a || !npc) return false;
        if (['gloryhole', 'milk_barn'].includes(npc.location)) return false;
        if (action === 'choke' && ![0, 2].includes(npc.gender)) return false;
        if (!this.isEager(npc) && !this.isSlave(npc)) return false;
        return (npc.corruption ?? 0) >= a.minCorruption;
    },

    /** Entries for _sexActions in 'Mc fuck actions' */
    sexActions: function (npc) {
        const out = {};
        for (const [key, a] of Object.entries(this.ACTIONS)) {
            out[key] = {
                title: a.title,
                icon: a.icon,
                minAction: 0,
                horny: a.mcHorny,
                maxCorruption: a.maxCorruption,
                show: this.available(npc, key)
            };
        }
        return out;
    },

    /** A copy of npc placed in the basement, where the punishment images live */
    pictured: function (npc) {
        return Object.assign({}, npc, { location: 'basement' });
    },

    /** How many times the MC has choked her this scene */
    chokes: function (npc) {
        return (variables().sexActsThisScene ?? {})['~chokes:' + (npc?.id ?? npc?.name)] ?? 0;
    },

    /**
     * Applies one spank or choke and returns what happened:
     * { action, eager, stage, horny, sub, happy, relationship, chokes, sickDays, risk }
     * stage: 'ok', 'scared' (2nd choke), 'protest' (3rd on), 'blackout' or 'dead'.
     * canDie: she lives in the household (guest or slave); characters and strangers only black out.
     * Applied once per turn: a re-render of the same turn returns the stored result.
     */
    apply: function (npc, action, canDie) {
        const a = this.ACTIONS[action];
        if (!a || !npc) return null;
        const scene = (variables().sexActsThisScene ??= {});
        const id = npc.id ?? npc.name;
        const turnKey = '~rough:' + id + '@' + State.turns;
        if (scene[turnKey]) return scene[turnKey];

        const eager = this.isEager(npc);
        const r = { action, eager, stage: 'ok', horny: 0, sub: 0, happy: 0, relationship: 0, chokes: 0, sickDays: 0, risk: 0 };

        if (action === 'choke') {
            const count = (scene['~chokes:' + id] ?? 0) + 1;
            scene['~chokes:' + id] = count;
            r.chokes = count;
            if (count === 2) r.stage = 'scared';
            if (count >= 3) {
                r.stage = 'protest';
                r.risk = (count - 2) * this.RISK_STEP;
                if (setup.percentageChance(r.risk)) {
                    r.stage = canDie && setup.percentageChance(r.risk) ? 'dead' : 'blackout';
                }
            }
        }

        if (r.stage === 'blackout') {
            const before = npc.relationship ?? 0;
            npc.relationship = Math.max(-100, before - randomInteger(this.BLACKOUT_RELATIONSHIP[0], this.BLACKOUT_RELATIONSHIP[1]));
            r.relationship = npc.relationship - before;
            r.sickDays = randomInteger(r.chokes, r.chokes * 2);
            if (canDie) {
                npc.sick = { days: r.sickDays, desc: 'blacked out from being choked during sex', id: 'choked' };
            }
        }
        if (r.stage !== 'blackout' && r.stage !== 'dead') {
            const fx = eager ? a.eager : a.other;
            r.horny = Math.max(0, Math.min(fx.horny, 100 - (npc.horny ?? 0)));
            npc.horny = (npc.horny ?? 0) + r.horny;
            const subBefore = npc.sub ?? 0;
            npc.sub = Math.min(100, subBefore + randomInteger(fx.sub[0], fx.sub[1]));
            r.sub = npc.sub - subBefore;
            if (fx.happy) {
                const before = npc.happy ?? 0;
                npc.happy = Math.max(-100, before + fx.happy);
                r.happy = npc.happy - before;
            }
            if (fx.relationship) {
                const before = npc.relationship ?? 0;
                npc.relationship = Math.max(-100, before + fx.relationship);
                r.relationship = npc.relationship - before;
            }
        }
        scene[turnKey] = r;
        return r;
    },

    /** Her line for the 'scared' or 'protest' stage */
    line: function (npc, stage) {
        const pool = stage === 'scared' ? this.SCARED_LINES : this.PROTEST_LINES;
        return either(pool).replace(/%mc%/g, setup.npc.mcName(npc));
    },

    /** Whether this use earns her the masochist trait (rolled by 'Mc fuck traits') */
    rollsMasochist: function (npc, action) {
        if (!this.isRough(action) || !npc) return false;
        if ((npc.traits ?? []).includes('masochist') || (npc.traitsLocked ?? []).includes('masochist')) return false;
        return (npc.sub ?? 0) >= this.MASOCHIST_MIN_SUB && setup.percentageChance(this.MASOCHIST_CHANCE);
    }
};
