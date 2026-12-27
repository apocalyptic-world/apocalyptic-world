/* Lactation after a birth. npc.lactation counts the days of milk left; no field means none.
   Starts at a roll by breast size and drops by one each night. Milking by the MC adds a day or two, the milk
   barn tops it back up to the size's minimum (sensitive tits: double gains, and the barn fills to the maximum),
   and at zero she is dry until her next pregnancy.
   Milkers always produce and never carry the counter. */
setup.lactation = {
    // [starting minimum, maximum] days by breast size. The minimum is where the barn holds her; the maximum caps
    // manual milking and is the gauge's full mark.
    RANGE: { small: [7, 15], medium: [16, 30], big: [31, 60] },
    BARN_REFILL: [1, 4],
    MILKED_GAIN: [1, 2],

    range: function (npc) {
        return this.RANGE[npc?.breasts] ?? this.RANGE.small;
    },
    isMilker: function (npc) {
        return (npc?.traits ?? []).includes('milker');
    },
    /** Days of milk left after a birth (0 if none) */
    days: function (npc) {
        return npc?.lactation ?? 0;
    },
    /** Makes milk for the barn and the nursery: a milker, a week into a pregnancy, or nursing after a birth */
    producing: function (npc) {
        return this.isMilker(npc) || (npc?.pregnancy ?? 0) >= 7 || this.days(npc) > 0;
    },
    /** Can be milked with the breast pump: a milker, 60 days into a pregnancy, or nursing after a birth */
    canPump: function (npc) {
        return this.isMilker(npc) || (npc?.pregnancy ?? 0) >= 60 || this.days(npc) > 0;
    },

    /** NPC info shows the gauge for milk left after a birth, until a new pregnancy takes over the production (day 7) */
    showGauge: function (npc) {
        return this.days(npc) > 0 && (npc?.pregnancy ?? 0) < 7;
    },
    /** The gauge's label after "Lactating", by how full it is */
    stage: function (npc) {
        const pct = this.days(npc) / this.range(npc)[1] * 100;
        if (pct > 80) return ' – fully stimulated';
        if (pct > 60) return ' – well stimulated';
        if (pct > 40) return ' – stimulated';
        if (pct > 20) return ' – weaning';
        return pct > 0 ? ' – near weaned' : '';
    },
    /** The gauge's hover: a rough time scale by breast size */
    outlook: function (npc) {
        const within = { big: 'months', medium: 'weeks' }[npc?.breasts] ?? 'days';
        return 'She will stop producing within ' + within + ' of stimulation (barn/milking) ending.';
    },

    /** A live birth: rolls her days by breast size. daysAgo takes off the nights already passed (a birth away from home). */
    start: function (mother, daysAgo = 0) {
        if (!mother || this.isMilker(mother)) return;
        const [min, max] = this.range(mother);
        const days = window.randomInteger(min, max) - daysAgo;
        if (days > 0) mother.lactation = days;
        else delete mother.lactation;
    },

    /** Sensitive tits: twice the days from milking, and the barn fills her to the maximum instead of the minimum */
    isSensitive: function (npc) {
        return (npc?.traits ?? []).includes('sensitive_tits');
    },

    /** The MC milked her: +1-2 days, doubled when she gave a bottle and again for sensitive tits, up to her size's maximum. Returns the days added. */
    milked: function (npc, gotMilk) {
        if (typeof npc?.lactation === 'undefined' || this.isMilker(npc)) return 0;
        const max = this.range(npc)[1];
        const gain = window.randomInteger(this.MILKED_GAIN[0], this.MILKED_GAIN[1]) * (gotMilk ? 2 : 1) * (this.isSensitive(npc) ? 2 : 1);
        const before = npc.lactation;
        npc.lactation = Math.min(max, npc.lactation + gain);
        return npc.lactation - before;
    },

    // Lick nipples in a sex scene: chance of a mouthful by breast size, +10 for sensitive tits
    NIPPLE_MILK_CHANCE: { small: 10, medium: 20, big: 40 },
    NIPPLE_STIMULATION: [1, 2],
    NIPPLE_STIMULATION_GROUP: [2, 3],     // threesome/foursome: more partners, more stimulation
    // Threesome actions that lick her nipples alongside something else: half the chance, +1 horny, one-on-one stimulation
    NIPPLE_COMBINED: ['nipple_lick_anal_reverse', 'nipple_lick_b_anal', 'nipple_lick_a_bj'],
    // A scene with no action for this long (game ms) counts as over, in case it ended without the End link
    SCENE_GAP: 30 * 60 * 1000,

    /** Rolls whether the MC gets milk from her nipples (only a woman producing milk). share: 0.5 for the combined actions. */
    nippleMilk: function (npc, share = 1) {
        if (npc?.gender !== setup.GENDER.WOMAN || !this.producing(npc)) return false;
        const chance = (this.NIPPLE_MILK_CHANCE[npc?.breasts] ?? this.NIPPLE_MILK_CHANCE.small) + (this.isSensitive(npc) ? 10 : 0);
        return setup.percentageChance(chance * share);
    },
    /**
     * A sex action on $tmpGirl (one-on-one, threesome or foursome scene). "Lick nipples": on a mouthful of milk her
     * horny goes up by half of hornyGained more; a combined action: half the chance and +1 horny. The extra horny is
     * returned for the "(+#)" display. Stimulation days only the first time in a scene (setup.lactation.sceneTick);
     * group scenes give more, except the combined actions where only the MC is at her breasts.
     * The scene gives the MC his energy and horny. Returns { milk: false, horny: 0 } when nothing came.
     */
    nippleAction: function (npc, action, hornyGained, group = false) {
        const combined = this.NIPPLE_COMBINED.includes(action);
        if ((action !== 'nipple_lick' && !combined) || !this.nippleMilk(npc, combined ? 0.5 : 1)) return { milk: false, horny: 0 };
        const horny = combined ? 1 : Math.round((hornyGained ?? 0) / 2);
        npc.horny = Math.min((npc.horny ?? 0) + horny, 100);
        const scene = State.variables.sexNippleStim;
        if (scene && !scene.ids.includes(npc.id)) {
            scene.ids.push(npc.id);
            this.nippleStimulated(npc, group && !combined);
        }
        return { milk: true, horny };
    },
    /**
     * Each action of a sex scene (mc, mc_threesome, mc_foursome fuck passages). $sexNippleStim lists who has had this
     * scene's stimulation days; it starts over after the End link (sceneEnd) or a long gap with no action.
     */
    sceneTick: function () {
        const v = State.variables;
        const now = v.gameDate.getTime();
        if (!v.sexNippleStim || now - (v.sexNippleStim.last ?? 0) > this.SCENE_GAP) v.sexNippleStim = { ids: [] };
        v.sexNippleStim.last = now;
    },
    sceneEnd: function () {
        delete State.variables.sexNippleStim;
    },
    /** Mouth on her nipples as stimulation: +1-2 days (group scenes 2-3), doubled for sensitive tits, up to her size's maximum */
    nippleStimulated: function (npc, group = false) {
        if (typeof npc?.lactation === 'undefined' || this.isMilker(npc)) return 0;
        const max = this.range(npc)[1];
        const span = group ? this.NIPPLE_STIMULATION_GROUP : this.NIPPLE_STIMULATION;
        const gain = window.randomInteger(span[0], span[1]) * (this.isSensitive(npc) ? 2 : 1);
        const before = npc.lactation;
        npc.lactation = Math.min(max, npc.lactation + gain);
        return npc.lactation - before;
    },

    /**
     * Nightly tick. barnMilked: she was milked in the barn tonight. Above her size's minimum she drops a day as usual;
     * at or below it the barn's stimulation adds 1-4 days, up to that minimum. Sensitive tits: 2-8 days, up to the
     * maximum. At zero she dries up and leaves the barn.
     */
    nightly: function (npc, barnMilked) {
        if (typeof npc?.lactation === 'undefined') return;
        if (this.isMilker(npc)) {
            delete npc.lactation;
            return;
        }
        const sensitive = this.isSensitive(npc);
        const cap = this.range(npc)[sensitive ? 1 : 0];
        if (barnMilked && npc.lactation <= cap) {
            const refill = window.randomInteger(this.BARN_REFILL[0], this.BARN_REFILL[1]) * (sensitive ? 2 : 1);
            npc.lactation = Math.min(cap, npc.lactation + refill);
        } else {
            npc.lactation--;
        }
        if (npc.lactation > 0) return;

        delete npc.lactation;
        if (npc.assignedTo === 'milk_barn' && !this.producing(npc)) {
            delete npc.assignedTo;
            setup.sleepMessages.addJob(npc.name + '\'s milk has dried up. Unassigned from the barn.', 'milk_barn');
        } else if (!this.producing(npc)) {
            setup.sleepMessages.addMain(npc.name + '\'s milk has dried up.');
        }
    }
};

/* The gauge's hover text follows the cursor, to its right with the top level with it, so it never covers the
   "Lactating" label above the gauge. Any element with data-cursor-tip gets it. */
$(document)
    .on('mousemove', '[data-cursor-tip]', function (ev) {
        let tip = $('#cursor-tip');
        if (!tip.length) tip = $('<div id="cursor-tip"></div>').appendTo(document.body);
        tip.text($(this).attr('data-cursor-tip')).css({ left: ev.clientX + 14, top: ev.clientY }).show();
    })
    .on('mouseleave', '[data-cursor-tip]', function () {
        $('#cursor-tip').hide();
    })
    .on(':passagestart', function () {
        $('#cursor-tip').hide();
    });
