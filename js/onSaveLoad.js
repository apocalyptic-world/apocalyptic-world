
function checkAndFixTraits(npc)
{
    /* a damaged save can hold an undefined trait, which breaks every trait list (Guest house) */
    if (Array.isArray(npc.traits) && npc.traits.some(t => typeof t !== 'string')) {
        npc.traits = npc.traits.filter(t => typeof t === 'string');
    }
    if ((npc.traits ?? []).includes('breeder') && (npc.traits ?? []).includes('infertile')) {
        let indexOf = npc.traits.indexOf('infertile');
        npc.traits.splice(indexOf, 1);
    }
    /* name & -change 0.45 dumberbell -> 0.46 kettlebell */
    if ( typeof npc.inventory !== 'undefined' && typeof npc.inventory['dumberbell'] !== 'undefined') {
        npc.inventory['kettlebell'] = npc.inventory['dumberbell'];
        delete npc.inventory['dumberbell'];
    }
}

Save.onSave.add(function (save, details) {
    save.metadata = save.metadata || {};
    save.metadata.version = (document.getElementById('version') || {}).textContent || 'unknown';
    save.metadata.eveningSchool = true; /* guests' teach field means evening class enrollment from here on, see guest cleanup in onLoad */
    if (details.type === 'disk') {
        save.metadata.settings = clone(settings);
    }
});


Save.onLoad.add(function (save) {
    const _saveVersion = (save.metadata && save.metadata.version) ? save.metadata.version : 'unknown (pre-version tracking)';
    console.log('[AW] Save was created on version: ' + _saveVersion);

    if (save.metadata && save.metadata.settings) {
        for (const name in save.metadata.settings) {
            if (settings[name] !== save.metadata.settings[name]) {
                settings[name] = save.metadata.settings[name]
                const s = Setting.get(name);
                if (s.hasOwnProperty('onChange')) {
                    s.onChange.call();
                }
            }
        }
        Setting.save();
    }


    let variables = save.state.history[save.state.index].variables; // shortcut to be used when we cleanup

    // First, so everything below can rely on it: people without a gender get one guessed from their name and body
    setup.gender.repairSave(save.state.history);

    // Migrate worldSettlements from old metadata/root-variable storage into $game.worldSettlements
    if (save.metadata && save.metadata.worldSettlements && save.metadata.worldSettlements.length > 0) {
        variables.game.worldSettlements = save.metadata.worldSettlements;
        delete save.metadata.worldSettlements;
    }
    if (variables.worldSettlements) {
        variables.game.worldSettlements = variables.game.worldSettlements || variables.worldSettlements;
        delete variables.worldSettlements;
    }

    // The family tree tab was renamed from 'Test' (passage 'Settlement management - Test'); fix every moment so going back works too
    for (const moment of save.state.history) {
        if (moment.variables.game && moment.variables.game.managementTab === 'Test') {
            moment.variables.game.managementTab = 'Family tree';
        }
    }

    // Cleanup old variables
    var _oldVariables = [
        'cellSlaveIds',
        'assignedToStreets',
        'assignedToGreenhouse',
        'addHorny',
        'addDay',
        'charsInGrid',
        'energyPenalty',
        'foundItem',
        'giveFood',
        'icon',
        'isDisabled',
        'randomEnemy',
        'workingInGarden',
        'showSlavesCount',
        'sleepAction',
        'sleepDead',
        'talkedAbout',
        'tmpGirlkey',
        'undergroundEvent',
        'url',
        'wantedGender',
        'wantedLink',
        'wantedPerson',
        'wantedPron',
        'wantedPron2',
        'wantedPsg',
        'shooterFight',
        'timeCycle',
        'randomNumber',
        'charactersInLocation',
    ];
    for (var _i = 0; _i < _oldVariables.length; _i++) {
        if (typeof save.state.history[save.state.index].variables[_oldVariables[_i]] !== 'undefined') {
            delete save.state.history[save.state.index].variables[_oldVariables[_i]];
        }
    }


    // Default

    if (typeof save.state.history[save.state.index].variables.game.location.nursery !== 'undefined') {
        save.state.history[save.state.index].variables.game.location.youth_district = true;
    }
    if ((variables.game.location.nursery ?? false) || (variables.game.location.library ?? false)) {
        variables.game.location.youth_district = true;
    }
    if (variables.player?.quests?.settlement_burned && !variables.game.location?.settlement) {
        variables.game.location.settlement = true;
    }

    if (variables.workersLimitGarden < 10) {
        variables.workersLimitGarden = 10;
        variables.workersLimitHunter = 10;
    }
    /* greenhouse upgrade tiers (setup.greenhouse): the limit is at least what the built tier gives */
    const greenhouseTier = Math.min(Number(variables.game?.greenhouseTier) || 0, setup.greenhouse.TIERS.length);
    if (greenhouseTier > 0) {
        variables.workersLimitGarden = Math.max(variables.workersLimitGarden ?? 10, setup.greenhouse.TIERS[greenhouseTier - 1].workers);
    }

    // An NPC saved back under an unset $charId lands in $characters["undefined"]. If it's a stale copy of a guest or slave
    // who still lives here, drop it: the nightly character loop would otherwise keep running birthdays and pregnancy on the copy
    const _strayCharacter = variables.characters?.undefined;
    if (_strayCharacter && [...(variables.guests ?? []), ...(variables.slaves ?? [])].some(npc => npc?.id === _strayCharacter.id)) {
        delete variables.characters.undefined;
    }

    // Captured fight archetypes (Brute, Archer, Medic, Leader) bring their skill with them; older captives get it here (setup.fight.archetypes.captured)
    for (const npc of [...(variables.guests ?? []), ...(variables.slaves ?? [])]) {
        if (npc?.archetype) setup.fight.archetypes.captured(npc);
    }

    if (typeof save.state.history[save.state.index].variables.characters.dom === 'undefined') {
        save.state.history[save.state.index].variables.characters.dom = {
            quests: {},
            relationship: 0
        };
    }
    if (typeof save.state.history[save.state.index].variables.characters.dom !== 'undefined') {
        save.state.history[save.state.index].variables.characters.dom.name ??= 'Dom';
        save.state.history[save.state.index].variables.characters.dom.id ??= 'dom';
        save.state.history[save.state.index].variables.characters.dom.gender ??= 1;
        save.state.history[save.state.index].variables.characters.dom.family ??= { wives: ['isabel'] };
    }

    if (typeof save.state.history[save.state.index].variables.characters.isabel !== 'undefined') {
        save.state.history[save.state.index].variables.characters.isabel.canFuck = true;
        save.state.history[save.state.index].variables.characters.isabel.likesGuys = true;
        save.state.history[save.state.index].variables.characters.isabel.likesGirls = true;
        save.state.history[save.state.index].variables.characters.isabel.likesTGuys = false;
        save.state.history[save.state.index].variables.characters.isabel.likesTGirls = false;

        save.state.history[save.state.index].variables.characters.isabel.id ??= 'isabel';
        save.state.history[save.state.index].variables.characters.isabel.gender ??= 0;
        save.state.history[save.state.index].variables.characters.isabel.family ??= { husband: 'dom'};
        save.state.history[save.state.index].variables.characters.isabel.married ??= true;
        if (typeof save.state.history[save.state.index].variables.characters.isabel.submission !== 'undefined') {
            save.state.history[save.state.index].variables.characters.isabel.sub = 60;
            delete save.state.history[save.state.index].variables.characters.isabel.submission;
        }

        if(!variables?.characters?.isabel?.canTalk) {
            variables.characters.isabel.canTalk = true;
        }

        /* Saves from before the non-sex story paths: Desperate Isabel, her move-in, the Dom dinner and secret meeting 3
           were forced sex scenes, so reaching any of them means the MC already slept with her. Only when neither
           new flag exists yet, so later saves (where the player chose) are never touched. */
        const _isabelQuests = variables.characters.isabel.quests;
        if (_isabelQuests && typeof _isabelQuests.hadSex === 'undefined' && typeof _isabelQuests.declinedSex === 'undefined' && (
            variables.characters.dom?.quests?.isabel_beg ||
            variables.characters.dom?.quests?.dinner ||
            _isabelQuests.temp_home ||
            typeof _isabelQuests.secret_meeting3_day !== 'undefined'
        )) {
            _isabelQuests.hadSex = true;
        }

        if (
            typeof save.state.history[save.state.index].variables.charId !== 'undefined' && 
            save.state.history[save.state.index].variables.charId === 'isabel' && 
            typeof save.state.history[save.state.index].variables.tmpGirlViewBack === 'undefined'
        ) {
            save.state.history[save.state.index].variables.tmpGirlViewBack = 'Isabel room';
        }
        if (typeof variables.characters.isabel.pregnancy !== 'undefined') {
            variables.characters.isabel.pregnancy_father ??= 'mc';
        }

        if (variables.characters?.dom?.dead && variables.characters.isabel.married === true
            && (variables.characters.isabel.family?.husband ?? 'dom') === 'dom') {
            variables.characters.isabel.married = false;
        }
        if (variables.characters?.dom?.quests?.alt_route && variables.characters?.dom?.dead) {
            variables.game.location.underground_office = true;
        }

    }

    if (typeof save.state.history[save.state.index].variables.characters.blair !== 'undefined') {
        save.state.history[save.state.index].variables.characters.blair.id ??= 'blair';
        save.state.history[save.state.index].variables.characters.blair.gender ??= 0;
        save.state.history[save.state.index].variables.characters.blair.family ??= {};
        save.state.history[save.state.index].variables.characters.blair.family.father ??= 'vincent';
        delete variables.characters.blair.family.mother;
        save.state.history[save.state.index].variables.characters.blair.likesGuys = true;
        // Saves loaded on 0.90 before meeting Blair got a stub quests object (bi_since_day below, then missing_friend_talked_day
        // further down), which made isMetChar('blair') true: her barn introduction was skipped and, with no metOnDay, the streets
        // (wanted poster) never unlocked. Her intro always sets a name and metOnDay, so a quests object without both is a stub.
        if (!save.state.history[save.state.index].variables.characters.blair.name && save.state.history[save.state.index].variables.characters.blair.quests
            && typeof save.state.history[save.state.index].variables.characters.blair.quests.metOnDay === 'undefined') {
            delete save.state.history[save.state.index].variables.characters.blair.quests;
        }
        // Blair is bisexual (likes men and women). Older saves had her forced to likesGirls = false on every load; set it once.
        // Only for a Blair the player has met: creating quests here on the empty StoryInit stub marks her as met.
        if (save.state.history[save.state.index].variables.characters.blair.quests && typeof save.state.history[save.state.index].variables.characters.blair.quests.bi_since_day === 'undefined') {
            save.state.history[save.state.index].variables.characters.blair.likesGirls = true;
            save.state.history[save.state.index].variables.characters.blair.quests.bi_since_day = save.state.history[save.state.index].variables.game?.day ?? 0;
        }
        // Older saves: Blair married the player but never got a married flag or history entry (icon, anniversaries, divorce flows missed her)
        {
            const _blairV = save.state.history[save.state.index].variables;
            const _blairNpc = _blairV.characters.blair;
            if (_blairNpc.quests?.married && _blairNpc.family?.husband === 'mc' && !(_blairNpc.history ?? []).some(function (h) { return h.event === 'married'; })) {
                _blairNpc.married = true;
                _blairNpc.history = _blairNpc.history ?? [];
                _blairNpc.history.push({ event: 'married', day: _blairV.characters.vincent?.quests?.wedding_talk_day ?? _blairV.game?.day ?? 0, with: 'mc' });
            }
        }
        save.state.history[save.state.index].variables.characters.blair.likesTGuys = false;
        save.state.history[save.state.index].variables.characters.blair.likesTGirls = false;
        if (typeof variables.characters.blair.pregnancy !== 'undefined') {
            variables.characters.blair.pregnancy_father ??= 'mc';
        }
        checkAndFixTraits(save.state.history[save.state.index].variables.characters.blair);
    }

    if (typeof save.state.history[save.state.index].variables.characters.octavia !== 'undefined') {
        checkAndFixTraits(save.state.history[save.state.index].variables.characters.octavia);
        save.state.history[save.state.index].variables.characters.octavia.gender ??= 0;
        const _warriors = save.state.history[save.state.index].variables.characters.octavia?.quests?.warriors;
        if (_warriors !== undefined && Array.isArray(_warriors)) {
            save.state.history[save.state.index].variables.characters.octavia.quests.warriors = _warriors.filter(w => typeof w === 'object' && w !== null);
            // The warrior view used to block conception by setting pregnancy = 0 (no father); that read as a pregnancy elsewhere
            for (const w of save.state.history[save.state.index].variables.characters.octavia.quests.warriors) {
                if (w.pregnancy === 0 && typeof w.pregnancy_father === 'undefined' && typeof w.pregnancy_event === 'undefined') {
                    delete w.pregnancy;
                }
            }
        }
    }

    if (variables.player?.baseManagement) {
        const bm = variables.player.baseManagement;
        if (isNaN(bm.settlers))        bm.settlers        = 0;
        if (isNaN(bm.settlersFemales)) bm.settlersFemales = 0;
    }

    if (typeof save.state.history[save.state.index].variables.characters.vincent !== 'undefined') {
        save.state.history[save.state.index].variables.characters.vincent.name ??= 'Vincent';
        save.state.history[save.state.index].variables.characters.vincent.id   ??= 'vincent';
        save.state.history[save.state.index].variables.characters.vincent.gender ??= 1;
        save.state.history[save.state.index].variables.characters.vincent.family ??= {kids: ['blair'] };
        if (save.state.history[save.state.index].variables.game?.location?.shop) {
            save.state.history[save.state.index].variables.characters.vincent.quests ??= {};
            save.state.history[save.state.index].variables.characters.vincent.quests.shop_talk ??= true;
        }
        if (variables.player?.car?.explore) {
            variables.characters.vincent.quests ??= {};
            variables.characters.vincent.quests.car_fixed = true;
            variables.characters.vincent.quests.car_fixed_day ??= 0;
        }
    }

    if (variables.characters?.dom?.quests?.accepted_deal === false && typeof variables.characters.dom.quests.decline_day === 'undefined') {
        variables.characters.dom.quests.decline_day = Math.max(0, (variables.game?.day ?? 10) - 10);
    }

    if ((save.state.history[save.state.index].variables.game.location.settlement ?? false) && (save.state.history[save.state.index].variables.characters.octavia ?? false) && typeof save.state.history[save.state.index].variables.characters.octavia.quests === 'undefined') {
        save.state.history[save.state.index].variables.characters.octavia.quests = {};
    }
    if(variables?.characters?.octavia?.quests?.canTalk) {
         variables.characters.octavia.canTalk = true;
         delete variables.characters.octavia.quests.canTalk;
    }
    if(variables?.characters?.octavia?.quests?.canDate && !variables?.characters?.octavia?.canFuck) {
         variables.characters.octavia.canFuck = true;
    }
    if (typeof save.state.history[save.state.index].variables.characters.blair === 'undefined') {
        save.state.history[save.state.index].variables.characters.blair = {};
    }

    if (typeof save.state.history[save.state.index].variables.game.cabinName !== 'undefined') {
        save.state.history[save.state.index].variables.game.showFlag = true;
    }

    if (typeof save.state.history[save.state.index].variables.storage === 'undefined') {
        save.state.history[save.state.index].variables.game.showFlag = true;
    }

    if (typeof save.state.history[save.state.index].variables.startDate === 'undefined') {
        save.state.history[save.state.index].variables.startDate = new Date(save.state.history[save.state.index].variables.gameDate);
        var dateOffset = (24*60*60*1000) * save.state.history[save.state.index].variables.game.day;
        save.state.history[save.state.index].variables.startDate.setTime(save.state.history[save.state.index].variables.startDate.getTime() - dateOffset);
    }

    if ((save.state.history[save.state.index].variables.tmpGirl ?? null) && !Array.isArray(save.state.history[save.state.index].variables.tmpGirl.traits ?? [])) {
        save.state.history[save.state.index].variables.tmpGirl.traits = [];
    }
    if ((save.state.history[save.state.index].variables.tmpGirl ?? null) && !Array.isArray(save.state.history[save.state.index].variables.tmpGirl.skills ?? [])) {
        save.state.history[save.state.index].variables.tmpGirl.skills = [];
    }

    if ((save.state.history[save.state.index].variables.tmpGirl ?? null)) {
        for (var saveTmpGirlSkillI = 0; saveTmpGirlSkillI < (save.state.history[save.state.index].variables.tmpGirl.skills ?? []).length; saveTmpGirlSkillI++) {
            if (setup.traits.hasOwnProperty(save.state.history[save.state.index].variables.tmpGirl.skills[saveTmpGirlSkillI])) {
                if (typeof save.state.history[save.state.index].variables.tmpGirl.traits === 'undefined') {
                    save.state.history[save.state.index].variables.tmpGirl.traits = [];
                }
                save.state.history[save.state.index].variables.tmpGirl.traits.push(save.state.history[save.state.index].variables.tmpGirl.skills[saveTmpGirlSkillI]);
                save.state.history[save.state.index].variables.tmpGirl.skills.splice(saveTmpGirlSkillI, 1);
                saveTmpGirlSkillI--;
            }
        }
    
        for (var saveTmpGirlTraitI = 0; saveTmpGirlTraitI < (save.state.history[save.state.index].variables.tmpGirl.traits ?? []).length; saveTmpGirlTraitI++) {
            if (setup.skills.hasOwnProperty(save.state.history[save.state.index].variables.tmpGirl.traits[saveTmpGirlTraitI])) {
                if (typeof save.state.history[save.state.index].variables.tmpGirl.skills === 'undefined') {
                    save.state.history[save.state.index].variables.tmpGirl.skills = [];
                }
                save.state.history[save.state.index].variables.tmpGirl.skills.push(save.state.history[save.state.index].variables.tmpGirl.traits[saveTmpGirlTraitI]);
                save.state.history[save.state.index].variables.tmpGirl.traits.splice(saveTmpGirlTraitI, 1);
                saveTmpGirlTraitI--;
            } else if (save.state.history[save.state.index].variables.tmpGirl.traits[saveTmpGirlTraitI] === 'scavanger') {
                if (typeof save.state.history[save.state.index].variables.tmpGirl.skills === 'undefined') {
                    save.state.history[save.state.index].variables.tmpGirl.skills = [];
                }
                save.state.history[save.state.index].variables.tmpGirl.skills.push('scavenger');
                save.state.history[save.state.index].variables.tmpGirl.traits.splice(saveTmpGirlTraitI, 1);
                saveTmpGirlTraitI--;
            }
        }
          
        if (typeof save.state.history[save.state.index].variables.tmpGirl.likesGuys === 'undefined') {
		save.state.history[save.state.index].variables.tmpGirl = setup.setSexuality(save.state.history[save.state.index].variables.tmpGirl, 'straight');
        }
		
	if (typeof save.state.history[save.state.index].variables.tmpGirl.orientation !== 'undefined') {
		delete save.state.history[save.state.index].variables.tmpGirl.orientation;
        }
		
	if (typeof save.state.history[save.state.index].variables.tmpGirl.personality === 'undefined') {  
            save.state.history[save.state.index].variables.tmpGirl.personality = setup.personalityTraits(2);
        }

	if (typeof save.state.history[save.state.index].variables.tmpGirl.eyes === 'undefined') {  
            save.state.history[save.state.index].variables.tmpGirl.eyes = setup.eyesRoll(save.state.history[save.state.index].variables.tmpGirl.race, save.state.history[save.state.index].variables.tmpGirl.hair);
        }
        
        if (typeof save.state.history[save.state.index].variables.tmpGirl.happy === 'undefined') {
            save.state.history[save.state.index].variables.tmpGirl.happy = randomInteger(0, 40);
        }

	if (typeof save.state.history[save.state.index].variables.tmpGirl.likes === 'undefined') {
            save.state.history[save.state.index].variables.tmpGirl.likes = setup.getRandomGifts(either(1, 2));
			save.state.history[save.state.index].variables.tmpGirl.dislikes = setup.getRandomGifts(either(1, 2), save.state.history[save.state.index].variables.tmpGirl.likes);
        }

        if (typeof save.state.history[save.state.index].variables.tmpGirl.submission !== 'undefined') {
            save.state.history[save.state.index].variables.tmpGirl.sub = 60;
            delete save.state.history[save.state.index].variables.tmpGirl.submission;
        }
    }

    if (save.state.history[save.state.index].variables.characters.laura?.name) {
        save.state.history[save.state.index].variables.characters.laura.race ??= 'white';
        save.state.history[save.state.index].variables.characters.laura.gender ??= 0;
        /* Laura is always into men (she was rolled like a random girl, so some saves have her as a lesbian) */
        save.state.history[save.state.index].variables.characters.laura.likesGuys = true;
    }

    save.state.history[save.state.index].variables.characters.rodger = (save.state.history[save.state.index].variables.characters.rodger ?? {});
    save.state.history[save.state.index].variables.characters.eve = (save.state.history[save.state.index].variables.characters.eve ?? {});
    save.state.history[save.state.index].variables.characters.eve.name ??= 'Eve';
    save.state.history[save.state.index].variables.characters.eve.gender ??= 0;
    save.state.history[save.state.index].variables.characters.eve.beauty ??= randomInteger(70, 85);
    save.state.history[save.state.index].variables.characters.eve.orgasms ??= 0;
    save.state.history[save.state.index].variables.characters.eve.birthDate ??= setup.getBirthDate(32);
    save.state.history[save.state.index].variables.characters.eve.hair ??= 'blonde';
    save.state.history[save.state.index].variables.characters.eve.naturalHair ??= 'blonde';
    if (typeof save.state.history[save.state.index].variables.characters.eve.name !== 'undefined' ) {
        save.state.history[save.state.index].variables.characters.eve.likesGuys = true;
        if (save.state.history[save.state.index].variables.player.quests.settlement_burned && !save.state.history[save.state.index].variables.game.location.settlement) {
            save.state.history[save.state.index].variables.game.location.settlement = true;
        }
        if (save.state.history[save.state.index].variables.player.quests.settlement_burned && !save.state.history[save.state.index].variables.characters.rodger.quests.dead) {
            save.state.history[save.state.index].variables.characters.rodger.quests.dead = true;
        }
        if (save.state.history[save.state.index].variables.characters.rodger.quests.dead && !save.state.history[save.state.index].variables.characters.rodger.quests.dead_day) {
            save.state.history[save.state.index].variables.characters.rodger.quests.dead_day = 1;
        }
        save.state.history[save.state.index].variables.characters.eve.quests ??= {};
        save.state.history[save.state.index].variables.characters.eve.id ??= 'eve';
        if (variables.characters.eve.id !== 'eve') {
            variables.characters.eve.id   = 'eve';
        }
        save.state.history[save.state.index].variables.characters.eve.family ??= { husband: 'rodger'};
        save.state.history[save.state.index].variables.characters.eve.married ??= true;
        save.state.history[save.state.index].variables.characters.rodger.name ??= 'Rodger';
        save.state.history[save.state.index].variables.characters.rodger.id ??= 'rodger';
        save.state.history[save.state.index].variables.characters.rodger.gender ??= 1;
        save.state.history[save.state.index].variables.characters.rodger.family ??= { wives: ['eve'] };
        save.state.history[save.state.index].variables.characters.rodger.married ??= true;

    }

    if (save.state.history[save.state.index].variables.characters.elsa?.name) {
        save.state.history[save.state.index].variables.characters.elsa.gender ??= 0;
    }

    if (typeof save.state.history[save.state.index].variables.guests === 'undefined') {
        save.state.history[save.state.index].variables.guests = [];
        save.state.history[save.state.index].variables.guesthouseLimit = 3;
    }
    if (typeof save.state.history[save.state.index].variables.basementLimit === 'undefined') {
        save.state.history[save.state.index].variables.basementLimit = Math.max(3, save.state.history[save.state.index].variables.slaves.length);
    }
    save.state.history.forEach(function(state) {
        if ((state.variables.companionsLimit ?? 0) < 8) {
            state.variables.companionsLimit = 8;
        }
    });
    if (typeof save.state.history[save.state.index].variables.player.reputation_bounty_hunter === 'undefined') {
        save.state.history[save.state.index].variables.player.reputation_bounty_hunter = 0;
    }

    if (!(save.state.history[save.state.index].variables.player.stats ?? false)) {
        save.state.history[save.state.index].variables.player.stats = {};
    }
    variables.player.id ??= 'mc';
    delete variables.player.debug; // old Workbench builds stored a leftover debug value here

    for(var varsSlaveI = 0; varsSlaveI < save.state.history[save.state.index].variables.slaves.length; varsSlaveI++) {
        checkAndFixTraits(save.state.history[save.state.index].variables.slaves[varsSlaveI]);
        if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].orgasms === 'undefined') {
            save.state.history[save.state.index].variables.slaves[varsSlaveI].orgasms = 0;
            save.state.history[save.state.index].variables.slaves[varsSlaveI].guys = 1;
        }
	if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].likesGuys === 'undefined') {
		save.state.history[save.state.index].variables.slaves[varsSlaveI] = setup.setSexuality(save.state.history[save.state.index].variables.slaves[varsSlaveI], 'straight');
        }
		
	if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].orientation !== 'undefined') {
		delete save.state.history[save.state.index].variables.slaves[varsSlaveI].orientation;
        }

        if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].happy === 'undefined') {
            save.state.history[save.state.index].variables.slaves[varsSlaveI].happy = randomInteger(0, 30);
        }
        
        if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].personality === 'undefined') {
            save.state.history[save.state.index].variables.slaves[varsSlaveI].personality = setup.personalityTraits(2);
        }
		if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].eyes === 'undefined') {  
            save.state.history[save.state.index].variables.slaves[varsSlaveI].eyes = setup.eyesRoll(save.state.history[save.state.index].variables.slaves[varsSlaveI].race, save.state.history[save.state.index].variables.slaves[varsSlaveI].hair);
        }

        if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].id === 'undefined') {
            save.state.history[save.state.index].variables.slaves[varsSlaveI].id = setup.generateUniqueKey(save.state.history[save.state.index].variables.slaves[varsSlaveI])
        }
        if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].pregnancy !== 'undefined') {
            save.state.history[save.state.index].variables.characters.vincent.quests.pregnancy = true;
        }

        if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].endurance === 'undefined') {
            save.state.history[save.state.index].variables.slaves[varsSlaveI].endurance = 0;
        }

        if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].birthDate === 'undefined') {
            save.state.history[save.state.index].variables.slaves[varsSlaveI].birthDate = setup.getBirthDate(save.state.history[save.state.index].variables.slaves[varsSlaveI].age);
            delete save.state.history[save.state.index].variables.slaves[varsSlaveI].age;
        }

        if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].race === 'undefined') {
            save.state.history[save.state.index].variables.slaves[varsSlaveI].race = 'white';
            save.state.history[save.state.index].variables.slaves[varsSlaveI].breasts = 'medium';
        }

	if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].likes === 'undefined') {
            save.state.history[save.state.index].variables.slaves[varsSlaveI].likes = setup.getRandomGifts(either(1, 2));
            save.state.history[save.state.index].variables.slaves[varsSlaveI].dislikes = setup.getRandomGifts(either(1, 2), save.state.history[save.state.index].variables.slaves[varsSlaveI].likes);
        }

        for (var saveSlaveTraitI = 0; saveSlaveTraitI < (save.state.history[save.state.index].variables.slaves[varsSlaveI].traits ?? []).length; saveSlaveTraitI++) {
            if (setup.skills.hasOwnProperty(save.state.history[save.state.index].variables.slaves[varsSlaveI].traits[saveSlaveTraitI])) {
                if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].skills === 'undefined') {
                    save.state.history[save.state.index].variables.slaves[varsSlaveI].skills = [];
                }
                save.state.history[save.state.index].variables.slaves[varsSlaveI].skills.push(save.state.history[save.state.index].variables.slaves[varsSlaveI].traits[saveSlaveTraitI]);
                save.state.history[save.state.index].variables.slaves[varsSlaveI].traits.splice(saveSlaveTraitI, 1);
                saveSlaveTraitI--;
            } else if (save.state.history[save.state.index].variables.slaves[varsSlaveI].traits[saveSlaveTraitI] === 'scavanger') {
                if (typeof save.state.history[save.state.index].variables.slaves[varsSlaveI].skills === 'undefined') {
                    save.state.history[save.state.index].variables.slaves[varsSlaveI].skills = [];
                }
                save.state.history[save.state.index].variables.slaves[varsSlaveI].skills.push('scavenger');
                save.state.history[save.state.index].variables.slaves[varsSlaveI].traits.splice(saveSlaveTraitI, 1);
                saveSlaveTraitI--;
            }
        }
        var _saveSlave = save.state.history[save.state.index].variables.slaves[varsSlaveI];
        if (!_saveSlave.clothes) {
            _saveSlave.clothes = setup.getRandomNpcClothes(_saveSlave) ?? {};
        }
    }

    if (typeof save.state.history[save.state.index].variables.characters.blair.quests !== 'undefined' && typeof save.state.history[save.state.index].variables.characters.blair.quests.missing_friend_talked_day === 'undefined') {
        save.state.history[save.state.index].variables.characters.blair.quests.missing_friend_talked_day = save.state.history[save.state.index].variables.game.day;
    }

    if (typeof save.state.history[save.state.index].variables.locationEvents === 'undefined') {
        save.state.history[save.state.index].variables.locationEvents = {};
    }

    /* Grown-up nursery kids used to keep their child-school teach/teachAdvStudy, which now means evening class enrollment.
       Saves made before evening school (no metadata stamp) can only hold leftovers, so clear them. */
    if (!(save.metadata && save.metadata.eveningSchool)) {
        save.state.history[save.state.index].variables.guests.forEach(function (guest) {
            delete guest.teach;
            delete guest.teachAdvStudy;
        });
    }

    for(var saveGuestI = 0; saveGuestI < save.state.history[save.state.index].variables.guests.length; saveGuestI++) {
        checkAndFixTraits(save.state.history[save.state.index].variables.guests[saveGuestI]);
        if (typeof save.state.history[save.state.index].variables.guests[saveGuestI].strength === 'undefined') {
            save.state.history[save.state.index].variables.guests[saveGuestI].strength = 0;
        }

        if (typeof save.state.history[save.state.index].variables.guests[saveGuestI].birthDate === 'undefined') {
            save.state.history[save.state.index].variables.guests[saveGuestI].birthDate = setup.getBirthDate(save.state.history[save.state.index].variables.guests[saveGuestI].age);
            delete save.state.history[save.state.index].variables.guests[saveGuestI].age;
        }

        if (typeof save.state.history[save.state.index].variables.guests[saveGuestI].id === 'undefined') {
            save.state.history[save.state.index].variables.guests[saveGuestI].id = setup.generateUniqueKey(save.state.history[save.state.index].variables.guests[saveGuestI]);
        }

        if (typeof save.state.history[save.state.index].variables.guests[saveGuestI].race === 'undefined') {
            save.state.history[save.state.index].variables.guests[saveGuestI].race = 'white';
            save.state.history[save.state.index].variables.guests[saveGuestI].breasts = 'medium';
        }

	if (typeof save.state.history[save.state.index].variables.guests[saveGuestI].likes === 'undefined') {
            save.state.history[save.state.index].variables.guests[saveGuestI].likes = setup.getRandomGifts(either(1, 2));
            save.state.history[save.state.index].variables.guests[saveGuestI].dislikes = setup.getRandomGifts(either(1, 2), save.state.history[save.state.index].variables.guests[saveGuestI].likes);
        }

	if (typeof save.state.history[save.state.index].variables.guests[saveGuestI].likesGuys === 'undefined') {
		save.state.history[save.state.index].variables.guests[saveGuestI] = setup.setSexuality(save.state.history[save.state.index].variables.guests[saveGuestI], 'straight');
        }
		
	if (typeof save.state.history[save.state.index].variables.guests[saveGuestI].orientation !== 'undefined') {
		delete save.state.history[save.state.index].variables.guests[saveGuestI].orientation;
        }

        if (typeof save.state.history[save.state.index].variables.guests[saveGuestI].happy === 'undefined') {
            save.state.history[save.state.index].variables.guests[saveGuestI].happy = randomInteger(0, 40);
        }

        if (typeof save.state.history[save.state.index].variables.guests[saveGuestI].personality === 'undefined') {
            save.state.history[save.state.index].variables.guests[saveGuestI].personality = setup.personalityTraits(2);
        }
		
		if (typeof save.state.history[save.state.index].variables.guests[saveGuestI].eyes === 'undefined') {  
            save.state.history[save.state.index].variables.guests[saveGuestI].eyes = setup.eyesRoll(save.state.history[save.state.index].variables.guests[saveGuestI].race, save.state.history[save.state.index].variables.guests[saveGuestI].hair);
        }

        if (typeof save.state.history[save.state.index].variables.guests[saveGuestI].endurance === 'undefined') {
            save.state.history[save.state.index].variables.guests[saveGuestI].endurance = 0;
        }

        for (var saveGuestTraitI = 0; saveGuestTraitI < (save.state.history[save.state.index].variables.guests[saveGuestI].traits ?? []).length; saveGuestTraitI++) {
            if (setup.skills.hasOwnProperty(save.state.history[save.state.index].variables.guests[saveGuestI].traits[saveGuestTraitI])) {
                if (typeof save.state.history[save.state.index].variables.guests[saveGuestI].skills === 'undefined') {
                    save.state.history[save.state.index].variables.guests[saveGuestI].skills = [];
                }
                save.state.history[save.state.index].variables.guests[saveGuestI].skills.push(save.state.history[save.state.index].variables.guests[saveGuestI].traits[saveGuestTraitI]);
                save.state.history[save.state.index].variables.guests[saveGuestI].traits.splice(saveGuestTraitI, 1);
                saveGuestTraitI--;
            } else if (save.state.history[save.state.index].variables.guests[saveGuestI].traits[saveGuestTraitI] === 'scavanger') {
                if (typeof save.state.history[save.state.index].variables.guests[saveGuestI].skills === 'undefined') {
                    save.state.history[save.state.index].variables.guests[saveGuestI].skills = [];
                }
                save.state.history[save.state.index].variables.guests[saveGuestI].skills.push('scavenger');
                save.state.history[save.state.index].variables.guests[saveGuestI].traits.splice(saveGuestTraitI, 1);
                saveGuestTraitI--;
            }
        }
        var _saveGuest = save.state.history[save.state.index].variables.guests[saveGuestI];
        if (!_saveGuest.clothes) {
            _saveGuest.clothes = setup.getRandomNpcClothes(_saveGuest) ?? {};
        }

    }

    for(var saveCharI in save.state.history[save.state.index].variables.characters) {
        if (!save.state.history[save.state.index].variables.characters[saveCharI]) {
            delete save.state.history[save.state.index].variables.characters[saveCharI];
            continue;
        }
        if (typeof save.state.history[save.state.index].variables.characters[saveCharI].age !== 'undefined' && typeof save.state.history[save.state.index].variables.characters[saveCharI].birthDate === 'undefined') {
            save.state.history[save.state.index].variables.characters[saveCharI].birthDate = setup.getBirthDate(save.state.history[save.state.index].variables.characters[saveCharI].age);
            delete save.state.history[save.state.index].variables.characters[saveCharI].age;
        }
        if (typeof save.state.history[save.state.index].variables.characters[saveCharI].race === 'undefined') {
            save.state.history[save.state.index].variables.characters[saveCharI].race = 'white';
            save.state.history[save.state.index].variables.characters[saveCharI].breasts = 'medium';
        }

	if (typeof save.state.history[save.state.index].variables.characters[saveCharI].likes === 'undefined') {
            save.state.history[save.state.index].variables.characters[saveCharI].likes = setup.getRandomGifts(either(1, 2));
            save.state.history[save.state.index].variables.characters[saveCharI].dislikes = setup.getRandomGifts(either(1, 2), save.state.history[save.state.index].variables.characters[saveCharI].likes);
        }

        if (!Array.isArray(save.state.history[save.state.index].variables.characters[saveCharI].traits ?? [])) {
            save.state.history[save.state.index].variables.characters[saveCharI].traits = [];
        }
        if (!Array.isArray(save.state.history[save.state.index].variables.characters[saveCharI].skills ?? [])) {
            save.state.history[save.state.index].variables.characters[saveCharI].skills = [];
        }

	if (typeof save.state.history[save.state.index].variables.characters[saveCharI].likesGuys === 'undefined') {
		save.state.history[save.state.index].variables.characters[saveCharI] = setup.setSexuality(save.state.history[save.state.index].variables.characters[saveCharI], 'straight');
        }
		
	if (typeof save.state.history[save.state.index].variables.characters[saveCharI].orientation !== 'undefined') {
		delete save.state.history[save.state.index].variables.characters[saveCharI].orientation;
        }

        if (typeof save.state.history[save.state.index].variables.characters[saveCharI].eyes === 'undefined') {  
            save.state.history[save.state.index].variables.characters[saveCharI].eyes = setup.eyesRoll(save.state.history[save.state.index].variables.characters[saveCharI].race, save.state.history[save.state.index].variables.characters[saveCharI].hair);
        }
    }

    for(var saveNurseryI in save.state.history[save.state.index].variables.nursery ?? []) {
        if (typeof save.state.history[save.state.index].variables.nursery[saveNurseryI].id === 'undefined') {
            save.state.history[save.state.index].variables.nursery[saveNurseryI].id = setup.generateUniqueKey(save.state.history[save.state.index].variables.nursery[saveNurseryI]);
        }
        checkAndFixTraits(save.state.history[save.state.index].variables.nursery[saveNurseryI]);

        for (var saveNurseryTraitI = 0; saveNurseryTraitI < (save.state.history[save.state.index].variables.nursery[saveNurseryI].traits ?? []).length; saveNurseryTraitI++) {
            if (setup.skills.hasOwnProperty(save.state.history[save.state.index].variables.nursery[saveNurseryI].traits[saveNurseryTraitI])) {
                if (typeof save.state.history[save.state.index].variables.nursery[saveNurseryI].skills === 'undefined') {
                    save.state.history[save.state.index].variables.nursery[saveNurseryI].skills = [];
                }
                save.state.history[save.state.index].variables.nursery[saveNurseryI].skills.push(save.state.history[save.state.index].variables.nursery[saveNurseryI].traits[saveNurseryTraitI]);
                save.state.history[save.state.index].variables.nursery[saveNurseryI].traits.splice(saveNurseryTraitI, 1);
                saveNurseryTraitI--;
            } else if (save.state.history[save.state.index].variables.nursery[saveNurseryI].traits[saveNurseryTraitI] === 'scavanger') {
                if (typeof save.state.history[save.state.index].variables.nursery[saveNurseryI].skills === 'undefined') {
                    save.state.history[save.state.index].variables.nursery[saveNurseryI].skills = [];
                }
                save.state.history[save.state.index].variables.nursery[saveNurseryI].skills.push('scavenger');
                save.state.history[save.state.index].variables.nursery[saveNurseryI].traits.splice(saveNurseryTraitI, 1);
                saveNurseryTraitI--;
            }
        }

        for (var saveNurserySkillI = 0; saveNurserySkillI < (save.state.history[save.state.index].variables.nursery[saveNurseryI].skills ?? []).length; saveNurserySkillI++) {
            if (setup.traits.hasOwnProperty(save.state.history[save.state.index].variables.nursery[saveNurseryI].skills[saveNurserySkillI])) {
                if (typeof save.state.history[save.state.index].variables.nursery[saveNurseryI].traits === 'undefined') {
                    save.state.history[save.state.index].variables.nursery[saveNurseryI].traits = [];
                }
                save.state.history[save.state.index].variables.nursery[saveNurseryI].traits.push(save.state.history[save.state.index].variables.nursery[saveNurseryI].skills[saveNurserySkillI]);
                save.state.history[save.state.index].variables.nursery[saveNurseryI].skills.splice(saveNurserySkillI, 1);
                saveNurserySkillI--;
            }
        }
    }

    /* companions: { 'guest:3': true } (positions) → Set of NPC ids, in every history moment. Runs after the
       missing NPC ids above are filled in (that only happens for the current moment; in older moments an NPC
       without an id is dropped from the companions). */
    /* the MC's timed status effects were called perks ($player.perks); now conditions ($player.conditions),
       so "perk" is free for the level-up perks. Values are the day they run out; the old addPerk widget saved
       true / {day}, those end at the next sleep. */
    save.state.history.forEach(function (moment) {
        const v = moment.variables;
        if (!v.player || typeof v.player.perks === 'undefined') {
            return;
        }
        v.player.conditions ??= {};
        for (const [name, until] of Object.entries(v.player.perks ?? {})) {
            if (!setup.conditionList[name] || typeof v.player.conditions[name] !== 'undefined') {
                continue;
            }
            v.player.conditions[name] = typeof until === 'number' ? until : (v.game?.day ?? 0);
        }
        delete v.player.perks;
    });

    /* MC levels. A save from before them gets a level from its progress, with the points to spend. */
    save.state.history.forEach(function (moment) {
        setup.perks.migrate(moment.variables);
        setup.magazines.migrate(moment.variables); /* porn_magazine item -> Chrome & Curves #1 in the stash */
        setup.loyalty.migrate(moment.variables); /* guests start with loyalty from the trip events already had */
    });

    save.state.history.forEach(function (moment) {
        const v = moment.variables;
        if (!v.player) {
            return;
        }
        const lists = { guest: v.guests ?? [], slave: v.slaves ?? [] };
        v.player.companions = new Set(setup.npcs.companionIds(v.player.companions, lists));
        if (typeof v.player.companionsHome !== 'undefined') {
            v.player.companionsHome = new Set(setup.npcs.companionIds(v.player.companionsHome, lists));
        }
        /* a trip companion event or a fight saved halfway still points at a position */
        const legacyEvent = setup.npcs.parseLegacyCompanionKey(v.companionEvent?.npcKey);
        if (legacyEvent) {
            v.companionEvent.npcKey = v.companionEvent.npcId ?? lists[legacyEvent.type][legacyEvent.index]?.id;
        }
        for (const ally of (v.fight?.allies ?? []).concat(v.fight?.defeatedAllies ?? [])) {
            if (ally && setup.npcs.parseLegacyCompanionKey(ally.key)) {
                ally.key = ally.id;
            }
        }
    });

    /* sex act counters: statsSex (acts with anyone) → mainCharSexStats if other proof shows the MC slept with her, else generalSexStats (
       saves converted when it all went to generalSexStats are moved over once, setup.sexActs.reattributeLegacy),
       sexStats (acts with the MC) → mainCharSexStats,
       in every NPC of every history moment (best effort, see setup.sexActs.migrateLegacyCounters); the per-scene
       $sexStats flags became $sexActsThisScene.
       Then the counters are made sparse (setup.sexActs.compactCounters): older saves held all 39 metrics at 0.
       Also: men and trans women lose a `pussy` field (boys born before setup.humans.newBorn got pussy = 0, and the
       sex change surgery kept it); scenes take it as "has a pussy". */
    save.state.history.forEach(function (moment) {
        const seen = new WeakSet();
        (function walk(value, depth) {
            if (!value || typeof value !== 'object' || seen.has(value) || depth > 6
                || value instanceof Date || value instanceof Set || value instanceof Map) {
                return;
            }
            seen.add(value);
            if (typeof value.gender !== 'undefined') {
                setup.sexActs.migrateLegacyCounters(value);
                setup.sexActs.reattributeLegacy(value);
                setup.sexActs.compactCounters(value);
                if (!setup.humans.has(Number(value.gender), 'pussy')) {
                    delete value.pussy;
                }
                setup.humans.heightOf(value); /* everyone gets a height (same roll every load, from id/name) */
            }
            for (const key of Object.keys(value)) {
                walk(value[key], depth + 1);
            }
        })(moment.variables, 0);
        delete moment.variables.sexStats;
    });

    for(var saveWantedI = 0; saveWantedI < (save.state.history[save.state.index].variables.wanted ?? []).length; saveWantedI++) {
        if (typeof save.state.history[save.state.index].variables.wanted[saveWantedI].birthDate === 'undefined') {
            save.state.history[save.state.index].variables.wanted[saveWantedI].birthDate = setup.getBirthDate(save.state.history[save.state.index].variables.wanted[saveWantedI].age);
            delete save.state.history[save.state.index].variables.wanted[saveWantedI].age;
        }

        if (typeof save.state.history[save.state.index].variables.wanted[saveWantedI].race === 'undefined') {
            save.state.history[save.state.index].variables.wanted[saveWantedI].race = 'white';
            save.state.history[save.state.index].variables.wanted[saveWantedI].breasts = 'medium';
        }

	if (typeof save.state.history[save.state.index].variables.wanted[saveWantedI].likes === 'undefined') {
            save.state.history[save.state.index].variables.wanted[saveWantedI].likes = setup.getRandomGifts(either(1, 2));
            save.state.history[save.state.index].variables.wanted[saveWantedI].dislikes = setup.getRandomGifts(either(1, 2), save.state.history[save.state.index].variables.wanted[saveWantedI].likes);
        } 
    }

    /* achievements earned before they existed: each one's check() in Achievements Init reads the save, and
       setup.achievementsCheck() gives them (with XP and one note) on the first passage after loading */
    if ((variables.locationEvents.bathhouse ?? false) && !variables.backpack.has('blueprint_hot_tub')) {
        /* fix for older saves $locationEvents.bathhouse is true but blueprint not in backpack. */
        variables.backpack.pickup('blueprint_hot_tub', 1);
    }
    /* name & -change 0.45 dumberbell -> 0.46 kettlebell */
    if (variables.backpack && variables.backpack.has('dumberbell')) {
        const count = variables.backpack.count('dumberbell');
        variables.backpack.pickup('kettlebell', count);
        variables.backpack.drop('dumberbell', count);
    }
    if (variables.storage && variables.storage.has('dumberbell')) {
        const count = variables.storage.count('dumberbell');
        variables.storage.pickup('kettlebell', count);
        variables.storage.drop('dumberbell', count);
    }

    if ((variables.player.fighter_rank ?? 100) > 150) {
        /* fight cage system changed from very old saves */
        variables.player.fighter_rank = Math.floor(variables.player.fighter_rank/10);
    }

    /* obselete variables */
    delete 
        save.state.history[save.state.index].variables.workbenchItems,
        save.state.history[save.state.index].variables.shopItems,
        save.state.history[save.state.index].variables.actionText;
});
