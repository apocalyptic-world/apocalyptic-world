/**
 * The Photographer's Bunker (0.94). An on-foot explore find (Explore.tw): a pre-war glamour photographer's private
 * darkroom under a collapsed garage. The MC takes home his camera, his prints and the last sealed rolls of film.
 * Later, in the evening, a guest finds the prints in the bedroom and wants one of the old poses taken of her
 * (Bedroom.tw). Every session uses one roll; the developed prints hang on the photo line in the bedroom.
 *
 * State: $player.photoStudio = { found_day, film, last_day, left, broken, repaired_day, photos: [{ id, name, pose, day }] }
 * (left = the MC left the camera with the dead photographer: no film, no sessions)
 */
setup.photoStudio = {
    FILM: 6,          // rolls found in the bunker
    MIN_DAY: 20,      // explore find from this day
    FIRST_WAIT: 2,    // days after the find before the first session
    WAIT: 5,          // days between sessions
    MIN_REL: 60,

    POSES: {
        bed: {
            label: 'Stockings, on the bed',
            image: 'places/bedroom/photo_pose_bed.jpg',
            print: 'lying back on the bed in stockings, arms behind her head'
        },
        window: {
            label: 'A sheet, at the window',
            image: 'places/bedroom/photo_pose_window.jpg',
            print: 'by the window in the evening light, a bed sheet gathered around her hips and nothing else'
        },
        rug: {
            label: 'On the fur, by lamplight',
            image: 'places/bedroom/photo_pose_rug.jpg',
            print: 'kneeling naked on the fur by lamplight, looking back over her shoulder'
        },
        chair: {
            label: 'Your shirt, on a chair',
            image: 'places/bedroom/photo_pose_chair.jpg',
            print: 'leaning back in the old chair in your open shirt and nothing else'
        }
    },

    state() {
        return variables().player?.photoStudio ?? null;
    },

    found() {
        return !!this.state();
    },

    exploreReady() {
        return !this.found() && variables().game.day > this.MIN_DAY;
    },

    /** called once from the bunker passage; broken = the shutter is jammed, fixed at the workbench */
    take(broken = false) {
        if (this.found()) return;
        variables().player.photoStudio = { found_day: variables().game.day, film: this.FILM, photos: [] };
        if (broken) variables().player.photoStudio.broken = true;
    },

    broken() {
        return !!this.state()?.broken;
    },

    /** workbench (Workbench items.tw): the first session can come FIRST_WAIT days after the repair */
    repair() {
        const s = this.state();
        if (!s?.broken) return;
        delete s.broken;
        s.repaired_day = variables().game.day;
    },

    /** he keeps it: the event is over, no camera */
    leave() {
        if (this.found()) return;
        variables().player.photoStudio = { found_day: variables().game.day, film: 0, photos: [], left: true };
    },

    film() {
        return this.state()?.film ?? 0;
    },

    photos() {
        return this.state()?.photos ?? [];
    },

    photographed(npc) {
        return this.photos().some(p => p.id === npc.id);
    },

    /** $guests indices who would ask to be photographed tonight */
    candidates() {
        const s = this.state();
        if (!s || s.film <= 0 || s.broken) return [];
        const day = variables().game.day;
        if (day < (s.repaired_day ?? s.found_day) + this.FIRST_WAIT || (s.last_day !== undefined && day < s.last_day + this.WAIT)) return [];
        const guests = variables().guests ?? [];
        const out = [];
        guests.forEach((g, i) => {
            if (!g || g.gender !== setup.GENDER.WOMAN || !(g.likesGuys ?? false) || (g.relationship ?? 0) < this.MIN_REL) return;
            if (typeof g.sick !== 'undefined' || g.location === 'school' || (g.traits ?? []).includes('feral')) return;
            if (setup.isAtWork && setup.isAtWork(g, variables().weather)) return;
            if (g.chastityBelt === true || !setup.Tangle.eligible(g) || this.photographed(g)) return;
            out.push(i);
        });
        return out;
    },

    /** she asked and the MC said not tonight: she waits out the usual gap */
    snooze() {
        const s = this.state();
        if (s) s.last_day = variables().game.day;
    },

    /** one roll used, one print in the box */
    shoot(npc, pose) {
        const s = this.state();
        if (!s || s.film <= 0) return;
        s.film -= 1;
        s.last_day = variables().game.day;
        s.photos.push({ id: npc.id, name: npc.name, pose, day: variables().game.day });
        npc.relationship = Math.min((npc.relationship ?? 0) + 5, 100);
    }
};
