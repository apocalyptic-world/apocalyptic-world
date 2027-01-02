/*
 * Laura's lab: artificial insemination with one of the MC's samples ($characters.laura.quests.productionSamples).
 * Offered from 'Laura - lab talk'; the girl is picked in 'Laura - insemination give' and treated in 'Laura - insemination'.
 * The odds are the sex roll (setup.pregnancyChance) without the fertility potion, and as after sex nobody knows until
 * the pregnancy shows.
 */
setup.labInsemination = {
    /** Who can be offered, as [{ npc, type: 'guest' | 'slave', index }]: biologically female adults who can conceive and
        aren't pregnant; guests only if their relationship or submission is over 50, slaves regardless */
    candidates: function () {
        const v = variables();
        const fertile = npc => npc.gender === setup.GENDER.WOMAN && setup.canGetPregnant(npc);
        const willing = npc => (npc.relationship ?? 0) > 50 || (npc.sub ?? 0) > 50;
        const list = [];
        (v.guests ?? []).forEach((npc, index) => {
            if (fertile(npc) && willing(npc)) list.push({ npc, type: 'guest', index });
        });
        (v.slaves ?? []).forEach((npc, index) => {
            if (fertile(npc)) list.push({ npc, type: 'slave', index });
        });
        return list;
    },

    /** The lab talk option: at least one sample, and someone to offer it to */
    available: function () {
        return (variables().characters?.laura?.quests?.productionSamples ?? 0) >= 1 && this.candidates().length > 0;
    },

    /** Uses one sample on npc. True if she conceived (the scene doesn't say; it shows when the pregnancy does). */
    inseminate: function (npc) {
        const quests = variables().characters.laura.quests;
        quests.productionSamples = Math.max(0, (quests.productionSamples ?? 0) - 1);
        if (!setup.pregnancyChance(npc, null, { procedure: true })) return false;
        npc.pregnancy_father = 'mc';
        npc.pregnancy = 0;
        return true;
    },
};
