/**
 * Roulette in the Underground City bar, next to blackjack (views/underground_city/Roulette.tw).
 * European wheel (single 0), one bet per spin, 5-500 caps, normal payouts:
 * even-money bets 1:1, dozens 2:1, a single number 35:1. 0 loses every outside bet.
 * Per-visit state lives in $roulette { bet, pick, last, history }, deleted on leaving like $blackjack.
 */
setup.roulette = {
    MIN_BET: 5,
    MAX_BET: 500,
    RED: [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36],

    /** Outside bets: label, payout (x:1) and which numbers win. */
    BETS: {
        red:    { label: 'Red',     pays: 1, wins: (n) => setup.roulette.RED.includes(n) },
        black:  { label: 'Black',   pays: 1, wins: (n) => n > 0 && !setup.roulette.RED.includes(n) },
        odd:    { label: 'Odd',     pays: 1, wins: (n) => n > 0 && n % 2 === 1 },
        even:   { label: 'Even',    pays: 1, wins: (n) => n > 0 && n % 2 === 0 },
        low:    { label: '1-18',    pays: 1, wins: (n) => n >= 1 && n <= 18 },
        high:   { label: '19-36',   pays: 1, wins: (n) => n >= 19 },
        dozen1: { label: '1st 12',  pays: 2, wins: (n) => n >= 1 && n <= 12 },
        dozen2: { label: '2nd 12',  pays: 2, wins: (n) => n >= 13 && n <= 24 },
        dozen3: { label: '3rd 12',  pays: 2, wins: (n) => n >= 25 }
    },

    color(n) {
        return n === 0 ? 'green' : (this.RED.includes(n) ? 'red' : 'black');
    },

    /** A pick is an outside-bet key or 'n<number>' for a single number (0-36). */
    isNumberPick(pick) {
        return typeof pick === 'string' && /^n(\d|[12]\d|3[0-6])$/.test(pick);
    },

    valid(pick) {
        return this.isNumberPick(pick) || Object.prototype.hasOwnProperty.call(this.BETS, pick);
    },

    pays(pick) {
        return this.isNumberPick(pick) ? 35 : (this.BETS[pick]?.pays ?? 0);
    },

    label(pick) {
        if (this.isNumberPick(pick)) return 'Number ' + pick.slice(1);
        return this.BETS[pick]?.label ?? '';
    },

    wins(pick, n) {
        if (this.isNumberPick(pick)) return Number(pick.slice(1)) === n;
        return !!this.BETS[pick]?.wins(n);
    },

    /** Bet error text for the page, or '' when the bet is fine. */
    betError(bet, pick, money) {
        if (!this.valid(pick)) return 'Pick a bet on the table first.';
        if (!Number.isInteger(bet)) return 'Invalid bet.';
        if (bet < this.MIN_BET) return 'The smallest bet is ' + this.MIN_BET + ' caps.';
        if (bet > this.MAX_BET) return 'The table limit is ' + this.MAX_BET + ' caps.';
        if (bet > money) return "You don't have enough caps.";
        return '';
    },

    /**
     * Takes the bet, spins and pays out. Returns the result for the page:
     * { n, color, pick, bet, won, payout } (payout = caps handed back, stake included).
     */
    spin(state) {
        const v = variables();
        const bet = Number(state.bet), pick = state.pick;
        v.player.money -= bet;
        const n = randomInteger(0, 36);
        const won = this.wins(pick, n);
        const payout = won ? bet * (this.pays(pick) + 1) : 0;
        v.player.money += payout;
        v.player.gambler = (v.player.gambler ?? 0) + 1;
        if (won && this.isNumberPick(pick)) {
            v.player.stats ??= {};
            v.player.stats.roulette_numbers = (v.player.stats.roulette_numbers ?? 0) + 1;
        }
        state.history = [n].concat(state.history ?? []).slice(0, 12);
        state.last = { n, color: this.color(n), pick, bet, won, payout };
        state.animate = true; /* the page plays the wheel once, then shows the result */
        return state.last;
    },

    /** Plays the wheel for the last spin on the page; hides the result, the newest history dot and the payout in the sidebar until the ball stops. */
    showSpin(state) {
        const last = state?.last;
        if (!last) return this.animate(-1);
        if (!state.animate) return this.animate(last.n, null, true);
        state.animate = false; /* active state only: a reload of this moment plays it again, which is fine */
        const $hidden = $('#rl-result-text, .rl-history .rl-dot:first-of-type').addClass('rl-wait');
        const $money = $('#story-caption .money');
        if (last.payout) $money.text(variables().player.money - last.payout);
        this.animate(last.n, () => {
            $hidden.removeClass('rl-wait').addClass('rl-reveal');
            $money.text(variables().player.money);
        });
    },

    /** Pocket order on a European wheel, clockwise from 0. */
    ORDER: [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26],

    /** Point on a circle around the wheel centre (100,100); deg clockwise from the top. */
    polar(r, deg) {
        const a = deg * Math.PI / 180;
        return [100 + r * Math.sin(a), 100 - r * Math.cos(a)];
    },

    /** The wheel as SVG: fixed bowl, a rotor group (#rl-rotor) and the ball (#rl-ball-dot). */
    wheelSvg() {
        const step = 360 / 37, p = (r, d) => this.polar(r, d).map((v) => v.toFixed(2)).join(' ');
        const fill = { red: '#b3161b', black: '#161616', green: '#178a43' };
        let pockets = '', numbers = '';
        this.ORDER.forEach((n, i) => {
            const a0 = i * step - step / 2, a1 = i * step + step / 2;
            pockets += '<path d="M ' + p(78, a0) + ' A 78 78 0 0 1 ' + p(78, a1) + ' L ' + p(57, a1) + ' A 57 57 0 0 0 ' + p(57, a0) + ' Z" fill="' + fill[this.color(n)] + '" stroke="#c9a54a" stroke-width="0.6"/>';
            const [x, y] = this.polar(72, i * step);
            numbers += '<text x="' + x.toFixed(2) + '" y="' + y.toFixed(2) + '" transform="rotate(' + (i * step).toFixed(2) + ' ' + x.toFixed(2) + ' ' + y.toFixed(2) + ')" text-anchor="middle" dominant-baseline="central">' + n + '</text>';
        });
        let spokes = '';
        for (let k = 0; k < 8; k++) spokes += '<line x1="' + p(12, k * 45).replace(' ', '" y1="') + '" x2="' + p(54, k * 45).replace(' ', '" y2="') + '" stroke="#c9a54a" stroke-width="1.4" stroke-linecap="round"/>';
        return '<svg class="rl-wheel" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
            + '<defs><radialGradient id="rl-wood" cx="50%" cy="45%" r="60%"><stop offset="0%" stop-color="#8a5a2e"/><stop offset="100%" stop-color="#3a2210"/></radialGradient>'
            + '<radialGradient id="rl-cone" cx="45%" cy="40%" r="65%"><stop offset="0%" stop-color="#b07a42"/><stop offset="100%" stop-color="#5a3518"/></radialGradient>'
            + '<radialGradient id="rl-brass" cx="40%" cy="35%" r="70%"><stop offset="0%" stop-color="#ffe9a8"/><stop offset="100%" stop-color="#9a7420"/></radialGradient>'
            + '<radialGradient id="rl-ballg" cx="35%" cy="35%" r="70%"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#bdbdbd"/></radialGradient></defs>'
            + '<circle cx="100" cy="100" r="99" fill="url(#rl-wood)" stroke="#1e1208" stroke-width="2"/>'
            + '<circle cx="100" cy="100" r="90" fill="#2a190c" stroke="#6b4a26" stroke-width="1.5"/>'
            + '<circle cx="100" cy="100" r="80" fill="none" stroke="#c9a54a" stroke-width="1"/>'
            + '<g id="rl-rotor">' + pockets
            + '<g class="rl-wheel-nums">' + numbers + '</g>'
            + '<circle cx="100" cy="100" r="57" fill="url(#rl-cone)" stroke="#c9a54a" stroke-width="1"/>' + spokes
            + '<circle cx="100" cy="100" r="10" fill="url(#rl-brass)"/>'
            + '<rect x="96.5" y="80" width="7" height="40" rx="3" fill="url(#rl-brass)"/><rect x="80" y="96.5" width="40" height="7" rx="3" fill="url(#rl-brass)"/>'
            + '<circle cx="100" cy="100" r="5" fill="#fff3c4"/></g>'
            + '<circle id="rl-ball-dot" cx="-10" cy="-10" r="3.4" fill="url(#rl-ballg)" stroke="#777" stroke-width="0.4"/>'
            + '</svg>';
    },

    /**
     * Spins the wheel in #rl-wheel-box and drops the ball into pocket `n`, then calls done().
     * Only the picture: the spin is already decided and paid (spin()), so a reload just replays it.
     * still = true draws the ball resting in its pocket at once (no animation).
     */
    animate(n, done, still = false) {
        const box = document.getElementById('rl-wheel-box');
        if (!box) return done?.();
        box.innerHTML = this.wheelSvg();
        const rotor = box.querySelector('#rl-rotor'), ball = box.querySelector('#rl-ball-dot');
        const step = 360 / 37, idx = this.ORDER.indexOf(n);
        const setBall = (r, deg) => { const [x, y] = this.polar(r, deg); ball.setAttribute('cx', x.toFixed(2)); ball.setAttribute('cy', y.toFixed(2)); };
        const R0 = Math.random() * 360, R1 = R0 + 360 * 2 + Math.random() * 360;
        const rotorAt = (t) => R0 + (R1 - R0) * (1 - Math.pow(1 - t, 3));
        if (idx < 0) { ball.setAttribute('cx', '-10'); rotor.setAttribute('transform', 'rotate(' + R0.toFixed(2) + ' 100 100)'); return done?.(); }
        if (still) {
            rotor.setAttribute('transform', 'rotate(' + R1.toFixed(2) + ' 100 100)');
            setBall(62, R1 + idx * step);
            return done?.();
        }
        const DUR = 4200, LAND = 0.72;
        const target = rotorAt(LAND) + idx * step, B0 = target + 360 * 5;
        const t0 = performance.now();
        const frame = (now) => {
            if (!box.isConnected) return;
            const t = Math.min(1, (now - t0) / DUR), rot = rotorAt(t);
            rotor.setAttribute('transform', 'rotate(' + rot.toFixed(2) + ' 100 100)');
            if (t < LAND) {
                const u = t / LAND, e = 1 - Math.pow(1 - u, 2.2);
                /* rolls on the outer track, then spirals down and bounces over the frets */
                const r = u < 0.6 ? 85 : 85 - (85 - 62) * Math.min(1, (u - 0.6) / 0.4) + Math.sin(u * 60) * 2.2 * (1 - u);
                setBall(r, B0 + (target - B0) * e);
            } else {
                setBall(62, rot + idx * step);
            }
            if (t < 1) requestAnimationFrame(frame);
            else done?.();
        };
        requestAnimationFrame(frame);
    },

    /** Marks the chosen bet on the table and updates the "Your bet" line (no page reload). */
    markPick(pick) {
        $('.rl-cell').removeClass('rl-picked');
        $('.rl-cell[data-pick="' + pick + '"]').addClass('rl-picked');
        $('#rl-pick').html(this.valid(pick)
            ? 'Your bet: <strong>' + this.label(pick) + '</strong> (pays ' + this.pays(pick) + ':1)'
            : 'Tap a number or a box on the table to place your bet.');
    }
};
