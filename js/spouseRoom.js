/*
 * Wives living in the player's room: a wife of the MC (family.husband === 'mc') can move out of the
 * guest house into his bedroom. She no longer takes a guest bed (setup.guestRoom.occupants) and some
 * mornings wakes him up (the sleep-over morning scene). The room holds 1 wife, 3 with the big bed.
 *
 *   npc.livesWithMc = true   (ignored once she is no longer his wife, so a divorce needs no cleanup)
 */
setup.spouseRoom = {
    MORNING_CHANCE: 25,

    isMcWife: function (npc) {
        return !!npc && npc.family?.husband === 'mc' && setup.getAge(npc) >= 18;
    },

    livesHere: function (npc) {
        return !!npc?.livesWithMc && this.isMcWife(npc);
    },

    capacity: function () {
        return (variables().game.location?.big_bed ?? false) ? 3 : 1;
    },

    residents: function () {
        return (variables().guests ?? []).filter(g => this.livesHere(g));
    },

    hasRoom: function () {
        return this.residents().length < this.capacity();
    },

    anyWife: function () {
        return (variables().guests ?? []).some(g => this.isMcWife(g));
    },

    /** Home right now by guest house rules: not at night school, at work or in the hospital */
    isHome: function (npc) {
        return !!npc && npc.location !== 'school' && !setup.isAtWork(npc, variables().weather)
            && !((variables().game.location?.hospital ?? false) && typeof npc.sick !== 'undefined');
    },

    /** Wives living in the room who are in it right now */
    presentWives: function () {
        return this.residents().filter(g => this.isHome(g));
    },

    /** True when npc is a wife living in the room and the player is with her there (opened from the Bedroom) */
    inBedroom: function (npc) {
        return variables().tmpGirlBack === 'Bedroom' && this.livesHere(npc);
    },

    /**
     * Who can join a threesome or foursome with lead in the bedroom, by time of day:
     *   before 22:00  wives in the room, guest house guests and characters
     *   22:00-23:30   the same, plus Blair
     *   23:30-00:00   wives in the room and Blair
     *   00:00-08:00   wives in the room
     * Guest house guests are the ones its list shows (home, not living in the MC's room). Blair counts when
     * she lives with the player (met and moved in) and is home for the night (bedroom or guest house, not the
     * hot tub). The callers apply the usual
     * eligibility (age, gender, horny, sexChance rolls).
     * @param {object} lead the wife the player is with
     * @param {object} charsHere _charactersInLocation from PassageReady
     * @returns {{ guests: number[], chars: string[] }} indexes into $guests, keys into $characters
     */
    bedroomPool: function (lead, charsHere = {}) {
        const late = timeBetween('00:00', '08:00');
        const guesthouseOpen = !late && !timeBetween('23:30', '00:00');
        const blairOpen = timeBetween('22:00', '00:00');
        const pool = { guests: [], chars: [] };

        (variables().guests ?? []).forEach((g, i) => {
            if (!g || g.id === lead?.id || !this.isHome(g)) return;
            if (this.livesHere(g) || guesthouseOpen) pool.guests.push(i);
        });
        if (guesthouseOpen) {
            pool.chars.push(...(charsHere.guesthouse ?? []).filter(k => k !== 'blair'));
        }
        /* Blair only once she's part of the household: met, and moved in with the player (setup.blair.livesHere) */
        const blairHome = setup.blair.isMet() && setup.blair.livesHere()
            && ((charsHere.bedroom ?? []).includes('blair') || (charsHere.guesthouse ?? []).includes('blair'));
        if (blairOpen && blairHome) {
            pool.chars.push('blair');
        }
        return pool;
    },

    /** A wife living in the room who wakes the player up tomorrow (sleep-over morning scene), or null */
    morningCandidate: function () {
        if (!setup.percentageChance(this.MORNING_CHANCE)) {
            return null;
        }
        const pool = this.residents().filter(g => setup.gender.isCisWoman(g) && (g.likesGuys ?? true) && typeof g.sick === 'undefined' && !g.chastityBelt);
        return pool.length ? pool[window.randomInteger(0, pool.length - 1)] : null;
    }
};
