/**
 * The Quiet Field (0.94): the settlement's burial ground and what happens to the dead before they get there.
 * Every guest or basement NPC who dies or never comes home passes through departed() (called by <<guestLeft>>, <<slaveLeft>>
 * and the expedition). Story characters never get a grave here. Old saves: $quietField is made the first time it is needed.
 *
 *   $quietField.graves     graves and empty markers, oldest first
 *   $quietField.pending    died where the player stood or at home: 'Quiet field - the dead' asks what to do on the way to a CALM passage
 *   $quietField.waiting    died out of reach (dragged away, left behind, the streets): BODY_DAYS to find the body
 *   $quietField.home       brought home, buried the next time the player heads for the cabin
 *   $quietField.abandoned  the player left the body lying: friends may find out, a partner may go alone
 *   $quietField.missing    nobody knows, or nobody was buried: an empty marker can be put up after MARKER_DAYS
 *   $quietField.next/from  where the interstitial goes on to / came from
 *
 * A record is a small copy (see record()), not the whole NPC.
 */
setup.quietField = {
    BODY_DAYS: 3,
    MARKER_DAYS: 3,
    SEARCH_HOURS: 2,
    SEARCH_ENERGY: 20,
    BURY_HOURS: 2,
    BURY_ENERGY: 20,
    SECRET_DAYS: 6,          // how long an abandoned body can still be found out
    FOUND_OUT_CHANCE: 20,    // % per night that a friend learns of it
    PARTNER_CHANCE: 30,      // % per night that a partner goes out alone
    COMFORT: { home: 1, lie: 0.5, marker: 0.5 },   // share of COMFORT_FRIEND / COMFORT_CLOSE a burial gives back
    COMFORT_FRIEND: 15,
    COMFORT_CLOSE: 25,
    OLD_AGE: 65,             // from this age a guest or basement NPC can die in their sleep
    OLD_AGE_CHANCE: 0.05,    // % per night at OLD_AGE, +0.05 for every year above it (about 17% a year at 65, 87% at 75)
    GRAVES_SHOWN: 24,        // the field shows the newest ones, the rest behind 'Show older graves'
    GIFTS: {
        flower: 'a flower',
        food: 'some food',
        candy: 'a piece of candy',
        alcohol: 'a bottle',
        champagne: 'a bottle of champagne',
        tobacco: 'some tobacco',
        plush: 'a plush toy',
        necklace_cheap: 'a necklace'
    },

    /** Passages where a story scene is over: the only ones the interstitial may stand in front of */
    CALM: ['Wood cabin', 'Outside', 'Explore', 'Explore - night', 'Forest', 'Basement', 'Guest house', 'Garage', 'Garage - World',
        'Farm', 'Settlement', 'Underground city', 'Sanctuary', 'Quarry'],

    /** How and where, by the passage the death happened in. kind: here | dragged | left | home */
    SITES: {
        'Scavenging - look for - dead':    { kind: 'here', how: 'killed with a knife while out scavenging' },
        'Forest - fallen tree':            { kind: 'here', how: 'caught under a falling tree' },
        'Explore event - toxic cave':      { kind: 'here', how: 'choked by the gas in a cave' },
        'Fight - won':                     { kind: 'here', how: 'stabbed, fighting beside you' },
        'Fight - lost':                    { kind: 'here', how: 'stabbed, fighting beside you' },
        'Garage - World - Attack':         { kind: 'here', how: 'killed in an attack you led' },
        'Event: Forest animal attack':     { kind: 'dragged', how: 'taken by wolves' },
        'Forest - look for - wolves':      { kind: 'dragged', how: 'taken by wolves' },
        'Explore event: wolves':           { kind: 'dragged', how: 'taken by wolves' },
        'Explore event - Snake pit':       { kind: 'left', how: 'left behind in a snake pit' },
        'Explore event: toxic waste':      { kind: 'left', how: 'left behind, sick from the toxic waste' },
        'Vincent - sanctuary go #2':       { kind: 'left', how: 'stabbed near the Sanctuary' },
        'Basement - slave hangman':        { kind: 'home', how: 'hanged by you', byMc: true },
        'Basement':                        { kind: 'home', how: 'killed by you', byMc: true },
        'NPC punish':                      { kind: 'home', how: 'beaten to death by you', byMc: true },
        'Girl - pregnancy potion':         { kind: 'home', how: 'killed by a potion you gave', byMc: true }
    },

    /** First of these in the NPC's history = how they came here */
    ARRIVALS: {
        born: 'was born here', grown_up: 'grew up here', invited: 'came because you asked', recruited: 'came looking for a better place',
        refugee: 'came here with nothing, from a place that had fallen', taken_in: 'was taken in off the road', rescued: 'was rescued and stayed',
        raider_turned: 'came as an enemy and was given a bed', bought: 'was bought at a market', captured: 'was brought here by force',
        siege_captive: 'was brought here by force', tribute_accepted: 'was handed over as tribute', tribute_slave: 'was handed over as tribute'
    },

    JOBS: {
        guard: 'kept watch so the others could sleep', hunter: 'brought meat home', scavenging: 'went out into the ruins for the rest of you',
        garden: 'worked the garden', kitchen: 'cooked for everyone', maid: 'kept the house clean', forest: 'cut the wood that kept you warm',
        shop: 'stood behind the shop counter', garage: 'fixed what was broken', quarry: 'broke stone', hospital: 'looked after the sick',
        school: 'worked at the school', church: 'helped at the church', librarian: 'looked after the books', caretaker: 'looked after the little ones',
        milk_barn: 'worked in the milk barn', milkwarden: 'ran the milk barn', nightclub: 'worked nights at the club', strip_club: 'danced at the club',
        streets: 'worked the streets in the city and never talked about it', people_hunter: 'hunted people for you', companion: 'walked beside you',
        companion_slave: 'walked beside you', attendant: 'served at the bathhouse', mistress: 'kept order in the basement', overseer: 'kept order in the basement'
    },

    /* ---------- state ---------- */

    state() {
        const v = variables();
        const q = v.quietField ??= {};
        for (const list of ['graves', 'pending', 'waiting', 'home', 'abandoned', 'missing']) q[list] ??= [];
        return q;
    },

    /** Guests and basement NPCs living here now */
    household() {
        const v = variables();
        return (v.guests ?? []).concat(v.slaves ?? []);
    },

    scenesOn() {
        return settings.burialScenes !== false;
    },

    /* ---------- a death or a disappearance ---------- */

    record(npc, site) {
        const v = variables(), day = v.game.day;
        const here = this.household();
        const partnerId = npc.family?.husband ?? (npc.family?.wives ?? [])[0] ?? null;
        const loved = setup.relationshipBetween.friendsOf(npc)
            .filter(f => here.some(n => n.id === f.npc.id))
            .map(f => ({ id: f.npc.id, name: f.npc.name, like: f.like }));
        const partner = partnerId && partnerId !== 'mc' && npc.married ? here.find(n => n.id === partnerId) : null;
        if (partner && !loved.some(l => l.id === partner.id)) loved.push({ id: partner.id, name: partner.name, like: 100 });
        for (const l of loved) l.partner = l.id === partner?.id;
        loved.sort((a, b) => (b.partner - a.partner) || (b.like - a.like));
        const arrival = (npc.history ?? []).find(h => this.ARRIVALS[h.event]);
        const face = setup.gridWorkerAvatar(npc);
        return {
            id: npc.id, name: npc.name, gender: npc.gender ?? 0, cls: setup.genderClass(npc), color: npc.color ?? null,
            src: face.src && !String(face.src).startsWith('data:') ? face.src : null, initials: face.i,
            age: npc.birthDate ? setup.getAge(npc) : null, minor: !!npc.birthDate && setup.getAge(npc) < 18,
            day, came: arrival ? { event: arrival.event, day: arrival.day, place: arrival.place ?? null } : null,
            job: npc.assignedTo ?? null, basement: (v.slaves ?? []).some(n => n.id === npc.id),
            wife: npc.married && npc.family?.husband === 'mc', pregnant: (npc.pregnancy ?? 0) >= 60,
            how: site.how, kind: site.kind, byMc: !!site.byMc, oldAge: !!site.oldAge,
            inventory: Object.fromEntries(Object.entries(npc.inventory ?? {}).filter(([item, n]) => n > 0 && Item.get(item))),
            loved: loved.slice(0, 6)
        };
    },

    site(npc) {
        const known = this.SITES[passage()];
        if (known) return known;
        if (npc.assignedTo === 'streets') return { kind: 'streets', how: 'found dead in the streets of the city' };
        if ((npc.food ?? 100) <= -20) return { kind: 'home', how: 'starved' };
        if ((variables().slaves ?? []).some(n => n.id === npc.id)) return { kind: 'home', how: 'dead in the basement', byMc: true };
        return { kind: 'home', how: 'died at home' };
    },

    /**
     * Someone died or disappeared. Call it while they are still in $guests/$slaves (expeditions: any time).
     * reason: a key of setup.relationshipBetween.departures; only 'killed' and 'lost' end here.
     */
    departed(npc, reason, away = false, site = null) {
        if (!npc?.id || !['killed', 'lost'].includes(reason)) return;
        // Lost as a bet: alive, and everyone knows with whom
        if (reason === 'lost' && passage() === 'NPC fight cage - fight finished') return;
        this.forget(npc.id);
        const q = this.state();
        if (reason === 'lost') {
            q.missing.push(this.record(npc, { kind: 'missing', how: 'never came home' }));
            return;
        }
        const r = this.record(npc, away ? { kind: 'away', how: 'died on an expedition' } : site ?? this.site(npc));
        if (away) {
            this.bury(r, 'marker');
            setup.sleepMessages.addMain('The team buried <strong>' + r.name + '</strong> out there, where ' + setup.pronounceWhat(r) + ' fell. Before breakfast somebody had put up a board with ' + setup.pronounceWhos(r) + ' name in the quiet field.');
        } else if (r.minor || !this.scenesOn()) {
            this.bury(r, ['dragged', 'left'].includes(r.kind) ? 'marker' : 'home');
        } else if (['here', 'home'].includes(r.kind)) {
            q.pending.push(r);
        } else {
            q.waiting.push(r);
        }
    },

    /** Drops every record of an NPC (a second death, or they came back) */
    forget(id) {
        const q = this.state();
        for (const list of ['graves', 'pending', 'waiting', 'home', 'abandoned', 'missing']) q[list] = q[list].filter(r => r.id !== id);
    },

    /* ---------- what is done with the body ---------- */

    /** Moves records from any waiting list to another one */
    move(records, list) {
        const q = this.state(), ids = records.map(r => r.id);
        const moving = ['pending', 'waiting', 'home', 'abandoned', 'missing'].flatMap(l => q[l]).filter(r => ids.includes(r.id));
        ids.forEach(id => this.forget(id));
        q[list].push(...moving);
    },

    /** The player left them lying: from tonight on somebody may find out */
    abandon(records) {
        for (const r of records) r.abandonedDay = variables().game.day;
        this.move(records, 'abandoned');
    },

    /** End of 'Quiet field - burial'. opts: words 'mc' | 'npc' | 'none', keep (their things), byMc (the player killed one of them) */
    finishBurial(records, mourners, opts) {
        let comfort = opts.byMc ? -0.5 : opts.words !== 'none' ? 0.2 : 0;
        if (!opts.byMc) {
            for (const m of mourners) m.npc.relationship = Math.min(100, (m.npc.relationship ?? 0) + 5);
        }
        for (const r of records) {
            const things = this.thingsText([r]);
            if (opts.keep) this.takeThings(r);
            this.bury(r, 'home', things && !opts.keep ? { kept: things, comfort: comfort + 0.2 } : { comfort });
        }
    },

    /** how: home (a real burial) | lie (buried where they died) | marker (nobody under it). Extra fields go on the grave. */
    bury(record, how, extra = {}) {
        const q = this.state();
        this.forget(record.id);
        const { inventory, ...rest } = record;
        q.graves.push(Object.assign(rest, { grave: how, buried: variables().game.day, gifts: [] }, extra));
        this.comfort(record, this.COMFORT[how] + (extra.comfort ?? 0));
    },

    /**
     * One board for a whole group who died somewhere else (Octavia's tribe). Nobody lies under it.
     * opts: { id, name, how, lines: [story sentences], count }
     */
    addGroup(opts) {
        const q = this.state();
        if (q.graves.some(g => g.id === opts.id)) return;
        const day = variables().game.day;
        q.graves.push({
            id: opts.id, name: opts.name, gender: 0, cls: 'girl', color: null, src: null, initials: '', age: null, minor: false,
            day, came: null, job: null, basement: false, wife: false, pregnant: false, how: opts.how, kind: 'group',
            byMc: false, oldAge: false, loved: [], grave: 'marker', buried: day, gifts: [],
            group: { lines: opts.lines ?? [], count: opts.count ?? null }
        });
    },

    /** Those who loved them get part of their spirits back */
    comfort(record, share) {
        for (const l of record.loved) {
            const npc = this.household().find(n => n.id === l.id);
            if (!npc) continue;
            const close = l.partner || l.like > setup.relationshipBetween.CLOSE_FRIEND;
            npc.happy = Math.min(100, (npc.happy ?? 0) + Math.round((close ? this.COMFORT_CLOSE : this.COMFORT_FRIEND) * share));
            // No 'looking at the gate' warning for someone this has kept here
            if (!setup.sleep.guestWouldLeave(npc)) {
                for (const w of variables().game.departureWarnings ?? []) w.ids = w.ids.filter(id => id !== npc.id);
            }
        }
    },

    /** What they carried goes into the backpack. Returns the list as text. */
    takeThings(record) {
        const text = this.thingsText([record]);
        for (const [item, n] of Object.entries(record.inventory ?? {})) variables().backpack.pickup(item, n);
        record.inventory = {};
        return text;
    },

    thingsText(records) {
        const sum = {};
        for (const r of records) for (const [item, n] of Object.entries(r.inventory ?? {})) sum[item] = (sum[item] ?? 0) + n;
        return Object.entries(sum).map(([item, n]) => n + ' ' + Item.get(item).name).join(', ');
    },

    /* ---------- the people who are still here ---------- */

    /** Adults who loved any of these records and can talk, closest first: [{ npc, tie: 'partner' | 'close' | 'friend', record }] */
    mourners(records, guestsOnly = true) {
        const found = [];
        const people = guestsOnly ? (variables().guests ?? []) : this.household();
        for (const r of [].concat(records)) {
            for (const l of r.loved) {
                const npc = people.find(n => n.id === l.id);
                if (!npc || found.some(f => f.npc.id === npc.id) || setup.getAge(npc) < 18 || (npc.traits ?? []).includes('feral')) continue;
                found.push({ npc, record: r, like: l.like, tie: l.partner ? 'partner' : l.like > setup.relationshipBetween.CLOSE_FRIEND ? 'close' : 'friend' });
            }
        }
        const rank = { partner: 2, close: 1, friend: 0 };
        return found.sort((a, b) => (rank[b.tie] - rank[a.tie]) || (b.like - a.like));
    },

    /** The one who stands at this grave tonight, or null */
    visitor(grave) {
        if (!timeBetween('18:00', '22:00')) return null;
        const v = this.mourners(grave)[0];
        return v && !v.npc.sick ? v : null;
    },

    /** What the visitor says. The same words all evening. */
    visitorLine(grave, visitor) {
        const days = variables().game.day - grave.day;
        const he = setup.pronounceWhat(grave), him = setup.pronounceWho(grave), his = setup.pronounceWhos(grave);
        const He = setup.pronounceWhat(grave, true);
        let lines;
        if (grave.byMc) {
            lines = [
                'I know how ' + he + ' died. Everybody knows. I just wanted to see your face while you stood here.',
                'You dug the hole too. I keep thinking about that. The same hands.',
                'Did ' + he + ' say anything? At the end? ... No. Don\'t tell me.'
            ];
        } else if (grave.by === visitor.npc.id) {
            lines = [
                'I carried ' + him + ' myself. ' + He + ' weighed nothing. I had to stop and look, to be sure I still had all of ' + him + '.',
                'You knew where ' + he + ' was. You sat at the same table as me and you knew.',
                'I washed ' + his + ' face with cold water and my sleeve. Somebody had to.'
            ];
        } else if (grave.grave === 'marker') {
            lines = [
                'There\'s nobody under there. I know that. But I have to stand somewhere.',
                'I still put a cup out for ' + him + '. I wash it in the evening, and it was never dirty.',
                'Every time the gate creaks I look up. Every single time.'
            ];
        } else if (visitor.tie === 'partner') {
            lines = days < 5 ? [
                'The bed still smells of ' + him + '. I haven\'t washed the blanket. I don\'t think I\'m going to.',
                'I talked to ' + him + ' this morning before I remembered. I said, move over.',
                'It\'s cold tonight. I know it\'s stupid. I keep thinking ' + he + '\'s cold.'
            ] : [
                'I slept in the middle of the bed last night. I woke up and hated myself for it.',
                'I couldn\'t remember ' + his + ' voice today. I stood in the yard and I could not find it.',
                'I tell ' + him + ' what we had for dinner. ' + He + ' always asked, so I tell ' + him + '.'
            ];
        } else if (visitor.tie === 'close') {
            lines = days < 5 ? [
                He + ' owed me a card game. I let ' + him + ' win the last one, you know. I never told ' + him + '.',
                'We were laughing about something that morning. I can\'t remember what. Why can\'t I remember?',
                'I keep saving things up to tell ' + him + '.'
            ] : [
                'I laughed today. A real one. Then I came straight here to say sorry.',
                'It gets smaller, they say. It doesn\'t. You just get used to walking around it.',
                'I brought ' + him + ' the news. Nothing happened. ' + He + ' would have liked that.'
            ];
        } else {
            lines = [
                'I didn\'t know ' + him + ' as well as I should have. I thought there was time.',
                'Somebody ought to come by. So I come by.',
                He + ' was kind to me once, when nobody was looking. That\'s the kind that counts.'
            ];
        }
        return lines[(variables().game.day + grave.day) % lines.length];
    },

    /* ---------- Visiting the graves (evening event, repeatable) ---------- */
    /*
     * 'Quiet field - at the grave' (trigger in Wood cabin.tw): a guest missed supper and is out at the grave of somebody
     * they loved. Comfort them, sit with them or leave them be. The third visit of the same guest to the same grave is the
     * goodbye; after that this pair never comes up again.
     *   $quietField.visits     { 'graveId:npcId': times this event ran for them }
     *   $quietField.visitDay   the day it last ran (VISIT_GAP days between any two)
     */
    VISIT_GAP: 5,
    VISIT_CHANCE: 8,         // % per cabin visit 19:00-22:00, when somebody can be out there
    VISIT_MAX: 3,
    VISIT_RECENT: 120,       // only graves this many days old or newer

    visitKey(grave, npc) {
        return grave.id + ':' + npc.id;
    },

    visitCount(grave, npc) {
        return this.state().visits?.[this.visitKey(grave, npc)] ?? 0;
    },

    /** { grave: id, npc: id } for tonight, or null. Not graves the player dug for people they killed, not group boards. */
    visitPick() {
        const v = variables(), q = this.state();
        if (q.visitDay !== undefined && v.game.day < q.visitDay + this.VISIT_GAP) return null;
        const options = [];
        for (const g of q.graves) {
            if (g.group || g.byMc || g.minor || v.game.day - g.day > this.VISIT_RECENT) continue;
            for (const m of this.mourners(g)) {
                const npc = m.npc;
                if (npc.sick || g.by === npc.id || this.visitCount(g, npc) >= this.VISIT_MAX) continue;
                if (npc.location === 'school' || (setup.isAtWork && setup.isAtWork(npc, v.weather))) continue;
                options.push({ grave: g.id, npc: npc.id, weight: m.tie === 'partner' ? 3 : m.tie === 'close' ? 2 : 1 });
            }
        }
        if (!options.length) return null;
        let roll = Math.random() * options.reduce((s, o) => s + o.weight, 0);
        const pick = options.find(o => (roll -= o.weight) < 0) ?? options[0];
        return { grave: pick.grave, npc: pick.npc };
    },

    visitReady() {
        return this.open() && this.scenesOn() && this.visitPick() !== null;
    },

    /** Grave, mourner and how many times before, for the event passage. null if either is gone. */
    visitScene(ev) {
        const v = variables();
        const grave = this.state().graves.find(g => String(g.id) === String(ev?.grave));
        const npc = (v.guests ?? []).find(n => String(n.id) === String(ev?.npc));
        if (!grave || !npc) return null;
        const tie = this.mourners(grave).find(m => m.npc.id === npc.id)?.tie ?? 'friend';
        return { grave, npc, tie, visit: this.visitCount(grave, npc) + 1, last: this.visitCount(grave, npc) + 1 >= this.VISIT_MAX };
    },

    /** Counts the visit. Call once, at the top of the event. */
    visitMark(scene) {
        const q = this.state();
        q.visits ??= {};
        q.visits[this.visitKey(scene.grave, scene.npc)] = scene.visit;
        q.visitDay = variables().game.day;
    },

    /** The effects of a choice. how: comfort | sit | leave. Returns the text for the stats line. */
    visitResult(scene, how) {
        const npc = scene.npc;
        const fond = (npc.relationship ?? 0) >= 40;
        const add = { comfort: [5, 10], sit: [3, 8], leave: fond ? [0, 3] : [-2, 0] }[how];
        let rel = add[0], happy = add[1];
        if (scene.last) happy += 10;
        npc.relationship = Math.max(-100, Math.min(100, (npc.relationship ?? 0) + rel));
        npc.happy = Math.max(-100, Math.min(100, (npc.happy ?? 0) + happy));
        const parts = [];
        if (rel) parts.push('relationship ' + (rel > 0 ? '+' : '') + rel);
        if (happy) parts.push('happy +' + happy);
        return parts.length ? npc.name + ': ' + parts.join(', ') : '';
    },

    /** One true thing the mourner remembers about the dead, from the grave record */
    visitMemory(scene) {
        const g = scene.grave;
        const he = setup.pronounceWhat(g), him = setup.pronounceWho(g), his = setup.pronounceWhos(g), He = setup.pronounceWhat(g, true);
        const lines = [];
        if (g.came?.event && this.ARRIVALS[g.came.event]) {
            const firstDay = {
                refugee: 'The first night ' + he + ' slept with ' + his + ' shoes on. Like ' + he + ' might have to run again. I showed ' + him + ' where the water was. That was all. And ' + he + ' thanked me for it for a week.',
                captured: He + ' didn\'t choose any of this. Not one day of it. And ' + he + ' still shared ' + his + ' bread with me.',
                bought: He + ' told me once what ' + he + ' cost. ' + He + ' laughed about it. I didn\'t.',
                rescued: He + ' used to say ' + he + ' got a second life here. ' + He + ' said it like it was a lot. It wasn\'t a lot.'
            }[g.came.event];
            if (firstDay) lines.push(firstDay);
        }
        if (g.oldAge) lines.push(He + ' told the same three stories over and over. I used to roll my eyes. Now I\'m the only one left who knows how they end.');
        if (this.JOBS[g.job]) lines.push('Every day ' + he + ' ' + this.JOBS[g.job].replace('the rest of you', 'the rest of us').replace('kept you warm', 'kept us warm') + '. Nobody thanked ' + him + ' for it. I didn\'t either.');
        if (g.grave === 'marker') lines.push('I keep thinking ' + he + ' is out there somewhere, walking home slowly. Taking ' + his + ' time, the way ' + he + ' always did.');
        if (scene.tie === 'partner') lines.push(He + ' used to hum when ' + he + ' thought nobody was listening. Always the same tune. I never asked what it was.');
        lines.push(He + ' had a way of saying my name. Like it was a question ' + he + ' already knew the answer to.');
        lines.push('The last thing I said to ' + him + ' was something about the dishes. The dishes.');
        return lines[(scene.grave.day + scene.visit) % lines.length];
    },

    /* ---------- the field ---------- */

    open() {
        const q = this.state();
        return q.graves.length > 0 || this.markable().length > 0;
    },

    /** Missing people a marker can be put up for. A known captive is not among them. */
    markable() {
        const v = variables();
        const here = this.household();
        return this.state().missing.filter(r => !here.some(n => n.id === r.id) && (r.known || v.game.day - r.day >= this.MARKER_DAYS) && v.game.capturedGuest?.npc?.id !== r.id);
    },

    nameHtml(r) {
        return '<strong class="gender-' + r.cls + '"' + (r.color ? ' style="color:' + r.color + '"' : '') + '>' + r.name + '</strong>';
    },

    /** "Anna", "Anna and Bob", "Anna, Bob and Carl" */
    names(records) {
        const n = records.map(r => this.nameHtml(r));
        return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : (n[0] ?? '');
    },

    dateText(day) {
        const date = setup.npc.dayToDate(day);
        return 'Day ' + day + (date ? ', ' + setup.formatDate(date) : '');
    },

    /** The short line on the board: how they died */
    boardText(g) {
        return g.minor ? 'gone much too soon' : g.grave === 'marker' && g.kind === 'missing' ? 'never came home' : g.how;
    },

    /** The life behind the name, as sentences, only from what really happened */
    story(g) {
        if (g.group) return g.group.lines.slice();
        const He = setup.pronounceWhat(g, true), he = setup.pronounceWhat(g), him = setup.pronounceWho(g), his = setup.pronounceWhos(g);
        const out = [];
        if (g.came) {
            const days = Math.max(0, g.day - g.came.day);
            let line = g.name + ' ' + this.ARRIVALS[g.came.event] + (g.came.place ? ' (' + g.came.place + ')' : '');
            line += days === 0 ? ', and did not live to see a second day' : ', and had ' + days + (days === 1 ? ' day' : ' days') + ' here';
            out.push(line + '.');
        }
        if (g.basement) out.push(He + ' lived in the basement. There is more sky out here than ' + he + ' ever had with you.');
        if (this.JOBS[g.job]) out.push(He + ' ' + this.JOBS[g.job] + '.');
        if (g.wife) out.push(He + ' was married to you.');
        if (g.pregnant) out.push(He + ' was carrying a child. There is only one name on the board.');
        const partner = g.loved.find(l => l.partner);
        const friends = g.loved.filter(l => !l.partner).slice(0, 3).map(l => l.name);
        if (partner) out.push(partner.name + ' loved ' + him + '.');
        if (friends.length) {
            out.push((friends.length > 1 ? friends.slice(0, -1).join(', ') + ' and ' + friends[friends.length - 1] : friends[0]) + (friends.length > 1 ? ' were ' : ' was ') + his + (friends.length > 1 ? ' friends.' : ' friend.'));
        }
        if (!partner && !friends.length && !g.wife) out.push('Nobody could say who ' + his + ' friends were.');
        if (g.grave === 'marker') out.push('There is nobody under the board.');
        if (g.grave === 'lie') out.push(He + ' lies where ' + he + ' died. Only the name came home.');
        if (g.kept) out.push('Buried with ' + him + ': ' + g.kept + '.');
        return out;
    },

    /** What the player says at the burial about one of the dead: one true thing */
    speech(r) {
        const he = setup.pronounceWhat(r), his = setup.pronounceWhos(r);
        if (r.wife) return 'This is ' + r.name + '. We were married. I still have ' + his + ' half of everything.';
        if (r.kind === 'here' && r.how.includes('beside you')) return 'This is ' + r.name + '. I am standing here because ' + he + ' stood next to me.';
        if (r.basement) return 'This is ' + r.name + '. I never asked ' + setup.pronounceWho(r) + ' what ' + he + ' wanted.';
        if (this.JOBS[r.job] && !['streets', 'strip_club', 'nightclub', 'companion', 'people_hunter'].includes(r.job)) {
            return 'This is ' + r.name + ', who ' + this.JOBS[r.job].replace('the rest of you', 'the rest of us').replace('kept you warm', 'kept us warm') + '.';
        }
        return 'This is ' + r.name + '. ' + setup.pronounceWhat(r, true) + ' lived here with us.';
    },

    /** Tap a grave on the 'Quiet field' page */
    bindCards() {
        $('.qf-card').ariaClick({ label: 'Stand at this grave' }, function () {
            setup.quietField.state().view = this.getAttribute('data-grave');
            Engine.play('Quiet field - grave');
        });
    },

    /** Items the player could leave at a grave, from the backpack and the storage: [{ id, name, count }] */
    giftItems() {
        return Object.keys(this.GIFTS).map(id => ({ id, name: Item.get(id)?.name ?? id, count: setup.cabinInventory.count(id) })).filter(i => i.count > 0);
    },

    /** Leaves an item at the grave. The closest friend is glad of it, once a day. */
    leaveGift(grave, item) {
        const day = variables().game.day;
        setup.cabinInventory.drop(item, 1);
        if (grave.giftDay !== day) {
            const friend = this.mourners(grave, false)[0];
            if (friend) friend.npc.happy = Math.min(100, (friend.npc.happy ?? 0) + 3);
        }
        grave.giftDay = day;
        grave.gifts = (grave.gifts ?? []).concat({ item, day }).slice(-6);
    },

    giftsText(grave) {
        return [...new Set((grave.gifts ?? []).map(g => this.GIFTS[g.item] ?? Item.get(g.item)?.name ?? g.item))].join(', ');
    },

    /* ---------- looking for a body ---------- */

    daysLeft(r) {
        return Math.max(0, this.BODY_DAYS - (variables().game.day - r.day));
    },

    daysLeftText(r) {
        const n = this.daysLeft(r);
        return n === 0 ? 'last day' : n + (n === 1 ? ' day' : ' days') + ' left';
    },

    /** Bodies that can be looked for from Outside */
    searchable() {
        return this.state().waiting.filter(r => r.kind !== 'streets');
    },

    /** Bodies the city holds until somebody claims them */
    inStreets() {
        return this.state().waiting.filter(r => r.kind === 'streets');
    },

    /** Left behind: the player knows the place. Dragged off: the trail gets colder every day. */
    findChance(r) {
        const age = variables().game.day - r.day;
        return r.kind === 'left' ? 95 : [90, 70, 50, 40][Math.min(3, Math.max(0, age))];
    },

    /* ---------- every night ---------- */

    /** Somebody old dies in their sleep tonight (at most one a night). Runs before the rest of the night's checks. forceId: the cheat menu's pick, dies for sure. */
    oldAge(forceId = null) {
        const v = variables();
        for (const list of ['guests', 'slaves']) {
            const people = v[list] ?? [];
            for (let i = 0; i < people.length; i++) {
                const npc = people[i], age = npc.birthDate ? setup.getAge(npc) : 0;
                if (forceId ? npc.id !== forceId : age < this.OLD_AGE || Math.random() * 100 >= this.OLD_AGE_CHANCE * (1 + age - this.OLD_AGE)) continue;
                this.departed(npc, 'killed', false, { kind: 'home', how: 'died in ' + setup.pronounceWhos(npc) + ' sleep, ' + age + ' years old', oldAge: true });
                setup.relationshipBetween.reactToDeparture(npc, 'killed');
                setup.companions.remove(npc);
                people.splice(i, 1);
                if (setup.sleepMessages.messages) setup.sleepMessages.addMain('<span class="dead"><strong>' + npc.name + '</strong> did not wake up this morning. ' + setup.pronounceWhat(npc, true) + ' had died in the night, in bed, ' + age + ' years old.</span>');
                return;
            }
        }
    },

    nightly(day) {

        this.sync();
        const q = this.state();
        for (const r of q.waiting.filter(w => day - w.day > this.BODY_DAYS)) {
            this.move([r], 'missing');
            r.known = true;
            setup.sleepMessages.addMain('There was nothing left to find of <strong>' + r.name + '</strong> anymore. An empty grave was all ' + setup.pronounceWhat(r) + ' could still get.');
        }
        for (const r of q.abandoned.slice()) {
            const people = this.mourners(r);
            const partner = people.find(m => m.tie === 'partner' && !m.npc.sick);
            const he = setup.pronounceWhat(r), him = setup.pronounceWho(r);
            if (partner && setup.percentageChance(this.PARTNER_CHANCE)) {
                const p = partner.npc;
                this.bury(r, 'home', { by: p.id, byName: p.name, comfort: -0.5 });
                p.relationship = Math.max(-100, (p.relationship ?? 0) - 25);
                p.sick = { days: 3, desc: 'worn out, with torn hands', id: 'grief' };
                setup.sleepMessages.addMain('<span class="warning"><strong>' + p.name + '</strong> went out alone in the night and came back at dawn with ' + r.name + ' on a blanket. By the time you were up there was a grave in the quiet field, and ' + p.name + ' would not look at you.</span>');
            } else if (people.length && setup.percentageChance(this.FOUND_OUT_CHANCE)) {
                const p = people[0].npc;
                for (const m of people) {
                    m.npc.relationship = Math.max(-100, (m.npc.relationship ?? 0) - 15);
                    m.npc.happy = Math.max(-100, (m.npc.happy ?? 0) - 10);
                }
                r.known = true;
                this.move([r], 'missing');
                setup.sleepMessages.addMain('<span class="warning"><strong>' + p.name + '</strong> found out that you had left ' + r.name + ' lying out there' + (r.took ? ', and that you went through ' + setup.pronounceWhos(r) + ' pockets first' : '') + '. "You could have told us where ' + he + ' was. We would have gone to get ' + him + '."</span>');
            } else if (day - r.abandonedDay >= this.SECRET_DAYS) {
                r.known = true;
                this.move([r], 'missing');
            }
        }
    },

    /** Somebody with a marker is alive and here again: the board comes down. Only at night (it writes a sleep message). */
    sync() {
        const q = this.state(), here = this.household();
        for (const r of q.graves.concat(q.missing, q.waiting, q.abandoned)) {
            if (!here.some(n => n.id === r.id)) continue;
            this.forget(r.id);
            if (r.grave) {
                setup.sleepMessages.addMain('<strong>' + r.name + '</strong> stood for a long time in the quiet field, in front of a board with ' + setup.pronounceWhos(r) + ' own name on it. Then ' + setup.pronounceWhat(r) + ' pulled it out of the ground and asked if ' + setup.pronounceWhat(r) + ' could keep it.');
            }
        }
    },

    /* ---------- cheat menu ---------- */

    cheatFriend(friend, npc) {
        friend.relationshipBetween ??= { stats: {}, likes: null, dislikes: null };
        (friend.relationshipBetween.stats ??= {})[npc.id] = 80;
    },

    cheatDeath(npc, kind) {
        const q = this.state(), site = { here: this.SITES['Scavenging - look for - dead'], dragged: this.SITES['Forest - look for - wolves'],
            missing: { kind: 'missing', how: 'never came home' } }[kind];
        const r = this.record(npc, site);
        if (kind === 'missing') r.known = true;
        q[{ here: 'pending', dragged: 'waiting', missing: 'missing' }[kind]].push(r);
    },

    /* ---------- the interstitial ---------- */

    SCENES: ['Quiet field - the dead', 'Quiet field - burial'],

    /** Config.navigation.override hook: the choice about a body stands in front of the first calm passage, a burial in front of the cabin */
    redirect(destination) {
        const v = variables();
        if (!v.quietField || !v.game || this.SCENES.includes(destination)) return;
        const q = this.state();
        if (q.pending.length && this.CALM.includes(destination)) {
            q.next = destination;
            q.from = passage();
            return 'Quiet field - the dead';
        }
        // A wedding tonight goes first
        if (q.home.length && destination === 'Wood cabin' && !(v.tmpEventWedding && timeBetween('18:00', '22:00'))) return 'Quiet field - burial';
    }
};

/* Chained like the departure warning (js/npc/relationship_between.js); either of them may wrap the other */
$(document).one(':storyready', () => {
    const previous = Config.navigation.override;
    Config.navigation.override = destination => setup.quietField.redirect(destination)
        || (typeof previous === 'function' ? previous(destination) : undefined);
});
