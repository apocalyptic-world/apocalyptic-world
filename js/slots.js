/**
 * Slot machine in the Underground City bar, next to the roulette (views/underground_city/Slot machine.tw).
 * One-armed bandit with 3 reels. The reel symbols are 12 pin-up girls (head-and-shoulders pictures,
 * images/places/underground/slots/sym_<girl>.jpg): three of the same girl wins her prize in caps. The clothed girls
 * pay little and turn up often, the prizes climb through lingerie, topless and nude, and the 3 rare XXX girls pay the
 * most. Like a real video slot the outcome comes first from a chance table, then the reels are drawn to show it.
 * ~93% return, a win on ~26% of pulls.
 * Sounds are made with Web Audio (no files): reel ticks while spinning, a clunk per reel, a win jingle or a lose buzz.
 * Per-visit state lives in $slots { bet, last, animate }, deleted on leaving like $roulette.
 */
setup.slots = {
    BETS: [5, 10, 25, 50],

    /**
     * One line per girl: three of her on the reels pays mult x bet (stake included). chance = per pull.
     * Hardcore girls carry an XXX badge on the reel.
     */
    LINES: [
        { girl: 'jackpot_3', tier: 'jackpot', mult: 250, chance: 0.00012 },
        { girl: 'jackpot_2', tier: 'jackpot', mult: 100, chance: 0.0003 },
        { girl: 'jackpot_1', tier: 'jackpot', mult: 60, chance: 0.0005 },
        { girl: 'nude_3', tier: 'nude', mult: 40, chance: 0.0008 },
        { girl: 'nude_2', tier: 'nude', mult: 30, chance: 0.0012 },
        { girl: 'nude_1', tier: 'nude', mult: 20, chance: 0.002 },
        { girl: 'mid_3', tier: 'mid', mult: 15, chance: 0.0035 },
        { girl: 'mid_2', tier: 'mid', mult: 10, chance: 0.006 },
        { girl: 'mid_1', tier: 'mid', mult: 6, chance: 0.012 },
        { girl: 'tease_3', tier: 'tease', mult: 4, chance: 0.03 },
        { girl: 'tease_2', tier: 'tease', mult: 3, chance: 0.06 },
        { girl: 'tease_1', tier: 'tease', mult: 2, chance: 0.13 }
    ],

    /** How often each girl turns up on a spinning or losing reel: the clothed ones a lot, the hardcore ones rarely */
    REEL_WEIGHT: { tease: 6, mid: 4, nude: 2.5, jackpot: 1 },

    SFW_GLYPHS: { tease: '🍒', mid: '💋', nude: '🍑', jackpot: '💎' },

    TIER_NAMES: { tease: 'Small win', mid: 'Good win', nude: 'Big win', jackpot: 'JACKPOT' },

    init(state) {
        if (!this.BETS.includes(state.bet)) state.bet = this.BETS[0];
        return state;
    },

    line(girl) {
        return this.LINES.find((l) => l.girl === girl);
    },

    /** Any girl for a reel, by REEL_WEIGHT */
    roll() {
        let r = Math.random() * this.LINES.reduce((sum, l) => sum + this.REEL_WEIGHT[l.tier], 0);
        for (const l of this.LINES) {
            r -= this.REEL_WEIGHT[l.tier];
            if (r < 0) return l.girl;
        }
        return this.LINES[this.LINES.length - 1].girl;
    },

    /** The line these reels win (three of the same girl), or undefined */
    lineFor(reels) {
        return reels[0] === reels[1] && reels[1] === reels[2] ? this.line(reels[0]) : undefined;
    },

    /** Reels that show this line, or a loss (never three of a kind) when line is null */
    reelsFor(line) {
        if (line) return [line.girl, line.girl, line.girl];
        for (let tries = 0; tries < 200; tries++) {
            const reels = [this.roll(), this.roll(), this.roll()];
            if (!this.lineFor(reels)) return reels;
        }
        return ['tease_1', 'tease_2', 'mid_1'];
    },

    /** Error text for pulling the lever, or '' */
    pullError(state, money) {
        if (!this.BETS.includes(state.bet)) return 'Pick a bet first.';
        if (state.bet > money) return "You don't have enough caps.";
        return '';
    },

    /** Takes the bet, picks the outcome and pays. */
    pull(state) {
        const v = variables();
        const bet = state.bet;
        v.player.money -= bet;
        let r = Math.random(), line = null;
        for (const l of this.LINES) {
            if (r < l.chance) { line = l; break; }
            r -= l.chance;
        }
        const payout = line ? bet * line.mult : 0;
        v.player.money += payout;
        v.player.gambler = (v.player.gambler ?? 0) + 1;
        state.last = { reels: this.reelsFor(line), bet, payout, tier: line?.tier ?? null };
        state.animate = true;
        return state.last;
    },

    /** Reel symbol image path of a girl */
    symbol(girl) {
        return setup.ImagePath + 'places/underground/slots/sym_' + girl + '.jpg';
    },

    /** Spins the reels on the page for the last pull (with sound), then shows the result. Without a fresh pull the reels just stand. */
    showPull(state) {
        const last = state?.last;
        const $reels = $('.sl-reel');
        if (!last) {
            const idle = this.reelsFor(null);
            $reels.each((i, el) => this.fillReel(el, [idle[i]]));
            return;
        }
        if (!state.animate) {
            $reels.each((i, el) => this.fillReel(el, [last.reels[i]]));
            return;
        }
        state.animate = false; /* active state only: a reload of this moment plays it again, which is fine */
        const $hidden = $('.sl-hide').addClass('sl-wait');
        const $money = $('#story-caption .money');
        if (last.payout) $money.text(variables().player.money - last.payout);
        const stopTicks = this.sound.ticks();
        let left = $reels.length;
        $reels.each((i, el) => {
            const strip = Array.from({ length: 14 + i * 5 }, () => this.roll()).concat(last.reels[i]);
            const $strip = this.fillReel(el, strip);
            const cell = el.clientHeight;
            const secs = 1 + i * 0.45;
            $strip.css({ transition: 'none', transform: 'translateY(0)' });
            void $strip[0].offsetHeight;
            $strip.css({ transition: 'transform ' + secs + 's cubic-bezier(0.2, 0.7, 0.25, 1.05)', transform: 'translateY(' + (-cell * (strip.length - 1)) + 'px)' });
            setTimeout(() => {
                this.sound.clunk();
                if (--left) return;
                stopTicks();
                $hidden.removeClass('sl-wait').addClass('sl-reveal');
                $money.text(variables().player.money);
                if (last.tier === 'jackpot') this.sound.jackpot();
                else if (last.tier) this.sound.win();
                else this.sound.lose();
            }, secs * 1000 + 100);
        });
    },

    fillReel(el, symbols) {
        const $strip = $('<div class="sl-strip"></div>');
        symbols.forEach((p) => {
            const $sym = $('<div class="sl-sym"></div>');
            if (settings.SFWmode) $sym.text(this.SFW_GLYPHS[this.line(p)?.tier] ?? '?'); /* safe mode: no girls, one plain symbol per tier */
            else $sym.append($('<img alt="">').attr('src', this.symbol(p)));
            if (this.line(p)?.tier === 'jackpot') $sym.append('<span class="sl-badge">XXX</span>');
            $strip.append($sym);
        });
        $(el).empty().append($strip);
        return $strip;
    },

    /** Machine sounds made with Web Audio, at the game's volume; silent when background sound is off. */
    sound: {
        ctx: null,
        level() {
            if (settings.bgVolumeEnabled === false) return 0;
            return Math.max(0, Math.min(1, (settings.volume ?? 50) / 100)) * 0.35;
        },
        audio() {
            if (!this.level()) return null;
            try {
                this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
                if (this.ctx.state === 'suspended') this.ctx.resume();
                return this.ctx;
            } catch (e) {
                return null;
            }
        },
        /** One tone: frequency, start offset and length in seconds, wave type, loudness 0-1 */
        tone(freq, at, len, type = 'square', loud = 0.5, slideTo = null) {
            const ac = this.audio();
            if (!ac) return;
            const t = ac.currentTime + at, osc = ac.createOscillator(), gain = ac.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, t);
            if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + len);
            gain.gain.setValueAtTime(this.level() * loud, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + len);
            osc.connect(gain).connect(ac.destination);
            osc.start(t);
            osc.stop(t + len + 0.02);
        },
        /** Reel ticking until the returned function is called */
        ticks() {
            if (!this.audio()) return () => {};
            const id = setInterval(() => this.tone(1400 + Math.random() * 300, 0, 0.025, 'square', 0.18), 65);
            return () => clearInterval(id);
        },
        clunk() {
            this.tone(180, 0, 0.12, 'triangle', 0.9, 60);
        },
        win() {
            [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, i * 0.1, 0.18, 'square', 0.35));
        },
        jackpot() {
            for (let r = 0; r < 3; r++) [784, 988, 1175, 1568, 1175, 1568].forEach((f, i) => this.tone(f, r * 0.62 + i * 0.1, 0.16, 'square', 0.35));
        },
        lose() {
            this.tone(220, 0, 0.25, 'sawtooth', 0.3, 110);
        }
    }
};
