export function localMinute(date, timeZone) {
    const parts = new Intl.DateTimeFormat('sv-SE', {
        timeZone, year:'numeric', month:'2-digit', day:'2-digit',
        hour:'2-digit', minute:'2-digit', hourCycle:'h23'
    }).formatToParts(new Date(date));
    const { year, month, day, hour, minute } = Object.fromEntries(parts.map(p => [p.type, p.value]));
    return year + '-' + month + '-' + day + 'T' + hour + ':' + minute;
}

export function releaseTime(input, zone) {
    // Sample both sides of any daylight saving transition.
    const wall = Date.parse(input + ':00Z');
    const matches = new Set();
    for (const sample of [wall - 86400000, wall + 86400000]) {
        const offset = Date.parse(localMinute(sample, zone) + ':00Z') - sample;
        if (localMinute(wall - offset, zone) === input) matches.add(wall - offset);
    }
    if (matches.size !== 1) throw Error('Через переведення годинника ця година пропущена або повторюється. Виберіть іншу.');
    return new Date([...matches][0]).toISOString();
}
