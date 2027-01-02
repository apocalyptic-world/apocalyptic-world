$(document).on(':passagedisplay', function () {
    checkVideos();

    $('input[type="number"]').attr({
        "min" : 1
    }).keyup(function(e) {
        if (!Number($(this).val()) && $(this).val() !== '' || Number($(this).val()) && $(this).val() < 1) {
            $(this).val(1);
            return false;
        }
    });
});

$(document).on('click', (e) => {
    if ($(e.target).hasClass('macro-linkreplace')){
        checkVideos();
    }
});

$(document).scroll(function() {
    checkVideos();
});

function checkVideos() {
    setTimeout(function() {
        $('video').each(function(){
            $(this)[0].pause();
            $(this)[0].volume = SugarCube.settings.volume / 100;
            $(this)[0].muted = !(SugarCube.settings.volume > 0); /* a tap on play gets sound; playVideo mutes again if needed */
            if(!SugarCube.settings.autoplay) {
                return;
            }
            if ($(this).visible()) {
                playVideo($(this)[0]);
            } else {
                $(this)[0].pause();
            }
        });
    }, 500);
}

/* Videos start `muted playsinline` (iPhone only autoplays those, and plays them in the page instead of fullscreen).
   Try with sound when the volume setting is on; if the browser refuses (no tap yet on iOS), play muted. */
function playVideo(video) {
    video.muted = !(SugarCube.settings.volume > 0);
    const p = video.play();
    if (p && typeof p.catch === 'function') {
        p.catch(function () {
            if (video.muted) {
                return;
            }
            video.muted = true;
            video.play().catch(function () {});
        });
    }
}

window.hasTime = function (hours, minutes, max = '23:59') {
    var current = new Date(variables().gameDate);
    var minTime = new Date(current);
    minTime.setHours(8);
    minTime.setMinutes(0);
    var maxTime = new Date(current);

    var maxTimeSplit = max.split(':');
    maxTime.setHours(maxTimeSplit[0]);
    maxTime.setMinutes(maxTimeSplit[1]);

    if(hours) {
        current.setHours(current.getHours() + hours);
    }
    if (minutes) {
        current.setMinutes(current.getMinutes() + minutes);
    }

    return current >= minTime && current <= maxTime;
};

window.isMetChar = function(name) {
    return (typeof variables().characters[name] !== 'undefined' && Object.keys(variables().characters[name]).length > 0 && typeof variables().characters[name].quests !== 'undefined');
};

window.randomInteger  = function(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
};

window.blackjackDeck = function() {
    var suits = ["Spades", "Hearts", "Diamonds", "Clubs"];
    var values = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
    var deck = new Array();
    for (var i = 0 ; i < values.length; i++)
    {
        for(var x = 0; x < suits.length; x++)
        {
            var weight = parseInt(values[i]);
            if (values[i] == "J" || values[i] == "Q" || values[i] == "K")
                weight = 10;
            if (values[i] == "A")
                weight = 11;
            var card = { value: values[i], vuit: suits[x], weight: weight };
            deck.push(card);
        }
    }

    return deck;
};

window.blackjackGiveCard = function(to) {
    var key = Math.floor((Math.random()*variables().blackjack.deck.length));

    to.push(variables().blackjack.deck[key]);
    variables().blackjack.deck.splice(key, 1);
};

window.blackjackCountCards  = function (who) {
    var count = 0;
    for (var bj_i = 0; bj_i < who.length; bj_i++) {
        count += parseInt(who[bj_i].weight);
    }

    return count;
};


setup.fightIsKilled = function (attacks) {
    for (var attacks_i = 0; attacks_i < attacks.length; attacks_i++) {
        if (attacks[attacks_i] !== 'hit') {
            return true;
        }
    }
    return false;
};

setup.conditionHas = function (condition) {
    return typeof variables().player.conditions !== 'undefined' && typeof variables().player.conditions[condition] !== 'undefined';
};

setup.conditionList = {
    drunk: {
        title: "You're drunk",
        desc: "You're drunk. Your strength is decreased and it's harder to get your dick hard",
        days: 0
    },
    beaten: {
        title: "Your body hurts",
        desc: "You got your ass beaten. Wake up with less energy",
        days: 3
    },
    bleeding: {
        title: "You're bleeding",
        desc: "You're bleeding. Use bandage or you will die",
        days: 2
    },
    fertility: {
        title: "Your sperm is overpowered",
        desc: "Doubles chance to impregnate",
        days: 0
    },
    temp_impotence: {
        title: "Flaccid dick",
        desc: "You can't get your dick hard",
        days: 5
    },
    well_rested: {
        title: "Well rested",
        desc: "You slept well. Everything costs less energy today",
        days: 1
    },
    hangover: {
        title: "Hangover",
        desc: "Too much to drink last night. You woke up with less energy",
        days: 1
    },
    sick: {
        title: "You're sick",
        desc: "Everything costs more energy. Antibiotics or a doctor will cure it",
        days: 3
    },
    starving: {
        title: "You're starving",
        desc: "You hit weaker and wake up tired. Eat something",
        days: 1
    }
};

setup.conditions = {
    WELL_RESTED_COST: 0.8,  /* energy costs while well rested */
    SICK_COST: 1.25,        /* energy costs while sick */
    STARVING_HUNGER: 40,    /* starving at or below this hunger */
    STARVING_DAMAGE: 0.8,   /* fight damage while starving */
    HANGOVER_ENERGY: 25,
    SICK_ENERGY: 20,
    STARVING_ENERGY: 20,

    /** Still active today? Values are the last day; the old addPerk widget saved true / {day}. */
    active(name) {
        const v = variables(), until = v.player.conditions?.[name];
        if (typeof until === 'undefined') return false;
        return typeof until === 'number' ? until >= v.game.day : true;
    },

    /** Set during the night (after the day changed): lasts `days` days including today, never shortens one. */
    set(name, days) {
        const v = variables();
        v.player.conditions ??= {};
        const until = v.game.day + (days ?? setup.conditionList[name].days) - 1;
        v.player.conditions[name] = Math.max(typeof v.player.conditions[name] === 'number' ? v.player.conditions[name] : 0, until);
    },

    /** Energy cost (a negative <<energy>> amount) after well rested / sick. */
    cost(amount) {
        if (amount >= 0) return amount;
        if (setup.conditions.active('sick')) return Math.round(amount * setup.conditions.SICK_COST);
        if (setup.conditions.active('well_rested')) return Math.round(amount * setup.conditions.WELL_RESTED_COST);
        return amount;
    },

    /** Starving follows hunger: on at STARVING_HUNGER or less, off as soon as the MC has eaten. */
    syncStarving() {
        const p = variables().player;
        if ((p.hunger ?? 100) > setup.conditions.STARVING_HUNGER) {
            if (p.conditions?.starving !== undefined) delete p.conditions.starving;
            return;
        }
        setup.conditions.set('starving', 1);
    },

    /**
     * New conditions at night, called from the sleep widget right before sleepConditions (the day has already
     * changed). opts: { drunk: was over 75 at bedtime, beforeMidnight: went to bed before midnight, isColdSnap }
     */
    nightly(opts) {
        const v = variables(), C = setup.conditions, msg = (t) => setup.sleepMessages.addMain(t);
        v.player.conditions ??= {};

        C.syncStarving();

        if (opts.drunk) {
            C.set('hangover', 1); /* its morning message comes with the energy loss in sleepConditions */
        }

        if (!C.active('sick')) {
            let chance = 0;
            if (v.game.outbreak && setup.fever.patients().length) chance += v.game.outbreak.quarantine ? 3 : 8;
            if (opts.isColdSnap) chance += 3;
            if (setup.perks.rank('iron_stomach')) chance = chance * (100 - setup.perks.val('iron_stomach')) / 100;
            /* the guests' rotten food (sleepRottenFood); Iron Stomach never gets sick from it */
            const rotten = v.game.foodRotten && !setup.perks.rank('iron_stomach') && setup.percentageChance(30);
            if (rotten || (chance && setup.percentageChance(chance))) {
                C.set('sick', setup.conditionList.sick.days);
                msg(rotten
                    ? '<span class="starving">Something you ate last night was off. You spent half the night throwing up. You\'re sick.</span>'
                    : '<span class="starving">You woke up feverish and aching. You\'re sick.</span>');
            }
        }

        const bad = ['beaten', 'bleeding', 'sick', 'hangover', 'starving', 'drunk'];
        if (opts.beforeMidnight && (v.player.hunger ?? 0) >= 100 && !bad.some((c) => C.active(c))) {
            C.set('well_rested', 1);
            msg('You slept like a log. <strong>(Well rested)</strong>');
        } else if (v.player.conditions.well_rested !== undefined) {
            delete v.player.conditions.well_rested;
        }
    }
};

setup.gifts = {
    necklace_cheap: {
        rel: 4
    },
    flower: {
        rel: 3
    },
    cosmetics: {
        rel: 4
    },
    tobacco: {
        rel: 3
    },
    alcohol: {
        rel: 3
    },
    candy: {
        rel: 3
    },
    soda: {
        rel: 4
    },
    whippit: {
        rel: 5
    },
    xanax: {
        rel: 5
    },
    glue: {
        rel: 4
    },
    plush: {
        rel: 5
    },
    sextoy: {
        rel: 5
    }
};

setup.getRandomGifts = function (count = 1, exclude) {
    const _gifts = clone(setup.gifts);
    if (exclude) {
        for (let excludeGift in exclude) {
            delete _gifts[exclude[excludeGift]];
        }
    }
    return setup.npcs.pick(Object.keys(_gifts), count);
};

setup.inventoryNpc = [
    'knife',
    'bow',
    'gas_mask',
    'axe',
    'sword',
    'dumbbell',
    'kettlebell', 'dumbestbell',
    'condom',
    'body_armor',
    'pickaxe',
    'crossbow',
    'arrow',
    'coat_wolf',
    'towel',
    'binoculars',
    'rope'
];

setup.inventoryManageable = {
    food: {
        price: 1,
        range: [1, 10],
        chance: 90
    },
    hay: {
        price: 1,
        range: [1, 5],
        chance: 80
    },
    wood: {
        price: 1,
        range: [1, 10],
        chance: 20
    },
    champagne: {
        price: 10,
        range: [1, 1],
        chance: 10
    },
    antibiotics: {
        price: 5,
        range: [1, 2],
        chance: 10
    },
    rope: {
        price: 1,
        range: [1,5],
        chance: 5
    },
    solar_panel: {
        price: 20,
        range: [1, 2],
        chance: 3
    },
    bandage: {
        price: 5,
        range: [1, 5],
        chance: 5
    },
    knife: {
        price: 30,
        range: [1, 1],
        chance: 2
    },
    glass: {
        price: 2,
        range: [1, 2],
        chance: 3
    },
    plastic: {
        price: 4,
        range: [2, 6],
        chance: 5
    },
    milk: {
        price: 1,
        range: [1, 10],
        chance: 90
    },
    towel: {
        price: 10,
        range: [1, 5],
        chance: 60
    },
    cloth: {
        price: 6,
        range: [1, 5],
        chance: 50
    },
    metal: {
        price: 10,
        range: [1, 3],
        chance: 10
    },
    necklace_cheap: {
        price: 7,
        range: [1, 3],
        chance: 30
    },
    flower: {
        price: 5,
        range: [1, 10],
        chance: 50
    },
    candy: {
        price: 5,
        range: [1, 10],
        chance: 50
    },
    plush: {
        price: 7,
        range: [1, 10],
        chance: 20
    },
};

setup.getPersonsForLocation = function (persons, location) {
    var tmpPersons = [];
    for (var i = 0 ; i < persons.length; i++) {
        if (persons[i].assignedTo === location) {
            tmpPersons.push(i);
        }
    }
    return tmpPersons;
};
/**
 * returns a list of actual NPCs, not just index in the list
 */
setup.getNpcsForLocation = function (persons, location) {
    const npcs = [];
    for (const npc of persons) {
        if (npc.assignedTo === location) {
            npcs.push(npc);
        }
    }
    return npcs;
};
setup.getNpcsForLocations = function (persons, locations) {
    const npcs = [];
    for (const npc of persons) {
        if (locations.includes(npc.assignedTo)) {
            npcs.push(npc);
        }
    }
    return npcs;
};

setup.getBirthDate = function(yearsAgo) {
    var now = variables().gameDate;
    var latestDate = new Date(now.getFullYear() - yearsAgo, now.getMonth(), now.getDate());
    var earliestDate = new Date(now.getFullYear() - yearsAgo - 1, now.getMonth(), now.getDate() + 1);
    var randomTime = earliestDate.getTime() + Math.random() * (latestDate.getTime() - earliestDate.getTime());
    return new Date(randomTime);
};

setup.getAge = function(person, approx) {
    var startDate = person.birthDate;
    if (!startDate) return 0;
    var startYear = startDate.getFullYear();
    var endYear = variables().gameDate.getFullYear();
    var startMonth = startDate.getMonth();
    var endMonth = variables().gameDate.getMonth();
    var startDay = startDate.getDate();
    var endDay = variables().gameDate.getDate();

    var yearsDiff = endYear - startYear;

    if (endMonth < startMonth || (endMonth === startMonth && endDay < startDay)) {
        yearsDiff--;
    }

    if (approx) {
        var approxAdd = window.randomInteger(-6,6);
        yearsDiff += approxAdd;
        if (yearsDiff < 18) {
            yearsDiff = 18;
        }
        yearsDiff = yearsDiff + ' (approx)';
    }

    return yearsDiff;
};


setup.assignedToCount = function(location) {
    var count = 0;
    for (var i = 0 ; i < variables().slaves.length; i++) {
        if (variables().slaves[i].assignedTo === location) {
            count++;
        }
    }
    for (var i = 0 ; i < variables().guests.length; i++) {
        if (variables().guests[i].assignedTo === location) {
            count++;
        }
    }

    return count;
};

setup.percentageChance = function(percentage) {
    var random = Math.random();
    var threshold = percentage / 100;
    return random < threshold;
};


setup.calculateDaysBetween = function (start, end) {
    var timezoneOffset = start.getTimezoneOffset() - end.getTimezoneOffset();
    var diff = end - start;
    var days = Math.floor(diff / (1000 * 60 * 60 * 24));
    var adjustedDays = days + (timezoneOffset / 60 / 24);
    return Math.round(adjustedDays,2);
};

/* A new NPC id (a UUID, see setup.humans.newId). `npc` is unused; kept for runtime-loaded scripts (js/actions.js,
   packs/) that pass it. Ids made before this were name + beauty + timestamp; both formats work side by side. */
setup.generateUniqueKey = function(npc) {
    return setup.humans.newId();
};

setup.getNpcAgeDescription = function(npc) {
    var age = setup.getAge(npc);
    if(npc.gender == 0 || npc.gender == 2) {
        if (age < 4) {
            return 'baby';
        } else if (age < 13) {
            return 'kid';
        } else if(age < 18) {
            return 'teenage girl';
        } else if(age < 25) {
            return 'young woman';
        } else if(age < 40) {
            return 'woman';
        } else if(age < 60) {
            return 'mature woman';
	}
        return 'old woman';
    }
	if (age < 4) {
		return 'baby';
	} else if (age < 13) {
		return 'kid';
	} else if(age < 18) {
		return 'teenage boy';
	} else if(age < 25) {
		return 'young man';
	} else if(age < 40) {
		return 'man';
	} else if(age < 60) {
		return 'mature man';
	}
	return 'old man';
};

setup.objectSort = function(unordered) {
    return Object.entries(unordered)
        .sort(([keyA], [keyB]) => keyA > keyB)
        .reduce((obj, [key,value]) => Object.assign(obj, {[key]: value}), {});
};

setup.objectSortReverse = function(unordered) {
    return Object.entries(unordered)
        .sort(([keyA], [keyB]) => keyA > keyB).reverse()
        .reduce((obj, [key,value]) => Object.assign(obj, {[key]: value}), {});
};

setup.pronounceWho = function(npc, capitalize = false) {
    if (npc.gender == 1 || npc.gender == 3 ) {
        if (capitalize) {
            return 'Him';
        }
        return 'him';
    }
    if (capitalize) {
        return 'Her';
    }
    return 'her';
};

setup.pronounceWhos = function(npc, capitalize = false) {
    if (npc.gender == 1 || npc.gender == 3 ) {
        if (capitalize) {
            return 'His';
        }
        return 'his';
    }
    if (capitalize) {
        return 'Her';
    }
    return 'her';
};

setup.pronounceWhat = function (npc, capitalize = false) {
    if (npc.gender == 1 || npc.gender == 3 ) {
        if (capitalize) {
            return 'He';
        }
        return 'he';
    }
    if (capitalize) {
        return 'She';
    }
    return 'she';
};

setup.getNpcById = function(id) {
    var npcList = variables().slaves.concat(variables().guests, (variables().nursery ?? []));
    for (var i = 0; i < npcList.length; i++) {
        if (npcList[i].id === id) {
            return npcList[i];
        }
    }

    for (var i in variables().characters) {
        if(variables().characters[i].id && variables().characters[i].id === id) {
            return variables().characters[i];
        } else if (id === i) {
            // old save sometimes blair.id != 'blair'
            return variables().characters[id];
        } else if (variables().characters[i].id === id) {
            return variables().characters[i];
        }
    }
    
    if (id === 'mc') {
        return variables().player;
    }

    return null;
};

window.ucfirst = function (text) {
    return text.slice(0,1).toUpperCase() + text.slice(1);
};

setup.getAvailablePersons18yo = function (persons) {
    var output = {};
    for (var i = 0; i < persons.length; i++) {
        if (setup.getAge(persons[i]) < 18) {
            continue;
        }
        if (typeof output[persons[i].gender] === 'undefined') {
            output[persons[i].gender] = [];
        }
        output[persons[i].gender].push(i);
    }

    return output;
};

/** $guests indices who can be the Negan "drunk companion": adults who can talk (not feral) and don't dislike alcohol. */
setup.drunkCompanionCandidates = function () {
    const guests = variables().guests ?? [];
    return [].concat(...Object.values(setup.getAvailablePersons18yo(guests))).filter(function (i) {
        return !(guests[i].traits ?? []).includes('feral') && !(guests[i].dislikes ?? []).includes('alcohol');
    });
};

setup.getAvailablePersons18yoVirgins = function (persons) {
    var output = {};
    for (var i = 0; i < persons.length; i++) {
        if (setup.getAge(persons[i]) < 18 || !persons[i].virgin) {
            continue;
        }
        if (typeof output[persons[i].gender] === 'undefined') {
            output[persons[i].gender] = [];
        }
        output[persons[i].gender].push(i);
    }

    return output;
};

setup.shopGetDefaultInput = function (item, type)
{
    if (
        typeof variables().player.manageGoods === 'undefined' ||
        typeof variables().player.manageGoods[item] === 'undefined' ||
        typeof variables().player.manageGoods[item][type] === 'undefined'
    ) {
        return 0;
    }

    return variables().player.manageGoods[item][type] ?? 0
};

setup.blinkScreen = function()
{
    $("#blink-screen").addClass('show').fadeOut(1400, function() {
        $(this).removeClass("show");
    });
};

setup.displayName = function (npc) {
    var _style = '';
    if (npc.color) {
        _style += 'color: ' + npc.color;
    }
    return '<span class="gender-' + setup.genderClass(npc) + '" style="' + _style  + '"><span class="glyph" data-balloon-length="medium" aria-label="Age: ' + setup.getAge(npc) + ', Beauty: ' + npc.beauty + ', Relationship: '+ npc.relationship+' ' + ((npc.virgin && !npc.gender) ? ', (Virgin)' : '') + '" data-balloon-pos="up-left"><strong>' + npc.name + '</strong></span></span>';
};

/* Hover text for a sick NPC: what is wrong and how long until recovery (used in the hospital list) */
setup.sickTooltip = function (npc) {
    const sick = npc.sick ?? {};
    const desc = String(sick.desc || 'Sick');
    const days = Math.max(0, Number(sick.days) || 0);
    const left = days === 1 ? '1 day left to recover' : days + ' days left to recover';
    return desc.charAt(0).toUpperCase() + desc.slice(1) + ', ' + left;
};

setup.sickDisplayName = function (npc) {
    var _style = '';
    if (npc.color) {
        _style += 'color: ' + npc.color;
    }
    return '<span class="gender-' + setup.genderClass(npc) + '" style="' + _style + '"><span class="glyph" data-balloon-length="medium" aria-label="' + setup.sickTooltip(npc).replace(/"/g, '&quot;') + '" data-balloon-pos="up-left"><strong>' + npc.name + '</strong></span></span>';
};

/* Bold line for event outcomes: where a newly sick/injured NPC is recovering (hospital if built) and for how long */
setup.recoveryNote = function (npc) {
    const days = Math.max(0, Number(npc?.sick?.days) || 0);
    const where = variables().game?.location?.hospital ? 'in the hospital' : 'at home';
    return '<strong>' + npc.name + ' is recovering ' + where + ' and will need ' + days + (days === 1 ? ' day' : ' days')
        + ' before ' + setup.pronounceWhat(npc) + ' is back on ' + setup.pronounceWhos(npc) + ' feet.</strong>';
};

setup.getNpcByKey = function (key) {
    var splitKey = key.split(':');
    if (splitKey[0] === 'guest') {
        return variables().guests[splitKey[1]];
    } else if (splitKey[0] === 'slave') {
        return variables().slaves[splitKey[1]];
    }

    return '???';
};

setup.sortObjectKeysDescending = function(obj) {
    const sortedKeys = Object.keys(obj).map(Number).sort((a, b) => b - a);

    const sortedObject = {};
    for (const key of sortedKeys) {
        sortedObject[key] = obj[key];
    }

    return sortedObject;
};

setup.getHornyPersons = function (persons) {
    var hornyPersons = {};
    for (var i = 0; i < persons.length; i++) {
        if (setup.getAge(persons[i]) >= 18 && persons[i].horny >= 80) {
            if (typeof hornyPersons[persons[i].gender] === 'undefined') {
                hornyPersons[persons[i].gender] = [];
            }
            hornyPersons[persons[i].gender].push(i);
        }
    }

    return hornyPersons;
};

setup.decrypt = function(encryptedText) {
    const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
    let decrypted = "";

    for (let char of encryptedText) {
        const lower = char.toLowerCase();
        const index = alphabet.indexOf(lower);
        if (index === -1) {
            decrypted += char;
            continue;
        }
        const newIndex = (index - 1 + 36) % 36;
        const newChar = alphabet[newIndex];
        decrypted += newChar;
    }
    return decrypted;
};

setup.getRandomElement = function(items) {
    return items[Math.floor(Math.random()*items.length)];
};

setup.getRandomElements = function(list, count) {
    return setup.npcs.pick(list, count);
};

setup.commonValues = function(allArrays) {
	var array = allArrays[0] ?? [];
	var length = allArrays.length;
	for (var i = 1; i < length; i++) {
		array = array.filter(value => allArrays[i].includes(value));
	}
    return array;
};

setup.distinctValues = function(allArrays) {
	var array = [];
	var length = allArrays.length;

	for (var i = 0; i < length; i++) {
        var arrayLength = allArrays[i].length;

        for (var j = 0; j < arrayLength; j++) {
            var value = allArrays[i][j];

            if (!array.includes(value)){
                array.push(value);
            }
        }   
    }
    return array;
};

setup.propertyMatchIndexes = function(array, property, value = true, operator = '==') {
	if (operator == '==') {
		array = array.map((item, i) => (item[property] ?? false) == value ? i : -1);
	} else if (operator == '!=') {
		array = array.map((item, i) => (item[property] ?? false) != value ? i : -1);
	} else if (operator == '>') {
		array = array.map((item, i) => (item[property] ?? false) > value ? i : -1);
	} else if (operator == '<') {
		array = array.map((item, i) => (item[property] ?? false) < value ? i : -1);
	} else if (operator == '>=') {
		array = array.map((item, i) => (item[property] ?? false) >= value ? i : -1);
	} else if (operator == '<=') {
		array = array.map((item, i) => (item[property] ?? false) <= value ? i : -1);
	} else if (operator == 'includes') {
		array = array.map((item, i) => (item[property] ?? []).includes(value) ? i : -1);
	} else if (operator == '!includes') {
		array = array.map((item, i) => !(item[property] ?? []).includes(value) ? i : -1);
	} else {
		array = [];
	}
    return array.filter(index => index !== -1);
};

/* Shuffles array in place. Kept for runtime-loaded scripts; game code uses setup.npcs.shuffled (a copy) or
   setup.npcs.pick. */
function shuffle(array) {
	for (let i = array.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[array[i], array[j]] = [array[j], array[i]];
	}

	return array;
};

setup.shuffling = function(array) {
	return shuffle(array);
};

/* convert map.keys() to a regular list since sugarcube is stupid when it comess to Map */
setup.mapKeys2list = function(map) {
    const list = [];
    for(const key of map.keys()) {
        list.push(key);
    };
    return list;
};

/*
    chapel, simple inventory lacks hasTag(), hasAnyTag() but have the parameter tags
    - _item.hasTag(tag) <=> _item.tags.includes(tag)
    - _item.hasAnyTag(tag) <=> setup.includesAny(_item.tags, tags)
    - _item.hasAllTag(tag) <=> setup.includesAll(_item.tags, tags)

    Of course these utility functions will work for any arrrays

    My mistake? - manual says function exists...
    No, old version of simple inventory code
*/

setup.includesAny = function(have, want) {
    return want.some(i => have.includes(i));
};
setup.includesAll = function(have, want) {
    return want.every(i => have.includes(i));
}; 

/** Percent chance that person agrees to sex with a partner of gender (default 1: the MC); rules in setup.npcs.mcAttraction. */
setup.sexChance = function (person, gender = 1, beauty) {
    /* asked by the MC (no beauty given): Smooth Talker perk adds on top */
    /* never past a real blocker (married, incest policy, orientation): those stay as they are */
    if (beauty === undefined && setup.perks.val('smooth_talker')) {
        const base = setup.sexChance(person, gender, Number(person.relationship) || 0);
        if (base >= 100 || setup.npcs.mcAttraction(person, gender).blocker) return base;
        return Math.min(100, base + setup.perks.val('smooth_talker'));
    }
    const appeal = (beauty ?? person.relationship);
    const { blocker, reason } = setup.npcs.mcAttraction(person, gender);

    if (blocker === 'incest' || blocker === 'married') {
        return Math.floor(Math.max(person.sub, person.drunk ?? 0) / 2);
    } else if (reason === 'nymphomaniac') {
        return 100;
    } else if (reason === 'ex') {
        return Math.floor(Math.max(person.relationship, person.horny ?? 0, person.drunk ?? 0));
    } else if (blocker === 'orientation') {
        return Math.floor(Math.max(person.sub, person.drunk ?? 0, person.horny ?? 0) / 2);
    } else {
        return Math.max(appeal, person.horny, person.sub, person.drunk ?? 0);
    }
};

setup.suicideChance = function (person) {
    var happy = Math.max(-100, Math.min(100, person.happy));
    var sub = Math.max(0, Math.min(100, person.sub));

    if (happy >= 0) {
        return 0;
    }

    let baseChance = -happy;
    let subMultiplier = 1 - sub / 100;
    let finalChance = Math.max(2, Math.min(100, baseChance * subMultiplier));

    return finalChance;
  }

  setup.formatDate = function (date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  
  setup.formatDateToObject = function (date) {
    const [year, month, day] = date.split('-').map(Number);
    return new Date(year, month - 1, day); 
  }

  /** Second argument for pregnancy rolls where someone other than the MC is the father (clients, crowds, strangers). */
  setup.NOT_MC_FATHER = Object.freeze({ id: 'not_mc' });

  // options.procedure: Laura's artificial insemination (setup.labInsemination), which doesn't need her to have had sex
  // and doesn't get the MC's fertility potion bonus
  setup.pregnancyChance = function (person, father, options) {
    var procedure = !!(options && options.procedure);
    // the MC is the father when none is given (or father is the MC object / 'mc'); the potion and Virile only work for him
    var mcFather = !father || father === 'mc' || father.id === 'mc';
    if (mcFather && setup.perks.rank('virile') && variables().player.fertilityMode === 'none') return false; /* Virile perk */
    // A feral nun sensed she is ovulating today (Church encounter - feral fertile); noted before any early return
    var ovulating = setup.churchEncounters.fertileToday(person);
    if (father && (father.traits ?? []).includes('infertile')) return false;
    var chance = 0;
    var infertile = (person.traits ?? []).includes('infertile');
    if (infertile || person.sexChanged) {
        return chance;
    }
    var age = setup.getAge(person);
    var breeder = (person.traits ?? []).includes('breeder');

    if(typeof person.pregnancy !== 'undefined' || person.gender || (person.virgin && !procedure)) {
        return 0;
    }

    // Octavia's warriors skip the overnight pregnancy tick, so they can't conceive (matches copies like $tmpGirl by id)
    const warriors = variables().characters?.octavia?.quests?.warriors ?? [];
    if (person.id && warriors.some(w => w && w.id === person.id)) {
        return 0;
    }

    if(age < 18) {
        return 0;
    } else if(age < 25) {
        chance = 30;
    } else if(age < 40) {
        chance = 20;
    } else if(age < 60) {
        chance = 10;
    } else {
        chance = 2;
    }

    if(breeder) {
        chance = Math.min(100, chance*2);
    }

    if(mcFather && !procedure && setup.conditionHas('fertility')) {
        chance = Math.min(100, chance*2);
    }

    if(mcFather && setup.perks.rank('virile') && variables().player.fertilityMode === 'boosted') {
        chance = Math.min(100, chance*2); /* Virile perk */
    }

    if(ovulating) {
        chance = Math.min(100, chance*2);
    }

    return setup.percentageChance(chance);
};

// Returns trimester label and progress percentage (out of ~260 days to birth).
setup.pregnancyStage = function(days) {
    const pct = Math.min(Math.round(days / 260 * 100), 99);
    if (days < 90)  return { label: '1st trimester', pct };
    if (days < 180) return { label: '2nd trimester', pct };
    return               { label: '3rd trimester',  pct };
};

setup.canGetPregnant = function(person) {
    if ((person.traits ?? []).includes('infertile') || person.sexChanged) return false;
    if (typeof person.pregnancy !== 'undefined' || person.gender) return false;
    return setup.getAge(person) >= 18;
};

setup.drink = function (person, glass = 1, alcohol = 25) {
    alcohol = Math.max(alcohol + window.randomInteger(0, 5) - window.randomInteger(0, 5), 0);
    var likesAlcohol = (person.likes ?? []).includes('alcohol') ? 0.5 : 0;
    var tolerance = Math.min((person.drinkCount ?? 0) / 30, 1.0);
    var resistance = 1 + likesAlcohol + tolerance;
    person.drunk = (person.drunk ?? 0) + Math.round(glass * alcohol / resistance);
    if (glass > 0) person.drunk += setup.xanaxDrunkBonus(person); // on xanax, it hits harder (js/npc/inventory.js)
    person.drinkCount = (person.drinkCount ?? 0) + glass;

	return person;
};

setup.drunkDescription = function (person) {
    const desc = ['buzzed', 'euphoric', 'tipsy', 'drunk'];
    var drunk = person.drunk ?? 0;
    var state = Math.floor((drunk - 1) / 25);

    if (drunk == 0) {
        return 'sober';
    } else if (drunk > 100) {
        return 'wasted';
    } else {
        return desc[state];
    }
};

window.openTab = function(evt, name) {
    var i, tabcontent, tablinks;
  
    tabcontent = document.getElementsByClassName("tabcontent");
    for (i = 0; i < tabcontent.length; i++) {
      tabcontent[i].style.display = "none";
    }
  
    tablinks = document.getElementsByClassName("tablinks");
    for (i = 0; i < tablinks.length; i++) {
      tablinks[i].className = tablinks[i].className.replace(" active", "");
    }
  
    document.getElementById(name).style.display = "block";
    evt.currentTarget.className += " active";
  }

  /**
   * pretty prints a fractional number
   * @param   {Number} n         fractional number to pretty print
   * @param   {Number} divisor   
   * @returns {String}           pretty print version of n
   */
setup.ppFraction = function(n, divisor = 3) {
    const intPart  = Math.trunc(n);
    const quotient = Math.abs(n - intPart);
    const dividend = Math.round(quotient*divisor);
    const fractext = dividend ? '&nbsp;<span class="frac"><sup>' + dividend  + '</sup><span>&frasl;</span><sub>' + divisor + '</sub></span>': '';
    const inttext =  intPart  ? intPart : dividend ? '' : 0;
    return inttext + fractext;
}

setup.getKeyByValue = function(object, value) {
    return Object.keys(object).find(key => object[key] === value);
  }


setup.extendPack = function(obj1, obj2) {
    let merged = {};

    for (let key in obj1) {
        if (obj1.hasOwnProperty(key)) {
            if (Array.isArray(obj1[key]) && Array.isArray(obj2[key])) {
                merged[key] = Array.from(new Set([...obj1[key], ...obj2[key]]));
            } else if (typeof obj1[key] === 'object' && typeof obj2[key] === 'object') {
                merged[key] = setup.extendPack(obj1[key], obj2[key]);
            } else {
                merged[key] = obj2.hasOwnProperty(key) ? obj2[key] : obj1[key];
            }
        }
    }

    for (let key in obj2) {
        if (obj2.hasOwnProperty(key) && !merged.hasOwnProperty(key)) {
            merged[key] = obj2[key];
        }
    }

    return merged;
}

setup.mergeObjects = function(obj1, obj2, parentPath = '', packName = '') {
    const merged = {};

    for (const key in obj1) {
        if (obj1.hasOwnProperty(key)) {
            if (typeof obj1[key] === 'object' && !Array.isArray(obj1[key])) {
                merged[key] = setup.mergeObjects(obj1[key], obj2[key] || {}, `${parentPath}/${key}`, packName);
            } else {
                merged[key] = obj1[key];
            }
        }
    }

    for (const key in obj2) {
        if (obj2.hasOwnProperty(key)) {
            if (typeof obj2[key] === 'object' && !Array.isArray(obj2[key])) {
                if (!merged.hasOwnProperty(key)) {
                    merged[key] = setup.mergeObjects({}, obj2[key], `${parentPath}/${key}`, packName);
                }
            } else if (Array.isArray(obj2[key])) {
                merged[key] = merged[key] || [];
                obj2[key].forEach(value => {
                    merged[key].push(`${packName}${parentPath}/${key}/${value}`);
                });
            } else {
                merged[key] = obj2[key];
            }
        }
    }

    return merged;
}


window.blackoutScreen = function(duration) {
    let blackoutDiv = document.getElementById('blackout');

    // Create the blackout div if it doesn't exist
    if (!blackoutDiv) {
        blackoutDiv = document.createElement('div');
        blackoutDiv.id = 'blackout';
        document.body.appendChild(blackoutDiv);
    }

    // Show the blackout screen
    blackoutDiv.classList.add('active');

    // Remove the active class after the duration (includes the fade-out time)
    setTimeout(() => {
        blackoutDiv.classList.remove('active');
    }, duration);
};


setup.getDayTimeName = function() {
    let gameDate = variables().gameDate;

    if (gameDate.getHours() > 6 && gameDate.getHours() < 12) {
        return 'morning';
    }
    if (gameDate.getHours() > 6 && gameDate.getHours() < 18) {
        return 'afternoon';
    }
    if (gameDate.getHours() > 6 && gameDate.getHours() < 22) {
        return 'evening';
    }

    return 'night';
};

/* NPC list thumbnails: when a new name is hovered, immediately hide all other
   thumbnails without waiting for the CSS transition delay. */
$(document).on('mouseenter', '.npc-list .item div.tooltip:not(.trait)', function () {
    var thisTip = this.querySelector(':scope > .tooltiptext');
    document.querySelectorAll('.npc-list .item div.tooltip:not(.trait) > .tooltiptext').forEach(function (el) {
        if (el !== thisTip) {
            el.style.transition = 'none';
            el.style.visibility = 'hidden';
            requestAnimationFrame(function () {
                el.style.transition = '';
                el.style.visibility = '';
            });
        }
    });
});
