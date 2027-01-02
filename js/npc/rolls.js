/* Random rolls for new NPCs (used by setup.humans, js/npc/humans.js): appearance, sexuality, personality and clothes. */

setup.ageRoll = function() {
	var _ageRoll = window.randomInteger(1, 100);
	var _ageRange = new Array();
	if (_ageRoll <= 55) {
		_ageRange = [18,27];
	} else if (_ageRoll <= 75) {
		_ageRange = [28,37];
	} else if (_ageRoll <= 90) {
		_ageRange = [38,47];
	} else {
		_ageRange = [48,60];
	}
	return window.randomInteger(_ageRange[0], _ageRange[1]);
};

setup.raceRoll = function() {
    var _raceRoll = window.randomInteger(1, 100);
    var _race = '';
    if (_raceRoll <= 35) {
        _race = 'white';
    } else if (_raceRoll <= 55) {
        _race = 'latina';
    } else if (_raceRoll <= 75) {
        _race = 'black';
    } else if (_raceRoll <= 90) {
        _race = 'asian';
    } else {
        _race = 'indian';
    }
    return _race;
};

setup.hairRoll = function(_race, _age, _gender) {
	var _hairRoll = window.randomInteger(1, 100);
	var _hair = '';
	if (['asian', 'black', 'latina', 'indian'].includes(_race) || _hairRoll <= 15) {
		_hair = 'black';
	} else if (_hairRoll <= 50) {
		_hair = 'brown';
	} else if (_hairRoll <= 85) {
		_hair = 'blonde';
	} else {
		_hair = 'ginger';
	}
	if (_age >= 50) {
		_hair = 'gray';
	}
	if (_gender === setup.GENDER.MAN && setup.percentageChance(_age - 10)) {
		_hair = 'bald';
	}
	return _hair;
};

setup.dyeRoll = function(hair) {
	var _dyeRoll = window.randomInteger(1, 100);
	var _hairList = [hair];
	if (_dyeRoll <= 25) {
		_hairList = ['red', 'green', 'blue', 'pink', 'purple', 'white', 'gray'];
	} else if (_dyeRoll <= 50) {
		_hairList = ['ginger', 'blonde'];
	}
	return _hairList[window.randomInteger(0, _hairList.length - 1)];
};

setup.eyesRoll = function(_race, _hair) {
    var _eyesRoll = window.randomInteger(1, 100);
    var _metisRoll = window.randomInteger(1, 100);
    var _eyes = 'brown';

    var eyeColorChances = {
        blonde_ginger: [
            { color: 'gray', chance: 10 },
            { color: 'green', chance: 15 },
            { color: 'hazel', chance: 25 },
            { color: 'blue', chance: 40 },
            { color: 'brown', chance: 100 } // default to brown if no other matches
        ],
        other_hair: [
            { color: 'gray', chance: 10 },
            { color: 'green', chance: 10 },
            { color: 'hazel', chance: 20 },
            { color: 'blue', chance: 20 },
            { color: 'brown', chance: 100 } // default to brown if no other matches
        ]
    };

    var selectedMapping = (['blonde', 'ginger'].includes(_hair)) ? eyeColorChances.blonde_ginger : eyeColorChances.other_hair;

    if (_race === 'white' || _metisRoll <= 30) {
        for (var i = 0; i < selectedMapping.length; i++) {
            if (_eyesRoll <= selectedMapping[i].chance) {
                _eyes = selectedMapping[i].color;
                break;
            }
        }
    }

    return _eyes;
};

setup.orientationRoll = function(gender) {

	if (!settings.gaysEnabled && setup.gender.isMale({ gender })) {
		return 'straight';
	}
	if (!settings.lesbiansEnabled && setup.gender.isFemale({ gender })) {
		return 'straight';
	}
	var _orientationRoll = window.randomInteger(1, 100);

	if (!setup.gender.isTrans({ gender })) {
		if (_orientationRoll <= 70) {
			return 'straight';
		} else if (_orientationRoll <= 75) {
			return setup.gender.isFemale({ gender }) ? 'lesbian' : 'gay';
		} else if (_orientationRoll <= 95) {
			return 'bisexual';
		} else {
			return 'asexual';
		}
	} else {
		if (_orientationRoll <= 20) {
			return 'straight';
		} else if (_orientationRoll <= 50) {
			return setup.gender.isFemale({ gender }) ? 'lesbian' : 'gay';
		} else if (_orientationRoll <= 70) {
			return 'bisexual';
		} else if (_orientationRoll <= 90) {
			return 'pansexual';
		} else {
			return 'asexual';
		}
	}
};

setup.displayOrientation = function(person) {
	if (person.likesGuys == false && person.likesGirls == false && person.likesTGuys == false && person.likesTGirls == false) {
		return 'asexual';
	}
	else if (person.likesGuys == true && person.likesGirls == true && person.likesTGuys == true && person.likesTGirls == true) {
		return 'pansexual';
	}
	else if (person.likesGuys == true && person.likesGirls == true) {
		return 'bisexual';
	}
	else if (setup.gender.isMale(person) && person.likesGirls == true) {
		return 'straight';
	}
	else if (setup.gender.isFemale(person) && person.likesGuys == true) {
		return 'straight';
	}
	else if (setup.gender.isMale(person) && person.likesGuys == true) {
		return 'gay';
	}
	else if (setup.gender.isFemale(person) && person.likesGirls == true) {
		return 'lesbian';
	}

	return 'straight';
};

setup.displayOrientationIcon = function(person) {
	const mapping = {
		asexual: '&#x26B2;',
		pansexual: '&#x26A7;',
		bisexual: 'bi',
		straight: '&#x26A4;',
		gay: '&#x26A3;',
		lesbian: '&#x26A2;'
	};
	const _ori = setup.displayOrientation(person);

	return mapping[_ori] ?? _ori;
}

setup.setSexuality = function(person, orientation) {
	var _orientation = orientation;
	// not setup.gender.isFemale: characters not met yet have no gender when this runs on load, and must stay undecided
	const isFemale = [setup.GENDER.WOMAN, setup.GENDER.TRANS_WOMAN].includes(person.gender);

	if (!settings.gaysEnabled && setup.gender.isMale(person)) {
		_orientation = 'straight';
	}
	if (!settings.lesbiansEnabled && isFemale) {
		_orientation = 'straight';
	}

	person.likesGuys = false;
	person.likesGirls = false;
	person.likesTGuys = false;
	person.likesTGirls = false;
	person.guys = 0;
	person.girls = 0;
	person.tguys = 0;
	person.tgirls = 0;
	person.anal = 0;
	person.bj = 0;
	person.dp = 0;

	if (setup.humans.has(person.gender, 'pussy')) {
		person.pussy = 0;
	}

	if (_orientation == 'bisexual') {
		person.likesGuys = true;
		person.likesGirls = true;
		person.likesTGuys = setup.percentageChance(60);
		person.likesTGirls = setup.percentageChance(60);
	}
	else if (_orientation == 'lesbian') {
		person.likesGirls = true;
		person.likesTGuys = setup.percentageChance(15);
		person.likesTGirls = setup.percentageChance(30);
	}
	else if (_orientation == 'gay') {
		person.likesGuys = true;
		person.likesTGuys = setup.percentageChance(30);
		person.likesTGirls = setup.percentageChance(15);
	}
	else if (isFemale && _orientation == 'straight') {
		person.likesGuys = true;
		person.likesTGuys = setup.percentageChance(10);
	}
	else if (setup.gender.isMale(person) && _orientation == 'straight') {
		person.likesGirls = true;
		person.likesTGirls = setup.percentageChance(10);
	}
	else if (_orientation == 'pansexual') {
		person.likesGuys = true;
		person.likesGirls = true;
		person.likesTGuys = true;
		person.likesTGirls = true;
	}

	if (!settings.transEnabled) {
		person.likesTGuys = false;
		person.likesTGirls = false;
	}

	if (person.likesGuys) {
		person.guys = window.randomInteger(2, 20);
	}

	if (person.likesGirls) {
		person.girls = window.randomInteger(2, 20);
	}

	if (person.likesTGuys && setup.percentageChance(50)) {
		person.tguys = window.randomInteger(1, 5);
	}

	if (person.likesTGirls && setup.percentageChance(50)) {
		person.tgirls = window.randomInteger(1, 5);
	}

	if (person.likesGuys) {
		person.bj = window.randomInteger(10, 30);
		person.dp = window.randomInteger(0, 20);
	}

	if (person.likesTGirls && setup.percentageChance(25)) {
		person.bj = window.randomInteger(10, 30);
		person.dp = window.randomInteger(0, 20);
	}

	if (setup.humans.has(person.gender, 'pussy') && _orientation !== 'asexual') {
		person.pussy = window.randomInteger(10, 30);
	}

	if (person.gender !== setup.GENDER.MAN && _orientation !== 'asexual' && setup.percentageChance(50)) {
		person.anal = window.randomInteger(5, 20);
	}

	if (person.gender === setup.GENDER.MAN && _orientation !== 'straight' && _orientation !== 'asexual' && setup.percentageChance(50)) {
		person.anal = window.randomInteger(5, 20);
	}

	if (person.gender === setup.GENDER.MAN && _orientation == 'straight' && setup.percentageChance(10)) {
		person.anal = window.randomInteger(5, 20);
	}

	return person;
};

setup.setToVirgin = function(person) {
	person.guys = 0;
	person.girls = 0;
	person.tguys = 0;
	person.tgirls = 0;

	person.anal = 0;
	person.bj = 0;
	person.dp = 0;

	if (setup.humans.has(person.gender, 'pussy')) {
		person.virgin = true;
		person.pussy = 0;
		delete person.pregnancy;
		delete person.pregnancy_father;
	}

	return person;
};

setup.likesGender = function(person, gender = 1) {
	return [person.likesGirls,
	person.likesGuys,
	person.likesTGirls,
	person.likesTGuys][gender];
};

setup.personalityTraits = function(count = 1) {
	/* One random trait from each axis (setup.personality.axes), then keep `count` of those, so no two share an axis. */
	var traits = setup.npcs.shuffled(setup.personality.axes.map(axis => setup.getRandomElement(axis.traits)));

	return traits.slice(0, count).sort();
};


setup.npcClothes = {
	mask: [1],
	top: setup.range(1, 12),
	bot: setup.range(1, 3),
	panties: setup.range(1, 4),
	neck: setup.range(1, 1),
    accessories: setup.range(1,3),
    shoes: setup.range(1, 4)
};

setup.npcMaleClothes = {
	mask: [1],
	panties: [1],
	top: [1],
	bot: [1]
};

setup.getRandomNpcClothes = function(npc)
{
	if (setup.gender.isMale(npc)) {
		return {
			mask: setup.percentageChance(15) ? setup.getRandomElement(setup.npcMaleClothes.mask) : null,
			panties: setup.getRandomElement(setup.npcMaleClothes.panties),
			top: setup.getRandomElement(setup.npcMaleClothes.top),
			bot: setup.getRandomElement(setup.npcMaleClothes.bot)
		};
	}

	if (setup.gender.parse(npc.gender) === null) {
		return null;
	}

	return {
		mask: setup.percentageChance(15) ? setup.getRandomElement(setup.npcClothes.mask) : null,
		top: setup.getRandomElement(setup.npcClothes.top),
		bot: setup.percentageChance(70) ?
			setup.getRandomElement(setup.npcClothes.bot) :
			null,
		panties: setup.percentageChance(90) ?
			setup.getRandomElement(setup.npcClothes.panties) :
			null,
		accessories: setup.percentageChance(20) ?
			setup.getRandomElement(setup.npcClothes.accessories) :
			null,
		shoes: setup.percentageChance(90) ?
			setup.getRandomElement(setup.npcClothes.shoes) :
			null,
	};
};
