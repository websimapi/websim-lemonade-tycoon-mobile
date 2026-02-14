const sounds = {
    pop: new Audio('sound_pop.mp3'),
    money: new Audio('sound_kaching.mp3'),
    pour: new Audio('sound_pour.mp3'),
    squeeze: new Audio('sound_squeeze.mp3')
};

export function playSound(name) {
    if (sounds[name]) {
        sounds[name].currentTime = 0;
        sounds[name].play().catch(() => {}); // Catch play errors (user interaction policy)
    }
}