/*
 * The average food a day the household brings in and eats, for the Info screen (Settlement management - info).
 * Follows the nightly rules: js/sleep/processNpc.js (garden, hunters, pregnant ration), Sleep - forest (berries),
 * Widget - sleep (meals, cheese, allied farms) and setup.kitchenManage (extra portions, rationing, sharpening).
 * Long-run averages for the household as it stands: tonight's weather, sickness, afterglow, evening classes, the full
 * moon and hunting accidents are left out.
 */
setup.foodForecast = {
    /** A meal is 1 food when the meter is at 10 or below; it goes back to 100, so one lasts ceil(90 / drain) nights */
    mealsPerNight: function (drain) {
        return drain > 0 ? 1 / Math.ceil(90 / drain) : 0;
    },

    /** Average of setup.personality.output for a fixed amount: work style and the Foreman perk (guests) */
    output: function (npc, amount) {
        if (!amount || amount < 1) return amount;
        const P = setup.personality;
        let mult = 1;
        if (P.has(npc, 'efficient')) mult += 0.2;
        if (P.has(npc, 'careless')) mult -= 0.1;
        if (P.has(npc, 'cautious')) mult -= 0.1;
        if (P.has(npc, 'consistent') && (npc.jobStreak?.days ?? 0) >= 30) mult += 0.1;
        let out = mult === 1 ? amount : Math.max(1, amount * mult);
        const foreman = setup.perks.val('foreman');
        if (foreman && setup.perks.isGuest(npc)) out *= (100 + foreman) / 100;
        return out;
    },

    /** Average output over randomInteger(min, max) */
    outputRange: function (npc, min, max) {
        let sum = 0;
        for (let n = min; n <= max; n++) sum += this.output(npc, n);
        return sum / (max - min + 1);
    },

    /**
     * { garden, hunters, forest, cheese, allies, sharpen, made, player, household, pregnant, nursery, eaten, net,
     *   pelts, sharpenNights, balance, extraEaters } in food (pelts) a day
     */
    get: function () {
        const v = variables();
        const km = setup.kitchenManage;
        const privilege = setup.baseManagement.pregnantPrivilege;
        const giveFood = (v.game.location?.greenhouse ?? false) ? 2 + setup.greenhouse.foodBonus() : 1;
        const hasMilkwarden = setup.getPersonsForLocation(v.guests ?? [], 'milkwarden').length > 0;
        const hasElectricity = setup.baseManagement.electricity.hasElectricity();
        const r = { garden: 0, hunters: 0, forest: 0, cheese: 0, allies: 0, sharpen: 0, pelts: 0,
            player: 1, household: 0, pregnant: 0, nursery: 0, extraEaters: 0, balance: km.balance() };
        let milk = 0;

        const people = (v.guests ?? []).map(npc => ({ npc, isSlave: false }))
            .concat((v.slaves ?? []).map(npc => ({ npc, isSlave: true })));
        for (const { npc, isSlave } of people) {
            const job = npc.assignedTo;
            const hoarder = km.isHoarder(npc);
            const exempt = privilege.exemptsFromJob(npc);
            const hasBow = setup.npcInventoryHas(npc, 'bow');

            if (job === 'garden' && (isSlave || !exempt)) {
                let give = giveFood + ((npc.skills ?? []).includes('gardener') ? 2 : 0);
                if (hoarder) give = Math.max(1, Math.floor(give / 2));
                r.garden += this.output(npc, give) / (3 - km.bonus(npc, 'gardenDaysFaster', 'garden'));
            }
            if (job === 'hunter' && !isSlave && !exempt && hasBow) {
                let pct = 10;
                if (npc.strength > 50) pct += 25;
                else if (npc.strength > 20) pct += 10;
                const chance = Math.min(100, km.huntChance(npc, pct)) / 100;
                r.hunters += chance * 0.8 * this.outputRange(npc, 2, 5);
                r.pelts += chance * 0.2 * this.outputRange(npc, 1, 2);
            }
            // Forest workers, and bowless hunters sent to cut wood instead, find berries 10% of nights
            const toForest = job === 'forest' || (job === 'hunter' && !hasBow && (v.automatization?.hunter ?? false));
            if (toForest && !exempt) r.forest += 0.1;
            if (job === 'milk_barn' && hasMilkwarden && hasElectricity && (npc.pregnancy >= 7 || (npc.traits ?? []).includes('milker'))) {
                milk += 1 / (3 - km.bonus(npc, 'milkDaysFaster', 'milk_barn'));
            }

            // Meals: hoarders live off their own stash, under 5s don't eat from the stores
            if (!hoarder && setup.getAge(npc) >= 5) {
                r.household += this.mealsPerNight(km.foodDrain(npc, isSlave));
                if (km.eatsExtra(npc)) r.extraEaters++;
            }
            if (privilege.wantsRation(npc)) r.pregnant++;
        }
        for (const kid of v.nursery ?? []) {
            if (setup.getAge(kid) >= 5) r.nursery += this.mealsPerNight(km.FOOD_DRAIN);
        }

        // The milk warden turns 3 milk into 2 cheese each night there are 3 in the stores
        if (hasMilkwarden && v.player.milkBarnCheese !== false) r.cheese = Math.min(2, milk * 2 / 3);
        r.allies = setup.settlements.getAllied().filter(s => s.type === 'farming_community').length * 2 / 7;

        // Sharpened equipment: a share of what the garden, hunters and berries bring in, while someone works the kitchen
        const sharp = km.settings()?.sharpen;
        if ((sharp?.nightsLeft ?? 0) > 0 && setup.relationshipBetween.household().some(npc => npc.assignedTo === 'kitchen')) {
            r.sharpen = (r.garden + r.hunters + r.forest) * sharp.boost / 100;
            r.sharpenNights = sharp.nightsLeft;
        }

        r.made = r.garden + r.hunters + r.forest + r.cheese + r.allies + r.sharpen;
        r.eaten = r.player + r.household + r.pregnant + r.nursery;
        r.net = r.made - r.eaten;
        return r;
    }
};
