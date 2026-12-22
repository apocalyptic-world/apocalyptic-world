setup.fight = {
    simulateFight: function(fighter, enemy) {
        const fightOutcomes = {
            MaleVsMale: {
              win: [
                "[Male A] dodges a heavy strike and counters with a knee to [Male B]'s ribs, dropping him to the ground for the win.",
                "A flurry of punches from [Male A] overwhelms [Male B], forcing the referee to call the fight. [Male A] stands victorious.",
                "With a brutal punch to the jaw, [Male A] sends [Male B] crashing into the cage wall, as the crowd roars in approval."
              ],
              lose: [
                "[Male B] takes a hard hit but catches [Male A] in a chokehold, forcing him to tap out in defeat.",
                "[Male B] bides his time and delivers a crushing uppercut, sending [Male A] to the ground, knocked out cold.",
                "[Male B] counters a wild swing from [Male A], landing a decisive blow that leaves [Male A] defenseless and defeated."
              ]
            },
            FemaleVsFemale: {
              win: [
                "[Female A] slips under [Female B]'s strike and lands a spinning kick to her head, claiming the win with precision.",
                "With quick reflexes, [Female A] dodges a punch and brings [Female B] down with a devastating armbar submission.",
                "[Female A] unleashes a barrage of punches, leaving [Female B] unable to defend, securing her victory in the cage."
              ],
              lose: [
                "[Female B] takes control, grappling [Female A] into a rear-naked choke, forcing her to tap out.",
                "[Female B] lands a series of strikes, overwhelming [Female A] until she collapses, unable to continue.",
                "[Female B] catches [Female A] off guard with a powerful kick to the torso, dropping her to the floor and ending the fight."
              ]
            },
            MaleVsFemale: {
              win: [
                "[Male A] uses his size to overpower [Female B], slamming her into the cage wall before delivering the final blow.",
                "[Male A] takes advantage of his reach, landing a solid punch that knocks [Female B] out cold.",
                "After a long exchange, [Male A] catches [FemaleB] with a knee strike, leaving her unable to stand and ending the fight."
              ],
              lose: [
                "[Female B] evades [Male A]'s heavy attacks and counters with an elbow strike to his face, bringing him to his knees for the win.",
                "[Female B] uses her agility to outmaneuver [Male A], locking him into an armbar until he taps out.",
                "With surprising strength, [Female B] catches [Male A] in a guillotine choke, forcing him to submit to the shock of the audience."
              ],
            },
            FemaleVsMale: {
              win: [
                "[Female A] evades [Male B]'s heavy attacks and counters with an elbow strike to his face, bringing him to his knees for the win.",
                "[Female A] uses her agility to outmaneuver [Male B], locking him into an armbar until he taps out.",
                "With surprising strength, [Female A] catches [Male B] in a guillotine choke, forcing him to submit to the shock of the audience."
              ],
              lose: [
                "[Male B] uses his size to overpower [Female A], slamming her into the cage wall before delivering the final blow.",
                "[Male B] takes advantage of his reach, landing a solid punch that knocks [Female A] out cold.",
                "After a long exchange, [Male B] catches [Female A] with a knee strike, leaving her unable to stand and ending the fight."
              ]
            }
          }

        const fightType1 = ([0, 2].includes(fighter.gender) ? 'Female' : 'Male');
        const fightType2 = ([0, 2].includes(enemy.gender) ? 'Female' : 'Male');
        const fightTypeText = fightType1 + 'Vs' + fightType2;


        const fightTypeImage1 = setup.npc.getGenderAsName(fighter);
        const fightTypeImage2 = setup.npc.getGenderAsName(enemy);

        let fighterStrength = fighter.strength;
        let enemyStrength = enemy.strength
        if ((fighter.skills ?? []).includes('fighter')) {
          fighterStrength += (fighterStrength / 2);
        }
        if ((enemy.skills ?? []).includes('fighter')) {
          enemyStrength += (enemyStrength / 2);
        }
        
        const fighterWins = fighterStrength > enemyStrength;
        
        const outcomeType = (fighterWins ? 'win' : 'lose');
        
        const result = fightOutcomes[fightTypeText][outcomeType][Math.floor(Math.random() * fightOutcomes[fightTypeText][outcomeType].length)];
        
        const text = result.replace(/\[Male A\]/g, setup.displayName(fighter)).replace(/\[Male B\]/g, setup.displayName(enemy))
                     .replace(/\[Female A\]/g, setup.displayName(fighter)).replace(/\[Female B\]/g, setup.displayName(enemy));

        return {
            'win': fighterWins,
            'text': text,
            'type': fightType1.toLowerCase() + '_vs_' + fightType2.toLowerCase(),
            'imageType': fightTypeImage1.toLowerCase() + '_vs_' + fightTypeImage2.toLowerCase(),
        };
      },

      /** Jobs hard enough to build endurance over time, and how far they can take it. */
      ENDURANCE_JOBS: ['guard', 'hunter', 'forest', 'quarry', 'scavenging'],
      JOB_ENDURANCE_CAP: 50,

      /** Endurance soaks damage: every 10 points take 1 off each hit, never below 1. A miss stays a miss. */
      soak: function(target, damage) {
        const armor = Math.round((target?.endurance ?? 0) / 10);
        return (damage > 0 && armor > 0) ? Math.max(1, damage - armor) : damage;
      },

      /**
       * How well an NPC can look after themselves out in the wasteland, 0-100:
       * strength (up to 40), endurance (up to 15), scavenger skill (15), knife (5), sword (10),
       * bow or crossbow (10), body armor (15). Scavenging uses it for the "didn't come home" odds and outcomes.
       */
      scavengerCapability: function(npc, strengthBonus = 0) {
        const has = item => setup.npcInventoryHas(npc, item);
        let score = Math.min(40, Math.round(((npc.strength ?? 0) + strengthBonus) * 0.4));
        score += Math.min(15, Math.round((npc.endurance ?? 0) * 0.3));
        if ((npc.skills ?? []).includes('scavenger')) score += 15;
        if (has('knife')) score += 5;
        if (has('sword')) score += 10;
        if (has('bow') || has('crossbow')) score += 10;
        if (has('body_armor')) score += 15;
        return Math.min(100, score);
      },

      /** Raise an NPC's endurance by one, up to a cap. Returns true if it went up. */
      gainEndurance: function(npc, cap) {
        const current = npc.endurance ?? 0;
        if (current >= cap) {
          return false;
        }
        npc.endurance = current + 1;
        return true;
      }
};

/**
 * Enemy archetypes (0.93): random fight groups get a Brute, Archer, Medic or Leader, more often as the days pass.
 * Only enemies rolled by <<generateEnemies>> (flag rolledEnemy) get one, and only when a real <<fight>> starts,
 * so named story enemies and cage simulations stay as they are. Normal NPC portraits, a label under the name.
 * The archetype stays on an enemy who is captured (later systems may read it).
 */
setup.fight.archetypes = {
    LIST: {
        brute:  { name: 'Brute',  minGroup: 1, skill: 'fighter',   tip: 'Hits very hard with bare fists, but needs a turn to wind up every swing. Shrugs off part of each hit.' },
        archer: { name: 'Archer', minGroup: 1, skill: 'woodcraft', tip: 'Carries a crossbow and shoots first, before you can close in. In the dark they cannot aim that first shot.' },
        medic:  { name: 'Medic',  minGroup: 2, skill: 'doctor',    tip: 'Bandages hurt friends instead of attacking while the bandages last. Take them down first.' },
        leader: { name: 'Leader', minGroup: 3, skill: 'teacher',   tip: 'The others hit harder while the leader stands, and most of them run when the leader falls.' }
    },
    BRUTE_STRENGTH: 20,
    BRUTE_ENDURANCE: 30,
    BRUTE_HIT: 2.5,
    LEADER_STRENGTH: 10,
    LEADER_BOOST: 1.15,
    LEADER_FLEE: 60,
    MEDIC_BANDAGES: 3,
    MEDIC_HEAL: 30,
    MEDIC_BELOW: 60,
    WEAPONS: ['knife', 'sword', 'crossbow', 'revolver', 'shotgun'],

    /** How many archetypes a group of this size gets on this game day: none early, 1-2 later. */
    countFor: function(size, day) {
        if (size < 1 || day < 8) return 0;
        if (day < 20) return setup.percentageChance(35) ? 1 : 0;
        if (day < 40) return setup.percentageChance(70) ? 1 : 0;
        return 1 + ((size >= 3 && setup.percentageChance(50)) ? 1 : 0);
    },

    hasWeapon: function(npc) {
        return this.WEAPONS.some(w => setup.npcInventoryHas(npc, w));
    },

    /** Archetypes this enemy can take: Brute only bare-handed, Archer only bare-handed or already holding a crossbow. */
    fits: function(npc, type, groupSize) {
        if (groupSize < this.LIST[type].minGroup) return false;
        if (type === 'brute') return !this.hasWeapon(npc);
        if (type === 'archer') return !this.hasWeapon(npc) || setup.npcInventoryHas(npc, 'crossbow');
        return true;
    },

    apply: function(npc, type) {
        npc.archetype = type;
        npc.inventory ??= {};
        if (type === 'brute') {
            npc.strength = Math.min((npc.strength ?? 0) + this.BRUTE_STRENGTH, 300);
            npc.endurance = Math.min((npc.endurance ?? 0) + this.BRUTE_ENDURANCE, 100);
        } else if (type === 'archer') {
            npc.inventory.crossbow = 1;
        } else if (type === 'medic') {
            npc.inventory.bandage = this.MEDIC_BANDAGES;
        } else if (type === 'leader') {
            npc.strength = Math.min((npc.strength ?? 0) + this.LEADER_STRENGTH, 300);
        }
    },

    /**
     * A captured enemy joins the household (<<fightEnd>>): the archetype's skill comes with them, on top of what they rolled.
     * Given on capture, not in apply(), so a Brute's 'fighter' (+50% strength in combat) doesn't change the fight itself.
     */
    captured: function(npc) {
        const skill = this.LIST[npc?.archetype]?.skill;
        if (!skill) return;
        npc.skills ??= [];
        if (!npc.skills.includes(skill)) npc.skills.push(skill);
        /* a fighter is never a pacifist (js/traits.js) */
        if (skill === 'fighter' && npc.traits?.includes('pacifist')) npc.traits = npc.traits.filter(t => t !== 'pacifist');
    },

    /** Give archetypes to the rolled enemies of a fight that is starting; each type at most once per group. */
    assign: function(enemies, day) {
        // someone already living with you (a captured enemy who kept the flag) never turns into an archetype
        const rolled = enemies.filter(e => e.rolledEnemy && !e.archetype && !(e.id && setup.getNpcById(e.id)));
        enemies.forEach(e => { if (e.rolledEnemy) e.wasRolled = true; delete e.rolledEnemy; }); /* wasRolled: Fight - won may pick a captive who knows something */
        let count = Math.min(this.countFor(rolled.length, day), rolled.length);
        const used = enemies.map(e => e.archetype).filter(Boolean); /* a type set before the fight (camp leader) is not handed out twice */
        for (const npc of rolled.slice().shuffle()) {
            if (count <= 0) break;
            const types = Object.keys(this.LIST).filter(t => !used.includes(t) && this.fits(npc, t, rolled.length));
            if (!types.length) continue;
            const type = types.random();
            this.apply(npc, type);
            used.push(type);
            count--;
        }
    },

    label: function(npc) {
        const def = this.LIST[npc?.archetype];
        if (!def) return '';
        return def.name + (npc.archetype === 'brute' && npc.windUp ? ' (winding up)' : '');
    },

    /** First meeting with each type: remember the day (Journal "Encounters") and return true. */
    noteMet: function(type) {
        const player = State.variables.player;
        player.encounters ??= {};
        if (player.encounters[type] !== undefined) return false;
        player.encounters[type] = State.variables.game?.day ?? 0;
        return true;
    },

    /**
     * Fight start: archetype messages, first-meeting tips, and the archers' opening shot
     * (half a crossbow hit, never below 1 HP, not in the dark).
     */
    start: function(fight) {
        const dark = setup.night.isDark();
        for (const enemy of fight.enemies) {
            const def = this.LIST[enemy.archetype];
            if (!def) continue;
            if (this.noteMet(enemy.archetype)) {
                fight.beforeMsgs.push('New enemy type: <strong>' + def.name + '</strong>. ' + def.tip + ' (Journal: Encounters)');
            }
            if (enemy.archetype !== 'archer' || dark) continue;
            const scout = setup.loyalty.inParty('scout');
            if (scout) {
                fight.beforeMsgs.push(setup.displayName(scout) + ' spotted ' + enemy.name + ' and the crossbow in time. No opening shot.');
                continue;
            }
            const targets = fight.allies.map((a, i) => i);
            if (!targets.length || setup.percentageChance(40)) targets.push('you');
            const target = targets.random();
            let dmg = Math.round(((enemy.strength ?? 0) + 30) / 2);
            if (target === 'you') {
                const v = State.variables;
                if ((v.player.endurance ?? 0) > 0) dmg = Math.max(dmg - Math.round(v.player.endurance / 10), 1);
                if (v.backpack.has('body_armor')) dmg = Math.round(dmg / 2);
                fight.hp = Math.max(1, fight.hp - dmg);
                fight.beforeMsgs.push(enemy.name + ' loosed a crossbow bolt at you before you could close in (-' + dmg + ')');
            } else {
                const ally = fight.allies[target];
                if (setup.npcInventoryHas(ally, 'body_armor')) dmg = Math.round(dmg / 2);
                dmg = setup.fight.soak(ally, dmg);
                ally.hp = Math.max(1, ally.hp - dmg);
                fight.beforeMsgs.push(enemy.name + ' loosed a crossbow bolt at ' + ally.name + ' before you could close in (-' + dmg + ')');
            }
        }
    },

    /**
     * An enemy's turn before the normal attack. Returns 'skip' (no attack this turn),
     * 'smash' (Brute's heavy swing) or '' (normal attack).
     */
    turn: function(enemy, fight) {
        if (enemy.archetype === 'brute') {
            enemy.windUp = !enemy.windUp;
            if (enemy.windUp) {
                fight.messages.push(enemy.name + ' ' + ['pulled back for a heavy swing', 'squared up, shoulders rolling', 'raised both fists high'].random());
                return 'skip';
            }
            return 'smash';
        }
        if (enemy.archetype === 'medic' && setup.npcInventoryHas(enemy, 'bandage')) {
            const hurt = fight.enemies.filter(e => e !== enemy && (e.hp ?? 0) < this.MEDIC_BELOW)
                .sort((a, b) => (a.hp ?? 0) - (b.hp ?? 0))[0];
            if (hurt) {
                setup.npcInventoryRemove(enemy, 'bandage', 1);
                hurt.hp = Math.min((hurt.hp ?? 0) + this.MEDIC_HEAL, 100);
                fight.messages.push(enemy.name + ' bandaged ' + hurt.name + ' (+' + this.MEDIC_HEAL + ' HP)');
                return 'skip';
            }
        }
        return '';
    },

    /** Brute heavy swing message. */
    smashText: function(enemy, targetName) {
        return enemy.name + ' ' + [
            'brought both fists down on ' + targetName,
            'slammed into ' + targetName + ' like a falling wall',
            'swung a huge fist into ' + targetName + "'s ribs"
        ].random();
    },

    /** The others hit harder while their leader is standing. */
    boost: function(enemy, fight, strength) {
        if (enemy.archetype === 'leader') return strength;
        return fight.enemies.some(e => e.archetype === 'leader') ? Math.round(strength * this.LEADER_BOOST) : strength;
    },

    /** Once the leader is down, each other enemy (unless noFlee) runs with LEADER_FLEE % chance. */
    checkLeader: function(fight) {
        if (fight.leaderFell) return;
        const leader = fight.defeatedEnemies.find(e => e.archetype === 'leader');
        if (!leader) return;
        fight.leaderFell = true;
        if (!fight.enemies.length) return;
        fight.fledEnemies ??= [];
        const before = fight.enemies.length;
        for (let i = fight.enemies.length - 1; i >= 0; i--) {
            const e = fight.enemies[i];
            if (!e.noFlee && setup.percentageChance(this.LEADER_FLEE)) {
                fight.enemies.splice(i, 1);
                fight.fledEnemies.push(e.name);
                fight.messages.push(e.name + ' saw ' + leader.name + ' go down and ran');
            }
        }
        if (fight.enemies.length === before) {
            fight.messages.push(leader.name + ' went down, but the others kept fighting');
        }
    }
};