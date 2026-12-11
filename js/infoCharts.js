/*
 * Small charts for the Info screen (Settlement management - info), styled by css/infoCharts.css.
 * Each takes buckets in display order: [{ label, names: [] }]. Hovering a column or segment lists the names.
 */
setup.infoCharts = {
    /* Short axis labels for setup.agePeriod: 'late teens' -> '18-19', 'early 30s' -> '30-34', 'late 30s' -> '35-39' */
    ageLabel: function (period) {
        if (period === 'late teens') return '18-19';
        const m = /^(early|late) (\d)0s$/.exec(period);
        if (!m) return period;
        const from = Number(m[2]) * 10 + (m[1] === 'late' ? 5 : 0);
        return from + '-' + (from + 4);
    },

    /* Muted to gold, from 'repulsive looking' to 'stunning' (setup.beautyDescription order) */
    BEAUTY_COLORS: ['#5b4a5e', '#6d5670', '#7d6680', '#8a7a8f', '#9a8f9e', '#aaa49a', '#c2a878', '#d4b05e', '#e6b845', '#f5c518'],

    tip: function (label, names) {
        const text = label + ' (' + names.length + ')' + (names.length ? ': ' + names.join(', ') : '');
        return ' aria-label="' + text.replace(/"/g, '&quot;') + '" data-balloon-pos="up" data-balloon-length="large"';
    },

    /** Columns for each age bucket, empty ones kept so gaps show; trailing empty buckets dropped */
    ages: function (buckets) {
        let last = buckets.length - 1;
        while (last > 0 && !buckets[last].names.length) last--;
        const shown = buckets.slice(0, last + 1);
        const max = Math.max(1, ...shown.map(b => b.names.length));
        const cols = shown.map(b => {
            const n = b.names.length;
            const height = n ? Math.max(3, Math.round(n / max * 100)) : 0;
            const label = this.ageLabel(b.label);
            return '<div class="ic-col"' + this.tip(ucfirst(b.label), b.names) + '>'
                + '<span class="ic-col-count">' + (n || '') + '</span>'
                + '<div class="ic-col-track"><div class="ic-col-bar" style="height: ' + height + '%"></div></div>'
                + '<span class="ic-col-label">' + label + '</span>'
                + '</div>';
        });
        return '<div class="ic-ages">' + cols.join('') + '</div>';
    },

    /** One bar split by beauty level, widths by count, with a legend of the levels present */
    beauty: function (buckets) {
        const total = buckets.reduce((sum, b) => sum + b.names.length, 0);
        if (!total) return '';
        const segs = [], legend = [];
        buckets.forEach((b, i) => {
            const n = b.names.length;
            if (!n) return;
            const color = this.BEAUTY_COLORS[i] ?? this.BEAUTY_COLORS[this.BEAUTY_COLORS.length - 1];
            const short = b.label.replace(' looking', '');
            segs.push('<div class="ic-seg" style="flex-grow: ' + n + '; background: ' + color + '"' + this.tip(ucfirst(b.label), b.names) + '>'
                + (n / total >= 0.06 ? n : '') + '</div>');
            legend.push('<span class="ic-key"><span class="ic-swatch" style="background: ' + color + '"></span>' + short + ' ' + n + '</span>');
        });
        return '<div class="ic-beauty"><div class="ic-bar">' + segs.join('') + '</div><div class="ic-legend">' + legend.join('') + '</div></div>';
    }
};
