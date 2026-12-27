/**
 * Turn-ons and satisfaction for the one-on-one MC sex scene (views/npc/fuck/mc).
 *
 *   npc.turnOns = { likes: ['anal', ...], dislike: 'facial', found: ['anal'] }
 *       1-2 favourite acts and 1 act she dislikes, picked the first time she has sex with the MC (old saves get theirs
 *       the same way). Traits decide some favourites (analslut -> anal, cumslut -> swallowing...). Hidden until tried;
 *       found ones show in NPC info.
 *   npc.sexRating = { stars, day, bonus }
 *       How she rated the last scene. bonus (willingness) is added to _actionMax in the next scene, so a 5-star night
 *       opens up more acts next time and a bad one closes some.
 *   $sexRate = { id, turn, climax, foreplay, entered, mcCame, cameFirst, liked: [], disliked: [] }
 *       The tally of the scene under way: started by the <<fuck>> widget, read and cleared by the End link.
 *
 * In the scene: a favourite act gives +HORNY_LIKE horny, a disliked one takes HORNY_DISLIKE and a little relationship.
 * At the end she rates it from her climax, the favourites used, foreplay and whether the MC finished before her.
 */
setup.turnOns = {
    HORNY_LIKE: 12,
    HORNY_DISLIKE: -10,
    /** A favourite act alone can't push her past this (kissing all night is lovely, but it doesn't finish her). */
    LIKE_CAP: { kissing: 70, nipple_lick: 85, handjob: 80, footjob: 80, titjob: 80, bj: 80, assjob: 80, ass_eat: 80, cum_on_face: 90, cum_in_mouth: 90 },

    /* label, the scene action keys that count as it, and who can be offered it (genders 0 f, 1 m, 2 trans f, 3 trans m) */
    LIST: {
        kissing:    { name: 'Kissing',          acts: ['kissing'] },
        nipples:    { name: 'Nipple play',      acts: ['nipple_lick'],                       genders: [0, 2] },
        handjob:    { name: 'Handjobs',         acts: ['handjob', 'handjob_cum'] },
        footjob:    { name: 'Footjobs',         acts: ['footjob', 'footjob_cum'] },
        titjob:     { name: 'Titjobs',          acts: ['titjob'],                            genders: [0, 2], breasts: true },
        blowjob:    { name: 'Sucking cock',     acts: ['bj'] },
        deepthroat: { name: 'Deepthroat',       acts: ['dp'] },
        eaten:      { name: 'Being eaten out',  acts: ['pussy_lick'],                        genders: [0] },
        sixtynine:  { name: 'Sixty-nine',       acts: ['sn'] },
        fingering:  { name: 'Fingers and toys', acts: ['pussy_fingering', 'pussy_dildo'],    genders: [0] },
        grinding:   { name: 'Grinding',         acts: ['grind', 'grind_cum', 'assjob', 'assjob_cum'] },
        pussy:      { name: 'Pussy fucking',    acts: ['pussy'],                             genders: [0] },
        anal:       { name: 'Anal',             acts: ['anal', 'anal_fingering'] },
        rimming:    { name: 'Rimming',          acts: ['ass_eat'] },
        fisting:    { name: 'Fisting',          acts: ['pussy_fisting', 'anal_fisting'],     genders: [0] },
        getting_head: { name: 'Getting head',   acts: ['bj_reverse'],                        genders: [1, 2] },
        topping:    { name: 'Fucking you',      acts: ['anal_reverse', 'anal_reverse_cum'],  genders: [1, 2] },
        facial:     { name: 'Facials',          acts: ['cum_on_face'] },
        swallow:    { name: 'Swallowing',       acts: ['cum_in_mouth', 'cum_in_throat', 'cum_throat'] },
        creampie:   { name: 'Creampies',        acts: ['cum_in_pussy', 'cum_in_ass'] },
        pull_out:   { name: 'Pulling out',      acts: ['cum_on_tits', 'cum_on_stomach', 'cum_on_pussy', 'cum_on_ass', 'cum_on_back'] }
    },

    /** Traits that make an act a favourite (and never the disliked one). */
    TRAIT_LIKES: {
        analslut: 'anal',
        deepthroat: 'deepthroat',
        cumslut: 'swallow',
        breeder: 'creampie',
        sensitive_tits: 'nipples',
        sadistic: 'topping'
    },

    /** Acts before the first penetration or finish that count as foreplay. */
    FOREPLAY: ['kissing', 'nipple_lick', 'pussy_lick', 'pussy_fingering', 'pussy_dildo', 'grind', 'ass_eat', 'sn', 'bj_reverse'],
    ENTER: ['pussy', 'anal', 'dp', 'pussy_fisting', 'anal_fisting', 'anal_reverse'],
    /** MC finishes (also in js/sexActs.js FINISHES, plus the ones that have no act counter). */
    FINISH: ['cum_in_pussy', 'cum_in_ass', 'cum_in_mouth', 'cum_in_throat', 'cum_throat', 'cum_on_face', 'cum_on_tits',
        'cum_on_stomach', 'grind_cum', 'cum_on_pussy', 'cum_on_ass', 'assjob_cum', 'cum_on_back', 'handjob_cum',
        'footjob_cum', 'anal_reverse_cum'],

    /* stars -> relationship, happiness, willingness next time */
    EFFECTS: {
        1: { rel: -4, happy: -3, bonus: -10 },
        2: { rel: -2, happy: -1, bonus: -5 },
        3: { rel: 0, happy: 0, bonus: 0 },
        4: { rel: 2, happy: 2, bonus: 8 },
        5: { rel: 4, happy: 3, bonus: 15 }
    },

    keyOf(action) {
        for (const [key, t] of Object.entries(this.LIST)) {
            if (t.acts.includes(action)) return key;
        }
        return null;
    },

    /** Same rule as the titjob button (Mc fuck actions). */
    hasTitjob(npc) {
        return setup.gender.isFemale(npc) && ['medium', 'big'].includes(npc.breasts);
    },

    /** Acts the scene can offer this NPC at all (body, traits and content settings, as in Mc fuck actions). */
    possible(npc) {
        const sadistic = (npc.traits ?? []).includes('sadistic');
        return Object.keys(this.LIST).filter(key => {
            const t = this.LIST[key];
            if (key === 'topping' || key === 'getting_head') {
                return (settings.gaysEnabled || settings.transEnabled) && (setup.humans.has(npc.gender, 'dick') || sadistic);
            }
            if (t.breasts && !this.hasTitjob(npc)) return false;
            return !t.genders || t.genders.includes(npc.gender ?? 0);
        });
    },

    /** The finish buttons for this favourite only come up during anal, so it can't go with disliking anal. */
    needsAnal(npc, key) {
        if (!(npc.gender ?? 0)) return false;
        return key === 'creampie' || (key === 'pull_out' && !this.hasTitjob(npc));
    },

    /** A breeder wants it in her pussy, so she never dislikes pussy fucking or creampies. */
    breederClash(npc, key) {
        return ['pussy', 'creampie'].includes(key) && (npc.traits ?? []).includes('breeder');
    },

    /** A random act she dislikes that fits her traits and favourites. */
    pickDislike(npc, pool, likes) {
        const traitKeys = Object.entries(this.TRAIT_LIKES).filter(([t]) => (npc.traits ?? []).includes(t)).map(([, k]) => k);
        return either(pool.filter(k => k !== 'kissing' && !likes.includes(k) && !traitKeys.includes(k) && !this.breederClash(npc, k)
            && !(k === 'anal' && likes.some(l => this.needsAnal(npc, l))))) ?? null;
    },

    /** Swaps favourites she can never be given (picked before possible() and needsAnal() ruled them out) and a
     *  breeder's dislike of pussy fucking or creampies. Found ones stay. */
    repair(npc) {
        const t = npc.turnOns, pool = this.possible(npc);
        const ok = k => pool.includes(k) && !(t.dislike === 'anal' && this.needsAnal(npc, k));
        for (const key of t.likes.filter(k => !(t.found ?? []).includes(k) && !ok(k))) {
            const swap = either(pool.filter(k => ok(k) && k !== t.dislike && !t.likes.includes(k)));
            t.likes.splice(t.likes.indexOf(key), 1, ...(swap ? [swap] : []));
        }
        if (this.breederClash(npc, t.dislike) && !(t.found ?? []).includes(t.dislike)) t.dislike = this.pickDislike(npc, pool, t.likes);
        return t;
    },

    /** Picks her favourites and dislike once. Returns npc.turnOns. */
    ensure(npc) {
        if (!npc) return null;
        if (npc.turnOns?.likes) return this.repair(npc);
        const pool = this.possible(npc);
        const likes = [];
        for (const [trait, key] of Object.entries(this.TRAIT_LIKES)) {
            if ((npc.traits ?? []).includes(trait) && pool.includes(key) && likes.length < 2 && !likes.includes(key)) likes.push(key);
        }
        const want = likes.length ? Math.max(likes.length, randomInteger(1, 2)) : randomInteger(1, 2);
        while (likes.length < want) {
            const key = either(pool.filter(k => !likes.includes(k)));
            if (!key) break;
            likes.push(key);
        }
        npc.turnOns = { likes, dislike: this.pickDislike(npc, pool, likes), found: [] };
        return npc.turnOns;
    },

    /** True when action is the act she dislikes (found or not): she never asks for it or praises it. */
    dislikes(npc, action) {
        const key = this.keyOf(action);
        return !!key && npc?.turnOns?.dislike === key;
    },

    name(key) {
        return this.LIST[key]?.name ?? key;
    },

    /** Found favourites / dislike for NPC info: { likes: [names], likesLeft, dislike: name|null } */
    known(npc) {
        const t = npc?.turnOns;
        if (!t?.likes) return null;
        const found = t.found ?? [];
        return {
            likes: t.likes.filter(k => found.includes(k)).map(k => this.name(k)),
            likesLeft: t.likes.filter(k => !found.includes(k)).length,
            dislike: t.dislike && found.includes(t.dislike) ? this.name(t.dislike) : null
        };
    },

    /** <<fuck>> widget: a new scene with npc. */
    startScene(npc) {
        this.ensure(npc);
        variables().sexRate = { id: npc?.id ?? npc?.name, turn: -1, climax: 0, foreplay: false, entered: false, mcCame: 0, cameFirst: false, liked: [], disliked: [], acts: 0 };
    },

    rate() {
        const r = variables().sexRate;
        const npc = variables().tmpGirl;
        return r && npc && r.id === (npc.id ?? npc.name) ? r : null;
    },

    /** Willingness from the last rating, added to _actionMax (Mc fuck actions). */
    willing(npc) {
        return npc?.sexRating?.bonus ?? 0;
    },

    /**
     * Mc fuck, every click: tallies the act and applies her favourite / dislike. Returns the HTML line to show ('' if
     * none). Once per history turn, so a replay of the same turn changes nothing twice.
     */
    onAction(npc, action) {
        const r = this.rate();
        if (!r || !action) return '';
        const turn = State.turns;
        if (r.turn === turn) return r.lastLine ?? '';
        r.turn = turn;
        r.lastLine = '';
        r.acts++;

        if (this.FINISH.includes(action)) {
            r.mcCame++;
            if (!r.climax) r.cameFirst = true;
        } else if (this.ENTER.includes(action)) {
            r.entered = true;
        } else if (this.FOREPLAY.includes(action) && !r.entered && !r.mcCame) {
            r.foreplay = true;
        }

        const t = this.ensure(npc), key = this.keyOf(action);
        if (!key || (!t.likes.includes(key) && t.dislike !== key)) return '';
        const first = !t.found.includes(key);
        if (first) t.found.push(key);
        const He = setup.pronounceWhat(npc, true), his = setup.pronounceWhos(npc), him = setup.pronounceWho(npc);
        let line;
        if (t.likes.includes(key)) {
            if (!r.liked.includes(key)) r.liked.push(key);
            const before = npc.horny ?? 0;
            npc.horny = Math.max(before, Math.min(before + this.HORNY_LIKE, this.LIKE_CAP[action] ?? 100));
            const gain = npc.horny - before;
            line = first
                ? either(He + ' gasps and pulls you closer. This is clearly something ' + setup.pronounceWhat(npc) + ' loves.',
                    He + ' moans louder than before, ' + his + ' whole body pushing against you.',
                    'Something changes in ' + his + ' eyes. ' + He + ' wants more of exactly this.')
                : either(He + ' melts into it, just like last time.', He + ' is grinning. You found the right button.');
            const found = first ? 'Turn-on found: ' + this.name(key) : '';
            line += (found || gain) ? ' <strong>(' + [found, gain ? 'Horny + ' + gain : ''].filter(Boolean).join(', ') + ')</strong>' : '';
            if (first) { const st = (variables().player.stats ??= {}); st.turnons_found = (st.turnons_found ?? 0) + 1; }
        } else {
            if (!r.disliked.includes(key)) r.disliked.push(key);
            const before = npc.horny ?? 0;
            npc.horny = Math.max(before + this.HORNY_DISLIKE, 0);
            const loss = before - npc.horny;
            npc.relationship = Math.max((npc.relationship ?? 0) - 1, -100);
            line = first
                ? either(He + ' stiffens and turns ' + his + ' face away. This is not something ' + setup.pronounceWhat(npc) + ' enjoys.',
                    He + ' goes along with it, but the heat has gone out of ' + him + '.')
                : either(He + ' sighs. You know ' + setup.pronounceWhat(npc) + ' doesn\'t like this.', He + ' goes quiet and waits for it to be over.');
            line += ' <strong>(' + [first ? 'Turn-off found: ' + this.name(key) : '', loss ? 'Horny - ' + loss : '', 'Relationship - 1'].filter(Boolean).join(', ') + ')</strong>';
        }
        r.lastLine = '<span class="' + (t.likes.includes(key) ? 'turnon-line' : 'turnoff-line') + '">' + line + '</span>';
        return r.lastLine;
    },

    /** Mc fuck orgasm block: she came. */
    onClimax() {
        const r = this.rate();
        if (r && r.climaxTurn !== State.turns) {
            r.climaxTurn = State.turns;
            r.climax++;
        }
    },

    /** Stars 1-5 from the tally. */
    score(r) {
        let s = 2;
        if (r.climax) s += 1.5;
        if (r.climax >= 2) s += 0.5;
        if (r.foreplay) s += 0.5;
        s += Math.min(r.liked.length, 2) * 0.75;
        s -= r.disliked.length;
        if (r.cameFirst) s -= r.climax ? 0.5 : 1;
        return Math.clamp(Math.floor(s + 0.25), 1, 5);
    },

    /**
     * End link: she rates the scene, the effects apply, a note pops up. Nothing for forced scenes, scenes with no act,
     * or partners who aren't into men (they only went along with it).
     */
    end(npc) {
        const r = this.rate();
        delete variables().sexRate;
        if (!r || !npc || !r.acts || variables().sexForced || !(npc.likesGuys ?? true)) return;
        const stars = this.score(r), e = this.EFFECTS[stars], v = variables();
        const rel = e.rel > 0 ? setup.perks.loverRel(e.rel) : e.rel;
        npc.relationship = Math.clamp((npc.relationship ?? 0) + rel, -100, 100);
        npc.happy = Math.clamp((npc.happy ?? 0) + e.happy, -100, 100);
        npc.sexRating = { stars, day: v.game.day, bonus: e.bonus };
        if (stars >= 4) setup.sex.giveAfterglow(npc);
        else if (stars <= 2 && npc.afterglow === v.game.day) delete npc.afterglow;
        if (stars === 5) { v.player.stats ??= {}; v.player.stats.sex_five_star = (v.player.stats.sex_five_star ?? 0) + 1; }
        const changes = [];
        if (rel) changes.push('Relationship ' + (rel > 0 ? '+ ' : '- ') + Math.abs(rel));
        if (e.happy) changes.push('Happy ' + (e.happy > 0 ? '+ ' : '- ') + Math.abs(e.happy));
        const say = {
            5: ['That was... wow. Come back soon.', 'I can still feel it. Best night in a long time.'],
            4: ['Mm. That was good. Really good.', 'I needed that.'],
            3: ['That was nice.', 'Not bad at all.'],
            2: ['Next time, slow down a little.', 'That was... fine, I guess.'],
            1: ['Is that it?', 'You could have asked what I like.']
        }[stars];
        this.note('<span class="sex-rating">' + npc.name + ' ' + this.stars(stars) + '</span> "' + either(say) + '"'
            + (changes.length ? ' <strong>(' + changes.join(', ') + ')</strong>' : ''));
    },

    /** The rating note, shown once the next passage is up and any other note (achievement, level-up) has closed. */
    note(html) {
        let tries = 0;
        const show = () => {
            if ($('#notify').hasClass('open') && tries++ < 30) return setTimeout(show, 500);
            setup.notify(html, 6000);
        };
        $(document).one(':passagedisplay', () => setTimeout(show, 100));
    },

    stars(n) {
        return '<span class="stars">' + '★'.repeat(n) + '<span class="stars-off">' + '★'.repeat(5 - n) + '</span></span>';
    }
};
