import { RESOURCES } from './config.js';

export const state = {
    resources: {},
    tiers: {},
    locationIndex: 0,
    stats: {
        totalMoney: 0
    },
    lastTick: performance.now(),
    eventSystem: {
        nextEventTime: 0, // Timestamp when next event happens
        active: false // Is event modal open?
    }
};

export function initState() {
    // Init Resources
    for (const [key, config] of Object.entries(RESOURCES)) {
        state.resources[key] = config.start;
    }
}