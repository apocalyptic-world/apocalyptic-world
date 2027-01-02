/**
 * What a husband and wife say during a threesome with the MC (views/npc/fuck/mc_threesome/). A one-on-one scene with
 * the other spouse looking on is setup.cuckReactions (js/cuckReactions.js).
 *
 * Only female + male has a threesome scene for a married couple, and the wife is always $tmpGirl there
 * (setup.sex.threesomeImplemented).
 *   - the husband gets a bubble of his own at HUSBAND_CHANCE percent (Mc threesome fuck). His tone follows
 *     setup.cuckReactions.tier: 'low' competes with the MC, 'mid' is torn, 'high' defers. A feral one shows body language.
 *   - the wife uses WIFE lines at WIFE_CHANCE percent, instead of the ones in Threeactions.
 *
 * KEYS[action] is the key of the lines, 'generic' when missing; 'climax' / 'pre_climax' follow her horny, like
 * Threeactions. %mcName% / %McName% are what the speaker calls the MC, %wife% / %husband% the spouse.
 */
setup.coupleThreesome = {
	HUSBAND_CHANCE: 35,
	WIFE_CHANCE: 50,

	/**
	 * Follows the texts of the scene (threesome_m_… in Texts/female/threesome.js). Not relationshipBetween.groupJoined:
	 * that one counts handjob, bj and the finishes as the MC's alone, but here the husband has his share of them.
	 */
	KEYS: {
		kissing: 'kissing', handjob: 'handjob', bj: 'bj', nipple_lick: 'nipple_lick', bj_b_pussy_lick: 'bj_b_pussy_lick',
		pussy_b_handjob: 'her_on_him', pussy_b_bj: 'her_on_him', anal_b_handjob: 'her_on_him', anal_b_bj: 'her_on_him',
		pussy_b_anal: 'double', pussy_b_pussy: 'double', anal_b_pussy: 'double', anal_b_anal: 'double',
		pussy: 'pussy', pussy_lick: 'pussy_lick', pussy_fingering: 'pussy_lick', titjob: 'titjob',
		anal: 'anal', anal_fingering: 'anal', anal_fisting: 'anal',
		cum_in_pussy: 'cum_in_pussy', double_cum: 'double_cum', cum_in_ass: 'finish', cum_in_mouth: 'finish',
		cum_on_ass: 'finish', cum_on_back: 'finish', cum_on_face: 'finish', cum_on_stomach: 'finish', cum_on_tits: 'finish'
	},

	/** Keys of the acts between the MC and her alone: her husband is next to them, waiting for his turn */
	WATCHING: ['pussy', 'pussy_lick', 'anal', 'titjob', 'cum_in_pussy'],

	/** Are these two threesome partners wife and husband, in that order? */
	isCouple(wife, husband) {
		return wife?.gender === setup.GENDER.WOMAN && husband?.gender === setup.GENDER.MAN && setup.npc.areMarriedToEachOther(wife, husband);
	},

	/** The key of the lines for action; at her climax and just before it, sometimes about that instead */
	key(wife, action) {
		const horny = wife.horny ?? 0;
		if (horny >= 100 && setup.percentageChance(90)) return 'climax';
		if (horny >= 80 && horny < 100 && setup.percentageChance(50)) return 'pre_climax';
		return Object.prototype.hasOwnProperty.call(this.KEYS, action) ? this.KEYS[action] : 'generic';
	},

	/** { text, feral }: what the husband says or does after action */
	husbandReaction(wife, husband, action) {
		const key = this.key(wife, action);
		if ((husband.traits ?? []).includes('feral')) {
			const feralKey = this.WATCHING.includes(key) ? 'watching' : key;
			return { feral: true, text: this.pick(this.HUSBAND_FERAL[feralKey] ?? this.HUSBAND_FERAL.generic) };
		}
		return { feral: false, text: this.fill(this.pick(this.HUSBAND[key][setup.cuckReactions.tier(husband)]), husband, wife, husband) };
	},

	/** What the wife says after action */
	wifeLine(wife, husband, action) {
		return this.fill(this.pick(this.WIFE[this.key(wife, action)]), wife, wife, husband);
	},

	pick(list) {
		return list[Math.floor(Math.random() * list.length)];
	},

	fill(line, speaker, wife, husband) {
		const nameOf = npc => (npc.nickName ?? '') !== '' ? npc.nickName : npc.name;
		return line
			.replace(/%McName%/g, () => setup.npc.mcName(speaker, true))
			.replace(/%mcName%/g, () => setup.npc.mcName(speaker, false))
			.replace(/%wife%/g, () => nameOf(wife))
			.replace(/%husband%/g, () => nameOf(husband));
	},

	HUSBAND_FERAL: {
		climax: [
			"clutches her tightly as she shakes, a low howl building in his chest",
			"buries his face in her neck and growls until she goes limp"
		],
		pre_climax: [
			"pants in time with her, nuzzling at her throat",
			"whines and presses closer, sensing how near she is"
		],
		watching: [
			"crouches beside her, nudging her cheek with his nose while you take her",
			"lets out a low warning growl, then lies down against her side, watching you",
			"rocks impatiently on his haunches, waiting for his turn"
		],
		generic: [
			"growls happily, crowding in against the two of you",
			"sniffs at you, then at her, and huffs in approval",
			"shoulders you aside for a moment, then makes room again"
		]
	},

	HUSBAND: {
		kissing: {
			low: [
				"My turn.  *pulling her back to him* I know how she likes to be kissed.",
				"*watching your mouth on hers* Don't get used to it, %mcName%.",
				"*kissing her harder than you did* ...Beat that."
			],
			mid: [
				"*a little breathless* I can taste you on her lips, %mcName%...",
				"I didn't think I'd like sharing her...  *leaning in again* I might have been wrong.",
				"*quietly* She smiles the same way after both of us..."
			],
			high: [
				"You first, %mcName%.  I'll take what's left.",
				"*smiling* Kiss her again...  she's softer with me after she's had you.",
				"*waiting his turn* Take your time with her, %mcName%.  I don't mind."
			]
		},

		handjob: {
			low: [
				"*through his teeth* She's squeezing mine harder.  Just so you know.",
				"Slower on him, %wife%.  *smirking* I want to last longer than he does.",
				"*glancing across* ...It's not a contest.  *pause* Who's winning?"
			],
			mid: [
				"*glancing over, then away* I shouldn't compare...  *glancing again*",
				"*breath catching* One hand for each of us...  gods, %wife%.",
				"This is the strangest evening of my marriage, %mcName%...  don't anybody stop."
			],
			high: [
				"Use both hands on him, %wife%.  He needs them more than I do.",
				"*admiring* Look at the difference, %mcName%...  no wonder she keeps looking at yours.",
				"*softly* I'm happy with whatever attention she has left."
			]
		},

		bj: {
			low: [
				"*hand in her hair* Back to me now, %wife%.  He's had long enough.",
				"I know that thing she does with her tongue, %mcName%.  *smugly* I taught her.",
				"*counting under his breath* ...That was longer than my turn."
			],
			mid: [
				"*swallowing* From you straight to me...  I should mind that.  Why don't I mind that?",
				"*groaning* She's never this eager when it's just the two of us...",
				"*watching her go back to you* I actually miss her already..."
			],
			high: [
				"Go back to him, %wife%.  I can wait.",
				"*eagerly* She can barely fit you, %mcName%...  with me she doesn't even have to try.",
				"*stroking her hair* Good girl...  him first, always."
			]
		},

		nipple_lick: {
			low: [
				"That one's mine, %mcName%.  *takes the other side*",
				"She likes teeth.  Gently.  *looking up* You didn't know that, did you?"
			],
			mid: [
				"*murmuring against her skin* She's arching for both of us...",
				"One each...  *laughing nervously* this is easier than I expected, %mcName%."
			],
			high: [
				"Pick the side you like, %mcName%.  I'll take the other.",
				"*between kisses* She's shivering...  that's you, %mcName%, not me."
			]
		},

		bj_b_pussy_lick: {
			low: [
				"*looking up from between her thighs* Hear that moan?  That's me, not you.",
				"*wiping his chin* I know exactly where to lick, %mcName%.  Keep her mouth busy."
			],
			mid: [
				"*lifting his head* She gets wetter when she sucks you...  I can taste it.",
				"*breathing hard* I'm down here, and I still can't stop looking up at you two..."
			],
			high: [
				"*muffled* I'll get her ready for you, %mcName%...",
				"*lifting his head for a moment* She's dripping, %mcName%.  All that from having you in her mouth."
			]
		},

		her_on_him: {
			low: [
				"*gripping her shoulder* Eyes on me, %wife%.  I'm still your husband.",
				"Go on, %mcName%, do your best.  *smirking* She's still taking care of me.",
				"*tense* She's losing her rhythm...  stop distracting her, %mcName%."
			],
			mid: [
				"*gasping* Every time you push into her, I feel it, %mcName%...",
				"*looking at you over her back* This is...  *swallowing* this is really happening.",
				"*groaning* She moans around you being inside her, and I get to feel it..."
			],
			high: [
				"Don't worry about me, %wife%...  you just enjoy him.",
				"*breathless* Harder, %mcName%...  I love how she forgets about me when you do that.",
				"*smiling down at her* You can stop if he's too much for you, love.  I understand."
			]
		},

		double: {
			low: [
				"*gritting his teeth* I'm not slowing down first, %mcName%.",
				"There's not much room in here with you, %mcName%.  *thrusting* I'm not leaving.",
				"She's my wife.  *panting* I can keep up."
			],
			mid: [
				"*gasping* I can feel you moving in her, %mcName%...  gods...",
				"*breathless* We're...  we're both inside my wife.  *shuddering* Don't stop.",
				"*finding your rhythm* Like this?  You, then me...  oh..."
			],
			high: [
				"You set the pace, %mcName%.  I'll follow.",
				"*trembling* You take up all the room in her...  I can hardly fit, and I love it.",
				"*panting* She feels so much tighter with you in there, %mcName%...  thank you."
			]
		},

		pussy: {
			low: [
				"*stroking himself, eyes narrowed* Enjoy it, %mcName%.  I'm next.",
				"Not like that.  *impatiently* She likes it slower at the start.",
				"*kneeling beside her, jaw tight* Look at me, %wife%.  Not at him."
			],
			mid: [
				"*holding her hand while you take her* Is it good, love?  *quietly* It looks good.",
				"I should be jealous...  *stroking himself* I think I am.  Don't stop.",
				"*close beside her* I've never seen her face from this side..."
			],
			high: [
				"*holding her legs open for you* Deeper, %mcName%...  she can take it.",
				"*kissing her forehead* Forget I'm here, %wife%...  just feel him.",
				"*breathless* I got the best seat in the house, %mcName%."
			]
		},

		pussy_lick: {
			low: [
				"Move over, %mcName%, I'll show you how it's done.",
				"*arms folded* A little to the left.  *grudgingly* ...Fine, there.  You found it."
			],
			mid: [
				"*leaning in to see* What are you doing to make her squirm like that?",
				"*stroking her arm* Listen to her...  and we've only just started."
			],
			high: [
				"*holding her still for you* There, %mcName%...  that's her favorite spot.  You found it faster than I did.",
				"*whispering to her* Let him hear you, %wife%.  Don't be shy because of me."
			]
		},

		anal: {
			low: [
				"*frowning* We usually need a birthday for that.",
				"Easy, %mcName%.  *taking her hand* She has to live with me tomorrow."
			],
			mid: [
				"*wide-eyed, right beside her* You're taking him there?  All right, love...  breathe...",
				"*stroking her back* I can't believe how calm she is...  I'm not calm at all."
			],
			high: [
				"*spreading her for you* She's all yours, %mcName%.  Every part of her.",
				"*whispering to her* Relax for him, %wife%...  you're doing so well."
			]
		},

		titjob: {
			low: [
				"*watching from beside her* They look better around mine.",
				"*impatiently* Save some room, %mcName%.  I'm still here."
			],
			mid: [
				"*flushed* I married those...  *quietly* and I've never thought of doing that.",
				"*shifting closer* That does look nice, %mcName%..."
			],
			high: [
				"Press them tighter for him, %wife%.  *smiling* There.",
				"*admiring* You make them look small, %mcName%."
			]
		},

		finish: {
			low: [
				"*panting* I finished more.  *looking* ...I think.",
				"*catching his breath* Don't look so pleased, %mcName%.  Half of that is mine."
			],
			mid: [
				"*dazed* I can't even tell which of it is mine...",
				"*panting, laughing* We made a mess of her, %mcName%..."
			],
			high: [
				"*panting* Look how much of it is yours, %mcName%...  mine's hardly worth mentioning.",
				"*softly* You look beautiful wearing both of us, %wife%."
			]
		},

		cum_in_pussy: {
			low: [
				"*tense* Inside her.  Of course.  *moving closer* My turn, then.",
				"If there's a child, %mcName%, it's getting my name."
			],
			mid: [
				"*holding her hand tightly* He's...  he's filling you, isn't he?  I can see it on your face.",
				"*hoarse* I should have said something.  *swallowing* I didn't want to."
			],
			high: [
				"*holding her close as you empty into her* That's it...  take all of him, %wife%.",
				"*eagerly* Leave it in there, %mcName%.  I'd love to have her after you."
			]
		},

		double_cum: {
			low: [
				"*collapsing beside her* Same time.  *panting* That counts as a draw, %mcName%."
			],
			mid: [
				"*shuddering* I felt you cum, %mcName%...  that's what pushed me over...",
				"*dazed* Both of us, at once...  are you all right, love?"
			],
			high: [
				"*trembling* I waited for you, %mcName%...  I'd never finish before you.",
				"*blissful* She's full of both of us...  mostly you."
			]
		},

		climax: {
			low: [
				"*holding her as she shakes* That was me, %mcName%.  *pause* Mostly me.",
				"*jaw tight, stroking her hair* She does that for me too.  Sometimes."
			],
			mid: [
				"*holding her tight* That's it, love...  we've got you.  Both of us.",
				"*amazed* I've never felt her shake that hard...  what did we just do, %mcName%?"
			],
			high: [
				"*holding her while she shakes* All your doing, %mcName%.  I only helped.",
				"*kissing her cheek* Thank him, %wife%.  I never got you there that fast."
			]
		},

		pre_climax: {
			low: [
				"She's close, I know the signs.  *moving in* Let me finish this, %mcName%.",
				"*whispering in her ear* Say my name when you cum, %wife%.  Mine."
			],
			mid: [
				"*breathless* She's almost there, %mcName%...  don't stop, whatever we're doing.",
				"*squeezing her hand* I'm right here, love...  let go."
			],
			high: [
				"*eagerly* She's so close!  Please, %mcName%, finish her!",
				"*whispering to her* Cum for him, love...  don't hold back for my sake."
			]
		},

		generic: {
			low: [
				"My turn.  I know what she likes.",
				"*moving closer to her* Don't forget whose wife she is, %mcName%."
			],
			mid: [
				"I didn't think I'd like sharing her...  *quietly* I do.",
				"*flushed* We should have asked you sooner, %mcName%.  Or never.  I can't decide."
			],
			high: [
				"You lead, %mcName%.  I'll do whatever you two want.",
				"*smiling* I've never seen her this happy."
			]
		}
	},

	WIFE: {
		kissing: [
			"*between kisses* My husband's softer, %mcName%, but you're greedier...  I can't choose.",
			"Mmmm...  *turning from you to %husband%* you'd both better keep practicing.",
			"*lips swollen, smiling* One of you married me, and the other one's kissing me like you did."
		],
		handjob: [
			"*comparing* Sorry, honey...  %mcName% is winning.",
			"*looking from one to the other* My husband in one hand, you in the other...  I should have thought of this years ago.",
			"Hold still, %husband%...  *giggling* you're both twitching."
		],
		bj: [
			"*licking her lips* You taste different, you two...  *winking at %husband%* no, I won't say who's better.",
			"*moving from %husband% to you* Don't pout, honey, I'm coming back.",
			"Mmmh, %mcName%...  My husband never told me sharing would be this much fun."
		],
		nipple_lick: [
			"*a hand in each of your hair* My husband on one side, %mcName% on the other...  mmmhh...",
			"Ahh...  %husband%, watch how he uses his tongue...  *gasping* yes, like that!"
		],
		bj_b_pussy_lick: [
			"*pulling off you with a gasp* %husband%, right there, honey...  *going back down*",
			"*muffled* Mmmhh...  My husband's tongue and your cock, %mcName%...  I'm spoiled."
		],
		her_on_him: [
			"*gasping, still holding on to %husband%* Sorry, honey...  he makes it hard to concentrate...",
			"Ahh, %mcName%!  *looking up at %husband%* Can you feel how he's shaking me, baby?",
			"Mmmhh...  My husband in front, you behind me, %mcName%...  don't either of you stop."
		],
		double: [
			"*crying out* Both of you...  my husband and you, %mcName%...  I'm so full!",
			"*clutching %husband%* Honey, he's so deep...  you both are...  ahh!",
			"Nngh, %mcName%...  %husband%...  don't race each other...  *moaning* or do..."
		],
		pussy: [
			"*reaching for %husband%'s hand* He's so deep, honey...  ahh, hold my hand...",
			"Mmmhh, %mcName%...  *smiling at %husband%* You're learning something, I hope?",
			"Ahh...  My husband's watching you fuck me, %mcName%...  show him how it's done.",
			"*teasing* You're next, %husband%...  if I can still move."
		],
		pussy_lick: [
			"Ahh, %mcName%!  *to %husband%* Are you taking notes, honey?",
			"Mmmhh...  my husband usually gives up by now, %mcName%...  don't you dare."
		],
		anal: [
			"*gripping %husband%'s arm* Easy, %mcName%...  *breathing out* yes...  you never got this far, honey.",
			"Mmmhh, %mcName%...  *to %husband%* Don't look so jealous.  Be nice, and you can try it too."
		],
		titjob: [
			"*pressing them around you* My husband can't stop staring, %mcName%.",
			"*winking at %husband%* You never asked for this, honey.  %McName% didn't have to ask."
		],
		finish: [
			"*laughing, breathless* My husband and %mcName%, all over the place...  you two are washing the sheets.",
			"Mmmhh...  both of you at once...  *smiling at %husband%* you surprised me, honey."
		],
		cum_in_pussy: [
			"*holding %husband%'s gaze* He's cumming inside me, honey...  ahh, so much...",
			"Ohh, %mcName%...  *squeezing %husband%'s hand* My husband's right here, and I still want every drop..."
		],
		double_cum: [
			"*trembling between you* Both of you...  my husband and %mcName%...  I can feel everything...",
			"*breathless* Full of you both...  *kissing %husband%* happy anniversary, honey."
		],
		climax: [
			"YES!  %McName%!  %husband%!  Hold me, honey, I'm CUMMING!",
			"*clinging to %husband%* He's making me cum, baby!  You're BOTH making me cum!",
			"Ahhh!  My husband and you, %mcName%...  oh gods, YES!",
			"*shaking* Look at me, %husband%...  look at me while I cum for him!"
		],
		pre_climax: [
			"*grabbing %husband%'s hand* I'm so close, honey...  don't let %mcName% stop...",
			"Ahh, %mcName%...  my husband knows that look...  *panting* I'm almost there!"
		],
		generic: [
			"*looking from you to %husband%* I'm the luckiest wife in this settlement.",
			"Mmmhh, %mcName%...  My husband and I should invite you more often."
		]
	}
};
