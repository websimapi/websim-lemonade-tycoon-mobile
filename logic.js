import { RESOURCES, TIERS, STORE_ITEMS, LOCATIONS } from './config.js';
import { state, initState } from './state.js';
import { playSound } from './audio.js';

let UI = null;

export function setUI(uiModule) {
    UI = uiModule;
}

export function initGame() {
    initState();
    scheduleNextEvent();

    // Init Tiers
    TIERS.forEach(tier => {
        // Auto-enable the first tier or cheap tiers if desired
        const isFirst = tier.id === 'squeeze_lemons'; 
        state.tiers[tier.id] = {
            level: 1,
            progress: 0,
            active: false, // Is the bar filling?
            auto: isFirst, // Default Auto on for the first tier
            unlocked: tier.unlockCost === 0
        };
    });

    if (UI) {
        UI.updateLocationDisplay();
        UI.renderUI();
    }
}

export function update(dt) {
    // Event System Check
    if (!state.eventSystem.active && performance.now() >= state.eventSystem.nextEventTime) {
        triggerRandomEvent();
    }

    TIERS.forEach(tier => {
        const tierState = state.tiers[tier.id];
        if (!tierState.unlocked) return;

        // Auto-restart check
        if (!tierState.active && tierState.auto) {
            startAction(tier.id);
        }

        // Progress Update
        if (tierState.active) {
            tierState.progress += dt;
            
            // Calculate dynamic duration based on level
            const duration = getTierDuration(tier, tierState.level);
            
            if (tierState.progress >= duration) {
                completeAction(tier);
            }
        }
    });
}

export function startAction(tierId) {
    const tier = TIERS.find(t => t.id === tierId);
    const tierState = state.tiers[tierId];

    if (tierState.active) return; // Already running

    // Check Inputs
    const canAfford = Object.entries(tier.inputs).every(([res, amount]) => state.resources[res] >= amount);
    
    if (canAfford) {
        // Consume Inputs Immediately
        Object.entries(tier.inputs).forEach(([res, amount]) => {
            state.resources[res] -= amount;
            if(UI) UI.animateResourceChange(res);
        });

        tierState.active = true;
        tierState.progress = 0;
        
        // Sound based on type
        if (tierId.includes('squeeze')) playSound('squeeze');
        else if (tierId.includes('mix')) playSound('pour');
        else playSound('pop');

    } else {
        if (!tierState.auto) {
             if(UI) UI.triggerShake(tierId);
        }
    }
}

export function completeAction(tier) {
    const tierState = state.tiers[tier.id];
    tierState.active = false;
    tierState.progress = 0;

    // Calculate dynamic outputs
    const outputs = getTierOutputs(tier, tierState.level);

    // Give Outputs
    Object.entries(outputs).forEach(([res, amount]) => {
        state.resources[res] += amount;
        if(UI) UI.animateResourceChange(res);
        
        // Track Lifetime Money for Locations
        if (res === 'money') {
            state.stats.totalMoney += amount;
            checkLocationUnlock();
        }
    });

    if (tier.id.includes('sell')) playSound('money');
}

export function unlockTier(tierId) {
    const tier = TIERS.find(t => t.id === tierId);
    if (state.resources.money >= tier.unlockCost) {
        state.resources.money -= tier.unlockCost;
        state.tiers[tierId].unlocked = true;
        if(UI) UI.renderUI(); 
        playSound('money');
    }
}

export function upgradeTier(tierId) {
    const tier = TIERS.find(t => t.id === tierId);
    const tierState = state.tiers[tierId];
    const cost = getUpgradeCost(tier, tierState.level);
    
    if (state.resources.money >= cost) {
        state.resources.money -= cost;
        tierState.level++;
        playSound('pop');
        if(UI) UI.animateResourceChange('money');
        if(UI) UI.renderUI(); 
        
        const improvements = ["Speed Up!"];
        // Check for output increase (every 5 levels)
        if (tierState.level % 5 === 0) {
            improvements.push("+1 Output!");
        }
        
        return { success: true, improvements };
    }
    return { success: false };
}

export function toggleAuto(tierId) {
    const tierState = state.tiers[tierId];
    tierState.auto = !tierState.auto;
    if(UI) UI.renderUI(); 
    playSound('pop');
}

export function buyItem(itemId) {
    const item = STORE_ITEMS.find(i => i.id === itemId);
    if (state.resources.money >= item.cost) {
        state.resources.money -= item.cost;
        state.resources[item.resource] += item.amount;
        playSound('money');
        if(UI) UI.animateResourceChange(item.resource);
        if(UI) UI.updateStoreButtons();
    }
}

// Helpers
export function getUpgradeCost(tier, currentLevel) {
    if (!tier.baseUpgradeCost) return 999999;
    return Math.floor(tier.baseUpgradeCost * Math.pow(1.5, currentLevel - 1));
}

export function getTierDuration(tier, level) {
    // 10% faster per level (compounding)
    return tier.duration * Math.pow(0.90, level - 1);
}

export function getTierOutputs(tier, level) {
    const outputs = { ...tier.outputs };
    // Every 5 levels, +1 base output
    const extra = Math.floor(level / 5);
    
    for (const key in outputs) {
        outputs[key] += extra;
        // Apply location multiplier for Money
        if (key === 'money' && tier.id === 'sell_lemonade') {
             const loc = LOCATIONS[state.locationIndex];
             outputs[key] = Math.floor(outputs[key] * loc.revenueMult);
        }
    }
    return outputs;
}

function checkLocationUnlock() {
    const nextLocIndex = state.locationIndex + 1;
    if (nextLocIndex < LOCATIONS.length) {
        const nextLoc = LOCATIONS[nextLocIndex];
        if (state.stats.totalMoney >= nextLoc.reqMoney) {
            state.locationIndex = nextLocIndex;
            if(UI) UI.showLocationModal(nextLoc);
            if(UI) UI.updateLocationDisplay();
            playSound('money');
        }
    }
}

// Events
export function scheduleNextEvent() {
    // 3 to 7 minutes in ms
    const minTime = 3 * 60 * 1000;
    const maxTime = 7 * 60 * 1000;
    const delay = Math.random() * (maxTime - minTime) + minTime;
    
    state.eventSystem.nextEventTime = performance.now() + delay;
}

export function triggerRandomEvent() {
    state.eventSystem.active = true;
    
    // Determine Family Member
    let pool = ['Mom', 'Dad'];
    const money = state.resources.money;
    
    // Progression logic
    if (money > 100) pool.push('Brother', 'Sister');
    if (money > 500) pool.push('Uncle', 'Aunt', 'Cousin');
    
    const member = pool[Math.floor(Math.random() * pool.length)];
    
    // Generate Choices
    const possibleResources = ['lemons', 'sugar', 'cups', 'water'];
    const choices = [];
    
    // Generate 3 unique choices if possible, or just random
    for(let i=0; i<3; i++) {
        const resKey = possibleResources[Math.floor(Math.random() * possibleResources.length)];
        const amount = Math.floor(Math.random() * 16) + 5; // 5 to 20
        choices.push({ resource: resKey, amount: amount });
    }
    
    if(UI) UI.showEventModal(member, choices);
    playSound('pop');
}

export function selectEventReward(choice) {
    // Grant Reward
    state.resources[choice.resource] += choice.amount;
    if(UI) UI.animateResourceChange(choice.resource);
    playSound('money');
    
    state.eventSystem.active = false;
    scheduleNextEvent();
}