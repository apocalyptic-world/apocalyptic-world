/**
 * collection of tools for the $player in one "namespace"
 */
setup.player = {
    /**
     * Percent chance that npc accepts the MC's invite to move in, from her relationship, the MC's reputation and
     * companions (see setup.npcs.inviteChance). refused: true when she won't come whatever happens (e.g. raped).
     * Uses the dice already rolled by meetStranger for this NPC, and the food bonus if the MC fed her.
     */
    inviteChance: function (npc, refused = false) {
        const player = variables().player;
        const meeting = setup.player.strangerMeeting(npc);
        return setup.npcs.inviteChance({
            relationship: npc?.relationship ?? 0,
            reputation: player.reputation ?? 0,
            companions: player.companions,
            refused: Boolean(refused),
            bonus: meeting?.gaveFood ? setup.npcs.INVITE.gaveFoodBonus : 0,
            meeting
        });
    },

    /**
     * Call when the MC meets a stranger who can be invited (right after <<newgirl>> etc.). Rolls whether she has heard
     * of the MC and whether a companion vouches for the MC, and keeps the result in $strangerMeeting:
     *   { npcId, heardOfYou, companionVouched, gaveFood, shown }
     * <<strangerMeetText>> prints it once; rollInvite uses it up when the invite is accepted.
     */
    meetStranger: function (npc) {
        const player = variables().player;
        const meeting = setup.npcs.rollStrangerMeeting({ reputation: player.reputation ?? 0, companions: player.companions });
        variables().strangerMeeting = { npcId: npc?.id ?? null, ...meeting, gaveFood: false, shown: false };
        return variables().strangerMeeting;
    },

    /**
     * The $strangerMeeting of npc (compared by id, so $tmpGirl copies work), or null. Also null once npc lives in the
     * settlement ($guests, $slaves, $nursery): a stranger who refused the invite keeps the meeting (see rollInvite), and
     * without this a capture or a later invite would keep the stranger lines in Talk until the next stranger is met.
     */
    strangerMeeting: function (npc) {
        const v = variables();
        const meeting = v.strangerMeeting;
        if (!meeting || npc?.id == null || meeting.npcId !== npc.id) {
            return null;
        }
        const settled = [v.guests, v.slaves, v.nursery].some(list => (list ?? []).some(n => n?.id === npc.id));
        return settled ? null : meeting;
    },

    /**
     * Rolls whether npc accepts the invite to move in (inviteChance). Returns true for yes, and then $strangerMeeting
     * is used up; after a no it stays, so Talk keeps the stranger lines (the invite link doesn't come back) until
     * she joins the settlement some other way (strangerMeeting) or the next stranger is met.
     * Used by <<inviteAccept>> / <<inviteRefusal>> callers.
     */
    rollInvite: function (npc, refused = false, rng = Math.random) {
        const yes = rng() * 100 < setup.player.inviteChance(npc, refused);
        if (yes) {
            delete variables().strangerMeeting;
        }
        return yes;
    },

    /** The MC's reputation tier: 'unknown', 'rumoured', 'known', 'renowned' or 'legend' (setup.strangerDialog.TIERS). */
    reputationTier: function () {
        return setup.strangerDialog.tierOf(variables().player?.reputation ?? 0);
    },

    isRecognized: function() {
        let recognitionPercentage;
        let recognitionPercentageReputation = 0;

        const fighterRank = variables().player.fighter_rank ?? 0;
        if (fighterRank <= 40) {
            recognitionPercentage = 60;
        } else if (fighterRank <= 50) {
            recognitionPercentage = 50;
        } else if (fighterRank <= 60) {
            recognitionPercentage = 40;
        } else if (fighterRank <= 70) {
            recognitionPercentage = 30;
        } else if (fighterRank <= 80) {
            recognitionPercentage = 20;
        } else if (fighterRank <= 90) {
            recognitionPercentage = 10;
        } else {
            recognitionPercentage = 0;
        }
        
        if (variables().player.reputation && variables().player.reputation > 0) {
            recognitionPercentageReputation = Math.floor(variables().player.reputation / 2);
        }

        return setup.percentageChance(Math.max(recognitionPercentage, recognitionPercentageReputation));
    },

    /**
     * check and updates the player family tree
     */
    updateFamily: function(childmothers = false) {
        const player = variables().player;
        const npcs = (variables().slaves ?? []).concat((variables().guests ?? []), (variables().nursery ?? []), Object.values(variables().characters ?? {}));
        player.family ??= {};

        for (const npc of npcs) {
            if(npc.id && (npc?.family?.father ?? '') === 'mc') {
                if(!((player?.family?.kids ?? []).includes(npc.id))) {
					player.family.kids ??= [];
					player.family.kids.push(npc.id);
                } 

                // mothers to your children
                const motherID = npc.family.mother ?? '';
                if (motherID && childmothers && !((player?.family?.childmothers ?? []).includes(motherID))) {
					player.family.childmothers ??= [];
					player.family.childmothers.push(motherID);                    
                }
            }
            if(npc.id && (npc?.family?.husband ?? '') === 'mc') {
                if(!((player?.family?.wives ?? []).includes(npc.id))) {
					player.family.wives ??= [];
					player.family.wives.push(npc.id);
                }
            }
        }
    },
    /**
     * check that special characters have correct I.D
     * should be .character.x.id = x
     * @returns 
     */
    charactersCheck: function() {
        const chars =  variables().characters;
        const changesID = new Map;
        for(const charID in chars) {
            chars[charID].id ??= charID;
            if (chars[charID].id !== charID) {
                changesID.set(chars[charID].id, charID);
            }
        }
        return changesID;
    },
    /**
     * As setup.genderClass(npc) but notes that som characters don't have npc.attributes like gender
     * @param {*} person
     * @returns     as  setup.genderClass(npc)
     */
    npcGenderClass: function(person) {
        /* const genderclass = (typeof person.gender !== 'undefined') ? setup.genderClass(person) : ''; */
        let genderclass = setup.genderClass(person);
        if (typeof genderclass !== 'undefined') {
            return genderclass;
        }
        genderclass =
            (['blair', 'eve', 'isabel'].includes(person.id)) ?                  'girl'  :
            (['mc', 'dom', 'negan', 'rodger', 'vincent'].includes(person.id)) ? 'guy'   : 
            (['horse'].includes(person.id)) ?                                   'horse' : '';
        return genderclass;
    },
    /**
     * Pretty prints name of npc
     * @param {*} npc 
     * @returns         string with colorcoded gender 
     */
    npcNameColor: function(npc) {
        if(npc ?? false) {
            return '<span class="gender-' + setup.player.npcGenderClass(npc) + '">' + npc.name + '</span>'
        } else {
            return '';
        }
    },
    /**
     * Family who live away from home, where setup.getNpcById can't find them: the player's children kept at a
     * world settlement (born to its leader) and Octavia's warriors. For family displays only.
     * @param {*} id
     * @returns         { npc, place } or null
     */
    findElsewhere: function(id) {
        if (!id || id === 'mc') {
            return null;
        }
        for (const s of setup.settlements.getAll()) {
            const kid = (s.children ?? []).find(k => k.id === id);
            if (kid) {
                return { npc: kid, place: s.name };
            }
        }
        const warrior = (variables().characters?.octavia?.quests?.warriors ?? []).find(w => w?.id === id);
        if (warrior) {
            return { npc: warrior, place: "Octavia's camp" };
        }
        // guests away on an expedition (or still walking home from one) are out of $guests until they return
        const exp = setup.expedition?.g()?.expedition;
        const member = (exp?.members ?? []).find(m => m?.id === id);
        if (member) {
            return { npc: member, place: exp.name };
        }
        const straggler = (setup.expedition?.g()?.expeditionStragglers ?? []).find(s => s?.npc?.id === id);
        if (straggler) {
            return { npc: straggler.npc, place: 'the wasteland' };
        }
        return null;
    },
    /**
     * As setup.getNpcById, but also finds family who live elsewhere (see findElsewhere). For family displays only.
     * @param {*} id
     * @returns         npc or null
     */
    findRelative: function(id) {
        return setup.getNpcById(id) ?? setup.player.findElsewhere(id)?.npc ?? null;
    },
    /**
     * As npcNameColor, followed by where they live if that's away from home, e.g. " (at Octavia's camp)"
     * @param {*} npc
     * @returns         string
     */
    relativeName: function(npc) {
        if (!npc) {
            return '';
        }
        // placeLabel: set on display copies of people findElsewhere doesn't know, e.g. settlement leaders
        return setup.player.npcNameColor(npc) + (npc.placeLabel ? ' (' + npc.placeLabel + ')' : setup.player.placeSuffix(npc.id));
    },
    /**
     * Where someone lives if that's away from home, e.g. " (at Octavia's camp)"; '' for everyone at home
     * @param {*} id
     * @returns         string
     */
    placeSuffix: function(id) {
        const away = setup.getNpcById(id) ? null : setup.player.findElsewhere(id);
        return away ? ' (at ' + away.place + ')' : '';
    },
    /**
     * Pretty print a relation to a person with all its other relatives
     * @param {*} npcID
     * @param {*} pregCheck
     * @param {*} showMC
     * @returns         string
     */
    npcRelationText: function(npcID, pregCheck = true, showMC = false, hideRel = '', context = '') {
        if(((npcID ?? 'unknown') === 'unknown') || (!showMC && npcID === 'mc'))
        {
            return '';
        }
        const npc = setup.player.findRelative(npcID);
        if(!npc) {
            return '';
        }
        if(npcID === 'mc') {
            npc.id = npcID;
        }
        return this.npcRelationText2(npc, pregCheck, showMC, hideRel, context);
    },

    /**
     * Pretty print a relation to a person with all its other relatives
     * @param {*} npc 
     * @param {*} pregCheck 
     * @param {*} showMC 
     * @returns 
     */
    npcRelationText2: function(npc, pregCheck = true, showMC = false, hideRel = '', context = '') {
        const npcID =npc.id;

	let family_container = 'display:flex;width:100;padding-inline:5px;align-items:flex-start;';
	let npc_name = 'flex:0 0 16%;padding-right:15px;display:flex;align-items:center;justify-content:left;';
	let name_display = 'text-align:left;';
	let family_details = 'flex:1;display:flex;flex-direction:column;padding-left:15px;';
	let relation_group = 'display:flex;margin-bottom:0px;align-items:baseline;';
	let relation_label = 'flex: 0 0 16%;padding-right:10px;text-align:right;min-width:100px;text-transform:capitalize;';
	let relation_names = 'flex:1;';

	let charDead = false;
	if ((variables().characters[npcID]?.dead ?? false) || (variables().characters[npcID]?.quests?.dead ?? false)) {
		charDead = true;
	}

        let npcText = '<div style="' + family_container + '"><div style="' + npc_name + '"><span style="' + name_display + '">' + setup.player.relativeName(npc) + (charDead ? ' (deceased)' : '') + ': </span></div><div style="' + family_details + '">';
        const family = npc.family ?? {};

        const renderSingleRelation = function(relation, id) {
            if((id ?? 'unknown') !== 'mc' || showMC || relation !== hideRel) {
                const rel = setup.player.findRelative(id);
                if(rel) {
                    let relDead = false;
                    if ((variables().characters[id]?.dead ?? false) || (variables().characters[id]?.quests?.dead ?? false)) {
                        relDead = true;
                    }
                    npcText += '<div style="' + relation_group + '"><span style="' + relation_label + '">' + relation + ': </span><span style="' + relation_names + '">' + setup.player.relativeName(rel) + (relDead ? ' (deceased)' : '') + '</span></div> ';
                } else if (relation === 'mother' && family.motherName) {
                    // mothers who live elsewhere (settlement leaders) can't be looked up, so the child keeps her name
                    npcText += '<div style="' + relation_group + '"><span style="' + relation_label + '">' + relation + ': </span><span style="' + relation_names + '"><span class="gender-girl">' + family.motherName + '</span></span></div> ';
                }
            }
        };
        // Mother/father are rendered first (in that fixed order) so a step-father line can
        // always be placed directly below them, regardless of the family object's key order.
        if (family.hasOwnProperty('mother')) {
            renderSingleRelation('mother', family.mother);
        }
        if (family.hasOwnProperty('father')) {
            renderSingleRelation('father', family.father);
        }
        const motherNpc = family.mother ? setup.player.findRelative(family.mother) : null;
        const stepFatherID = motherNpc?.family?.husband ?? null;
        if (stepFatherID && stepFatherID !== (family.father ?? null) && stepFatherID !== npcID) {
            renderSingleRelation('step-father', stepFatherID);
        }

        // Grandparents: both parents' parents. A parent of 'mc' resolves to the player, so the MC's own
        // parents show up as grandparents of the MC's kids.
        const grandIDs = [];
        for (const parentID of [family.mother, family.father]) {
            const parent = parentID ? setup.player.findRelative(parentID) : null;
            for (const grandID of [parent?.family?.mother, parent?.family?.father]) {
                if (grandID && grandID !== npcID && !grandIDs.includes(grandID)) grandIDs.push(grandID);
            }
        }
        const grandNames = grandIDs.map(id => {
            if (id === 'mc') return 'You';
            const grand = setup.player.findRelative(id);
            if (!grand) return null;
            const grandDead = (variables().characters[id]?.dead ?? false) || (variables().characters[id]?.quests?.dead ?? false);
            return setup.player.relativeName(grand) + (grandDead ? ' (deceased)' : '');
        }).filter(Boolean);
        if (grandNames.length) {
            npcText += '<div style="' + relation_group + '"><span style="' + relation_label + '">grandparents: </span><span style="' + relation_names + '">' + grandNames.join(', ') + '</span></div> ';
        }

        for(const relation in family) {
            if (relation === 'mother' || relation === 'father') {
                continue;
            } else if (relation === 'exes') {
                const out = [];
                for(const id of (family.exes ?? [])) {
                    if((id ?? 'unknown') !== 'mc' || showMC || relation !== hideRel) {
                        const rel = setup.player.findRelative(id);
                        if(rel) {
                            out.push(setup.player.relativeName(rel));
                        }
                    }
                }
                if(out.length) {
                    const isWifeRole = [0, 2].includes(npc.gender);
                    const label = isWifeRole
                        ? ('Ex-Husband' + (out.length > 1 ? 's' : ''))
                        : (out.length > 1 ? 'Ex-Wives' : 'Ex-Wife');
                    npcText += '<div style="' + relation_group + '"><span style="' + relation_label + '">' + label + ': </span><span style="' + relation_names + '">' + out.sort().join(', ') + '</span></div> ';
                }
            } else if (['wives','kids'].includes(relation)) {
                const out = [];
                for(const id of (family[relation] ?? [])) {
                    if(id === 'mc' && (context === 'parent' || context === 'sibling')) continue;
                    if((id ?? 'unknown') !== 'mc' || showMC || relation !== hideRel) {
                        const rel = setup.player.findRelative(id);
                        if(rel) {
				if (relation == 'kids') {
					let fullKidLabel;
					if (rel.family['father'] == 'mc') {
						if (context === 'parent') fullKidLabel = '\u200BYour kids/siblings';
						else if (context === 'sibling') fullKidLabel = '\u200BYour kids/niblings';
						else if (npc.family['father'] == 'mc') fullKidLabel = '\u200BYour kids/grandkids';
						else fullKidLabel = 'Your kids';
					} else if ((rel.family['father'] ?? false) && (setup.player.findRelative(rel.family['father']) ?? false)) {
						let kidDad = setup.player.findRelative(rel.family['father']);
						fullKidLabel = setup.player.npcNameColor(kidDad) + "'s kids";
					} else {
						if (hideRel == 'husband') fullKidLabel = 'Your step-kids';
						else if (context === 'parent') fullKidLabel = 'Your siblings';
						else if (context === 'sibling') fullKidLabel = 'Your niblings';
						else fullKidLabel = 'Other kids';
					}
					out.push(fullKidLabel + '|' + setup.player.relativeName(rel));
					for (const kidID of (rel.family['kids'] ?? [])) {
						const gkid = setup.player.findRelative(kidID);
						if (!gkid || id === 'mc') continue;
						out.push("\u200B​Grand-kids|" + setup.player.relativeName(gkid) + " (" + rel.name + ")");
					}
				} else {
                            		out.push(setup.player.relativeName(rel));
				}
                        }
                    }
                }
                if(out.length) {
			if (relation !== 'kids') {
                    		npcText += '<div style="' + relation_group + '"><span style="' + relation_label + '">' + relation + ': </span><span style="' + relation_names + '">' + out.sort().join(', ') + '</span></div> ';
			} else {
				const labelCounts = new Map();
				for (const kidWithDad of out) {
					const lbl = kidWithDad.split('|')[0];
					labelCounts.set(lbl, (labelCounts.get(lbl) ?? 0) + 1);
				}
				let lastDad = '';
				for (const kidWithDad of out.sort()) {
					let parts = kidWithDad.split('|');
					let myKid = parts[1];
					let myDad = parts[0];
					const myCount = labelCounts.get(myDad) ?? 1;
					const myLabel = myDad + ' (' + myCount + ')';

					if (lastDad == '') {
						npcText += '<div style="' + relation_group + '"><span style="' + relation_label + '">' + myLabel + ': </span><span style="' + relation_names + '">';
						lastDad = myDad;
					} else if (myDad !== lastDad) {
						npcText += '</span></div> <div style="' + relation_group + '"><span style="' + relation_label + '">' + myLabel + ': </span><span style="' + relation_names + '">';
						lastDad = myDad;
					} else {
						npcText += ' - ';
					}
					npcText += myKid;
				}
				npcText += '</span></div> ';
			}
                }
            } else {
                const id = family[relation];
                if((id ?? 'unknown') !== 'mc' || showMC || relation !== hideRel) {
                    const rel = setup.player.findRelative(id);
                    if(rel) {
			let charDead = false;
			if ((variables().characters[id]?.dead ?? false) || (variables().characters[id]?.quests?.dead ?? false)) {
				charDead = true;
			}
                        npcText += '<div style="' + relation_group + '"><span style="' + relation_label + '">' + relation + ': </span><span style="' + relation_names + '">' + setup.player.relativeName(rel) + (charDead ? ' (deceased)' : '') + '</span></div> ';
                    }
                }
            }
        }
        if(pregCheck && typeof npc.pregnancy !== 'undefined') {
            const fatherId = npc.pregnancy_father ?? 'unknown';
            const father = setup.player.findRelative(fatherId);
            if(fatherId === 'mc') {
                npcText += '<div style="' + relation_group + '">Pregnant with your child</div>';
            } else if (father) {
                npcText += '<div style="' + relation_group + '">Pregnant with child of  ' + setup.player.npcNameColor(father) + '</div>';
            } else {
                npcText += '<div style="' + relation_group + '">Pregnant with another guys child</div>';
            }
        }
        npcText += '</div></div>';
        return npcText;
    },

    hasFlaccidDick: function()
    {
        return setup.conditionHas('temp_impotence');
    }
};
