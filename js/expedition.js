/**
 * Expeditions: the MC sends 2-4 guests from the world map on a 3-7 day trip to a zone or a discovered settlement.
 * One team at a time, no recall, fully automatic: every night (setup.expedition.nightly, from Widget - sleep) the
 * trip rolls one day. The team comes home the morning after its last day (or early when the packed food runs out),
 * and Wood cabin shows "Event - Expedition returns".
 *
 *   $game.expedition         the trip under way: { dest, name, days, day, food, bandages, members: [NPC objects], ... }
 *                            Members leave $guests while away (no jobs, food, events); their beds stay theirs
 *                            (setup.guestRoom.occupants counts them).
 *   $game.expeditionReturn   summary for the return event, deleted by it
 *   $game.expeditionLog      the last finished trip, for the Journal
 *   $game.expeditionZones    zones revealed beyond the BASE_ZONES
 *   $game.expeditionStragglers  missing members who find their way home later: [{ npc, day }]
 */

/* a line for the morning sleep report; only while the sleep flow has its messages open */
function expNote(msg) {
    if (setup.sleepMessages.messages) setup.sleepMessages.addMain(msg);
}

setup.expedition = {
    MIN_TEAM: 2,
    MAX_TEAM: 4,
    REFUSE_HAPPY: 0,       /* below this happiness a guest refuses... */
    REFUSE_RELATIONSHIP: 20, /* ...or below this relationship with the MC */
    LOYAL: 50,             /* ...unless their loyalty is at least this */
    STRAGGLER_CHANCE: 35,  /* a missing member who still walks home a few days later */

    /* per member per day, % by danger (index 0-3) */
    LOSS: [0, 0.6, 1.5, 2.5],
    INJURY: [0, 3, 6, 10],

    BASE_ZONES: ['forest', 'highway'],
    ZONES: {
        forest: {
            name: 'Deep Forest', days: 3, danger: 1, img: 'places/explore/forest_walk.jpg',
            desc: 'Dense woods a few days north. Game, firewood and the odd hunter\'s cabin.',
            loot: { wood: [4, 10], food: [1, 4], pelt_wolf: [1, 2], rope: [1, 2] }, caps: [0, 15]
        },
        highway: {
            name: 'Highway Pileup', days: 3, danger: 1, img: 'places/explore_car/dead_convoy1.jpg',
            desc: 'Miles of dead cars on the old interstate. Fuel in the tanks, parts under the hoods.',
            loot: { fuel: [1, 2], metal: [2, 5], car_part: [1, 1], cloth: [1, 3] }, caps: [10, 30]
        },
        city: {
            name: 'Ruined City', days: 4, danger: 2, img: 'places/explore/abondend_warehouse_outside.jpg',
            desc: 'Collapsed blocks and empty stores. Plenty left to take, and plenty of people taking it.',
            loot: { metal: [2, 6], glass: [1, 4], cloth: [2, 5], plastic: [1, 4], alcohol: [1, 2], condom: [1, 3] }, caps: [20, 60]
        },
        hospital: {
            name: 'Old Hospital', days: 4, danger: 2, img: 'places/explore/hospital_outside.jpg',
            desc: 'A burned-out regional hospital. Most of the medicine is gone, not all of it.',
            loot: { bandage: [1, 3], antibiotics: [1, 1], glass: [1, 3], xanax: [1, 2], cloth: [1, 3] }, caps: [10, 40]
        },
        mountains: {
            name: 'Mountain Pass', days: 6, danger: 2, img: 'places/explore/night_frozen_camp.jpg',
            desc: 'Cold, high and quiet. Old ranger stations and the camps of people who did not make it.',
            loot: { pelt_wolf: [1, 3], coal: [2, 5], stone: [3, 8], food: [1, 3], torch: [1, 1] }, caps: [10, 50]
        },
        army_base: {
            name: 'Abandoned Army Base', days: 7, danger: 3, img: 'places/explore_car/outpost1.jpg',
            desc: 'A fenced base far to the south. Armouries, fuel depots, and whoever moved in after the army left.',
            loot: { metal: [3, 8], arrow: [3, 8], knife: [1, 1], body_armor: [0, 1], fuel: [1, 3], solar_panel: [0, 1] }, caps: [40, 120]
        }
    },

    /* settlement trips: trading with friends, raiding enemies */
    TRADE_LOOT: { food: [2, 5], cloth: [1, 4], alcohol: [1, 2], tobacco: [1, 2], metal: [1, 3] },
    RAID_LOOT: { metal: [2, 6], food: [2, 6], arrow: [2, 6], knife: [0, 1], alcohol: [1, 3] },

    /* ---------- state ---------- */

    g() {
        return variables().game;
    },

    active() {
        return !!setup.expedition.g()?.expedition;
    },

    /** NPCs away on the trip, plus missing ones still finding their way home: they keep their guest beds. */
    away() {
        const g = setup.expedition.g() ?? {};
        return (g.expedition?.members ?? []).concat((g.expeditionStragglers ?? []).map((s) => s.npc));
    },

    /* ---------- zones and destinations ---------- */

    zonesKnown() {
        const g = setup.expedition.g();
        if (!(g?.location?.world ?? false)) return [];
        return setup.expedition.BASE_ZONES.concat(g.expeditionZones ?? []);
    },

    zonesHidden() {
        const known = setup.expedition.zonesKnown();
        return Object.keys(setup.expedition.ZONES).filter((z) => !known.includes(z));
    },

    /** Reveals one hidden zone (the world map must exist). Returns its id, or null. */
    revealZone() {
        const E = setup.expedition, g = E.g();
        if (!(g?.location?.world ?? false)) return null;
        const hidden = E.zonesHidden();
        if (!hidden.length) return null;
        const id = either(hidden);
        g.expeditionZones = (g.expeditionZones ?? []).concat(id);
        return id;
    },

    /** 'zone:forest' or 'settlement:<id>' -> { key, kind, name, days, danger, img, desc, settlement? }, or null. */
    destination(key) {
        const E = setup.expedition;
        const [kind, id] = String(key ?? '').split(':');
        if (kind === 'zone') {
            const z = E.ZONES[id];
            if (!z || !E.zonesKnown().includes(id)) return null;
            return { key, kind, id, name: z.name, days: z.days, danger: z.danger, img: z.img, desc: z.desc };
        }
        if (kind === 'settlement') {
            const s = setup.settlements.getById(id);
            if (!s || !s.discovered || s.destroyed) return null;
            const hostile = setup.settlements.isHostile(s);
            const unfriendly = setup.settlements.isUnfriendly(s);
            return {
                key, kind, id, name: s.name, settlement: s,
                days: hostile ? 5 : 4,
                danger: hostile ? 3 : unfriendly ? 2 : 1,
                img: 'places/world/' + s.type + '.jpg',
                desc: hostile ? 'They are hostile. The team will take what they can by force.'
                    : 'The team will trade, help out and bring back what they are given.'
            };
        }
        return null;
    },

    dangerLabel(d) {
        return ['None', 'Low', 'Medium', 'High'][d] ?? 'High';
    },

    /* ---------- the team ---------- */

    /** Adult guests who could be asked (the picker shows why some can't go). */
    candidates() {
        return (variables().guests ?? []).filter((n) => n?.id && setup.getAge(n) >= 18);
    },

    /** null when this guest can go, else why not. */
    blocker(npc) {
        const E = setup.expedition;
        if (!npc || setup.getAge(npc) < 18) return 'Too young';
        if ((npc.traits ?? []).includes('feral')) return 'Feral';
        if (typeof npc.pregnancy !== 'undefined') return 'Pregnant';
        if (typeof npc.sick !== 'undefined') return 'Sick or hurt';
        if (setup.loyalty.value(npc) < E.LOYAL) {
            if ((npc.happy ?? 0) < E.REFUSE_HAPPY) return 'Refuses: unhappy';
            if ((npc.relationship ?? 0) < E.REFUSE_RELATIONSHIP) return 'Refuses: doesn\'t trust you';
        }
        return null;
    },

    /** 0-100: how well a team copes (fighting ability, gear, loyalty). */
    power(members) {
        if (!members?.length) return 0;
        let sum = 0;
        for (const n of members) {
            sum += setup.fight.scavengerCapability(n) + Math.min(20, setup.loyalty.value(n) / 5);
        }
        return Math.min(100, Math.round(sum / members.length));
    },

    powerLabel(p) {
        return p >= 70 ? 'Strong' : p >= 45 ? 'Capable' : p >= 25 ? 'Weak' : 'Very weak';
    },

    foodNeeded(count, days) {
        return count * days;
    },

    /** Sends the team. ids = guest ids. Returns null, or why it can't go. */
    send(destKey, ids, packBandages) {
        const E = setup.expedition, v = variables(), g = v.game;
        if (E.active()) return 'A team is already out.';
        const dest = E.destination(destKey);
        if (!dest) return 'You don\'t know the way there.';
        const team = [...new Set((ids ?? []).map(String))].map((id) => v.guests.find((n) => String(n.id) === id)).filter(Boolean);
        if (team.length < E.MIN_TEAM || team.length > E.MAX_TEAM) return 'Pick ' + E.MIN_TEAM + ' to ' + E.MAX_TEAM + ' people.';
        const blocked = team.find((n) => E.blocker(n));
        if (blocked) return setup.displayName(blocked) + ': ' + E.blocker(blocked);

        const need = E.foodNeeded(team.length, dest.days);
        const food = Math.min(need, setup.cabinInventory.count('food'));
        if (food > 0) setup.cabinInventory.drop('food', food);
        const bandages = packBandages ? Math.min(team.length, setup.cabinInventory.count('bandage')) : 0;
        if (bandages > 0) setup.cabinInventory.drop('bandage', bandages);

        setup.stampArrivals(v.guests); /* so they get their place in the guest list back */
        for (const npc of team) {
            setup.companions.remove(npc);
            delete npc.assignedTo;
            if (v.bedroomCompanion === npc.id) delete v.bedroomCompanion;
            v.guests.splice(v.guests.indexOf(npc), 1);
        }
        g.expedition = {
            dest: dest.key, name: dest.name, danger: dest.danger, days: dest.days, img: dest.img,
            hostile: dest.kind === 'settlement' && setup.settlements.isHostile(dest.settlement),
            start: g.day, day: 0, food, bandages,
            members: team, leaderId: team[0].id,
            log: [], loot: {}, caps: 0, injured: [], dead: [], missing: [], captured: [], recruits: [], found: [],
            once: {}
        };
        return null;
    },

    /* ---------- one day of the trip ---------- */

    names(list) {
        const n = list.map((x) => setup.displayName(x));
        return n.length <= 1 ? (n[0] ?? '') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
    },

    addLoot(exp, table) {
        const got = [];
        const keys = Object.keys(table).shuffle();
        const picks = randomInteger(1, Math.min(2, keys.length));
        for (let i = 0; i < picks; i++) {
            const item = keys[i];
            const [lo, hi] = table[item];
            const n = randomInteger(lo, hi);
            if (n <= 0 || !Item.get(item)) continue;
            exp.loot[item] = (exp.loot[item] ?? 0) + n;
            got.push(n + ' ' + Item.get(item).name);
        }
        return got;
    },

    lootTable(exp) {
        const [kind, id] = exp.dest.split(':');
        if (kind === 'zone') return setup.expedition.ZONES[id].loot;
        return exp.hostile ? setup.expedition.RAID_LOOT : setup.expedition.TRADE_LOOT;
    },

    capsRange(exp) {
        const [kind, id] = exp.dest.split(':');
        if (kind === 'zone') return setup.expedition.ZONES[id].caps;
        return exp.hostile ? [30, 90] : [15, 50];
    },

    /** Two team members who can be together (adults, settings, incest/marriage rules, attraction), not virgins. */
    campPair(exp) {
        const ok = (a, b) => !a.virgin && !b.virgin && setup.churchEncounters.pairOk(a, b);
        const pairs = [];
        for (let i = 0; i < exp.members.length; i++) {
            for (let j = i + 1; j < exp.members.length; j++) {
                if (ok(exp.members[i], exp.members[j])) pairs.push([exp.members[i], exp.members[j]]);
            }
        }
        return pairs.length ? either(pairs) : null;
    },

    bond(a, b, amount) {
        for (const [from, to] of [[a, b], [b, a]]) {
            from.relationshipBetween ??= { stats: {}, likes: null, dislikes: [] };
            from.relationshipBetween.stats ??= {};
            from.relationshipBetween.stats[to.id] = Math.clamp((from.relationshipBetween.stats[to.id] ?? 0) + amount, -100, 100);
        }
    },

    /** The day's main event: a line for the log. */
    dayEvent(exp) {
        const E = setup.expedition, team = exp.members, power = E.power(team);
        const who = either(team), whoName = setup.displayName(who);
        const pair = exp.once.camp ? null : E.campPair(exp);
        const weights = [
            ['find', 45],
            ['quiet', 15],
            ['fight', 6 + exp.danger * 7],
            ['camp', pair ? 10 : 0],
            ['discover', exp.once.discover ? 0 : 6],
            ['captive', exp.once.captive || exp.danger < 2 ? 0 : 5],
            ['rare', exp.once.rare || exp.danger < 2 ? 0 : 4]
        ];
        let r = Math.random() * weights.reduce((a, [, w]) => a + w, 0), kind = 'find';
        for (const [k, w] of weights) {
            r -= w;
            if (r < 0) { kind = k; break; }
        }

        if (kind === 'find') {
            const got = E.addLoot(exp, E.lootTable(exp));
            const caps = setup.percentageChance(50) ? randomInteger(...E.capsRange(exp)) : 0;
            exp.caps += caps;
            const what = got.concat(caps ? [caps + ' caps'] : []);
            if (!what.length) return whoName + ' searched until dark and came back empty-handed.';
            if (exp.dest.startsWith('settlement') && !exp.hostile) {
                return 'They traded and helped out where they could. The people of ' + exp.name + ' paid them in ' + what.join(', ') + '.';
            }
            if (exp.hostile) return 'They hit a supply shed on the edge of ' + exp.name + ' and got away with ' + what.join(', ') + '.';
            return either(
                whoName + ' found a way into a place nobody had picked clean yet: ' + what.join(', ') + '.',
                'A long day of searching paid off: ' + what.join(', ') + '.',
                'They split up to cover more ground and came back with ' + what.join(', ') + '.'
            );
        }
        if (kind === 'quiet') {
            return either(
                'They walked all day and saw nobody. ' + whoName + ' kept everyone going with stories from before.',
                'Rain kept them under a bridge for most of the day.',
                'A slow day. They made camp early and kept the fire small.'
            );
        }
        if (kind === 'fight') {
            const count = randomInteger(2, 5);
            const arch = (variables().game.day ?? 0) >= 8 && setup.percentageChance(50) ? either(Object.values(setup.fight.archetypes.LIST)) : null;
            const foes = count + (exp.hostile ? ' guards from ' + exp.name : ' raiders') + (arch ? ', one of them ' + (/^[AEIOU]/.test(arch.name) ? 'an ' : 'a ') + arch.name : '');
            const winChance = Math.clamp(35 + power * 0.6 - exp.danger * 8, 15, 90);
            if (setup.percentageChance(winChance)) {
                const caps = randomInteger(10, 40);
                exp.caps += caps;
                if (setup.percentageChance(40)) exp.loot.knife = (exp.loot.knife ?? 0) + 1;
                return 'They ran into ' + foes + '. ' + whoName + ' led the charge and they drove them off, taking ' + caps + ' caps from the ones who fell.';
            }
            const hurt = E.injure(exp, who, true);
            const lostCaps = Math.floor(exp.caps / 2);
            exp.caps -= lostCaps;
            return 'They ran into ' + foes + ' and had to run for it.' + (hurt ? ' ' + hurt : '') + (lostCaps ? ' They dropped ' + lostCaps + ' caps on the way.' : '');
        }
        if (kind === 'camp') {
            exp.once.camp = true;
            const [a, b] = pair;
            E.bond(a, b, 10);
            const an = setup.displayName(a), bn = setup.displayName(b);
            return either(
                'That night ' + an + ' and ' + bn + ' dragged their bedrolls together. The others pretended not to hear, and the two of them did not try very hard to be quiet.',
                an + ' and ' + bn + ' volunteered for the same watch. By the time the others woke up, the fire had gone out and the two of them were tangled up under one blanket.',
                'Somewhere between the second bottle and the last log on the fire, ' + an + ' pulled ' + bn + ' into the dark behind the camp. They came back an hour later, flushed and grinning.'
            );
        }
        if (kind === 'discover') {
            exp.once.discover = true;
            if (E.zonesHidden().length && setup.percentageChance(60)) {
                exp.found.push({ kind: 'zone' });
                return whoName + ' climbed a water tower and spotted somewhere new on the horizon. Worth a trip of its own.';
            }
            exp.found.push({ kind: 'settlement' });
            return 'They came across smoke from cooking fires: people living out here that you had never heard of.';
        }
        if (kind === 'captive') {
            exp.once.captive = true;
            const gender = setup.percentageChance(70) ? 0 : 1;
            const pool = gender === setup.GENDER.MAN ? setup.npcMaleNames : setup.npcFemaleNames;
            const name = either(pool);
            exp.recruits.push({ gender, name, origin: exp.name });
            return 'They found ' + name + ' chained up in an abandoned camp and cut ' + (gender === setup.GENDER.MAN ? 'him' : 'her') + ' loose. ' + name + ' asked to come back with them.';
        }
        exp.once.rare = true;
        if (setup.percentageChance(50)) {
            exp.found.push({ kind: 'gold_mag' });
            return whoName + ' found a sealed magazine in a footlocker and kept it safe all the way home. Gold edition, by the look of it.';
        }
        exp.found.push({ kind: 'stash', from: setup.displayName(who) });
        return whoName + ' overheard two scavengers talking about a stash they had buried. ' + setup.pronounceWhat(who, true) + ' remembered where.';
    },

    /** Hurts a member (a packed bandage patches it up). Returns the log text. */
    injure(exp, npc, inFight) {
        if (exp.injured.includes(npc.id)) return '';
        const name = setup.displayName(npc);
        if (exp.bandages > 0) {
            exp.bandages--;
            return name + ' got cut up' + (inFight ? ' in the fight' : '') + ', but a bandage from the pack stopped the bleeding.';
        }
        exp.injured.push(npc.id);
        return name + ' got hurt' + (inFight ? ' in the fight' : '') + ' and limped the rest of the way.';
    },

    /** Lost member: dead, missing, or (raiding a hostile settlement) captured there. Returns the log text. */
    lose(exp, npc) {
        const v = variables(), name = setup.displayName(npc);
        exp.members.splice(exp.members.indexOf(npc), 1);
        const [kind, id] = exp.dest.split(':');
        const s = kind === 'settlement' ? setup.settlements.getById(id) : null;
        if (exp.hostile && s && !v.game.capturedGuest && npc.gender === setup.GENDER.WOMAN) {
            s.captiveId = npc.id;
            s.captiveName = npc.name;
            v.game.capturedGuest = { npc, settlementId: s.id, settlementName: s.name };
            setup.settlements.logEvent(s, 'Captured one of the player\'s raiders.');
            setup.settlements.save(setup.settlements.getAll());
            exp.captured.push({ id: npc.id, name, npc });
            return name + ' was cut off from the others and dragged inside the walls of ' + s.name + '.';
        }
        if (setup.percentageChance(50)) {
            exp.dead.push({ id: npc.id, name, npc });
            return either(
                name + ' fell through a rotten floor. By the time they reached the bottom, there was nothing left to do.',
                name + ' was shot by someone they never saw. They buried ' + setup.pronounceWho(npc) + ' by the road.',
                name + ' went down under a pack of wild dogs before anyone could get there.'
            );
        }
        exp.missing.push({ id: npc.id, name, npc });
        return name + ' went to fetch water and never came back. They searched until dark and found nothing.';
    },

    /** One night = one day of the trip. Called from Widget - sleep. */
    nightly(day) {
        const E = setup.expedition, v = variables(), g = v.game;
        E.stragglers(day);
        const exp = g.expedition;
        if (!exp) return;
        exp.day++;
        const lines = [];
        /* not in $guests, so the sleep loop skips them: without this they come home still asleep or drunk */
        for (const npc of exp.members) setup.sleep.resetDailyFlags(npc);

        exp.food -= exp.members.length;
        if (exp.food < 0) {
            exp.food = 0;
            exp.hungry = true;
        }

        lines.push(E.dayEvent(exp));

        const mult = Math.clamp(1.5 - E.power(exp.members) / 60, 0.25, 1.5);
        for (const npc of exp.members.slice()) {
            if (setup.percentageChance(E.LOSS[exp.danger] * mult)) {
                lines.push(E.lose(exp, npc));
            } else if (setup.percentageChance(E.INJURY[exp.danger] * mult)) {
                const t = E.injure(exp, npc, false);
                if (t) lines.push(t);
            }
        }
        if (exp.hungry && exp.members.length) lines.push('The food ran out. They turned around and headed home hungry.');
        exp.log.push({ day: exp.day, text: lines.join(' ') });

        if (exp.day >= exp.days || exp.hungry || !exp.members.length) E.finish(day);
    },

    /** The trip is over tonight: survivors come home, loot goes to storage, the morning event is queued. */
    finish(day) {
        const E = setup.expedition, v = variables(), g = v.game, exp = g.expedition;
        const home = exp.members;
        for (const npc of home) {
            v.guests.push(npc);
            if (exp.injured.includes(npc.id)) npc.sick = { days: 3, desc: 'hurt on an expedition', id: 'expedition' };
            npc.happy = Math.clamp((npc.happy ?? 0) + (exp.hungry ? -10 : 5), -100, 100);
            if (exp.hungry) npc.food = Math.min(npc.food ?? 100, 20);
            setup.npc.addHistory(npc, 'expedition', { place: exp.name });
        }
        for (const [item, n] of Object.entries(exp.loot)) {
            if (n > 0) setup.cabinInventory.pickup(item, n);
        }
        v.player.money += exp.caps;
        if (exp.bandages > 0) setup.cabinInventory.pickup('bandage', exp.bandages);
        if (exp.food > 0) setup.cabinInventory.pickup('food', exp.food);

        /* what they found, applied now that the MC hears about it */
        const discoveries = [];
        for (const f of exp.found) {
            if (f.kind === 'zone') {
                const z = E.revealZone();
                if (z) discoveries.push('a new place to explore: <strong>' + E.ZONES[z].name + '</strong>');
            } else if (f.kind === 'settlement') {
                const s = setup.settlements.revealSettlement();
                if (s) discoveries.push('a settlement: <strong>' + s.name + '</strong>');
            } else if (f.kind === 'gold_mag') {
                discoveries.push('a Gold edition magazine: ' + setup.magazines.find(true).text);
            } else if (f.kind === 'stash') {
                setup.interrogation.addLead('stash', { name: f.from }, false);
                discoveries.push('a lead to a hidden stash (follow it from Outside)');
            }
        }
        /* a quiet trip to a known zone sometimes still turns up somewhere new */
        if (!exp.found.some((f) => f.kind === 'zone') && home.length && setup.percentageChance(30)) {
            const z = E.revealZone();
            if (z) discoveries.push('a new place to explore: <strong>' + E.ZONES[z].name + '</strong>');
        }

        const [kind, id] = exp.dest.split(':');
        const s = kind === 'settlement' ? setup.settlements.getById(id) : null;
        if (s && home.length) {
            if (exp.hostile) {
                setup.settlements.modifyRelationship(s, -10, 'Raided by the player\'s expedition');
                setup.settlements.logEvent(s, 'Raided by an expedition from the player\'s settlement.');
            } else {
                setup.settlements.modifyRelationship(s, 3, 'Visited by the player\'s expedition');
                setup.settlements.logEvent(s, 'Traded with an expedition from the player\'s settlement.');
            }
            setup.settlements.save(setup.settlements.getAll());
        }

        for (const m of exp.missing) {
            if (setup.percentageChance(E.STRAGGLER_CHANCE)) {
                g.expeditionStragglers = (g.expeditionStragglers ?? []).concat({ npc: m.npc, day: day + randomInteger(2, 5) });
            }
        }
        for (const d of exp.dead) setup.quietField.departed(d.npc, 'killed', true);
        for (const m of exp.missing) setup.quietField.departed(m.npc, 'lost', true);
        for (const d of exp.dead) setup.relationshipBetween.reactToDeparture(d.npc, 'killed');
        for (const m of exp.missing) setup.relationshipBetween.reactToDeparture(m.npc, 'lost');
        for (const c of exp.captured) setup.relationshipBetween.reactToDeparture(c.npc, 'captured');

        const xp = home.length ? 20 + 5 * exp.day + 10 * discoveries.length : 0;
        if (xp) setup.perks.addXp(xp, 'expedition');
        if (home.length) {
            v.player.stats ??= {};
            v.player.stats.expeditions_done = (v.player.stats.expeditions_done ?? 0) + 1;
        }

        const summary = {
            name: exp.name, img: exp.img, days: exp.days, day: exp.day, hungry: !!exp.hungry, start: exp.start, end: g.day,
            home: home.map((n) => n.id), leaderId: (home.find((n) => n.id === exp.leaderId) ?? home[0])?.id ?? null,
            injured: exp.injured.filter((i) => home.some((n) => n.id === i)),
            dead: exp.dead.map((x) => x.name), missing: exp.missing.map((x) => x.name), captured: exp.captured.map((x) => x.name),
            loot: exp.loot, caps: exp.caps, recruits: exp.recruits, discoveries, xp, log: exp.log
        };
        g.expeditionReturn = summary;
        g.expeditionLog = summary;
        delete g.expedition;
        if (!home.length) expNote('<span class="dead">Nobody from the expedition to ' + exp.name + ' came back.</span>');
    },

    /** Missing members who walk back in on their own. */
    stragglers(day) {
        const v = variables(), g = v.game;
        const list = g.expeditionStragglers ?? [];
        if (!list.length) return;
        g.expeditionStragglers = list.filter((s) => {
            if (day < s.day) return true;
            v.guests.push(s.npc);
            setup.sleep.resetDailyFlags(s.npc);
            s.npc.sick = { days: 3, desc: 'hurt on an expedition', id: 'expedition' };
            expNote('<strong>' + setup.displayName(s.npc) + '</strong> walked through the gate at dawn, thin and filthy, days after the rest of the expedition. Everyone had given ' + setup.pronounceWho(s.npc) + ' up for dead.');
            return false;
        });
        if (!g.expeditionStragglers.length) delete g.expeditionStragglers;
    },

    /** Loot as "3 Wood, 2 Metal" for the return event and the Journal. */
    lootText(loot, caps) {
        const parts = Object.entries(loot ?? {}).filter(([, n]) => n > 0).map(([k, n]) => n + ' ' + (Item.get(k)?.name ?? k));
        if (caps) parts.push(caps + ' caps');
        return parts.join(', ');
    },

    /** Return event: creates the recruits who came home with the team, if there are beds. Returns their NPCs. */
    takeRecruits(summary) {
        const v = variables(), made = [];
        for (const r of summary.recruits ?? []) {
            if (!setup.guestRoom.hasRoom()) break;
            $.wiki(r.gender === setup.GENDER.MAN ? '<<newguy>>' : '<<newgirl>>');
            const npc = r.gender === setup.GENDER.MAN ? v.tmpGuy : v.tmpGirl;
            if (!npc) continue;
            npc.name = r.name;
            npc.origin = r.origin;
            setup.npc.addHistory(npc, 'recruited', { place: r.origin });
            v.guests.push(npc);
            made.push(npc);
        }
        return made;
    }
};
