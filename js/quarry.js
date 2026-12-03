/**
 * Quarry overseer (0.93 S4): basement NPCs may mine the quarry, but only while a guest is assigned as overseer
 * (job 'overseer', one at a time). It is the one outdoor job slaves can have, and only because someone watches them.
 *   - no overseer that night: the basement workers are taken off the quarry and stay in the basement
 *   - weak overseer (strength under STRONG): a basement worker with submission under OBEDIENT_SUB may slip away,
 *     ESCAPE_CHANCE % a night; obedient workers never run
 *   - strong overseer: every basement worker brings STRONG_BONUS more stone or coal
 * The overseer works quarry hours (js/npc/schedule.js) and makes nothing by themselves.
 */
setup.quarry = {
    JOB: 'overseer',
    STRONG: 50,
    OBEDIENT_SUB: 60,
    ESCAPE_CHANCE: 3,
    STRONG_BONUS: 1,

    /** The guest overseeing the quarry, or null. */
    overseer() {
        return (variables().guests ?? []).find(g => g.assignedTo === this.JOB) ?? null;
    },

    isStrong(npc) {
        const o = npc ?? this.overseer();
        return !!o && (o.strength ?? 0) >= this.STRONG;
    },

    /** Basement NPCs can be sent to the quarry only while someone oversees it. */
    slavesAllowed() {
        return !!(variables().game?.location?.quarry ?? false) && !!this.overseer();
    },

    /** Will this basement worker try to run tonight? Only with a weak overseer, never when obedient. */
    triesToRun(npc) {
        if (this.isStrong()) return false;
        if ((npc.sub ?? 0) >= this.OBEDIENT_SUB) return false;
        return setup.percentageChance(this.ESCAPE_CHANCE);
    }
};
