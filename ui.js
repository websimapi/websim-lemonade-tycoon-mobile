import { RESOURCES, TIERS, STORE_ITEMS, LOCATIONS } from './config.js';
import { state } from './state.js';
import { playSound } from './audio.js';

let Logic = null;

export function setLogic(mod) {
    Logic = mod;
}

export function initUI() {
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
}

export function draw() {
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
        
        let pct = 0;
        if (Logic) {
            const duration = Logic.getTierDuration(tier, tierState.level);
            pct = Math.min(100, (tierState.progress / duration) * 100);
        }

        // Read layout width once before writes to avoid thrashing
        const containerWidth = (label && label.parentElement) ? label.parentElement.offsetWidth : 300;

        if (bar) {
            bar.style.width = `${pct}%`;
        }
        
        // Update Level Badge & Cost
        const lvlBadge = document.getElementById(`lvl-${tier.id}`);
        const costPill = document.getElementById(`cost-${tier.id}`);
        
        if (lvlBadge && costPill && Logic) {
            lvlBadge.textContent = `LVL ${tierState.level}`;
            const cost = Logic.getUpgradeCost(tier, tierState.level);
            costPill.textContent = `$${cost}`;
            
            if (state.resources.money >= cost) {
                lvlBadge.classList.add('can-upgrade');
                costPill.classList.add('can-afford');
            } else {
                lvlBadge.classList.remove('can-upgrade');
                costPill.classList.remove('can-afford');
            }
        }

        if (label) {
            // Status update
            if (tierState.active) {
                // Clear text if we just started to ensure clean slate for emojis
                if (label.dataset.mode !== 'active') {
                    label.innerHTML = '';
                    label.dataset.mode = 'active';
                    label.dataset.lastCount = '0';
                }

                label.style.justifyContent = 'flex-start';
                label.style.paddingLeft = '10px';
                // Culling: Match label width to progress bar width
                label.style.width = `${pct}%`;
                
                // Dynamic emoji count calculation
                // Aligned mathematically with CSS .emoji-progress (width 22px, margin -6px -> stride 16px)
                const paddingLeft = 10;
                const emojiStride = 16; 
                
                // Calculate pixel width of the current progress bar using cached containerWidth
                const currentBarWidth = (pct / 100) * containerWidth;

                // Calculate how many emojis fit STRICTLY within the current bar width
                // Formula: paddingLeft + (count * emojiStride) <= currentBarWidth
                let count = 0;
                if (currentBarWidth > paddingLeft) {
                    count = Math.floor((currentBarWidth - paddingLeft) / emojiStride);
                }
                const currentCount = parseInt(label.dataset.lastCount || '0');

                if (count > currentCount) {
                    for (let i = currentCount; i < count; i++) {
                        const span = document.createElement('span');
                        span.className = 'emoji-progress';
                        span.textContent = tier.emoji;
                        span.style.zIndex = i;
                        
                        // Fast snappy animation
                        span.animate([
                            { opacity: 0, transform: 'scale(0.2)' },
                            { opacity: 1, transform: 'scale(1.2)' },
                            { opacity: 1, transform: 'scale(1)' }
                        ], {
                            duration: 150,
                            easing: 'ease-out'
                        });
                        label.appendChild(span);
                    }
                    label.dataset.lastCount = count;
                } else if (count < currentCount) {
                    // Handle resize or reset logic without full clear if not needed
                    while (label.children.length > count && label.lastChild) {
                        label.lastChild.remove();
                    }
                    label.dataset.lastCount = count;
                }
            } else {
                label.dataset.mode = 'inactive';
                label.style.width = '100%'; // Reset to full width
                label.style.justifyContent = 'center';
                label.style.paddingLeft = '0';
                label.dataset.lastCount = '0';

                if (tierState.auto) {
                    // If auto is on but not active, we are waiting for resources
                    const canAfford = Object.entries(tier.inputs).every(([res, amount]) => state.resources[res] >= amount);
                    if (!canAfford) {
                        label.textContent = `⏳ ${tier.emoji}`;
                    } else {
                        label.textContent = "Starting..."; 
                    }
                } else {
                     let inputStr = Object.entries(tier.inputs).map(([k,v]) => `${v} ${k}`).join(', ');
                    if (!inputStr) inputStr = 'Start';
                    label.textContent = inputStr;
                }
            }
        }
    });

    updateStoreButtons();
}

export function renderUI() {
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
                    <div class="upgrade-cost-pill" id="cost-${tier.id}">$0</div>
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
            card.querySelector(`#icon-${tier.id}`).addEventListener('click', (e) => {
                e.stopPropagation();
                if(Logic) {
                    const res = Logic.upgradeTier(tier.id);
                    if (res && res.success) {
                        // Spawn Toast Center Screen
                        const centerX = window.innerWidth / 2;
                        const centerY = window.innerHeight / 2;
                        
                        res.improvements.forEach((text, i) => {
                            setTimeout(() => {
                                showFloatingText(centerX, centerY, text);
                            }, i * 200);
                        });
                    }
                }
            });

            card.querySelector(`#btn-${tier.id}`).addEventListener('click', () => {
                if(Logic) Logic.startAction(tier.id);
            });

            card.querySelector(`#auto-${tier.id}`).addEventListener('click', (e) => {
                e.stopPropagation();
                if(Logic) Logic.toggleAuto(tier.id);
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
            card.querySelector(`#unlock-${tier.id}`).addEventListener('click', () => {
                if(Logic) Logic.unlockTier(tier.id);
            });
        }

        container.appendChild(card);
    });
}

export function renderStore() {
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

    document.querySelectorAll('.store-buy-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const itemId = e.target.dataset.id;
            if(Logic) Logic.buyItem(itemId);
        });
    });
    
    updateStoreButtons();
}

export function updateStoreButtons() {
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

export function animateResourceChange(resId) {
    const el = document.getElementById(`stat-${resId}`);
    if (el) {
        el.classList.remove('highlight');
        void el.offsetWidth; // trigger reflow
        el.classList.add('highlight');
    }
}

export function triggerShake(tierId) {
     const btn = document.getElementById(`btn-${tierId}`);
     if(btn) {
         btn.classList.add('pulse');
         setTimeout(() => btn.classList.remove('pulse'), 500);
     }
}

export function showLocationModal(loc) {
    const modal = document.getElementById('event-modal');
    const title = document.getElementById('event-title');
    const desc = document.getElementById('event-description');
    const choiceContainer = document.getElementById('event-choices');
    
    title.textContent = "New Location Unlocked!";
    desc.textContent = `${loc.name}: ${loc.desc}`;
    choiceContainer.innerHTML = `<button class="choice-btn" style="width:100%" onclick="document.getElementById('event-modal').classList.add('hidden')">AWESOME!</button>`;
    
    modal.classList.remove('hidden');
}

export function updateLocationDisplay() {
    const loc = LOCATIONS[state.locationIndex];
    const el = document.getElementById('location-display');
    if (el) {
        el.textContent = `📍 ${loc.name} (x${loc.revenueMult} Sales)`;
    }
}

export function showFloatingText(x, y, text) {
    const el = document.createElement('div');
    el.className = 'floating-toast';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    document.body.appendChild(el);
    
    // Cleanup
    setTimeout(() => {
        el.remove();
    }, 1500);
}

export function showEventModal(member, choices) {
    const modal = document.getElementById('event-modal');
    const title = document.getElementById('event-title');
    const desc = document.getElementById('event-description');
    const choiceContainer = document.getElementById('event-choices');
    
    title.textContent = `${member} is here!`;
    desc.textContent = `Your ${member} stopped by to support your business! Choose a gift:`;
    choiceContainer.innerHTML = '';
    
    choices.forEach((choice) => {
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
        
        card.addEventListener('click', () => {
            document.getElementById('event-modal').classList.add('hidden');
            if(Logic) Logic.selectEventReward(choice);
        });
        choiceContainer.appendChild(card);
    });
    
    modal.classList.remove('hidden');
    playSound('pop');
}