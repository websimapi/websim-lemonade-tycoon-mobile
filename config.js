export const RESOURCES = {
    money: { name: 'Money', icon: 'asset_money.png', start: 50 },
    lemons: { name: 'Lemons', icon: 'asset_lemon.png', start: 20 },
    sugar: { name: 'Sugar', icon: 'asset_sugar.png', start: 20 },
    ice: { name: 'Ice', icon: 'asset_ice.png', start: 10 },
    cups: { name: 'Cups', icon: 'asset_cup.png', start: 30 },
    water: { name: 'Water', icon: 'asset_water.png', start: 10 },
    juice: { name: 'Juice', icon: 'asset_juice.png', start: 0 },
    lemonade: { name: 'Lemonade', icon: 'asset_lemonade.png', start: 0 }
};

export const TIERS = [
    {
        id: 'harvest_water',
        name: 'Harvest Water',
        icon: 'asset_water.png',
        description: 'Collect fresh water.',
        duration: 2000, // ms
        inputs: {},
        outputs: { water: 1 },
        unlockCost: 0,
        baseUpgradeCost: 20,
        emoji: '💧'
    },
    {
        id: 'squeeze_lemons',
        name: 'Squeeze Lemons',
        icon: 'asset_juice.png',
        description: 'Squeeze lemons into juice.',
        duration: 3000, // 3s
        inputs: { lemons: 1 },
        outputs: { juice: 1 },
        unlockCost: 0, // Unlocked at start
        baseUpgradeCost: 25,
        emoji: '🍋'
    },
    {
        id: 'freeze_ice',
        name: 'Freeze Ice',
        icon: 'asset_ice.png',
        description: 'Freeze water into ice cubes.',
        duration: 4000,
        inputs: { water: 1 },
        outputs: { ice: 2 },
        unlockCost: 50,
        baseUpgradeCost: 40,
        emoji: '🧊'
    },
    {
        id: 'mix_lemonade',
        name: 'Mix Lemonade',
        icon: 'asset_lemonade.png',
        description: 'Mix ingredients into lemonade.',
        duration: 5000,
        inputs: { juice: 1, water: 1, sugar: 1 },
        outputs: { lemonade: 1 },
        unlockCost: 0,
        baseUpgradeCost: 60,
        emoji: '🍹'
    },
    {
        id: 'sell_lemonade',
        name: 'Sell Stand',
        icon: 'asset_money.png',
        description: 'Sell lemonade to customers.',
        duration: 8000, // Adjusted from 10s for better flow, but can be 10s
        inputs: { lemonade: 1, cups: 1, ice: 1 },
        outputs: { money: 12 },
        unlockCost: 0,
        baseUpgradeCost: 100,
        emoji: '💵'
    }
];

export const LOCATIONS = [
    { name: "Front Porch", revenueMult: 1.0, reqMoney: 0, desc: "Mom and Dad let you set up right outside the door." },
    { name: "Driveway End", revenueMult: 1.2, reqMoney: 150, desc: "You moved to the sidewalk! More foot traffic." },
    { name: "Neighborhood Park", revenueMult: 1.5, reqMoney: 500, desc: "The local park! Kids everywhere." },
    { name: "Town Square", revenueMult: 2.0, reqMoney: 2000, desc: "Prime real estate in the center of town." },
    { name: "City Mall", revenueMult: 3.0, reqMoney: 5000, desc: "The big leagues! Non-stop customers." }
];

export const STORE_ITEMS = [
    { id: 'buy_lemon_1', name: '1 Lemon', resource: 'lemons', amount: 1, cost: 2, icon: 'asset_lemon.png' },
    { id: 'buy_lemon_10', name: '10 Lemons', resource: 'lemons', amount: 10, cost: 18, icon: 'asset_lemon.png' },
    { id: 'buy_sugar_5', name: '5 Sugar', resource: 'sugar', amount: 5, cost: 5, icon: 'asset_sugar.png' },
    { id: 'buy_cups_10', name: '10 Cups', resource: 'cups', amount: 10, cost: 5, icon: 'asset_cup.png' }
];