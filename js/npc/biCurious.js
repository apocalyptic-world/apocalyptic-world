/**
 * Bicurious: an NPC's unconscious attraction to genders she doesn't like yet, as npc.biCurious = { girls, guys, tgirls, tguys }
 * (0-100). Once she likes a gender its value stops moving but stays, so the sex history (NPC info) can show the journey.
 *
 * Threesomes and group sex (the MC's threesome and foursome scenes, guest house encounters with 3 or more) raise it by
 * GAIN for each gender in it she doesn't like, and by CLIMAX more when she climaxes. Every rise has a (points / 1.5)%
 * chance that she starts liking that gender. Making out at a slumber party (js/sleep/slumberParty.js) raises it too, for
 * the partner who went along with it. Forced sex takes FORCED off for the forcer's gender on every action; it
 * never takes away a like she already has.
 *
 * Not in generalSexStats: that's the act counter (setup.sexActs), whose load-time cleanup drops anything but numbers.
 */
setup.biCurious = {
    GAIN: [1, 2],
    CLIMAX: [2, 3],
    FORCED: [3, 5],
    LIKE_DIVISOR: 1.5,

    /* By gender (0 female, 1 male, 2 trans female, 3 trans male): the npc.biCurious key, the likes flag and the label */
    GENDERS: [
        { key: 'girls', like: 'likesGirls', label: 'girls' },
        { key: 'guys', like: 'likesGuys', label: 'guys' },
        { key: 'tgirls', like: 'likesTGirls', label: 'trans girls' },
        { key: 'tguys', like: 'likesTGuys', label: 'trans guys' }
    ],

    isMc: function (person) {
        return person != null && (person.id === 'mc' || person === variables().player);
    },

    /** The MC is male */
    genderOf: function (person) {
        return this.isMc(person) ? 1 : person?.gender;
    },

    /** False when the content settings rule out npc liking gender (as in setup.setSexuality) */
    allowed: function (npc, gender) {
        const s = typeof settings !== 'undefined' ? settings : {};
        if (gender >= 2 && s.transEnabled === false) return false;
        const sameSex = (gender === 1 || gender === 3) === (npc.gender === 1 || npc.gender === 3);
        if (sameSex && (npc.gender === 1 || npc.gender === 3) && s.gaysEnabled === false) return false;
        if (sameSex && (npc.gender === 0 || npc.gender === 2) && s.lesbiansEnabled === false) return false;
        return true;
    },

    /** Genders among partners that npc doesn't like yet and could come to */
    curiousAbout: function (npc, partners) {
        const genders = new Set(partners.filter(p => p && p !== npc).map(p => this.genderOf(p)));
        return [...genders].filter(g => this.GENDERS[g] && !npc[this.GENDERS[g].like] && this.allowed(npc, g));
    },

    /** Adds points toward gender, then rolls whether she starts liking it. Returns the message line if she does, or null. */
    gain: function (npc, gender, range) {
        const g = this.GENDERS[gender];
        if (!g || npc[g.like]) return null;
        const bc = (npc.biCurious ??= {});
        bc[g.key] = Math.min(100, (bc[g.key] ?? 0) + randomInteger(range[0], range[1]));
        if (!setup.percentageChance(bc[g.key] / this.LIKE_DIVISOR)) return null;
        npc[g.like] = true;
        return setup.displayName(npc) + ' has discovered an attraction to ' + g.label + '!';
    },

    /** Exposure to partners, and the climax bonus if she climaxed. Returns the message lines. */
    expose: function (npc, partners, climaxed) {
        const lines = [];
        for (const gender of this.curiousAbout(npc, partners)) {
            lines.push(this.gain(npc, gender, this.GAIN));
            if (climaxed) lines.push(this.gain(npc, gender, this.CLIMAX));
        }
        return lines.filter(Boolean);
    },

    /** Once per scene (setup.sexActs.startScene resets the store) */
    onceThisScene: function (key) {
        const done = (variables().sexActsThisScene ??= {});
        if (done['biCurious:' + key]) return false;
        done['biCurious:' + key] = true;
        return true;
    },

    /**
     * The MC's threesome / foursome scenes, on every action: npcs = [$tmpGirl, $tmpGirl2, ...], climaxers = whoever climaxed
     * on this action (one npc or a list). Exposure counts once per scene for each of them, the climax once per scene. Returns the message lines.
     */
    mcGroupScene: function (npcs, climaxers) {
        const group = npcs.filter(Boolean);
        const everyone = [variables().player].concat(group);
        const climaxed = [].concat(climaxers ?? []);
        const lines = [];
        for (const npc of group) {
            const id = npc.id ?? npc.name;
            if (this.onceThisScene(id + ':exposed')) lines.push(...this.expose(npc, everyone, false));
            if (climaxed.includes(npc) && this.onceThisScene(id + ':climaxed')) {
                for (const gender of this.curiousAbout(npc, everyone)) lines.push(this.gain(npc, gender, this.CLIMAX));
            }
        }
        return lines.filter(Boolean);
    },

    /** Group encounters without the MC (guest house sex): npcs with 3 or more, climaxers among them. Returns the message lines. */
    encounter: function (npcs, climaxers) {
        const group = npcs.filter(Boolean);
        if (group.length < 3) return [];
        const lines = [];
        for (const npc of group) lines.push(...this.expose(npc, group, (climaxers ?? []).includes(npc)));
        return lines;
    },

    /** Forced sex, on every action (once per history turn, so a replayed turn doesn't count twice): npc loses points
        toward the forcer's gender, if she has any and doesn't like it yet */
    forced: function (npc, forcer) {
        const g = this.GENDERS[this.genderOf(forcer)];
        const bc = npc?.biCurious;
        if (!g || !bc?.[g.key] || npc[g.like]) return;
        const turn = typeof State !== 'undefined' ? State.turns : undefined;
        if (typeof turn === 'number' && !this.onceThisScene((npc.id ?? npc.name) + ':forced@' + turn)) return;
        bc[g.key] = Math.max(0, bc[g.key] - randomInteger(this.FORCED[0], this.FORCED[1]));
        if (!bc[g.key]) delete bc[g.key];
        if (!Object.keys(bc).length) delete npc.biCurious;
    },

    /** For the sex history (NPC info): [{ label, value, likes }] for every gender she has points toward */
    rows: function (npc) {
        const bc = npc?.biCurious ?? {};
        return this.GENDERS
            .filter(g => (bc[g.key] ?? 0) > 0)
            .map(g => ({ label: ucfirst(g.label), value: bc[g.key], likes: !!npc[g.like] }));
    },

    /** Message lines as shown in the sex scenes, like a sex trait gained (Mc fuck traits) */
    show: function (lines) {
        return (lines ?? []).map(line => '<strong>' + line + '</strong><br />').join('');
    }
};
