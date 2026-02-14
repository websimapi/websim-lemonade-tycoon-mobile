import { RESOURCES, TIERS, STORE_ITEMS, LOCATIONS } from './config.js';

// State
const state = {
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

// Audio
const sounds = {
    pop: new Audio('sound_pop.mp3'),
    money: new Audio('sound_kaching.mp3'),
    pour: new Audio('sound_pour.mp3'),
    squeeze: new Audio('sound_squeeze.mp3')
};

function playSound(name) {
    if (sounds[name]) {
        sounds[name].currentTime = 0;
        sounds[name].play().catch(() => {}); // Catch play errors (user interaction policy)
    }
}

// Initialization
function init() {
    // Init Resources
    for (const [key, config] of Object.entries(RESOURCES)) {
        state.resources[key] = config.start;
    }

    // Setup First Event Timer (3 to 7 minutes)
    scheduleNextEvent();

    // Init Tiers
    TIERS.forEach(tier => {
        // Auto-enable the first tier or cheap tiers if desired, 
        // but for now let's just default the first one to auto for better onboarding if unlocked
        const isFirst = tier.id === 'squeeze_lemons'; 
        state.tiers[tier.id] = {
            level: 1,
            progress: 0,
            active: false, // Is the bar filling?
            auto: isFirst, // Default Auto on for the first tier
            unlocked: tier.unlockCost === 0
        };
    });

    updateLocationDisplay();
    renderUI();
    
    // Store Modal Logic
    document.getElementById('open-store-btn').addEventListener('click', () => {
        document.getElementById('store-modal').classList.remove('hidden');
        renderStore();
        playSound('pop');
    });

    document.querySelector('.close-btn').addEventListener('click', () => {
        document.getElementById('store-modal').classList.add('hidden');
        playSound('pop');
    });

    // Start Loop
    requestAnimationFrame(gameLoop);
}

// Game Loop
function gameLoop(timestamp) {
    const dt = timestamp - state.lastTick;
    state.lastTick = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(gameLoop);
}

function update(dt) {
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

function draw() {
    // Efficiently update DOM only where needed
    // Update Resource Labels
    for (const [key, val] of Object.entries(state.resources)) {
        const el = document.querySelector(`#stat-${key} .value`);
        if (el) el.textContent = key === 'money' ? `$${val}` : val;
    }

    // Update Progress Bars & Labels
    TIERS.forEach(tier => {
        const tierState = state.tiers[tier.id];
        if (!tierState.unlocked) return;

        const bar = document.getElementById(`bar-${tier.id}`);
        const label = document.getElementById(`label-${tier.id}`);
        
        if (bar) {
            const duration = getTierDuration(tier, tierState.level);
            const pct = Math.min(100, (tierState.progress / duration) * 100);
            bar.style.width = `${pct}%`;
        }
        
        // Update Level Badge
        const lvlBadge = document.getElementById(`lvl-${tier.id}`);
        if (lvlBadge) {
            lvlBadge.textContent = `LVL ${tierState.level}`;
            const cost = getUpgradeCost(tier, tierState.level);
            if (state.resources.money >= cost) {
                lvlBadge.classList.add('can-upgrade');
            } else {
                lvlBadge.classList.remove('can-upgrade');
            }
        }

        if (label) {
            // Status update
            if (tierState.active) {
                label.textContent = "Processing...";
            } else if (tierState.auto) {
                // If auto is on but not active, we are waiting for resources
                const canAfford = Object.entries(tier.inputs).every(([res, amount]) => state.resources[res] >= amount);
                if (!canAfford) {
                    label.textContent = "Waiting for resources...";
                } else {
                    label.textContent = "Starting..."; // Should happen immediately in next frame usually
                }
            } else {
                 let inputStr = Object.entries(tier.inputs).map(([k,v]) => `${v} ${k}`).join(', ');
                if (!inputStr) inputStr = 'Start';
                label.textContent = inputStr;
            }
        }
    });

    updateStoreButtons();
}

// Logic Actions
function startAction(tierId) {
    const tier = TIERS.find(t => t.id === tierId);
    const tierState = state.tiers[tierId];

    if (tierState.active) return; // Already running

    // Check Inputs
    const canAfford = Object.entries(tier.inputs).every(([res, amount]) => state.resources[res] >= amount);
    
    if (canAfford) {
        // Consume Inputs Immediately
        Object.entries(tier.inputs).forEach(([res, amount]) => {
            state.resources[res] -= amount;
            animateResourceChange(res);
        });

        tierState.active = true;
        tierState.progress = 0;
        
        // Sound based on type
        if (tierId.includes('squeeze')) playSound('squeeze');
        else if (tierId.includes('mix')) playSound('pour');
        else playSound('pop');

    } else {
        // Visual feedback for missing resources?
        // If auto is on, we just fail silently until resources appear
        if (!tierState.auto) {
            // Shake effect or red flash on button
             const btn = document.getElementById(`btn-${tierId}`);
             if(btn) {
                 btn.classList.add('pulse'); // Reuse pulse or make a shake
                 setTimeout(() => btn.classList.remove('pulse'), 500);
             }
        } else {
             // If auto, turn off auto if out of resources? 
             // Ideally in idle games it stays on and waits.
             // But let's pause auto so the player knows something is wrong?
             // No, standard is it just waits.
        }
    }
}

function completeAction(tier) {
    const tierState = state.tiers[tier.id];
    tierState.active = false;
    tierState.progress = 0;

    // Calculate dynamic outputs
    const outputs = getTierOutputs(tier, tierState.level);

    // Give Outputs
    Object.entries(outputs).forEach(([res, amount]) => {
        state.resources[res] += amount;
        animateResourceChange(res);
        
        // Track Lifetime Money for Locations
        if (res === 'money') {
            state.stats.totalMoney += amount;
            checkLocationUnlock();
        }
    });

    if (tier.id.includes('sell')) playSound('money');
}

function animateResourceChange(resId) {
    const el = document.getElementById(`stat-${resId}`);
    if (el) {
        el.classList.remove('highlight');
        void el.offsetWidth; // trigger reflow
        el.classList.add('highlight');
    }
}

function unlockTier(tierId) {
    const tier = TIERS.find(t => t.id === tierId);
    if (state.resources.money >= tier.unlockCost) {
        state.resources.money -= tier.unlockCost;
        state.tiers[tierId].unlocked = true;
        renderUI(); // Re-render to show new card
        playSound('money');
    }
}

// UI Generators
function renderUI() {
    const container = document.getElementById('production-lines');
    container.innerHTML = '';

    TIERS.forEach(tier => {
        const tierState = state.tiers[tier.id];
        
        const card = document.createElement('div');
        card.className = `tier-card ${tierState.unlocked ? '' : 'locked'}`;
        
        if (tierState.unlocked) {
            let inputStr = Object.entries(tier.inputs).map(([k,v]) => `${v} ${k}`).join(', ');
            if (!inputStr) inputStr = 'Free';

            card.innerHTML = `
                <div class="tier-icon" id="icon-${tier.id}">
                    <img src="${tier.icon}" alt="${tier.name}">
                    <div class="level-badge" id="lvl-${tier.id}">LVL ${tierState.level}</div>
                </div>
                <div class="tier-info">
                    <div class="tier-header">
                        <span class="tier-name">${tier.name}</span>
                        <button class="toggle-auto ${tierState.auto ? 'active' : ''}" id="auto-${tier.id}">
                            ${tierState.auto ? 'AUTO' : 'MANUAL'}
                        </button>
                    </div>
                    
                    <div class="action-btn-container" id="btn-${tier.id}">
                        <div class="progress-bar" id="bar-${tier.id}"></div>
                        <div class="action-label" id="label-${tier.id}">
                            ${inputStr}
                        </div>
                    </div>
                </div>
            `;

            // Event Listeners
            const icon = card.querySelector(`#icon-${tier.id}`);
            icon.addEventListener('click', (e) => {
                e.stopPropagation();
                upgradeTier(tier.id);
            });

            const btn = card.querySelector(`#btn-${tier.id}`);
            btn.addEventListener('click', () => startAction(tier.id));

            const autoBtn = card.querySelector(`#auto-${tier.id}`);
            autoBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                tierState.auto = !tierState.auto;
                // Re-render button only or whole UI? Whole UI is safer for consistency
                renderUI(); 
                playSound('pop');
            });

        } else {
            // Locked State
            card.innerHTML = `
                <div class="tier-icon">🔒</div>
                <div class="tier-info">
                    <div class="tier-header">
                        <span class="tier-name">${tier.name}</span>
                    </div>
                    <div class="tier-meta">Unlock cost: $${tier.unlockCost}</div>
                    <button class="buy-btn" id="unlock-${tier.id}">UNLOCK</button>
                </div>
            `;
            const unlockBtn = card.querySelector(`#unlock-${tier.id}`);
            unlockBtn.addEventListener('click', () => unlockTier(tier.id));
        }

        container.appendChild(card);
    });
}

function renderStore() {
    const container = document.getElementById('store-items');
    container.innerHTML = '';

    STORE_ITEMS.forEach(item => {
        const div = document.createElement('div');
        div.className = 'store-item';
        div.innerHTML = `
            <div class="store-item-info">
                <img src="${item.icon}">
                <span>${item.name}</span>
            </div>
            <button class="buy-btn store-buy-btn" data-id="${item.id}">$${item.cost}</button>
        `;
        container.appendChild(div);
    });

    // Attach events
    document.querySelectorAll('.store-buy-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const itemId = e.target.dataset.id;
            buyItem(itemId);
        });
    });
    
    updateStoreButtons();
}

function buyItem(itemId) {
    const item = STORE_ITEMS.find(i => i.id === itemId);
    if (state.resources.money >= item.cost) {
        state.resources.money -= item.cost;
        state.resources[item.resource] += item.amount;
        playSound('money');
        animateResourceChange(item.resource);
        updateStoreButtons();
    }
}

function updateStoreButtons() {
    const btns = document.querySelectorAll('.store-buy-btn');
    btns.forEach(btn => {
        const itemId = btn.dataset.id;
        const item = STORE_ITEMS.find(i => i.id === itemId);
        if (state.resources.money < item.cost) {
            btn.disabled = true;
        } else {
            btn.disabled = false;
        }
    });
    
    // Also update unlock buttons
    TIERS.forEach(tier => {
        const unlockBtn = document.getElementById(`unlock-${tier.id}`);
        if(unlockBtn) {
             if (state.resources.money < tier.unlockCost) {
                unlockBtn.disabled = true;
                unlockBtn.style.opacity = 0.5;
            } else {
                unlockBtn.disabled = false;
                unlockBtn.style.opacity = 1;
            }
        }
    });
}

// --- Event System Logic ---

function scheduleNextEvent() {
    // 3 to 7 minutes in ms
    const minTime = 3 * 60 * 1000;
    const maxTime = 7 * 60 * 1000;
    const delay = Math.random() * (maxTime - minTime) + minTime;
    
    state.eventSystem.nextEventTime = performance.now() + delay;
}

function triggerRandomEvent() {
    state.eventSystem.active = true;
    
    // Determine Family Member
    let pool = ['Mom', 'Dad'];
    const money = state.resources.money;
    
    // Progression logic for family members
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
    
    // Render Modal
    const modal = document.getElementById('event-modal');
    const title = document.getElementById('event-title');
    const desc = document.getElementById('event-description');
    const choiceContainer = document.getElementById('event-choices');
    
    title.textContent = `${member} is here!`;
    desc.textContent = `Your ${member} stopped by to support your business! Choose a gift:`;
    choiceContainer.innerHTML = '';
    
    choices.forEach((choice, index) => {
        const resConfig = RESOURCES[choice.resource];
        const card = document.createElement('div');
        card.className = 'choice-card';
        card.innerHTML = `
            <div class="choice-info">
                <img src="${resConfig.icon}" alt="${resConfig.name}">
                <span>+${choice.amount} ${resConfig.name}</span>
            </div>
            <button class="choice-btn">ACCEPT</button>
        `;
        
        card.addEventListener('click', () => selectEventReward(choice));
        choiceContainer.appendChild(card);
    });
    
    modal.classList.remove('hidden');
    playSound('pop');
}

function selectEventReward(choice) {
    // Grant Reward
    state.resources[choice.resource] += choice.amount;
    animateResourceChange(choice.resource);
    playSound('money');
    
    // Close Modal
    document.getElementById('event-modal').classList.add('hidden');
    state.eventSystem.active = false;
    
    // Schedule next
    scheduleNextEvent();
}

// Start
init();

// --- Upgrade & Location Helpers ---

function getUpgradeCost(tier, currentLevel) {
    if (!tier.baseUpgradeCost) return 999999;
    return Math.floor(tier.baseUpgradeCost * Math.pow(1.5, currentLevel - 1));
}

function getTierDuration(tier, level) {
    // 10% faster per level (compounding)
    return tier.duration * Math.pow(0.90, level - 1);
}

function getTierOutputs(tier, level) {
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

function upgradeTier(tierId) {
    const tier = TIERS.find(t => t.id === tierId);
    const tierState = state.tiers[tierId];
    const cost = getUpgradeCost(tier, tierState.level);
    
    if (state.resources.money >= cost) {
        state.resources.money -= cost;
        tierState.level++;
        playSound('pop');
        animateResourceChange('money');
        renderUI(); 
    }
}

function checkLocationUnlock() {
    const nextLocIndex = state.locationIndex + 1;
    if (nextLocIndex < LOCATIONS.length) {
        const nextLoc = LOCATIONS[nextLocIndex];
        if (state.stats.totalMoney >= nextLoc.reqMoney) {
            state.locationIndex = nextLocIndex;
            showLocationModal(nextLoc);
            updateLocationDisplay();
            playSound('money');
        }
    }
}

function showLocationModal(loc) {
    const modal = document.getElementById('event-modal');
    const title = document.getElementById('event-title');
    const desc = document.getElementById('event-description');
    const choiceContainer = document.getElementById('event-choices');
    
    title.textContent = "New Location Unlocked!";
    desc.textContent = `${loc.name}: ${loc.desc}`;
    choiceContainer.innerHTML = `<button class="choice-btn" style="width:100%" onclick="document.getElementById('event-modal').classList.add('hidden')">AWESOME!</button>`;
    
    modal.classList.remove('hidden');
}

function updateLocationDisplay() {
    const loc = LOCATIONS[state.locationIndex];
    const el = document.getElementById('location-display');
    if (el) {
        el.textContent = `📍 ${loc.name} (x${loc.revenueMult} Sales)`;
    }
}