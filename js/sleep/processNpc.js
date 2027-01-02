setup.sleep = setup.sleep || {};

// The overnight guest leave rule: an adult whose relationship is below 0, or who is past -70 happiness and not
// rational (unless waiting for a nursery bed). Also read by the departure warnings (setup.relationshipBetween.reactToDeparture).
setup.sleep.guestWouldLeave = function(npc) {
    return (npc.relationship < 0 || (npc.happy < -70 && !setup.personality.has(npc, 'rational') && !setup.guestRoom.waitsForBed(npc)))
        && setup.getAge(npc) >= 18;
};

// Flags that last until the next morning. Also used for guests away from $guests (js/expedition.js).
setup.sleep.resetDailyFlags = function(npc) {
    Object.assign(npc, {
        talked: false, milked: false, groped: false, washed: false,
        workout: false, gift: false, cosmetics: false, drunk: 0,
        offerSlave: false, sleeping: false, washedBathhouse: false,
        offeredFood: false, offeredSoda: false, offeredWhippit: false
    });
};

// Per-NPC daily tick. All pure-data work that doesn't need <<include>> passages,
// $storage/.drop(), or <<guestLeft>>. Removals are deferred into opts.pendingRemovals
// so the caller can splice/guestLeft in reverse-index order after the loop ends.
setup.sleep.processNpc = function(npc, opts) {
    opts.shouldSkip = false;

    const type = opts.type;                    // 'slave' | 'guest' | 'character'
    const isGuest     = type === 'guest';
    const isSlave     = type === 'slave';
    const isCharacter = type === 'character';

    const { day, subDecayDisabled, isHeatWave, isSandStorm, isColdSnap,
            hasWorkingHospital, miscarriageChance, npcIndex,
            hasMilkwarden, hasElectricity, giveFood,
            randomScavengingItems } = opts;

    // ── Guest: should they leave? (checked before flag resets) ──────────────
    // Mothers of a newborn without a bed leave by the guest room rule instead (setup.guestRoom.nightlyBedless)
    // A nun may have talked them into one more day (setup.churchNightly)
    if (isGuest && setup.sleep.guestWouldLeave(npc) && !setup.churchNightly.keptTonight(npc, day)) {
        // Some leavers take something with them, sell what they know or leave a note (Event - Gone in the night)
        const betrayalKind = setup.betrayal.depart(npc);
        // A quiet leaver leaves fresh tracks (Event - Runaway tracks, js/sleep/runaways.js)
        const tracks = !betrayalKind && setup.runaways.depart(npc);
        setup.sleepMessages.addMain(betrayalKind
            ? setup.betrayal.message(npc, betrayalKind)
            : npc.name + ' was missing in the morning, ' + setup.pronounceWhat(npc) + ' probably decided to leave this place.'
                + (tracks ? ' <em>' + ucfirst(setup.pronounceWhos(npc)) + ' tracks were still fresh.</em>' : '')
        );
        opts.pendingRemovals.push({ index: npcIndex, departure: betrayalKind && betrayalKind !== 'note' ? 'betrayed' : 'walked_out' });
        opts.shouldSkip = true;
        return;
    }

    // ── Daily flag reset ─────────────────────────────────────────────────────
    setup.sleep.resetDailyFlags(npc);

    npc.stats = npc.stats || {};

    // ── Horny tick ───────────────────────────────────────────────────────────
    if (isSlave) {
        if (npc.horny < 90) npc.horny++;
    } else {
        if (npc.horny <= 90) npc.horny += window.randomInteger(1, 9);
        else npc.horny = 0;
    }

    // ── Afterglow: came with the MC the day that just ended ─────────────────
    if (setup.sex.hasAfterglow(npc)) {
        npc.happy = Math.min(100, (npc.happy ?? 0) + setup.personality.happyGain(npc, setup.sex.AFTERGLOW_HAPPY));
        (State.temporary.afterglowNames ??= []).push(npc.name);
    } else if (typeof npc.afterglow !== 'undefined' && npc.afterglow < day - 1) {
        delete npc.afterglow;
    }

    // ── Slave/guest-only daily ticks ─────────────────────────────────────────
    if (!isCharacter) {
        if (npc.buttplug && npc.anal < 20) npc.anal++;

        setup.sleep.processDumbbell(npc, isHeatWave);

        if (typeof npc.washDays !== 'undefined' && !State.variables.player?.cheatFreezeBeauty) {
            npc.washDays--;
            if (npc.baseBeauty) npc.beauty = Math.max(npc.baseBeauty, npc.beauty - npc.washBeauty);
            else npc.beauty -= npc.washBeauty;
            if (npc.washDays <= 0) delete npc.washDays;
        }

        if (typeof npc.noPregnancyDays !== 'undefined') {
            npc.noPregnancyDays--;
            if (npc.noPregnancyDays <= 0) delete npc.noPregnancyDays;
        }

        if (npc.sub < 20 && !Object.keys(npc.clothes ?? {}).length && setup.percentageChance(50)) {
            npc.sub++;
        }

        if (isGuest && ((npc?.quests?.lastInteractionDay ?? 0) + 7) < day && !subDecayDisabled && !setup.personality.has(npc, 'reserved')) {
            npc.sub = Math.max(0, (npc.sub ?? 0) - 1);
        }

        const neglectDays = setup.personality.relationshipNeglectDays(npc);
        if (neglectDays !== null && ((npc?.quests?.lastInteractionDay ?? 0) + neglectDays) < day && !subDecayDisabled) {
            npc.relationship = Math.max(-100, (npc.relationship ?? 0) - 1);
        }

        // Personality: how the guesthouse crowd sits with them, and how long they have held this job
        if (isGuest) {
            const crowd = setup.personality.crowdMood(npc);
            if (crowd) npc.happy = Math.max(-100, Math.min(100, (npc.happy ?? 0) + crowd));
            /* Inspiring perk: the MC lifts the adults' mood every day */
            if (setup.perks.val('inspiring') && setup.getAge(npc) >= 18) npc.happy = Math.min(100, (npc.happy ?? 0) + setup.perks.val('inspiring'));
        }
        setup.personality.tickJobStreak(npc);
        // Extra portions or hardship from the kitchen (setup.kitchenManage)
        setup.kitchenManage.nightly(npc, isSlave);
    }

    // Pregnant privilege policy: late-pregnant inhabitants rest instead of heavy/outside work
    const privilegeExempt = !isCharacter && setup.baseManagement.pregnantPrivilege.exemptsFromJob(npc);
    if (privilegeExempt && typeof npc.rest === 'undefined' && typeof npc.sick === 'undefined') {
        npc.rest = { days: 1, reason: 'pregnant' };
        setup.sleepMessages.addJob(npc.name + ' stayed home from work (pregnant privilege).', npc.assignedTo);
    }
    // Hunter, forest and scavenging only stop for sickness, so they check the policy separately (forest: Widget - sleep)
    opts.resultPrivilegeExempt = privilegeExempt;

    // Pre-tick sick/rest — stored in opts so SC <<include>> jobs see morning values
    const isSick    = isCharacter ? false : typeof npc.sick !== 'undefined';
    const isDayOff  = isSick || (isCharacter ? false : typeof npc.rest !== 'undefined');
    opts.resultIsSick   = isSick;
    opts.resultIsDayOff = isDayOff;
    // day has already advanced, so the day just worked is day - 1
    const scavengerStayedHome = !isCharacter && isColdSnap && npc.assignedTo === 'scavenging' &&
        !setup.coldSnapScavengerGoesOut(npc, day - 1);

    // ── Job logic ─────────────────────────────────────────────────────────────
    if (!isCharacter) {
        const job = npc.assignedTo;
        const sv  = State.variables;
        const tmp = State.temporary;
        let scavengerMissing = false;

        // Kitchen: stat + cook skill (lost to a drunk xanax blackout, setup.xanaxBlackout)
        if (job === 'kitchen' && !isSick && !setup.xanaxBlackout.lost(npc, 'kitchen work', 'kitchen', (npc.stats.kitchen ?? 0) > 100)) {
            npc.stats.kitchen = (npc.stats.kitchen ?? 0) + 1;
            if ((npc.skills ?? []).includes('teacher') && setup.percentageChance(30)) npc.stats.kitchen++;
            npc.stats.kitchen += setup.personality.learnBonus(npc) + setup.library.learnBonus();
            if (npc.stats.kitchen > 100 && !(npc.skills ?? []).includes('cook')) {
                npc.skills = npc.skills || [];
                npc.skills.push('cook');
                setup.sleepMessages.addJob('<span class="skill">Guest ' + npc.name + ' learned the cook skill</span>', 'kitchen');
            }
        }

        // Garden: heat-wave resets progress; otherwise stat + skill + food production
        // Slaves: original gate was !_isDayOff (undefined) = always true → no gate
        // Guests: gate is !isDayOff
        if (job === 'garden') {
            if (isHeatWave) {
                npc.gardenDay = 0;
            } else if (!isGuest || !isDayOff) {
                if (!setup.xanaxBlackout.lost(npc, 'garden work', 'garden', (npc.stats.garden ?? 0) > 100)) {
                    npc.stats.garden = (npc.stats.garden ?? 0) + 1;
                    if ((npc.skills ?? []).includes('teacher') && setup.percentageChance(30)) npc.stats.garden++;
                    npc.stats.garden += setup.personality.learnBonus(npc) + setup.library.learnBonus();
                    if (npc.stats.garden > 100 && !(npc.skills ?? []).includes('gardener')) {
                        npc.skills = npc.skills || [];
                        npc.skills.push('gardener');
                        const label = isGuest ? 'gardening' : 'gardener';
                        setup.sleepMessages.addJob('<span class="skill">' + npc.name + ' learned the ' + label + ' skill</span>', 'garden');
                    }
                }
                npc.gardenDay = (npc.gardenDay ?? 0) + 1;
                let foodGive = giveFood;
                if ((npc.skills ?? []).includes('gardener')) foodGive += 2;
                if (npc.gardenDay >= 3 - setup.kitchenManage.bonus(npc, 'gardenDaysFaster', 'garden')) {
                    npc.gardenDay = 0;
                    if ((npc.traits ?? []).includes('hoarder')) foodGive = Math.max(1, Math.floor(foodGive / 2));
                    foodGive = setup.eveningSchool.output(npc, setup.personality.output(npc, foodGive));
                    if (tmp.totals) tmp.totals.food = (tmp.totals.food ?? 0) + foodGive;
                    setup.cabinInventory.pickup('food', foodGive);
                    setup.kitchenManage.foodGathered(foodGive);
                    const period = isGuest ? '.' : '';
                    setup.sleepMessages.addJob(npc.name + ' managed to grow <strong>' + foodGive + '</strong> food in the garden' + period, 'garden');
                }
                if (setup.percentageChance(10)) {
                    if (tmp.totals) tmp.totals.wood = (tmp.totals.wood ?? 0) + 1;
                    setup.cabinInventory.pickup('wood', 1);
                    setup.sleepMessages.addJob(npc.name + ' managed to grow a small fruit tree while working in the garden. <strong class="iitem">+1 wood</strong>', 'garden');
                }
            }
        }

        // Milk barn (slaves only in practice; no gate on isGuest since slaves don't have isDayOff gate)
        let barnMilked = false;
        if (job === 'milk_barn' && !isDayOff && hasMilkwarden) {
            if (typeof npc.milkingDay === 'undefined') npc.milkingDay = 0;
            // Producing: pregnant, a milker, or nursing after a birth (setup.lactation)
            if (!setup.lactation.producing(npc)) {
                delete npc.assignedTo;
                setup.sleepMessages.addJob(npc.name + ' has dried out and produces no extra milk (for now). Unassigned from barn!', 'milk_barn');
            } else if (hasElectricity) {
                barnMilked = true;
                npc.milkingDay++;
                npc.happy = Math.max(-100, (npc.happy ?? 0) - setup.personality.happyLoss(npc, 5));
                // 1 night sooner with extra portions from the kitchen, 1 later after weeks of rationing (setup.kitchenManage)
                if (npc.milkingDay >= 3 - setup.kitchenManage.bonus(npc, 'milkDaysFaster', 'milk_barn')) {
                    setup.cabinInventory.pickup('milk', 1);
                    setup.sleepMessages.addJob(npc.name + ' filled a pack of milk', 'milk_barn');
                    npc.milkingDay = 0;
                    if (tmp.totals) { tmp.totals.milk = (tmp.totals.milk ?? 0) + 1; }
                }
            } else {
                setup.sleepMessages.addJob(npc.name + ' could not work as there was no electricity in the barn', 'milk_barn');
            }
        }
        // Milk left after a birth: a night drier, or topped up by the barn
        setup.lactation.nightly(npc, barnMilked);

        // Streets
        if (job === 'streets' && !isDayOff && !isSandStorm && (!isColdSnap || setup.npcInventoryHas(npc, 'coat_wolf'))) {
            let chanceToDie = 5;
            const streetStrength = (npc.strength ?? 0) + setup.kitchenManage.bonus(npc, 'streetsStrength', 'streets');
            if (streetStrength > 20) chanceToDie = 3;
            else if (streetStrength > 10) chanceToDie = 4;
            const domDeal = sv.characters.dom.quests.accepted_deal;
            if (domDeal) chanceToDie = 1;
            if (setup.npcInventoryHas(npc, 'knife')) chanceToDie--;

            if (setup.percentageChance(chanceToDie) && (!domDeal || setup.percentageChance(50))) {
                if (tmp.totals) tmp.totals.streetworker = (tmp.totals.streetworker ?? 0) - 1;
                const punct = isGuest ? '!' : '...';
                setup.sleepMessages.addJob(npc.name + ' <strong class="iitem">was found dead</strong> in the streets' + punct, 'streets');
                if (!sv.game.streetsKilledNpc) {
                    sv.game.streetsKilledNpc = Object.assign(clone(npc), { _killedDay: sv.game.day });
                }
                opts.pendingRemovals.push({ index: npcIndex, departure: 'killed' });
                opts.shouldSkip = true;
                return;
            }

            if (setup.percentageChance(isGuest ? 20 : 10)) {
                setup.sleepMessages.addJob(npc.name + ' had a close call in the streets last night but made it back.', 'streets');
            }
            if (!(npc.traits ?? []).includes('cumslut') && !(npc.traits ?? []).includes('masochist')) {
                npc.happy = Math.max(-100, (npc.happy ?? 0) - setup.personality.happyLoss(npc, 5));
            }
            if (window.randomInteger(0, 1) === 0) {
                if (!npc.chastityBelt) {
                    npc.virgin = false;
                    if (setup.sexActs.hasPussy(npc) && setup.percentageChance(50)) setup.jobs.applyJobAct(npc, 'pussy');
                }
                if (setup.percentageChance(50)) setup.jobs.applyJobAct(npc, 'bj');
                if (setup.percentageChance(20)) setup.jobs.applyJobAct(npc, 'anal');

                const earned = setup.eveningSchool.output(npc, setup.personality.output(npc, setup.jobs.getStreetsEarned(npc)));
                sv.player.money += earned;
                if (tmp.totals) tmp.totals.caps = (tmp.totals.caps ?? 0) + earned;

                const msg = isGuest
                    ? npc.name + ' had a client in the streets. She got you <strong>' + earned + '</strong> caps'
                    : npc.name + ' had a client in the streets, ' + setup.pronounceWhat(npc) + ' got you <strong>' + earned + '</strong> caps';
                setup.sleepMessages.addJob(msg, 'streets');

                // Street clients are throttled on top of the normal fertility roll — without
                // it a young street worker conceives within about a week, and every street
                // pregnancy queues its own "Pregnancy street client" morning event.
                const streetsConceptionChance = 25;
                if (setup.percentageChance(streetsConceptionChance) && setup.pregnancyChance(npc, setup.NOT_MC_FATHER) && !setup.npcInventoryHas(npc, 'condom') && !npc.chastityBelt) {
                    npc.pregnancy = 0;
                    npc.pregnancy_father = 'unknown';
                    npc.pregnancy_event = 'streets';
                }
            }
        }

        // Church: boosts all other guests' happy
        if (job === 'church' && isGuest && !isSick && setup.churchEncounters.skipsWork(npc, day)) {
            setup.sleepMessages.addJob(npc.name + ' stayed hidden in the church all evening and did no work.', 'church');
        } else if (job === 'church' && isGuest && !isSick) {
            // Nights served raise her reconcile chance (setup.churchEncounters.reconcileChance); lost to a xanax blackout
            if (!setup.xanaxBlackout.lost(npc, 'church work', 'church', setup.churchEncounters.experienceMaxed(npc))) {
                npc.stats.church = (npc.stats.church ?? 0) + 1;
            }
            const guests = sv.guests;
            // 1, shaded by her temperament (setup.churchEncounters.NUN_TRAITS: compassionate and friendly lift more, critical, sadistic and extravagant less)
            const fullLift = Math.max(0, 1 + setup.churchEncounters.nunBonus(npc, 'happy'));
            // Rationing wears down what comfort she can offer (setup.kitchenManage.nunLiftCut)
            const lift = Math.max(0, fullLift - setup.kitchenManage.nunLiftCut());
            for (let ci = 0; ci < guests.length; ci++) {
                if (guests[ci].id !== npc.id) {
                    guests[ci].happy = Math.min(100, (guests[ci].happy ?? 0) + lift);
                }
            }
            const cut = lift < fullLift;
            setup.sleepMessages.addJob(lift
                ? npc.name + ' spent the day at the church, lifting the spirits of those around <strong>+' + lift + ' happy to all guests</strong>'
                    + (cut ? ', doing ' + setup.pronounceWhos(npc) + ' best despite the thin portions making that harder' : '') + '.'
                : cut
                    ? npc.name + ' spent the day at the church, but with portions this thin, nobody\'s spirits would lift.'
                    : npc.name + ' spent the day at the church, but did little to lift anyone\'s spirits.', 'church');
        }

        // Librarian: keeps the library in order - everyone learns skills a bit faster (setup.library)
        if (job === 'librarian' && isGuest && !isDayOff) {
            npc.stats.library = (npc.stats.library ?? 0) + 1;
            const pct = setup.library.bonusPercent();
            setup.sleepMessages.addJob(npc.name + ' kept the library in order (' + setup.library.size() + ' books). <strong>Skill learning +' + pct + '%</strong>' + (pct ? '' : ' - the shelves need more books.'), 'library');
        }

        // Mistress: ticks sub/corruption/strength of all slaves per policy
        if (job === 'mistress' && isGuest && !isSick) {
            const bm = sv.player?.baseManagement ?? {};
            const doPunish     = bm.mistressPunish    ?? true;
            const doDiscipline = bm.mistressDiscipline ?? false;
            const doCondition  = bm.mistressCondition  ?? true;
            const slaves = sv.slaves;
            for (let mi = 0; mi < slaves.length; mi++) {
                if (setup.getAge(slaves[mi]) < 18) continue;
                if (doPunish && setup.percentageChance(setup.personality.has(npc, 'critical') ? 45 : 30) && slaves[mi].sub < 100) {
                    setup.sleepMessages.addJob(npc.name + ' increased ' + setup.displayName(slaves[mi]) + '\'s submission');
                    slaves[mi].sub = Math.min(100, (slaves[mi].sub ?? 0) + 1);
                }
                if (doCondition && setup.percentageChance(20) && slaves[mi].corruption < 50) {
                    setup.sleepMessages.addJob(npc.name + ' increased ' + setup.displayName(slaves[mi]) + '\'s corruption');
                    slaves[mi].corruption = Math.min(100, (slaves[mi].corruption ?? 0) + 1);
                }
                if (doDiscipline && setup.percentageChance(15) && (slaves[mi].strength ?? 0) < 80) {
                    setup.sleepMessages.addJob(npc.name + ' increased ' + setup.displayName(slaves[mi]) + '\'s strength');
                    slaves[mi].strength = Math.min(80, (slaves[mi].strength ?? 0) + 1);
                }
                if (doDiscipline && setup.percentageChance(15) && setup.fight.gainEndurance(slaves[mi], 80)) {
                    setup.sleepMessages.addJob(npc.name + ' increased ' + setup.displayName(slaves[mi]) + '\'s endurance');
                }
            }
        }

        // Attendant: beauty grooming + optional stimulation of all slaves
        // Slave attendant skips itself; guest attendant applies to all slaves; no bathhouse (never built or burned out) = no work
        if (job === 'attendant' && !isSick && (sv.game.location?.bathhouse ?? false)) {
            const slaves = sv.slaves;
            for (let ai = 0; ai < slaves.length; ai++) {
                if (isSlave && ai === npcIndex) continue;
                if (setup.getAge(slaves[ai]) < 18) continue;

                // Beauty: higher chance the more stale (washDays counts down from last wash)
                const wd = slaves[ai].washDays ?? 0;
                const washChance = wd >= 7 ? 0 : wd === 0 ? 35 : (7 - wd) * 2;
                const beautyMax  = (slaves[ai].baseBeauty ?? slaves[ai].beauty) + (slaves[ai].washBeauty ?? 1) * 7;
                if (slaves[ai].beauty < beautyMax && setup.percentageChance(washChance)) {
                    const wasFullyExpired = !slaves[ai].washDays;
                    const oldBeauty = slaves[ai].beauty;
                    setup.wash(slaves[ai], { beautyMultiplier: 7, washDays: 7 });
                    const gain = slaves[ai].beauty - oldBeauty;
                    if (gain > 0) {
                        if (!wasFullyExpired)
                            setup.sleepMessages.addJob(npc.name + ' bathed ' + setup.displayName(slaves[ai]) + ', ' + setup.pronounceWhat(slaves[ai]) + ' did not need much today');
                        else if (slaves[ai].washBeauty >= 2)
                            setup.sleepMessages.addJob(npc.name + ' bathed ' + setup.displayName(slaves[ai]) + ', ' + setup.pronounceWhat(slaves[ai]) + ' is back to ' + setup.pronounceWhos(slaves[ai]) + ' peak');
                        else
                            setup.sleepMessages.addJob(npc.name + ' bathed ' + setup.displayName(slaves[ai]) + ', ' + setup.pronounceWhat(slaves[ai]) + ' looks fresh and clean');
                    }
                }

                // Horny: 15% chance to raise by 7-15 if below 80 and stimulation is enabled
                if ((sv.player.baseManagement?.attendantStimulate ?? true) && slaves[ai].horny < 80 && setup.percentageChance(15)) {
                    let hornyGain = window.randomInteger(7, 15);
                    const slaveAttrToAtt = npc.gender === setup.GENDER.WOMAN ? slaves[ai].likesGirls
                                         : npc.gender === setup.GENDER.MAN ? slaves[ai].likesGuys
                                         : npc.gender === setup.GENDER.TRANS_WOMAN ? slaves[ai].likesTGirls
                                         :                    slaves[ai].likesTGuys;
                    if (!slaveAttrToAtt) {
                        hornyGain = Math.ceil(hornyGain / 2);
                        slaves[ai].happy = Math.max(0, (slaves[ai].happy ?? 0) - window.randomInteger(0, 3));
                    }
                    slaves[ai].horny = Math.min(99, slaves[ai].horny + hornyGain);
                    const hornySuffix = slaves[ai].horny >= 80
                        ? ' ' + setup.pronounceWhat(slaves[ai])[0].toUpperCase() + setup.pronounceWhat(slaves[ai]).slice(1) + ' looks like ' + setup.pronounceWhat(slaves[ai]) + ' could use your attention...'
                        : '';
                    setup.sleepMessages.addJob(npc.name + ' got a little frisky with ' + setup.displayName(slaves[ai]) + ' in the shower, increasing ' + setup.pronounceWhos(slaves[ai]) + ' arousal.' + hornySuffix);

                    // Attendant gets a little aroused too if attracted to this slave
                    const attAttrToSlave = slaves[ai].gender === setup.GENDER.WOMAN ? npc.likesGirls
                                         : slaves[ai].gender === setup.GENDER.MAN ? npc.likesGuys
                                         : slaves[ai].gender === setup.GENDER.TRANS_WOMAN ? npc.likesTGirls
                                         :                            npc.likesTGuys;
                    if (attAttrToSlave) npc.horny = Math.min(81, (npc.horny ?? 0) + window.randomInteger(2, 5));
                }

                // Happiness: 20% chance if attendant has Pacifist trait and slave is unhappy
                if (((npc.traits ?? []).includes('pacifist') || setup.personality.has(npc, 'compassionate')) && slaves[ai].happy < 50 && setup.percentageChance(20)) {
                    slaves[ai].happy = Math.min(100, (slaves[ai].happy ?? 0) + window.randomInteger(2, 5));
                    setup.sleepMessages.addJob(npc.name + ' pampered ' + setup.displayName(slaves[ai]) + ' while grooming, improving ' + setup.pronounceWhos(slaves[ai]) + ' happiness');
                }
            }
        }

        // Hunter (guests only, bow required)
        if (job === 'hunter' && isGuest && !isSick && !privilegeExempt && setup.npcInventoryHas(npc, 'bow') &&
            !isSandStorm && (!isColdSnap || setup.npcInventoryHas(npc, 'coat_wolf'))) {
            // Out with the other hunters: a drunk one may shoot her (setup.hunterMishap)
            setup.hunterMishap.went(npc);
            let pct = 10;
            if (npc.strength > 50) pct += 25;
            else if (npc.strength > 20) pct += 10;
            pct = setup.kitchenManage.huntChance(npc, pct);   // extra portions double it, weeks of rationing cut it
            let item = 'food';
            let count = window.randomInteger(2, 5);
            if (setup.percentageChance(20) || (setup.isFullMoon() && setup.percentageChance(40))) {
                item = 'pelt_wolf';
                count = window.randomInteger(1, 2);
            }
            if (setup.percentageChance(pct)) {
                count = setup.eveningSchool.output(npc, setup.personality.output(npc, count));
                if (tmp.totals) tmp.totals[item] = (tmp.totals[item] ?? 0) + count;
                setup.cabinInventory.pickup(item, count);
                if (item === 'food') setup.kitchenManage.foodGathered(count);
                const huntMsg = npc.name + ' managed to get ' + count + ' ' + Item.get(item).name + ' while hunting.';
                setup.sleepMessages.addJob(huntMsg, 'hunter');
                // Taken back if she's in a hunting accident tonight (setup.hunterMishap.resolve)
                setup.hunterMishap.brought(npc, item, count, huntMsg);
            }
        }

        // Scavenging: stat tick + full return logic (guests only)
        // People hunter: roams the same land as the scavengers, so hostile settlements may take her (js/peopleHunter.js)
        if (job === 'people_hunter' && isGuest && !isDayOff && !isSandStorm && npc.gender === setup.GENDER.WOMAN && !(sv.game.capturedGuest ?? false)) {
            /* a rescue goes through the World page in the Garage: no captures before the MC can get there */
            const phHostiles = !(sv.game.location?.garage && sv.game.location?.world) ? [] : setup.settlements.getAll().filter(function (s) {
                return s.discovered && !s.destroyed && setup.settlements.isHostile(s);
            });
            if (phHostiles.length && setup.percentageChance(2)) {
                const captor = phHostiles[window.randomInteger(0, phHostiles.length - 1)];
                captor.captiveId   = npc.id;
                captor.captiveName = npc.name;
                sv.game.capturedGuest = { npc: clone(npc), settlementId: captor.id, settlementName: captor.name };
                const phBandit = setup.peopleHunter.isBandit();
                setup.settlements.modifyRelationship(captor, -5, phBandit ? 'Captured player\'s bandit hunter' : 'Captured player\'s people hunter');
                setup.settlements.logEvent(captor, phBandit ? 'Caught one of the player\'s people hunting their raiders.' : 'Caught one of the player\'s people hunting women near their land.');
                setup.settlements.save(setup.settlements.getAll());
                setup.sleepMessages.addMain(npc.name + ' didn\'t come home from ' + (phBandit ? 'patrol' : 'the hunt') + '. She was taken by ' + captor.name + '.');
                opts.pendingRemovals.push({ index: npcIndex, departure: 'captured' });
                opts.shouldSkip = true;
                return;
            }
        }

        if (job === 'scavenging' && isGuest && !isSick && !privilegeExempt && !isSandStorm && !scavengerStayedHome) {
            if (!setup.xanaxBlackout.lost(npc, 'scavenging', 'scavenging', (npc.stats.scavenging ?? 0) > 100)) {
                npc.stats.scavenging = (npc.stats.scavenging ?? 0) + 1;
                if ((npc.skills ?? []).includes('teacher') && setup.percentageChance(30)) npc.stats.scavenging++;
                npc.stats.scavenging += setup.personality.learnBonus(npc) + setup.library.learnBonus();
                if (npc.stats.scavenging > 100 && !(npc.skills ?? []).includes('scavenger')) {
                    npc.skills = npc.skills || [];
                    npc.skills.push('scavenger');
                    setup.sleepMessages.addJob('<span class="skill">' + npc.name + ' learned the scavenger skill</span>', 'scavenging');
                }
            }

            let chanceNotHome = 10;
            const scavengeExtra = setup.kitchenManage.bonus(npc, 'scavengingStrength', 'scavenging');
            const scavengeStrength = (npc.strength ?? 0) + scavengeExtra;
            if (scavengeStrength >= 60) chanceNotHome -= 5;
            else if (scavengeStrength >= 40) chanceNotHome -= 3;
            else if (scavengeStrength >= 20) chanceNotHome -= 1;
            if ((npc.skills ?? []).includes('scavenger')) chanceNotHome -= 3;
            if (setup.npcInventoryHas(npc, 'knife')) chanceNotHome -= 1;
            if (setup.npcInventoryHas(npc, 'crossbow') || setup.npcInventoryHas(npc, 'bow')) chanceNotHome -= 1;
            if (setup.npcInventoryHas(npc, 'sword')) chanceNotHome -= 1;
            if (setup.npcInventoryHas(npc, 'body_armor')) chanceNotHome -= 2;
            chanceNotHome += setup.personality.scavengingRisk(npc);
            chanceNotHome = Math.max(1, chanceNotHome);

            /* a rescue goes through the World page in the Garage: no captures before the MC can get there */
            const hostiles = !(sv.game.location?.garage && sv.game.location?.world) ? [] : setup.settlements.getAll().filter(function(s) {
                return s.discovered && !s.destroyed && setup.settlements.isHostile(s);
            });
            // a bandit hunter on patrol may stop it (setup.peopleHunter.intercepts)
            const captor = hostiles.length && !(sv.game.capturedGuest ?? false) && setup.percentageChance(2) && npc.gender === setup.GENDER.WOMAN
                ? hostiles[window.randomInteger(0, hostiles.length - 1)] : null;
            if (captor && !setup.peopleHunter.intercepts('scavenger', captor, npc)) {
                captor.captiveId   = npc.id;
                captor.captiveName = npc.name;
                sv.game.capturedGuest = { npc: clone(npc), settlementId: captor.id, settlementName: captor.name };
                setup.settlements.modifyRelationship(captor, -5, 'Captured player\'s guest');
                setup.settlements.logEvent(captor, 'Captured one of the player\'s people during scavenging.');
                setup.settlements.save(setup.settlements.getAll());
                setup.sleepMessages.addMain(npc.name + ' didn\'t come home from scavenging. She was taken by ' + captor.name + '.');
                opts.pendingRemovals.push({ index: npcIndex, departure: 'captured' });
                opts.shouldSkip = true;
                return;
            }

            const missing = setup.percentageChance(chanceNotHome) && sv.scavengingDidntReturn === null && !sv.pregnancyHappening && setup.percentageChance(30);
            const capable = setup.fight.scavengerCapability(npc, scavengeExtra) >= setup.scavengerBack.CAPABLE;
            const heldUp = missing && capable && setup.percentageChance(40);
            const homeWithStory = heldUp ? setup.percentageChance(80) && setup.scavengerBack.start(npc)
                : capable && !missing && !sv.pregnancyHappening && setup.scavengerBack.roll(npc);
            if (homeWithStory) {
                // out all night, home at dawn with a story: the morning event tells it (js/scavengerBack.js)
                setup.sleepMessages.addMain(npc.name + ' stayed out scavenging all night and only came home at dawn.');
            } else if (heldUp) {
                // a capable scavenger who got held up out there finds their own way back, with a bigger haul
                const lateItem  = randomScavengingItems[window.randomInteger(0, randomScavengingItems.length - 1)];
                const lateCount = window.randomInteger(2, 4);
                if (tmp.totals) tmp.totals[lateItem] = (tmp.totals[lateItem] ?? 0) + lateCount;
                setup.cabinInventory.pickup(lateItem, lateCount);
                setup.sleepMessages.addMain(npc.name + ' didn\'t come home from scavenging last night, but walked through the gate at dawn, tired and dusty, with <strong>' + lateCount + ' ' + Item.get(lateItem).name + '</strong>. ' + setup.pronounceWhat(npc, true) + ' had to hole up somewhere and wait out the trouble.');
            } else if (missing) {
                scavengerMissing = true;
                // Store ID so SC can recompute the correct index after deferred removals
                opts.scavengingDidntReturnId = npc.id;
            } else {
                const randItem  = randomScavengingItems[window.randomInteger(0, randomScavengingItems.length - 1)];
                let giveCount = 1;
                if ((npc.skills ?? []).includes('scavenger') && setup.percentageChance(50)) giveCount++;
                if (scavengeExtra > 0 && setup.percentageChance(setup.kitchenManage.EXTRA.scavengingItemChance)) giveCount++;
                if ((npc.traits ?? []).includes('hoarder')) giveCount = Math.max(0, Math.floor(giveCount / 2));
                const inventiveBonus = giveCount > 0 && setup.personality.has(npc, 'inventive');
                if (inventiveBonus) giveCount++;
                giveCount = setup.perks.foreman(giveCount, npc); /* Foreman perk */
                if (giveCount > 0) {
                    if (tmp.totals) tmp.totals[randItem] = (tmp.totals[randItem] ?? 0) + giveCount;
                    setup.cabinInventory.pickup(randItem, giveCount);
                    setup.sleepMessages.addJob(npc.name + ' managed to collect <strong>' + giveCount + ' ' + Item.get(randItem).name + '</strong> while scavenging.' + (inventiveBonus ? ' <em>(inventive: +1)</em>' : ''), 'scavenging');
                    /* very rarely an old magazine for the MC's stash (0.5%, user 0.94: magazines stay rare) */
                    if (setup.percentageChance(0.5)) {
                        const mag = setup.magazines.find(false);
                        setup.sleepMessages.addJob(npc.name + ' also brought you an old magazine: ' + mag.text + '.', 'scavenging');
                    }
                } else {
                    setup.sleepMessages.addJob(npc.name + ' went scavenging but kept everything they found.', 'scavenging');
                }
                const rareFind = setup.personality.curiousFind(npc);
                if (rareFind) {
                    if (tmp.totals) tmp.totals[rareFind] = (tmp.totals[rareFind] ?? 0) + 1;
                    setup.cabinInventory.pickup(rareFind, 1);
                    setup.sleepMessages.addJob(npc.name + ' (curious) poked around where others would not and came back with <strong class="iitem">' + Item.get(rareFind).name + '</strong>.', 'scavenging');
                }
            }

            if (setup.percentageChance(10) || (setup.isNewMoon() && setup.percentageChance(20))) {
                if (tmp.totals) tmp.totals.glowing_mushroom = (tmp.totals.glowing_mushroom ?? 0) + 1;
                setup.cabinInventory.pickup('glowing_mushroom', 1);
                setup.sleepMessages.addJob(npc.name + ' managed to find a mushroom among the debris while scavenging. <strong class="iitem">+1 glowing mushroom</strong>', 'scavenging');
            }
        }

        // A kind nun's welcome at the gate (Church encounter - holy welcome), slaves too under the nuns policy
        const workedTonight = !isSick && !isDayOff && !privilegeExempt
            && !(job === 'garden' && isHeatWave)
            && !(job === 'scavenging' && (!isGuest || isSandStorm || scavengerStayedHome || scavengerMissing));
        setup.churchEncounters.payWorkBoost(npc, day, randomScavengingItems, workedTonight);
    }

    // ── Sick tick ─────────────────────────────────────────────────────────────
    if (isSick) {
        npc.sick.days--;
        if (hasWorkingHospital) npc.sick.days--;
        if (setup.personality.has(npc, 'resilient')) npc.sick.days--;
        if (npc.sick.days <= 0) delete npc.sick;
    }

    // ── Coldsnap sickness ─────────────────────────────────────────────────────
    if (!isCharacter) {
        const job2 = npc.assignedTo;
        if (isColdSnap && !isSick && !isDayOff && !scavengerStayedHome && job2 &&
            ['garden', 'quarry', 'scavenging'].includes(job2) &&
            !setup.npcInventoryHas(npc, 'coat_wolf') &&
            setup.percentageChance(10)) {
            const days = window.randomInteger(3, 5);
            npc.sick = { days, desc: 'caught a cold working outside in freezing temperatures', id: 'coldsnap' };
            setup.sleepMessages.addMain(
                '<span class="warning">' + npc.name +
                ' caught a cold from working outside in the freezing cold. She will need ' +
                days + ' days to recover.</span>'
            );
        }

        // ── Hard physical work slowly builds endurance ────────────────────────
        if (!isDayOff && !scavengerStayedHome && setup.fight.ENDURANCE_JOBS.includes(npc.assignedTo)) {
            npc.stats.enduranceDays = (npc.stats.enduranceDays ?? 0) + 1;
            if (npc.stats.enduranceDays % 10 === 0 && setup.fight.gainEndurance(npc, setup.fight.JOB_ENDURANCE_CAP)) {
                setup.sleepMessages.addJob(npc.name + '\'s endurance improved from hard work <strong>(Endurance ' + npc.endurance + ')</strong>', npc.assignedTo);
            }
        }

        // ── Careless workers sometimes hurt themselves ────────────────────────
        if (!isSick && !isDayOff && typeof npc.sick === 'undefined') {
            setup.personality.workAccident(npc);
        }

        // ── Rest tick ─────────────────────────────────────────────────────────
        if (typeof npc.rest !== 'undefined') {
            const unhappyJobs = ['milk_barn', 'nightclub', 'quarry', 'streets'];
            const gain = setup.personality.happyGain(npc, unhappyJobs.includes(npc.assignedTo) ? 5 : 2);
            npc.happy = Math.min(100, (npc.happy ?? 0) + gain);
            npc.rest.days--;
            if (setup.personality.has(npc, 'energetic')) npc.rest.days--;
            if (npc.rest.days <= 0) delete npc.rest;
        }

        // ── Pregnant privilege: extra daily ration ─────────────────────────────
        if (setup.baseManagement.pregnantPrivilege.wantsRation(npc) && setup.cabinInventory.has('food')) {
            setup.cabinInventory.drop('food', 1);
            if (State.temporary.totals) State.temporary.totals.food = (State.temporary.totals.food ?? 0) - 1;
            npc.happy = Math.min(100, (npc.happy ?? 0) + setup.personality.happyGain(npc, 2));
        }
    }

    // ── Pregnancy tick ────────────────────────────────────────────────────────
    if (typeof npc.pregnancy !== 'undefined') {
        npc.pregnancy++;
        if ((npc.traits ?? []).includes('breeder')) npc.pregnancy++;

        if (npc.pregnancy === 8) {
            // Ferals can't tell you, so they show it
            let msg = (npc.traits ?? []).includes('feral')
                ? npc.name + ' has started showing nesting behaviors, letting you know <strong>she is pregnant</strong>.'
                : npc.name + ' told you that <strong>she is pregnant</strong>.';
            const sv2 = State.variables;
            if (!isCharacter && npc.pregnancy_father !== 'mc') {
                msg += ' <strong>You ARE NOT the father!</strong>';
                if (!sv2.pregnancyStreetsHappening && npc.pregnancy_event === 'streets') {
                    sv2.pregnancyStreetsHappening = { type, id: npcIndex, npcId: npc.id };
                }
            }
            setup.sleepMessages.addMain(msg);
            sv2.characters.vincent.quests.pregnancy = true;
            if (isCharacter && npcIndex === 'blair') {
                sv2.characters.blair.quests.pregnancy = true;
            }
        }

        // Miscarriage: slaves only (guests had _streetwork typo bug → always falsy)
        if (isSlave) {
            const isStreetWork = npc.assignedTo === 'streets' && !isDayOff;
            if (npc.pregnancy > 30 && isStreetWork && setup.percentageChance(miscarriageChance)) {
                const tmp3 = State.temporary;
                if (tmp3.totals) tmp3.totals.pregnancy = (tmp3.totals.pregnancy ?? 0) - 1;
                setup.sleepMessages.addMain(
                    npc.name + ' woke up with her blood all over her. <strong class="iitem">She had a miscarriage.</strong>'
                );
                npc.happy        = Math.max(-100, (npc.happy ?? 0) - 20);
                npc.relationship = Math.max(-100, (npc.relationship ?? 0) - 10);
                delete npc.pregnancy;
            }
        }

        if (typeof npc.pregnancy !== 'undefined' &&
            !State.variables.pregnancyHappening &&
            npc.pregnancy > 260 &&
            (npc.pregnancy > 280 || window.randomInteger(1, 3) === 3)) {
            if (hasWorkingHospital) {
                State.variables.pregnancysHappeningHospital.push({ type, id: npcIndex, npcId: npc.id });
            } else {
                State.variables.pregnancyHappening = { type, id: npcIndex, npcId: npc.id };
            }
        }
    }
};

// Pregnancy records point at a $slaves/$guests index, which shifts when NPCs leave during the night.
// Call after the night's removals: re-resolves each record by npcId and drops records whose NPC is gone.
setup.sleep.reindexBirths = function() {
    const sv = State.variables;
    const resolve = function(record) {
        if (!record || typeof record.npcId === 'undefined' || !['slave', 'guest'].includes(record.type)) return record;
        const list = record.type === 'slave' ? (sv.slaves ?? []) : (sv.guests ?? []);
        const index = list.findIndex(n => n.id === record.npcId);
        if (index < 0) return null;
        record.id = index;
        return record;
    };

    if (sv.pregnancyHappening && !resolve(sv.pregnancyHappening)) delete sv.pregnancyHappening;
    if (sv.pregnancyStreetsHappening && !resolve(sv.pregnancyStreetsHappening)) delete sv.pregnancyStreetsHappening;
    sv.pregnancysHappeningHospital = (sv.pregnancysHappeningHospital ?? []).map(resolve).filter(Boolean);
};
