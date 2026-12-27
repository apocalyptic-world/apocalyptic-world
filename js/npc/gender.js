/* Gender: the values, checks for the common groups, the repair of old saves, and labels (class, description, path). */

/**
 * The values of npc.gender. The numbers are in every save and in runtime-loaded scripts (js/actions.js, packs/), so
 * they never change. Use these instead of raw numbers: npc.gender === setup.GENDER.MAN
 */
Object.defineProperty(setup, 'GENDER', {
	value: Object.freeze({ WOMAN: 0, MAN: 1, TRANS_WOMAN: 2, TRANS_MAN: 3 }),
	enumerable: true
});

/**
 * Checks for the common groups. Someone without a gender counts as a woman, as !npc.gender always did. For body parts
 * use setup.humans.has(gender, part) or setup.sexActs.hasPussy / hasCock / hasBreasts instead.
 */
setup.gender = {
	/** The person's gender as a setup.GENDER value. The MC has no gender field: he is a man. */
	of: function(npc) {
		return this.parse(npc?.gender) ?? (npc?.id === 'mc' ? setup.GENDER.MAN : setup.GENDER.WOMAN);
	},

	/** Women and trans women ("she"). */
	isFemale: function(npc) {
		return [setup.GENDER.WOMAN, setup.GENDER.TRANS_WOMAN].includes(this.of(npc));
	},

	/** Men and trans men ("he"). */
	isMale: function(npc) {
		return !this.isFemale(npc);
	},

	/** Women, trans women not included (what !npc.gender means). */
	isCisWoman: function(npc) {
		return this.of(npc) === setup.GENDER.WOMAN;
	},

	/** Trans women and trans men. */
	isTrans: function(npc) {
		return [setup.GENDER.TRANS_WOMAN, setup.GENDER.TRANS_MAN].includes(this.of(npc));
	},

	/** A gender value from a number or its text ('1', in some old saves); null for anything else. */
	parse: function(value) {
		const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
		return Object.values(setup.GENDER).includes(number) ? number : null;
	},

	/* ---------- old saves: people without a gender ---------- */

	/* Men of the story who were created without a gender; their names aren't in the name lists */
	STORY_MEN: Object.freeze(['vincent', 'dom', 'rodger', 'boris', 'negan']),

	/** 'female' or 'male' when the name is in only one of the name lists (js/npcNames.js), else null. */
	nameSex: function(name) {
		const female = setup.npcFemaleNames.includes(name);
		return female === setup.npcMaleNames.includes(name) ? null : female ? 'female' : 'male';
	},

	/**
	 * Best guess for someone whose gender is missing, from their name and body; null when nothing tells.
	 * Trans women have names from the female list and trans men from the male one, so only the body can tell them apart.
	 * Breasts are no evidence: the sex change surgery and an old migration gave them to men too.
	 */
	guess: function(npc) {
		const G = setup.GENDER;
		if (this.STORY_MEN.includes(npc.id) || this.STORY_MEN.includes(String(npc.name).toLowerCase())) {
			return G.MAN;
		}
		const nameSex = this.nameSex(npc.name);
		if (typeof npc.pregnancy !== 'undefined') {
			return nameSex === 'male' ? G.TRANS_MAN : G.WOMAN;
		}
		if (npc.dick) {
			return nameSex === 'female' ? G.TRANS_WOMAN : G.MAN;
		}
		if (nameSex === 'male') {
			return npc.pussy > 0 ? G.TRANS_MAN : G.MAN; /* pussy = 0 is no evidence: boys used to be born with it */
		}
		if (nameSex === 'female') {
			return G.WOMAN;
		}
		return (npc.family?.wives ?? []).length > 0 ? G.MAN : null;
	},

	/**
	 * Makes npc.gender a setup.GENDER value: '1' becomes 1, and a missing or broken one is guessed (a woman when
	 * nothing tells). Returns null when it was fine, else { name, gender, how: 'converted' | 'guessed' | 'default' }.
	 */
	repair: function(npc) {
		const parsed = this.parse(npc.gender);
		if (parsed !== null && parsed === npc.gender) {
			return null;
		}
		const guessed = parsed ?? this.guess(npc);
		npc.gender = guessed ?? setup.GENDER.WOMAN;
		return { name: npc.name, gender: npc.gender, how: parsed !== null ? 'converted' : guessed !== null ? 'guessed' : 'default' };
	},

	/** Everyone in a save's story variables; characters not met yet and the horse have no name and are left out. */
	peopleIn: function(v) {
		return [
			...(v.guests ?? []), ...(v.slaves ?? []), ...(v.nursery ?? []), ...(v.wanted ?? []),
			...Object.values(v.characters ?? {}), ...(v.characters?.octavia?.quests?.warriors ?? []),
			v.tmpGirl, v.tmpGirl2, v.tmpGirl3, v.tmpGuy
		].filter(npc => npc && typeof npc === 'object' && npc.name);
	},

	/** On load: repairs everyone in every history moment, and lists the changes in the browser console. */
	repairSave: function(history) {
		const changes = new Map();
		for (const moment of history) {
			for (const npc of this.peopleIn(moment.variables ?? {})) {
				const change = this.repair(npc);
				if (change) changes.set(npc.id ?? npc.name, change);
			}
		}
		for (const change of changes.values()) {
			console.warn('[AW] ' + change.name + ' had no valid gender; now ' + setup.genderDescription(change) + ' (' + change.how + ')');
		}
		return Array.from(changes.values());
	}
};

/* ---------- labels ---------- */

setup.genderClass = function(person) {
	const _mapping = [
		'girl',
		'guy',
		'tgirl',
		'tguy'
	];

	return _mapping[person.gender];
};

setup.genderDescription = function(person) {
	const _mapping = [
		'woman',
		'man',
		'trans woman',
		'trans man'
	];

	return _mapping[person.gender];
};

setup.genderPath = function(person) {
	return setup.genderPathByValue(person.gender);
};

setup.genderPathByValue = function (value)
{
	const _mapping = [
		'female',
		'male',
		'transfemale',
		'transmale'
	];

	return _mapping[value];
}

/* setup.npc part: gender name of an NPC (setup.npc is spread over js/npc/*.js; Object.assign so load order does not matter) */
Object.assign(setup.npc ??= {}, {
	getGenderAsName: function(npc)
	{
		const _genders = [
			'female',
			'male',
			'transfemale',
			'transmale'
		]

		return _genders[npc.gender] ?? 'unknown';
	}
});
