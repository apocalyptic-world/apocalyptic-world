/**
 * The radio (0.94). The broken radio from the drunk in the Underground bar (item radio_broken) is missing its tuning
 * module. The module turns up in a dead ham operator's shack (Explore event - radio shack), together with his logbook.
 * Both together are fixed at the workbench; after that the radio stands in the bedroom and the MC turns the dial.
 * Each station is on air only at its own hours. Stations whose passage does not exist yet are skipped.
 *
 * State: $player.radio = { part_day, log, repaired_day, freq, heard: { key: day } }
 */
setup.radio = {
    MIN: 87.5,
    MAX: 108.0,
    START: 98.0,
    NEAR: 0.6,          // MHz around a station where a voice breaks through the static
    PART_MIN_DAY: 20,   // explore find from this day

    /* hours [from, to] in game time, cross midnight allowed; weekday = Date.getDay() if only one day a week */
    STATIONS: {
        names:     { freq: 91.7,  hours: ['22:00', '03:00'], label: 'The reader',       passage: 'Radio - The Man Who Reads Names' },
        night:     { freq: 94.5,  hours: ['21:00', '02:00'], label: 'Night Voice',      passage: 'Radio - Night Voice' },
        numbers:   { freq: 99.1,  hours: ['00:00', '04:00'], label: 'Numbers',          passage: 'Radio - Numbers Station' },
        distress:  { freq: 103.3, hours: ['00:00', '23:59'], label: 'Distress call',    passage: 'Radio - Distress Call' },
        sanctuary: { freq: 106.9, hours: ['18:00', '20:00'], label: 'Sanctuary band',   passage: 'Radio - Sanctuary Frequency', weekday: 0 }
    },

    state() {
        const p = variables().player;
        if (!p.radio) p.radio = {};
        return p.radio;
    },
    hasPart()  { return this.state().part_day !== undefined; },
    repaired() { return this.state().repaired_day !== undefined; },
    hasLog()   { return !!this.state().log; },

    /* the shack can turn up on foot once the part is not found yet */
    exploreReady() {
        return !this.hasPart() && !this.repaired() && variables().game.day >= this.PART_MIN_DAY;
    },
    findPart() {
        const s = this.state();
        s.part_day = variables().game.day;
        s.log = true;
        variables().backpack.pickup('radio_part', 1);
    },
    /* the workbench line shows while the part was found and the radio is not fixed */
    canRepairShow() { return this.hasPart() && !this.repaired(); },
    repair() {
        const s = this.state();
        s.repaired_day = variables().game.day;
        s.freq = this.START;
    },

    freq() {
        const f = Number(this.state().freq ?? this.START);
        return this.clamp(f);
    },
    clamp(f) {
        return Math.round(Math.min(this.MAX, Math.max(this.MIN, f)) * 10) / 10;
    },
    setFreq(f) { this.state().freq = this.clamp(f); },

    /* station built (its passage exists) and, for the special ones, unlocked by the story */
    available(key) {
        const st = this.STATIONS[key];
        if (!st || !Story.has(st.passage)) return false;
        if (st.unlocked && !st.unlocked()) return false;
        return true;
    },
    onAir(key) {
        const st = this.STATIONS[key];
        if (!this.available(key)) return false;
        if (st.weekday !== undefined && variables().gameDate.getDay() !== st.weekday) return false;
        return timeBetween(st.hours[0], st.hours[1]);
    },
    /* the closest built station to f: { key, dist } or null */
    nearest(f) {
        let best = null;
        for (const key of Object.keys(this.STATIONS)) {
            if (!this.available(key)) continue;
            const dist = Math.abs(this.STATIONS[key].freq - f);
            if (!best || dist < best.dist) best = { key, dist };
        }
        return best;
    },
    /* what the speaker gives at f: { kind: 'static'|'near'|'dead'|'clear', key } */
    signal(f) {
        const n = this.nearest(f);
        if (!n || n.dist > this.NEAR + 1e-9) return { kind: 'static' };
        const air = this.onAir(n.key);
        if (n.dist < 0.05) return { kind: air ? 'clear' : 'dead', key: n.key };
        return { kind: air ? 'near' : 'static', key: n.key, dist: n.dist };
    },
    signalText(f) {
        const s = this.signal(f);
        if (s.kind === 'clear') return 'A voice, clear through the static.';
        if (s.kind === 'dead') return 'A carrier hum and nothing else. Something transmits here, but not at this hour.';
        if (s.kind === 'near') return s.dist < 0.3
            ? 'A voice, close now, drowning in and out of the hiss.'
            : 'Under the hiss, very faint, something that might be a voice.';
        return 'Static.';
    },
    /* strength 0-100 for the needle */
    strength(f) {
        const s = this.signal(f);
        if (s.kind === 'clear') return 100;
        if (s.kind === 'dead') return 35;
        if (s.kind === 'near') return Math.round(25 + 60 * (1 - s.dist / this.NEAR));
        return 8;
    },
    heard(key) { return this.state().heard?.[key] !== undefined; },
    markHeard(key) {
        const s = this.state();
        if (!s.heard) s.heard = {};
        if (s.heard[key] === undefined) s.heard[key] = variables().game.day;
    },
    /* presets: stations the MC has heard once */
    presets() {
        return Object.keys(this.STATIONS).filter(k => this.heard(k) && this.available(k));
    },

    /* ---- 91.7 The Man Who Reads Names ---- */
    names() {
        const s = this.state();
        if (!s.names) s.names = { nights: 0, recorded: [], recordedIds: [] };
        return s.names;
    },
    /* Callum is only a voice: a fixed NPC with the anonymous portrait, made once (set in the passage via <<newguy>>) */
    namesVoice() { return this.names().voice ?? null; },
    namesNight() {
        const n = this.names(), day = variables().game.day;
        if (n.last_day !== day) { n.nights++; n.last_day = day; }
    },
    namesLoop() {
        const n = this.names();
        if (n.loop_day === undefined) n.loop_day = variables().game.day;
    },
    /* the MC's own dead from the Quiet Field that are not on the tape yet (no group boards, no children) */
    namesToRecord() {
        const ids = this.names().recordedIds ?? [];
        const graves = variables().quietField?.graves ?? [];
        return graves.filter(g => g.kind !== 'group' && !g.minor && !ids.includes(g.id));
    },
    namesRecord(list) {
        const n = this.names();
        n.choice = 'record';
        if (!n.recordedIds) n.recordedIds = [];
        for (const r of list) {
            if (n.recordedIds.includes(r.id)) continue;
            n.recordedIds.push(r.id);
            n.recorded.push(r.name);
        }
        if (!n.recorded.includes('Callum Reid')) n.recorded.unshift('Callum Reid');
    }
};
/* ---- 103.3 The Distress Call ---- */
Object.assign(setup.radio, {
    DISTRESS_ALL: 2,    // days after first hearing it when all three are still alive
    DISTRESS_ONE: 5,    // ... when Lena still is

    distress() {
        const s = this.state();
        if (!s.distress) s.distress = {};
        return s.distress;
    },
    distressHeard() {
        const d = this.distress();
        if (d.first_day === undefined) d.first_day = variables().game.day;
    },
    /* decided once, on arrival at the farm: 'all' | 'one' | 'late' */
    distressGo() {
        const d = this.distress();
        if (d.outcome) return d.outcome;
        const waited = variables().game.day - (d.first_day ?? variables().game.day);
        d.outcome = waited <= this.DISTRESS_ALL ? 'all' : waited <= this.DISTRESS_ONE ? 'one' : 'late';
        d.went_day = variables().game.day;
        return d.outcome;
    },
    distressAlive() {
        const d = this.distress(), p = d.people ?? {};
        if (d.outcome === 'all') return [p.lena, p.ruth, p.sam].filter(Boolean);
        if (d.outcome === 'one') return [p.lena].filter(Boolean);
        return [];
    },
    /* the survivors move in while there are free beds */
    distressTake() {
        const d = this.distress(), v = variables();
        if (d.taken) return;
        d.taken = [];
        for (const npc of this.distressAlive()) {
            if (!setup.guestRoom.hasRoom()) break;
            const guest = clone(npc);
            v.guests.push(guest);
            setup.npc.addHistory(guest, 'invited');
            d.taken.push(guest.id);
        }
    },
    distressTaken() {
        const ids = this.distress().taken ?? [];
        return this.distressAlive().filter(n => ids.includes(n.id));
    },
    distressBury() {
        setup.quietField.addGroup({
            id: 'barrow_farm',
            name: 'The Harts of Barrow Farm',
            how: 'died in the grain silo, waiting for someone to hear',
            count: 3,
            lines: [
                'Lena, Ruth and Sam. One board for the three of them, put up the day you came back from Barrow Farm.',
                'The ladder of the silo came down and nobody heard them in time. Lena kept her message going on a cassette loop until the end, and after.',
                'They lie together in one grave by the red water tower. There is nobody under the board.'
            ]
        });
    }
});

/* ---- 99.1 The Numbers Station ---- */
Object.assign(setup.radio, {
    NUMBERS_BANDITS: 30,    // % chance from the second cache on that bandits wait there
    DIGITS: ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'],

    numbers() {
        const s = this.state();
        if (!s.numbers) s.numbers = { done: {}, caches: 0 };
        return s.numbers;
    },
    numbersWeek() { return Math.floor(variables().game.day / 7); },
    /* this week's six figures, the same all week: { grid: '714 290', words } */
    numbersGrid() {
        let x = (this.numbersWeek() * 7919 + 1301) % 1000003;
        const d = [];
        for (let i = 0; i < 6; i++) { x = (x * 48271) % 2147483647; d.push(x % 10); }
        const words = d.map(n => this.DIGITS[n]).join('. ');
        return { grid: d.slice(0, 3).join('') + ' ' + d.slice(3).join(''), words: words.replace(/^((?:\w+\. ){2}\w+)\. /, '$1 ... ') + '.' };
    },
    numbersDone() { return this.numbers().done[this.numbersWeek()] !== undefined; },
    /* the trip starts: true when bandits are waiting */
    numbersStart() {
        const n = this.numbers(), v = variables();
        if (n.done[this.numbersWeek()] !== undefined) return n.bandits_day === v.game.day;
        n.done[this.numbersWeek()] = v.game.day;
        if (n.caches > 0 && setup.percentageChance(this.NUMBERS_BANDITS)) {
            n.bandits_day = v.game.day;
            return true;
        }
        return false;
    },
    /* rolled once per cache (stored, so a reload gives the same crates) */
    numbersLoot() {
        const n = this.numbers(), week = this.numbersWeek();
        if (n.loot_week === week) return n.loot;
        const loot = { food: randomInteger(4, 8), metal: randomInteger(2, 4) };
        if (setup.percentageChance(50)) loot.antibiotics = randomInteger(1, 2);
        if (setup.percentageChance(50)) loot.fuel = 1;
        if (setup.percentageChance(25)) loot.car_part = 1;
        if (setup.percentageChance(15)) loot.bullet_revolver = randomInteger(2, 4);
        if (setup.percentageChance(5)) loot.body_armor = 1;
        n.loot = loot; n.loot_week = week; n.caches++;
        return loot;
    }
});

/* ---- 94.5 Night Voice ---- */
Object.assign(setup.radio, {
    NIGHT_TELL: 4,      // the night she says where she is

    night() {
        const s = this.state();
        if (!s.night) s.night = { nights: 0 };
        return s.night;
    },
    /* a new night once per day; returns which night of the show this is (capped at NIGHT_TELL) */
    nightListen() {
        const n = this.night(), day = variables().game.day;
        if (n.last_day !== day) { n.nights++; n.last_day = day; }
        return Math.min(n.nights, this.NIGHT_TELL);
    },
    nightMet() {
        const n = this.night();
        if (n.met_day === undefined) n.met_day = variables().game.day;
    },
    /* Juno moves in; 94.5 goes quiet */
    nightJoin(npc) {
        const n = this.night(), v = variables();
        if (n.joined) return;
        const guest = clone(npc);
        guest.capture = false;
        guest.relationship = Math.min((guest.relationship ?? 0) + 40, 100);
        guest.happy = Math.min((guest.happy ?? 0) + 60, 100);
        delete guest.location;
        v.guests.push(guest);
        setup.npc.addHistory(guest, 'invited');
        n.joined = guest.id;
    }
});

/* ---- 106.9 Sanctuary Frequency ---- */
Object.assign(setup.radio, {
    sanctuary() {
        const s = this.state();
        if (!s.sanctuary) s.sanctuary = { heard: [] };
        return s.sanctuary;
    },
    /* one listen per Sunday; on the second Sunday heard the client says when they come: { tellNow } */
    sanctuaryListen() {
        const x = this.sanctuary(), day = variables().game.day;
        if (!x.heard.includes(day)) x.heard.push(day);
        const tellNow = x.heard.length >= 2 && (x.told_day === undefined || x.told_day === day);
        if (tellNow) x.told_day = day;
        return { tellNow };
    },
    sanctuaryJournal() {
        const x = this.state().sanctuary;
        if (!x?.heard?.length) {
            return this.repaired() && this.available('sanctuary')
                ? 'Rusk said the client\'s man calls Negan by radio every Sunday at six. Tune in to 106.9 on a Sunday evening (18:00–20:00)'
                : '';
        }
        return x.told_day !== undefined
            ? 'On Sundays at 106.9 you heard the client\'s man ask Negan if she is still clean. They come for her at the first thaw.'
            : 'On Sundays at 106.9 you heard the client\'s man ask Negan if she is still clean.';
    }
});

/* ---- Journal: what is still open on the radio (the Sanctuary band shows under Himari) ---- */
setup.radio.journal = function () {
    const v = variables(), out = [];
    const hasRadio = (v.backpack?.count?.('radio_broken') ?? 0) > 0 || (v.storage?.count?.('radio_broken') ?? 0) > 0;
    if (!this.repaired()) {
        if (this.hasPart() && hasRadio) out.push('Fix the old radio at the workbench: broken radio, tuning module and duck tape');
        else if (this.hasPart()) out.push('You have the tuning module. Find the broken radio it belongs to');
        else if (hasRadio && v.game.day >= this.PART_MIN_DAY) out.push('The broken radio is missing its tuning module. Keep exploring, it may turn up');
        return out;
    }
    const s = this.state(), heardAny = Object.keys(s.heard ?? {}).length > 0;
    const logLeft = ['names', 'night', 'numbers', 'distress'].filter(k => !this.heard(k) && this.available(k));
    if (this.hasLog() && logLeft.length) out.push('The logbook from the shack lists 91.7 (from 22:00), 94.5 (from 21:00), 99.1 (after midnight) and 103.3. Turn the dial in the bedroom');
    else if (!heardAny) out.push('The radio stands in the bedroom. Turn the dial at night and listen');
    if (this.heard('names')) {
        const n = this.names();
        if (n.choice === 'record' && this.namesToRecord().length) out.push('There are names not on Callum\'s tape yet. Tune in to 91.7 (22:00–03:00) and go to the exchange');
        else if (n.went_day === undefined) out.push('A man reads names on 91.7 (22:00–03:00), from the old exchange on the Kell road. Go there from the radio');
    }
    if (this.heard('distress') && this.distress().went_day === undefined) out.push('A girl calls for help on 103.3 from a grain silo at Barrow Farm. Go there from the radio. Every day counts');
    if (this.heard('night') && !this.night().joined) {
        const n = this.night();
        if (n.met_day !== undefined) out.push('Juno is at Harrow Hill. Tune in to 94.5 (21:00–02:00) to visit her' + (setup.guestRoom.hasRoom() ? '' : '; free a bed if you want her to come home with you'));
        else if (n.nights >= this.NIGHT_TELL) out.push('Juno told you where she is. Tune in to 94.5 (21:00–02:00) and go to Harrow Hill');
        else out.push('Juno is on 94.5 every night (21:00–02:00). Keep listening');
    }
    if (this.heard('numbers')) {
        out.push(this.numbersDone()
            ? 'You emptied this week\'s cache from 99.1. New numbers next week'
            : 'This week\'s numbers on 99.1 (00:00–04:00) point to a supply cache. Go there from the radio');
    }
    return out;
};

setup.radio.STATIONS.sanctuary.unlocked = () => !!setup.himari?.done?.('onehand');
setup.radio.STATIONS.night.unlocked = () => !setup.radio.night().joined;
setup.radio.STATIONS.names.unlocked = () => setup.radio.names().choice !== 'stop';
setup.radio.STATIONS.distress.unlocked = () => setup.radio.distress().went_day === undefined;
