/**
 * Octavia - Mira's Voice (0.94). Some days after 'Rebuild the Emberclaw' Octavia asks the player to come back with her
 * to the old camp, where the tribe still hangs in the trees since 'Annihilation #2'. A crow there learned Mira's last
 * words. They cut the dead down and burn them the Emberclaw way; one shared board goes up in the Quiet Field.
 *
 * State on $characters.octavia.quests: mira_day (the event), mira_crow_day (she kept the crow),
 * mira_crow_free_day (she let it go), mira_word_day (the crow said its first word in Octavia's own voice).
 * The crow lives where she lives: her guesthouse room, later her Emberclaw camp.
 */
setup.miraVoice = {
    WAIT_DAYS: 4,      // after rebuild_tribe_day
    WORD_DAYS: 10,     // after mira_crow_day, the crow has learned a word from her
    DEAD: 23,          // cut down at the old camp

    quests() {
        return variables().characters?.octavia?.quests ?? null;
    },

    /** where: 'room' (she still lives in the guesthouse) or 'camp' (Emberclaw camp) */
    ready(where) {
        const q = this.quests();
        if (!q || !isMetChar('octavia') || typeof q.rebuild_tribe_day === 'undefined' || typeof q.mira_day !== 'undefined') return false;
        if (variables().game.day < q.rebuild_tribe_day + this.WAIT_DAYS) return false;
        return where === 'camp' ? !!q.emberclaw_ready_day : !q.emberclaw_ready_day;
    },

    hasCrow() {
        return typeof this.quests()?.mira_crow_day !== 'undefined';
    },

    /** The crow learns 'home' from her once, then keeps it */
    wordReady() {
        const q = this.quests();
        return this.hasCrow() && typeof q.mira_word_day === 'undefined' && variables().game.day >= q.mira_crow_day + this.WORD_DAYS;
    },

    /** One line about the crow for her room or camp, the same all day */
    crowLine() {
        const q = this.quests(), day = variables().game.day;
        const lines = [
            'The crow sat on the back of her chair, turning its head to look at you with one eye and then the other.',
            'The crow was asleep on the shelf above her bed, feathers puffed up, one foot tucked away.',
            'Somewhere above you the crow said <em>"Octavia?"</em> in a young girl\'s voice. Octavia did not look up. <em>"I\'m here,"</em> she said quietly, the way you answer someone in the next room.',
            'The crow was picking at a crust on the windowsill and watching the yard.'
        ];
        if (typeof q.mira_word_day !== 'undefined') {
            lines.push('The crow walked along the table, stopped in front of you and said <em>"Home,"</em> in Octavia\'s voice, very pleased with itself.');
        }
        return lines[day % lines.length];
    },

    /** The shared board in the Quiet Field */
    addMarker() {
        setup.quietField.addGroup({
            id: 'emberclaw_tribe',
            name: 'The Emberclaw',
            how: 'hanged at the old camp, given to the fire',
            count: this.DEAD,
            lines: [
                'One board for ' + this.DEAD + ' names. Octavia carved every one of them herself, the morning after you came back from the old camp.',
                'They were hanged from the trees of their own camp while she was away. Mira was nineteen. She wanted to learn how to track deer.',
                'Their ashes went up with the smoke at the old camp, the Emberclaw way. There is nobody under the board.'
            ]
        });
    }
};
