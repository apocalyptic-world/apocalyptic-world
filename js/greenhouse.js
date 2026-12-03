/**
 * Greenhouse upgrades (0.93 S3): three workbench tiers after the greenhouse is built.
 * Each tier raises the garden worker limit ($workersLimitGarden: 10 -> 15 -> 20 -> 25) and adds food to every
 * harvest (a worker harvests every 3rd day; base 2 food with a greenhouse, +1 per tier).
 * Save: $game.greenhouseTier (0-3). A fire keeps the tier: the repaired greenhouse has the same beds.
 * $workersLimitGarden is only ever raised here, never lowered (a cheat may have set it higher).
 */
setup.greenhouse = {
    BASE_WORKERS: 10,
    TIERS: [
        { workers: 15, food: 1, title: 'Greenhouse beds', energy: 60,
          description: 'More beds and shelves: room for 15 workers, and every harvest gives 1 more food.',
          required: { wood: 40, metal: 15, glass: 10 } },
        { workers: 20, food: 2, title: 'Greenhouse irrigation', energy: 70,
          description: 'Pipes and a rain tank: room for 20 workers, and every harvest gives 2 more food.',
          required: { wood: 60, metal: 30, glass: 20, rope: 5 } },
        { workers: 25, food: 3, title: 'Greenhouse grow lights', energy: 80,
          description: 'Lamps on a solar panel keep it growing at night: room for 25 workers, and every harvest gives 3 more food.',
          required: { wood: 80, metal: 50, glass: 30, solar_panel: 1 } }
    ],

    tier() {
        return Math.max(0, Math.min(Number(variables().game?.greenhouseTier) || 0, this.TIERS.length));
    },

    /** The next upgrade, or null when the greenhouse is missing, burned out or fully upgraded. */
    next() {
        if (!(variables().game?.location?.greenhouse ?? false)) return null;
        return this.TIERS[this.tier()] ?? null;
    },

    /** Worker limit for a tier (the current one by default). */
    workers(tier) {
        const t = tier ?? this.tier();
        return t > 0 ? this.TIERS[t - 1].workers : this.BASE_WORKERS;
    },

    /** Extra food per harvest; nothing while the greenhouse is gone. */
    foodBonus() {
        const t = this.tier();
        return t > 0 && (variables().game?.location?.greenhouse ?? false) ? this.TIERS[t - 1].food : 0;
    },

    /** Workbench after(): one tier up. */
    upgrade() {
        const v = variables();
        if (!this.next()) return;
        v.game.greenhouseTier = this.tier() + 1;
        v.workersLimitGarden = Math.max(v.workersLimitGarden ?? this.BASE_WORKERS, this.workers());
    }
};
