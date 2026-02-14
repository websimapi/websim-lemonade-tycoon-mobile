import { state } from './state.js';
import * as Logic from './logic.js';
import * as UI from './ui.js';

// Wire up dependencies
Logic.setUI(UI);
UI.setLogic(Logic);

// State
// removed state object (moved to state.js)

// Audio
// removed sounds object and playSound (moved to audio.js)

// Initialization
function init() {
    Logic.initGame();
    UI.initUI();
    
    requestAnimationFrame(gameLoop);
}

// Game Loop
function gameLoop(timestamp) {
    const dt = timestamp - state.lastTick;
    state.lastTick = timestamp;

    Logic.update(dt);
    UI.draw();

    requestAnimationFrame(gameLoop);
}

// removed update (moved to logic.js)
// removed draw (moved to ui.js)
// removed startAction (moved to logic.js)
// removed completeAction (moved to logic.js)
// removed animateResourceChange (moved to ui.js)
// removed unlockTier (moved to logic.js)
// removed renderUI (moved to ui.js)
// removed renderStore (moved to ui.js)
// removed buyItem (moved to logic.js)
// removed updateStoreButtons (moved to ui.js)
// removed scheduleNextEvent (moved to logic.js)
// removed triggerRandomEvent (moved to logic.js)
// removed selectEventReward (moved to logic.js)
// removed getUpgradeCost (moved to logic.js)
// removed getTierDuration (moved to logic.js)
// removed getTierOutputs (moved to logic.js)
// removed upgradeTier (moved to logic.js)
// removed checkLocationUnlock (moved to logic.js)
// removed showLocationModal (moved to ui.js)
// removed updateLocationDisplay (moved to ui.js)

// Start
init();