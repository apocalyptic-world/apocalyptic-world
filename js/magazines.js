/**
 * Vintage porn magazines (0.93, M2): a collection of 30 regular issues (6 per series) and 20 sealed Gold Editions
 * (4 per series). They never go in the inventory: the collection is its own save data.
 *
 *   $player.magazines     { issueId: count }   count > 1 = spares (sell them or give them as gifts)
 *   $player.magazineRead  { issueId: true }    read at least once (a first read: +1 sex experience, see read())
 *   $game.magazineMarket  { id, day, sold }    the Gold Edition under the Underground shop counter
 *
 * Covers: images/game/magazines/<issueId>.jpg (made in __RESOURCES__/mag093_tools; titles and lines below are the
 * cover lines). Regular issues: exploring, car explore, guests scavenging, the settlement trader. Gold Editions:
 * night caches and under the Underground shop counter. Viewed in the Bedroom ("Magazine stash"). The old start
 * item porn_magazine becomes Chrome & Curves #1 (migrate()).
 */
setup.magazines = {
    SERIES: {
        chrome: { title: 'Chrome & Curves', era: '1950s', weight: 0.5 },
        honey: { title: 'Honey Highway', era: '1970s', weight: 1 },
        lovers: { title: "Lovers' Lane", era: '1970s and 80s', weight: 1 },
        neon: { title: 'Neon Peach', era: '1980s', weight: 1 },
        bombshell: { title: 'Bombshell Weekly', era: '1990s', weight: 1 }
    },
    SELL: { regular: 15, gold: 60 },     /* what a spare sells for (Haggler perk adds on top) */
    TRADER_PRICE: 20,                     /* settlement trader, regular issue */
    GOLD_PRICE: 150,                      /* under the Underground shop counter */
    GOLD_RESTOCK_DAYS: 7,
    DUPLICATE_CHANCE: 25,
    READ_SEXP_CAP: 50,                    /* sex experience from first reads stops here */

    ISSUES: {
        chrome_1: { series: 'chrome', no: 1, gold: false, title: 'Garage Girls of ’56', lines: ['Swimsuit Special inside!'], issue: 'No. 1 • SUMMER 1956' },
        chrome_2: { series: 'chrome', no: 2, gold: false, title: 'Fill ’Er Up!', lines: ['Pump Girls of the Open Road'], issue: 'No. 2 • FALL 1956' },
        chrome_3: { series: 'chrome', no: 3, gold: false, title: 'Hot Rods & Hot Lace', lines: ['Chrome Queen of the Year'], issue: 'No. 3 • SUMMER 1957' },
        chrome_4: { series: 'chrome', no: 4, gold: false, title: 'Drive-In Darlings', lines: ['Back Seat Romance — Couples Issue'], issue: 'No. 4 • SPRING 1958' },
        chrome_5: { series: 'chrome', no: 5, gold: false, title: 'Diner Dolls', lines: ['Coffee, Pie & Pin-Ups'], issue: 'No. 5 • FALL 1958' },
        chrome_6: { series: 'chrome', no: 6, gold: false, title: 'Beach Blanket Beauties', lines: ['Our Biggest Swimsuit Issue!'], issue: 'No. 6 • SUMMER 1959' },
        honey_1: { series: 'honey', no: 1, gold: false, title: 'Summer of Love Issue', lines: ['Our Readers’ Wives', 'Vans, Waterbeds & You'], issue: 'VOL. 6 • AUGUST 1976' },
        honey_2: { series: 'honey', no: 2, gold: false, title: 'Waterbed Wonderland', lines: ['Miss September Unwinds', 'Satin Sheets Special'], issue: 'VOL. 6 • SEPTEMBER 1976' },
        honey_3: { series: 'honey', no: 3, gold: false, title: 'Free Love on Four Wheels', lines: ['Flower Power Pin-Up', 'Road Trip Diaries'], issue: 'VOL. 7 • JUNE 1977' },
        honey_4: { series: 'honey', no: 4, gold: false, title: 'Couples by the Fire', lines: ['The Swingers’ Guide', 'Real Readers, Real Love'], issue: 'VOL. 9 • JANUARY 1979' },
        honey_5: { series: 'honey', no: 5, gold: false, title: 'Disco Fever', lines: ['Saturday Night Girls', 'Boogie Till Dawn'], issue: 'VOL. 9 • MAY 1979' },
        honey_6: { series: 'honey', no: 6, gold: false, title: 'Steam Room Secrets', lines: ['Miss November Heats Up', 'Nordic Nights'], issue: 'VOL. 10 • NOVEMBER 1979' },
        lovers_1: { series: 'lovers', no: 1, gold: false, title: 'Real Couples, Real Passion', lines: ['Waterbed Secrets'], issue: 'No. 9 • FEBRUARY 1978' },
        lovers_2: { series: 'lovers', no: 2, gold: false, title: 'Fireside Fantasies', lines: ['Ski Lodge Lovers', 'A Winter Warmer'], issue: 'No. 12 • DECEMBER 1978' },
        lovers_3: { series: 'lovers', no: 3, gold: false, title: 'Skinny Dipping Summer', lines: ['Lakeside Lovers'], issue: 'No. 18 • JULY 1979' },
        lovers_4: { series: 'lovers', no: 4, gold: false, title: 'Bubbles & Bubbly', lines: ['Bath Time for Two', 'Candlelight Special'], issue: 'No. 25 • FEBRUARY 1981' },
        lovers_5: { series: 'lovers', no: 5, gold: false, title: 'Under the Stars', lines: ['Campfire Lovers', 'Roughing It Together'], issue: 'No. 27 • AUGUST 1981' },
        lovers_6: { series: 'lovers', no: 6, gold: false, title: 'Paradise for Two', lines: ['Island Escape', 'Hammock Honeymoon'], issue: 'No. 31 • JANUARY 1982' },
        neon_1: { series: 'neon', no: 1, gold: false, title: 'Aerobics After Dark', lines: ['Totally Hot Centerfold!'], issue: 'ISSUE 12 • MAY 1986' },
        neon_2: { series: 'neon', no: 2, gold: false, title: 'Roller Disco Babes', lines: ['Skate Date Pictorial'], issue: 'ISSUE 14 • SEPTEMBER 1986' },
        neon_3: { series: 'neon', no: 3, gold: false, title: 'Wild Thing: Leopard Lust', lines: ['Neon Nights Centerfold'], issue: 'ISSUE 17 • MARCH 1987' },
        neon_4: { series: 'neon', no: 4, gold: false, title: 'Steamy Showers', lines: ['Couples Special!'], issue: 'ISSUE 19 • JULY 1987' },
        neon_5: { series: 'neon', no: 5, gold: false, title: 'Pump It Up!', lines: ['Gym Bunny Workout'], issue: 'ISSUE 21 • OCTOBER 1987' },
        neon_6: { series: 'neon', no: 6, gold: false, title: 'Pool Party', lines: ['Miami Heat Centerfold'], issue: 'ISSUE 24 • JUNE 1988' },
        bombshell_1: { series: 'bombshell', no: 1, gold: false, title: 'Lingerie Special', lines: ['Girls of Spring Break', '’99 Uncensored'], issue: 'No. 214 • APRIL 1999 • $5.99' },
        bombshell_2: { series: 'bombshell', no: 2, gold: false, title: 'Summer Swimsuit', lines: ['Beach Patrol Babes', 'Sun, Sand & Skin'], issue: 'No. 221 • JUNE 1999 • $5.99' },
        bombshell_3: { series: 'bombshell', no: 3, gold: false, title: 'Bridal Special', lines: ['Here Comes the Bride', 'Wedding Night Secrets'], issue: 'No. 226 • JULY 1999 • $5.99' },
        bombshell_4: { series: 'bombshell', no: 4, gold: false, title: 'Hotel Nights', lines: ['Couples Confess', 'Room Service Romance'], issue: 'No. 238 • OCTOBER 1999 • $6.49' },
        bombshell_5: { series: 'bombshell', no: 5, gold: false, title: 'Office Hours', lines: ['Overtime Fantasies', 'Bosses Who Break Rules'], issue: 'No. 242 • NOVEMBER 1999 • $6.49' },
        bombshell_6: { series: 'bombshell', no: 6, gold: false, title: 'Car Wash Cuties', lines: ['Wet & Wild Weekend', 'Y2K Countdown Issue'], issue: 'No. 247 • DECEMBER 1999 • $6.49' },

        gold_chrome_1: { series: 'chrome', no: 1, gold: true, title: 'Back Seat Bingo', lines: ['Uncut & Uncensored'], issue: 'GOLD No. 1 • 1958' },
        gold_chrome_2: { series: 'chrome', no: 2, gold: true, title: 'Grease Monkey Romance', lines: ['Under the Hood — Uncut'], issue: 'GOLD No. 2 • 1959' },
        gold_chrome_3: { series: 'chrome', no: 3, gold: true, title: 'Backdoor Garage', lines: ['Rear Entry — Uncut'], issue: 'GOLD No. 3 • 1960' },
        gold_chrome_4: { series: 'chrome', no: 4, gold: true, title: 'Lifted at the Diner', lines: ['Full Nelson Special'], issue: 'GOLD No. 4 • 1961' },
        gold_honey_1: { series: 'honey', no: 1, gold: true, title: 'Ride ’Em Cowgirl', lines: ['Waterbed Hardcore', 'Nothing Left to Imagine'], issue: 'GOLD VOL. 1 • 1979' },
        gold_honey_2: { series: 'honey', no: 2, gold: true, title: 'Fireside Heat', lines: ['Shag Carpet Confessions', 'Raw & Uncensored'], issue: 'GOLD VOL. 2 • 1980' },
        gold_honey_3: { series: 'honey', no: 3, gold: true, title: 'Double Trouble', lines: ['Two Truckers, One Lady', 'Raw & Uncensored'], issue: 'GOLD VOL. 3 • 1981' },
        gold_honey_4: { series: 'honey', no: 4, gold: true, title: 'Sixty-Nine Nights', lines: ['Shag Rug Swap', 'Nothing Held Back'], issue: 'GOLD VOL. 4 • 1982' },
        gold_lovers_1: { series: 'lovers', no: 1, gold: true, title: 'Fur Rug Fantasies', lines: ['Real Couples, Nothing Hidden', 'Uncut Edition'], issue: 'GOLD No. 1 • 1980' },
        gold_lovers_2: { series: 'lovers', no: 2, gold: true, title: 'Lotus Lovers', lines: ['The Joy of Two', 'Uncut Edition'], issue: 'GOLD No. 2 • 1982' },
        gold_lovers_3: { series: 'lovers', no: 3, gold: true, title: 'The Other Door', lines: ['Couples Go Further', 'Uncut Edition'], issue: 'GOLD No. 3 • 1983' },
        gold_lovers_4: { series: 'lovers', no: 4, gold: true, title: 'All the Way Down', lines: ['Her Deepest Kiss', 'Uncut Edition'], issue: 'GOLD No. 4 • 1984' },
        gold_neon_1: { series: 'neon', no: 1, gold: true, title: 'After Hours', lines: ['XXX Uncut', 'Collector’s Issue'], issue: 'GOLD ISSUE 1 • 1987' },
        gold_neon_2: { series: 'neon', no: 2, gold: true, title: 'Steam Room', lines: ['Wet & Wild XXX', 'Collector’s Issue'], issue: 'GOLD ISSUE 2 • 1988' },
        gold_neon_3: { series: 'neon', no: 3, gold: true, title: 'Back Door', lines: ['Anal XXX', 'Collector’s Issue'], issue: 'GOLD ISSUE 3 • 1988' },
        gold_neon_4: { series: 'neon', no: 4, gold: true, title: 'Three Way', lines: ['Double Dose XXX', 'Collector’s Issue'], issue: 'GOLD ISSUE 4 • 1989' },
        gold_bombshell_1: { series: 'bombshell', no: 1, gold: true, title: 'Hardcore Hotel', lines: ['Do Not Disturb', 'Uncut Millennium Special'], issue: 'GOLD No. 1 • 1999 • $14.99' },
        gold_bombshell_2: { series: 'bombshell', no: 2, gold: true, title: 'VIP Lounge', lines: ['Strictly Private', 'Collector’s Edition'], issue: 'GOLD No. 2 • 2000 • $14.99' },
        gold_bombshell_3: { series: 'bombshell', no: 3, gold: true, title: 'Legs Up', lines: ['Room 69 Uncut', 'Hardcore Special'], issue: 'GOLD No. 3 • 2000 • $16.99' },
        gold_bombshell_4: { series: 'bombshell', no: 4, gold: true, title: 'Double Date', lines: ['Two Girls, One Lucky Guy', 'Collector’s Edition'], issue: 'GOLD No. 4 • 2000 • $16.99' }
    },

    cover(id) {
        return setup.ImagePath + 'game/magazines/' + id + '.jpg';
    },

    get(id) {
        return this.ISSUES[id];
    },

    /** Issues in shelf order: series as in SERIES, then number. gold: true / false / undefined (both). */
    list(gold) {
        const order = Object.keys(this.SERIES);
        return Object.keys(this.ISSUES)
            .filter((id) => gold === undefined || this.ISSUES[id].gold === gold)
            .sort((a, b) => {
                const A = this.ISSUES[a], B = this.ISSUES[b];
                return order.indexOf(A.series) - order.indexOf(B.series) || A.no - B.no;
            });
    },

    /** The save data (created on first use). */
    data() {
        const p = variables().player;
        p.magazines ??= {};
        p.magazineRead ??= {};
        return p.magazines;
    },

    count(id) {
        return Number(variables().player?.magazines?.[id] ?? 0) || 0;
    },

    ownedCount(gold) {
        return this.list(gold).filter((id) => this.count(id) > 0).length;
    },

    hasAny() {
        return Object.keys(this.ISSUES).some((id) => this.count(id) > 0);
    },

    seriesComplete(series, gold) {
        return this.list(gold).filter((id) => this.ISSUES[id].series === series).every((id) => this.count(id) > 0);
    },

    /** Adds an issue; a new one gives a little XP, finishing a series more. Returns true when it was new. */
    give(id, n = 1) {
        const m = this.data(), issue = this.ISSUES[id];
        if (!issue || !(n > 0)) return false;
        const isNew = !(this.count(id) > 0);
        m[id] = this.count(id) + n;
        if (isNew) {
            setup.perks?.addXp(issue.gold ? 15 : 5, 'magazine');
            if (this.seriesComplete(issue.series, issue.gold)) {
                setup.perks?.addXp(50, 'magazine series');
                setup.notify('Collection complete: <strong>' + this.SERIES[issue.series].title + (issue.gold ? ' Gold Editions' : '') + '</strong>!', 6000);
            }
        }
        return isNew;
    },

    /** A random issue to find: usually one you're missing (the 50s ones are rarer), sometimes a spare. */
    pick(gold = false) {
        const all = this.list(gold);
        const owned = all.filter((id) => this.count(id) > 0), missing = all.filter((id) => !(this.count(id) > 0));
        if (!missing.length || (owned.length && setup.percentageChance(this.DUPLICATE_CHANCE))) {
            return either(owned.length ? owned : all);
        }
        const weights = missing.map((id) => this.SERIES[this.ISSUES[id].series].weight);
        let r = Math.random() * weights.reduce((a, b) => a + b, 0);
        for (let i = 0; i < missing.length; i++) {
            r -= weights[i];
            if (r < 0) return missing[i];
        }
        return missing[missing.length - 1];
    },

    /** find() with a pct% chance (loot hooks in existing scenes); null when nothing turned up. */
    maybeFind(pct, gold = false) {
        return setup.percentageChance(pct) ? this.find(gold) : null;
    },

    /** Finds and keeps a random issue. Returns { id, isNew, text } for the scene. */
    find(gold = false) {
        const id = this.pick(gold), isNew = this.give(id);
        return {
            id,
            isNew,
            text: this.name(id) + (isNew ? ' <span class="mag-new">(new for your stash)</span>' : ' <span class="mag-dupe">(you already have it, a spare)</span>')
        };
    },

    name(id) {
        const i = this.ISSUES[id];
        return i ? '<strong>' + this.SERIES[i.series].title + (i.gold ? ' Gold Edition' : '') + ' #' + i.no + '</strong>' : String(id);
    },

    sellPrice(id) {
        const base = this.ISSUES[id]?.gold ? this.SELL.gold : this.SELL.regular;
        return setup.perks ? setup.perks.sellPrice(base) : base;
    },

    /** Sells one spare (never the last copy). Returns the caps, or 0. */
    sell(id) {
        if (!(this.count(id) > 1)) return 0;
        const m = this.data(), price = this.sellPrice(id);
        m[id] -= 1;
        variables().player.money += price;
        return price;
    },

    /** Spares that can be given away (the gift picker). */
    spares() {
        return this.list().filter((id) => this.count(id) > 1);
    },

    /**
     * Gives a spare to an adult NPC. Relationship +3 (Gold +6), halved when the pictures aren't their taste: the
     * regular covers are women (likesGirls), Lovers' Lane is couples (likesGuys or likesGirls). A little corruption.
     * Returns the relationship gain, or null when it can't be given.
     */
    gift(id, npc) {
        const issue = this.ISSUES[id];
        if (!issue || !(this.count(id) > 1) || !npc || setup.getAge(npc) < 18) return null;
        this.data()[id] -= 1;
        const suits = issue.series === 'lovers' ? !!(npc.likesGuys || npc.likesGirls) : !!npc.likesGirls;
        const rel = Math.round((issue.gold ? 6 : 3) * (suits ? 1 : 0.5));
        npc.relationship = Math.min(100, (npc.relationship ?? 0) + rel);
        npc.corruption = Math.min(100, (npc.corruption ?? 0) + (issue.gold ? 2 : 1));
        npc.happy = Math.min(100, (npc.happy ?? 0) + 1);
        return rel;
    },

    /** Reads an issue. The first read of each: +1 sex experience (up to READ_SEXP_CAP from magazines); after that it's for the mood. */
    read(id) {
        const p = variables().player, issue = this.ISSUES[id];
        if (!issue) return null;
        this.data();
        const first = !p.magazineRead[id];
        p.magazineRead[id] = true;
        let effect;
        const horny = first ? (issue.gold ? 10 : 5) : (issue.gold ? 20 : 10);
        if (first && (p.magazineSexp ?? 0) < this.READ_SEXP_CAP) {
            p.sexp = (p.sexp ?? 0) + 1;
            p.magazineSexp = (p.magazineSexp ?? 0) + 1;
            effect = 'You picked up a thing or two. <strong>(Sex experience +1, Horny +' + horny + ')</strong>';
        } else {
            effect = 'It did its job. <strong>(Horny +' + horny + ')</strong>';
        }
        $.wiki('<<horny ' + horny + '>>');
        return { text: this.readText(id), effect };
    },

    readText(id) {
        const i = this.ISSUES[id], s = this.SERIES[i.series], line = i.lines[0] ?? i.title;
        if (i.gold) {
            return 'The shrink-wrap crackled as you peeled it back. Nobody had opened this ' + s.title + ' Gold Edition since it left the printer, and "' + i.title + '" held nothing back.';
        }
        const pools = {
            chrome: [
                'The paper was soft as cloth and smelled of old garages. "' + i.title + '" ran across a spread of girls leaning on chrome bumpers, all smiles and seamed stockings.',
                'Somebody had read this one a lot: the staples had rusted and the centrefold had been taped twice. "' + line + '" was printed over a pin-up who looked straight at you.'
            ],
            honey: [
                'Brown carpet, wood panelling and a lot of skin. "' + i.title + '" promised the reader a hot summer, and for once a magazine kept its promise.',
                'The pages had gone amber with age. Between the waterbed ads and the readers\' letters, "' + line + '" filled four glossy pages.'
            ],
            lovers: [
                'Couples, and nothing staged about them. "' + i.title + '" read like a holiday album nobody was meant to see.',
                'Soft focus, candlelight and two people very busy with each other. "' + line + '" took up the middle of the issue.'
            ],
            neon: [
                'Hairspray, leg warmers and neon. "' + i.title + '" was loud even on paper.',
                'The colours had barely faded. "' + line + '" spread across a fold-out that covered your whole lap.'
            ],
            bombshell: [
                'Glossy, heavy and still smelling faintly of perfume ads. "' + i.title + '" opened on a spread that didn\'t leave much to the imagination.',
                'The last summer before everything ended, in full colour. "' + line + '" had its corner folded down by the last owner.'
            ]
        };
        return either(pools[i.series]);
    },

    /** Under the Underground shop counter: one sealed Gold Edition at a time, a new one GOLD_RESTOCK_DAYS after a sale. */
    blackMarketOffer() {
        const v = variables(), st = (v.game.magazineMarket ??= {});
        if (!st.id || (st.sold && v.game.day >= (st.day ?? 0) + this.GOLD_RESTOCK_DAYS)) {
            st.id = this.pick(true);
            st.day = v.game.day;
            st.sold = false;
        }
        return st.sold ? null : st.id;
    },

    buyBlackMarket() {
        const v = variables(), st = v.game.magazineMarket, price = this.blackMarketPrice();
        if (!st?.id || st.sold || v.player.money < price) return false;
        v.player.money -= price;
        st.sold = true;
        st.day = v.game.day;
        this.give(st.id);
        return true;
    },

    blackMarketPrice() {
        return setup.perks ? setup.perks.buyPrice(this.GOLD_PRICE) : this.GOLD_PRICE;
    },

    /** Old saves: the start item porn_magazine becomes Chrome & Curves #1 in the collection (onSaveLoad, every moment). */
    migrate(v) {
        if (!v?.player) return;
        let n = 0;
        for (const inv of [v.backpack, v.storage]) {
            if (inv && typeof inv.count === 'function' && inv.count('porn_magazine') > 0) {
                n += inv.count('porn_magazine');
                inv.drop('porn_magazine', inv.count('porn_magazine'));
            }
        }
        if (n) {
            v.player.magazines ??= {};
            v.player.magazines.chrome_1 = (Number(v.player.magazines.chrome_1) || 0) + n;
        }
    }
};
