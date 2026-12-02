// VOIDBOUND — 회의: 열흘마다 정착지가 둘러앉아 다음 일을 정한다
import * as THREE from 'three';
import { fillLine, CONCERNS, ROLES } from './npc.js';
import { ISLANDS } from './story.js';

// 안건: 언제 올라오는지, 얼마나 급한지, 선택지, 누가 어느 쪽으로 기우는지, 고르면 무슨 일이 생기는지
const TOPICS = [
  {
    id: 'water_food', title: 'Water first, or food first?',
    urgency: G => { const s = G.pop.stats(); return 1 + (s.waterDays < 1.5 ? 1 : 0) + (s.foodDays < 2 ? 1 : 0); },
    options: [
      { id: 'water', label: 'Water first', desc: 'Water keepers and water bowls come first. Farmers help carry water too.', apply: G => { G.prio.water = 1.8; G.prio.farmer = 0.8; }, lean: n => (n.pref === 'water' ? 1 : 0) + n.traits.caution * 0.6 },
      { id: 'food', label: 'Farming first', desc: 'Planters and harvests come first. More food, slower water.', apply: G => { G.prio.farmer = 1.8; G.prio.water = 0.8; }, lean: n => (n.pref === 'farmer' ? 1 : 0) + n.traits.optimism * 0.6 },
    ],
    lines: { water: { precise: 'We only have {waterDays} days of water. Everything else comes after that.', warm: 'My crops may sulk, but water comes first.', terse: '{water} drops of water. Not enough.', curious: 'Water! I bet we can work out how to pull it from the mist, too.', gruff: 'Water. You can\'t mix mortar with dust.' },
      food: { precise: 'We have {foodDays} days of food. That\'s the number that worries me more.', warm: '{food} meals won\'t feed {pop} people. Give me planters and I\'ll keep everyone full.', terse: 'Food. Hungry people make mistakes.', curious: 'Food — but isn\'t glowroot just fascinating?', gruff: 'Food. Eat first, then work.' } },
  },
  {
    id: 'housing', title: 'Should we build more homes?',
    urgency: G => { const s = G.pop.stats(); return s.beds < s.pop - 1 ? 2.2 : 0.4; },
    options: [
      { id: 'build', label: 'Build homes now', desc: 'Builders focus on beds, walls and roofs. Mood rises once people have beds.', apply: G => { G.prio.builder = 1.8; G.story.addTemp('Give everyone a bed and a roofed room'); }, lean: n => (n.pref === 'builder' ? 1 : 0) + (n.bedId ? 0 : 0.8) + n.traits.sociability * 0.3 },
      { id: 'wait', label: 'Not yet — materials first', desc: 'Keep gathering. A few people sleep on bare ground for now.', apply: G => { G.prio.gatherer = 1.6; }, lean: n => n.traits.caution * 0.6 + (n.bedId ? 0.6 : 0) },
    ],
    lines: { build: { precise: '{pop} people and {beds} beds. Sleep is efficiency.', warm: 'Homes, of course. It isn\'t home without a bed.', terse: 'Roofs. The storm is {stormDays} days out.', curious: 'Homes — could we build them round? The relics show round rooms.', gruff: 'Just give me wood. Walls will be up before dark.' },
      wait: { precise: 'We can still manage on {beds} beds. Build it sloppy and we\'ll build it twice.', warm: 'Let\'s hold on just a little longer.', terse: 'Stockpile first.', curious: 'Honestly, I\'d rather collect more relic pieces.', gruff: 'Can\'t build out of wind. Gather first.' } },
  },
  {
    id: 'crystal', title: 'Should we study the crystal?',
    when: G => G.flags.seen.crystal,
    urgency: G => (G.flags.research.resonance ? 0.2 : 1.4) + (G.flags.seen.relic ? 0.4 : 0),
    options: [
      { id: 'study', label: 'Study it', desc: 'Researchers focus on the crystal. +15 insight if research is under way.', apply: G => { G.prio.researcher = 1.8; if (G.research.current) G.research.work(15); G.story.addLog('story', 'The council chose to understand the crystal rather than fear it.'); }, lean: n => n.traits.curiosity * 1.2 - n.traits.caution * 0.5 },
      { id: 'leave', label: 'Leave it alone', desc: 'The wardens watch over it instead. Stability +10 now.', apply: G => { G.prio.warden = 1.6; G.island.stability = Math.min(100, G.island.stability + 10); }, lean: n => n.traits.caution * 1.2 - n.traits.curiosity * 0.4 + (n.kind === 'soldier' ? 0.8 : 0) },
    ],
    lines: { study: { precise: 'We\'re floating on something we don\'t understand. That\'s not acceptable.', warm: 'If it\'s holding us up, I\'d like to know how.', terse: 'Study it. Carefully.', curious: 'Yes! Yes. Obviously yes!', gruff: 'Know your material before you use it. Any carpenter knows that.' },
      leave: { precise: 'We could break the very thing that\'s holding us up.', warm: 'You don\'t wake a sleeping stone.', terse: 'Don\'t touch it. It isn\'t ours.', curious: 'Caution… has a point. A boring point.', gruff: 'If it ain\'t broke, leave it.' } },
  },
  {
    id: 'storm', title: 'How do we face the Void Storm?',
    when: G => G.storm.daysUntil <= 12,
    urgency: G => 3 - G.storm.daysUntil * 0.15,
    options: [
      { id: 'prepare', label: 'Everything into storm prep', desc: 'Wardens and builders first. Stability +15. Gathering slows down.', apply: G => { G.prio.warden = 1.8; G.prio.builder = 1.5; G.prio.gatherer = 0.7; G.island.stability = Math.min(100, G.island.stability + 15); }, lean: n => n.traits.caution * 1.1 + (n.pref === 'warden' ? 0.8 : 0) },
      { id: 'endure', label: 'Stockpile and ride it out', desc: 'Fill the water bowls and storage. Accept some damage.', apply: G => { G.prio.gatherer = 1.5; G.prio.water = 1.5; }, lean: n => n.traits.optimism * 0.9 + (n.pref === 'gatherer' || n.pref === 'water' ? 0.6 : 0) },
    ],
    lines: { prepare: { precise: 'Stability {stab}%. Barrier, roofs, stability — in that order.', warm: 'No need to panic. Let\'s get ready ahead of time.', terse: '{stormDays} days left. We fortify.', curious: 'Prepare — and please let me watch the crystal when the storm hits.', gruff: 'Walls, roofs, pylon. Starting tomorrow.' },
      endure: { precise: 'A full storehouse loses less than a half-built pylon.', warm: 'We\'ve weathered storms before. Let\'s fill the larder.', terse: 'Supplies. We hold.', curious: 'Maybe the storm isn\'t trying to break things. Let\'s just… stock up.', gruff: 'Stack the stores high. What breaks, we fix.' } },
  },
  {
    id: 'expand', title: 'Should we expand the island?',
    when: G => G.flags.seen.crystal && G.pop.list.length >= 2,
    urgency: G => 0.6 + G.pop.list.length * 0.25 - G.build.count('soil') * 0.3,
    options: [
      { id: 'expand', label: 'Expand', desc: 'Gather soil and crystals for soil foundations. More land, more fields.', apply: G => { G.prio.gatherer = 1.7; }, lean: n => n.traits.optimism * 0.8 + (n.pref === 'builder' || n.pref === 'farmer' ? 0.5 : 0) },
      { id: 'consolidate', label: 'Consolidate', desc: 'Make what we have sturdy. Stability +8.', apply: G => { G.prio.builder = 1.4; G.island.stability = Math.min(100, G.island.stability + 8); }, lean: n => n.traits.caution * 0.9 },
    ],
    lines: { expand: { precise: 'More land catches more water. Let\'s expand.', warm: 'There\'d be room for an orchard! Let\'s expand.', terse: 'We need more ground. And room to fall back.', curious: 'Expand toward where the debris drifts in — so we can see where it comes from.', gruff: 'More ground to build on. Good.' },
      consolidate: { precise: 'Every new foundation is a new weak point.', warm: 'Let\'s get this small place right first.', terse: 'Hold what we have.', curious: 'Hm, consolidate… and research too.', gruff: 'Finish what\'s half-built first.' } },
  },
  {
    id: 'search', title: 'Should we look for other islands?',
    when: G => G.storm.count > 0 || G.flags.research.resonance,
    urgency: G => G.flags.research.farsight ? (G.flags.research.cartog ? 0 : 0.9) : 1.3,
    options: [
      { id: 'search', label: 'Search the Void', desc: 'Research comes first. Work toward \'Farsight\' and \'Void Cartography\'.', apply: G => { G.prio.researcher = 1.9; G.story.addLog('story', 'We decided we are not alone. Or rather, we decided to find out.'); }, lean: n => n.traits.curiosity * 1.1 + n.traits.optimism * 0.3 },
      { id: 'home', label: 'Focus on our island', desc: 'Look after home. Everyone\'s mood steadies (+5).', apply: G => { G.pop.list.forEach(n => n.needs.mood += 5); }, lean: n => n.traits.caution * 0.9 + (1 - n.traits.curiosity) * 0.4 },
    ],
    lines: { search: { precise: 'The relics show seven lights. We\'re one. We have to find the rest.', warm: 'Someone out there might keep cows. I do miss milk.', terse: 'We learn about them before they learn about us.', curious: 'Yes!! Sorry. Yes.', gruff: 'There might be timber elsewhere. Fine.' },
      home: { precise: 'We\'re barely holding on to one island.', warm: 'Let\'s look after our own first.', terse: 'Strangers bring trouble.', curious: 'I… disagree, but all right.', gruff: 'Home first. Always.' } },
  },
  {
    id: 'rations', title: 'Should we ration food?',
    when: G => G.pop.list.length >= 2,
    urgency: G => { const s = G.pop.stats(); return s.foodDays < 1.5 ? 2.5 : 0; },
    options: [
      { id: 'ration', label: 'Eat less, drink less', desc: 'Everyone eats 25% less. Mood drops.', apply: G => { G.ration.f = 0.75; G.ration.w = 0.8; }, lean: n => n.traits.caution + n.traits.diligence * 0.3 - n.traits.optimism * 0.3 },
      { id: 'normal', label: 'Eat as usual', desc: 'Trust the harvest.', apply: G => { G.ration.f = 1; G.ration.w = 1; }, lean: n => n.traits.optimism + (n.needs.hunger < 40 ? 0.5 : 0) },
    ],
    lines: { ration: { precise: 'Half a bowl now beats an empty bowl later.', warm: 'Let\'s tighten our belts just a little.', terse: 'Ration.', curious: 'Rationing. Wise. Sad, but wise.', gruff: 'Ration. I\'ve gone hungrier.' },
      normal: { precise: 'Hungry people work slower. And work is where food comes from.', warm: 'Hungry hands can\'t plant.', terse: 'Eat. Work.', curious: 'They say hungry people make poor decisions!', gruff: 'Can\'t work on air.' } },
  },
  {
    id: 'newcomer', title: 'What job should the newcomers do?',
    when: G => G.meeting.newcomers().length > 0,
    urgency: G => 1.6 + G.meeting.newcomers().length * 0.3,
    options: [
      { id: 'need', label: 'Give them the most urgent job', desc: 'The newcomers take the job the island is shortest on.', apply: G => { const r = G.meeting.neededRole(); G.meeting.newcomers().forEach(n => { n.role = r; n.task = null; }); G.story.addLog('council', `The newcomers took on ${ROLES[r]} work.`); }, lean: n => n.traits.diligence * 0.9 + n.traits.caution * 0.3 },
      { id: 'free', label: 'Let them choose', desc: 'Let them do what they\'re good at. Newcomers\' mood +12.', apply: G => G.meeting.newcomers().forEach(n => { n.role = 'auto'; n.needs.mood = Math.min(100, n.needs.mood + 12); n.approval = Math.min(100, n.approval + 5); }), lean: n => n.traits.sociability * 0.9 + n.traits.optimism * 0.4 },
    ],
    lines: { need: { precise: 'We\'re shortest on {need} work. The numbers say so.', warm: 'Sorry to ask the moment you arrive, but {need} work is urgent.', terse: '{need}. That\'s what we need now.', curious: '{need} work — you\'ll find it\'s fun!', gruff: '{need} work. We\'re short of hands.' },
      free: { precise: 'People work best at what they\'re good at. Let {newNames} choose.', warm: '{newNames}, start with whatever you\'d like to do.', terse: 'Let them sort it out.', curious: '{newNames}, what did you do before? Do that!', gruff: 'Force a job on someone and they\'ll do it badly. Let them pick.' } },
  },
  {
    id: 'thirst', title: 'How to get water faster',
    when: G => G.water.stonePlaced && G.pop.list.length >= 2,
    urgency: G => { const s = G.pop.stats(); return s.supply < s.drinkPerDay ? 1.8 : 0.2; },
    options: [
      { id: 'tech', label: 'Build new water devices', desc: 'Builders put up rain catchers and condensers first. Research leans toward condensing.', apply: G => { G.prio.builder = 1.7; G.prio.researcher = Math.max(G.prio.researcher, 1.3); }, lean: n => n.traits.curiosity * 0.8 + (n.pref === 'builder' || n.pref === 'water' ? 0.6 : 0) },
      { id: 'stone', label: 'Awaken the Weeping Stone', desc: 'Gather crystals and upgrade the stone. Gatherers look for crystals.', apply: G => { G.prio.gatherer = 1.7; G.prio.water = 1.4; }, lean: n => n.traits.caution * 0.6 + (n.pref === 'gatherer' ? 0.6 : 0) },
    ],
    lines: { tech: { precise: 'We make {supply} drops a day and drink {drink}. We need more devices.', warm: 'Even a few rain catchers would let us breathe.', terse: 'Devices. More of them.', curious: 'A machine that squeezes water from mist! Let\'s build it!', gruff: 'I\'ll knock together a few catchers. Just give me wood.' },
      stone: { precise: 'The stone gives a drop every {interval} seconds now. Awaken it and it gets faster.', warm: 'I think that stone is still half asleep.', terse: 'Wake the stone. Crystals.', curious: 'They say the stone weeps more if you feed it crystals. Isn\'t that odd?', gruff: 'Go pick up crystals. We\'ll feed the stone.' } },
  },
  {
    id: 'field', title: 'Should we widen the field barrier?',
    when: G => G.build.ofType('field').some(p => p.complete),
    urgency: G => { const f = G.build.ofType('field').filter(p => p.complete); const low = f.some(p => (p.data.lvl || 1) < 4), weak = f.some(p => p.data.charge < 50); return (low ? 0.8 : 0) + (weak ? 0.8 : 0) + (G.storm.daysUntil <= 10 ? 0.8 : 0); },
    options: [
      { id: 'widen', label: 'Widen the barrier', desc: 'Wardens and builders gather crystals and upgrade the field (radius 7→10→14→19m).', apply: G => { G.prio.warden = 1.7; G.prio.gatherer = 1.3; G.story.addLog('council', 'We decided to widen the field barrier.'); }, lean: n => n.traits.caution * 0.8 + (n.pref === 'warden' ? 0.9 : 0) },
      { id: 'charge', label: 'Just keep it charged', desc: 'Save crystals for charging. Top up the generators now (+30%).', apply: G => G.build.ofType('field').forEach(p => p.data.charge = Math.min(100, (p.data.charge || 0) + 30)), lean: n => n.traits.diligence * 0.5 + (n.pref === 'researcher' ? 0.5 : 0) },
    ],
    lines: { widen: { precise: 'The barrier\'s radius is {fieldR}m. It doesn\'t reach the island\'s edge.', warm: 'I\'d rest easier if it covered the fields too.', terse: 'Widen it. The outside is exposed.', curious: 'Spread it wider and the dome pattern will be prettier too!', gruff: 'Widen it. I don\'t want to watch lightning hit the woodpile.' },
      charge: { precise: 'The charge is at {fieldC}%. A wide barrier is no use if it goes out.', warm: 'Looking after what we have comes first.', terse: 'Charge. If it goes out, we\'re done.', curious: 'The pattern gets brighter when it\'s fully charged.', gruff: 'Save the crystals. Keep some for charging.' } },
  },
  {
    id: 'fire', title: 'What should we use fire for?',
    when: G => G.flags.islands.fire,
    urgency: G => (G.build.count('campfire') + G.build.count('torch') ? 0.3 : 1.7),
    options: [
      { id: 'hearth', label: 'A campfire in the middle', desc: 'A fire everyone gathers at. Everyone\'s mood +8.', apply: G => { G.prio.builder = 1.5; G.pop.list.forEach(n => n.needs.mood = Math.min(100, n.needs.mood + 8)); }, lean: n => n.traits.sociability * 1.0 + n.traits.optimism * 0.3 },
      { id: 'watch', label: 'Torches along the edge', desc: 'The edge is visible at night. Wardens put up torches first.', apply: G => { G.prio.warden = 1.5; G.prio.builder = 1.4; }, lean: n => n.traits.caution * 1.0 + (n.kind === 'soldier' ? 0.6 : 0) },
    ],
    lines: { hearth: { precise: 'One fire brings people together. I\'ll write that in the record.', warm: 'Evenings talking by a fire — how long has it been.', terse: 'Fire. In the middle.', curious: 'They say the Emberhold folk sing in front of their fires!', gruff: 'A campfire can roast meat. If we had meat.' },
      watch: { precise: 'Not being able to see the edge at night is the biggest danger.', warm: 'Lighting the way at night should come first.', terse: 'The edge. Torches. Watch.', curious: 'With torches all round, they\'ll see us from far away.', gruff: 'Light it up before someone missteps and falls.' } },
  },
  {
    id: 'contact', title: 'Should we signal the people of other islands?',
    when: G => Object.keys(G.flags.islands).filter(k => G.flags.islands[k] && k !== 'crystal').length > 0,
    urgency: G => 1.1,
    options: [
      { id: 'signal', label: 'Send a signal', desc: 'Signal with lenses and firelight. Trust +5 with every known island. If they answer, they float supplies over (next day).', apply: G => { G.flags.signal = (G.flags.signal || 0) + 1; G.flags.signalGift = G.time.day + 1; const vs = G.flags.visits || (G.flags.visits = {}); for (const k in G.flags.islands) if (G.flags.islands[k] && k !== 'crystal' && k !== 'earth') { const v = vs[k] || (vs[k] = { trades: 0, people: 0, gift: false, lastDay: -1 }); v.trust = Math.min(100, (v.trust || 0) + 5); } G.story.addLog('council', 'We decided to signal the other islands. Will anyone answer?'); }, lean: n => n.traits.sociability * 0.9 + n.traits.curiosity * 0.5 },
      { id: 'hide', label: 'Stay quiet', desc: 'Don\'t reveal ourselves yet. Stability +6.', apply: G => { G.island.stability = Math.min(100, G.island.stability + 6); }, lean: n => n.traits.caution * 1.0 + (n.kind === 'soldier' ? 0.4 : 0) },
    ],
    lines: { signal: { precise: 'They say {isle} has {isleP} people. We should know what they know.', warm: 'All those people must be as frightened as we are.', terse: '{isle}. We reach out first.', curious: '{isle}! I want to go there. Signal first!', gruff: 'Their craft isn\'t up to ours. We can help them.' },
      hide: { precise: '{isle} is {isleA}. No reason to hurry.', warm: 'After we\'ve made our own home a little firmer.', terse: 'Strangers are dangerous.', curious: 'Hm… what if we just watch in secret?', gruff: 'That\'s {isleP} mouths over there. Who feeds us?' } },
  },
  {
    id: 'quarrel', title: 'How do we settle the quarrel?',
    when: G => !!G.meeting.quarrel(),
    urgency: G => 1.5,
    options: [
      { id: 'talk', label: 'Have the two work together', desc: 'Give them the same job. They get along better (relationship +0.4).', apply: G => { const q = G.meeting.quarrel(); if (!q) return; const [a, b] = q; a.rel[b.id] = Math.min(1, (a.rel[b.id] || 0) + 0.4); b.rel[a.id] = Math.min(1, (b.rel[a.id] || 0) + 0.4); b.role = a.role_; }, lean: n => n.traits.sociability * 1.0 + n.traits.optimism * 0.3 },
      { id: 'apart', label: 'Keep them apart', desc: 'Each does a different job. Both mood +6, relationship unchanged.', apply: G => { const q = G.meeting.quarrel(); if (!q) return; q.forEach(n => n.needs.mood = Math.min(100, n.needs.mood + 6)); }, lean: n => n.traits.caution * 0.8 },
    ],
    lines: { talk: { precise: '{qa} and {qb} — work side by side and you\'ll see each other differently.', warm: 'Sweat together and even a grudge turns to fondness.', terse: 'Work together. Done.', curious: 'I wonder why they\'re fighting. Working together should tell us, right?', gruff: 'Stack one wall together and it\'ll sort itself out.' },
      apart: { precise: 'It\'s a small island. Some distance is better for everyone.', warm: 'A little time apart will calm things down.', terse: 'Separate them.', curious: 'Hm, maybe each could use some time alone.', gruff: 'Out of sight, nothing to fight about.' } },
  }
];

const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(Math.round(v));
// 상황에 따라 달라지는 개회사
const OPENING = {
  first:  { precise: 'Our first meeting. I\'ll start the record. Short and precise, please.', warm: 'Our first time sitting down together. Thank you for coming.', terse: 'First meeting. We begin.', curious: 'The first meeting! A historic moment. We should write it down.', gruff: 'It\'s the first one, so let\'s keep it short.' },
  storm:  { precise: '{stormDays} days to the storm. Talking about anything but preparation is a luxury today.', warm: 'The sky has already changed colour. Let\'s talk quickly.', terse: 'Storm in {stormDays} days. We finish fast.', curious: 'The air is tingling. {stormDays} days left.', gruff: 'In {stormDays} days the sky tears open. No small talk.' },
  after:  { precise: 'The storm has passed. Let\'s tally the damage first.', warm: 'I\'m glad everyone is safe. Truly.', terse: 'We survived. Now we clean up.', curious: 'Did you see that storm? Terrifying… and honestly a little beautiful.', gruff: 'Let\'s count what\'s broken first.' },
  new:    { precise: '{newNames} has joined us. The headcount changed, so the plan must too.', warm: '{newNames}, welcome. Sit with us today.', terse: 'New faces. {newNames}. Welcome.', curious: '{newNames}, nice to meet you! Where did you fall from?', gruff: '{newNames}. More mouths — more hands too, I hope.' },
  crisis: { precise: 'The numbers are bad. {waterDays} days of water, {foodDays} days of food.', warm: 'Everyone looks so thin… we need to talk seriously today.', terse: 'It\'s a crisis. Everyone sit.', curious: 'Hm… no jokes from me today.', gruff: 'The larder\'s empty. Sit.' },
  good:   { precise: 'Every number is up since the last meeting. A pleasant report for once.', warm: 'Everyone looks brighter lately. You\'re doing well.', terse: 'Better. We keep going.', curious: 'So much good news! Where do I start?', gruff: 'Not bad. That\'s all the praise you get.' },
  normal: { precise: 'Everyone\'s here. Let\'s be short and precise.', warm: 'Come, sit down, everyone. Thank you for coming.', terse: 'All here. We begin.', curious: 'Oh, everyone\'s here! I\'ve been waiting for this.', gruff: 'Everyone sit. Let\'s get it over with.' },
};
// 각자의 사정
const PERSONAL = {
  bed:    { precise: 'I\'m still sleeping on bare ground. My sleep quality is dreadful.', warm: 'I\'m still sleeping on the floor. My back is a wreck.', terse: 'I have no bed.', curious: 'Sleeping under the stars is nice, but… I\'d like a bed.', gruff: 'Sick of sleeping on the ground.' },
  hungry: { precise: 'Honestly, I\'m hungry. I can\'t concentrate.', warm: 'My stomach keeps growling. Sorry.', terse: 'Hungry.', curious: 'My head doesn\'t work when I\'m hungry. That\'s proven.', gruff: 'Food. Food first.' },
  thirsty:{ precise: 'I\'m thirsty. I didn\'t get my share from the water bowl.', warm: 'My throat is dry. I could do with a sip of water.', terse: 'Thirsty.', curious: 'Just hearing the drops fall makes my throat burn.', gruff: 'Catch more water.' },
  sad:    { precise: 'I\'ve been worn out lately. I\'m saying so in case it affects my work.', warm: 'My heart has been heavy lately. It\'ll pass.', terse: '…Not great lately.', curious: 'I haven\'t even been curious about things lately. Strange, isn\'t it.', gruff: 'My mood\'s on the floor. Never mind me.' },
  happy:  { precise: 'My work is going well right now. I hope it stays this way.', warm: 'Things are good these days. This feels like home.', terse: 'I\'m fine.', curious: 'I\'m having so much fun lately!', gruff: 'No complaints. For once.' },
};
const FOLLOW = { // 지난 결정이 어떻게 됐는지: 어떤 숫자를 볼지
  water: 'water', food: 'food', build: 'beds', wait: 'beds', study: 'stab', leave: 'stab', prepare: 'stab', endure: 'water', expand: 'stab', consolidate: 'stab',
  ration: 'food', normal: 'food', tech: 'supply', stone: 'supply', widen: 'fieldR', charge: 'stab', hearth: 'mood', watch: 'stab', need: 'mood', free: 'mood', talk: 'mood', apart: 'mood', signal: 'mood', hide: 'stab', search: 'mood', home: 'mood',
};
const METRIC_NAME = { water: 'Stored water', food: 'Food', beds: 'Beds', stab: 'Stability', supply: 'Daily water output', fieldR: 'Barrier radius', mood: 'Everyone\'s mood' };

export class Meeting {
  constructor(G) {
    this.G = G; this.camA = 0; this.active = false; this.count = 0; this.history = []; this.snap = null;
    G.on('newDay', () => { // 신호에 대한 답
      const f = G.flags; if (!f.signalGift || G.time.day < f.signalGift) return;
      delete f.signalGift; const isle = this.isle();
      G.inv.add('crystal', 2); G.inv.add('ore', 2); G.inv.add('rootseed', 2); G.inv.add('cord', 2);
      G.ui.toast(`${isle ? isle.name : 'a distant island'} answered our signal. A supply bundle drifted in: 2 crystals, 2 void iron, 2 glowroot seeds, 2 cord.`, 'Reply', 'gold');
      G.story.addLog('discovery', `${isle ? isle.name : 'a distant island'} answered our signal and sent supplies.`);
    });
  }
  nextText() { const d = this.G.time.daysUntil(10, 0.33); return d === 0 ? 'The meeting is today.' : `The next meeting is in ${d} day(s).`; }
  // ---- 상황 읽기 ----
  newcomers() { const s = this.snap; if (!s) return []; return this.G.pop.list.filter(n => n.state === 'active' && !s.ids.includes(n.id)); }
  neededRole() {
    const G = this.G, s = G.pop.stats();
    if (s.waterDays < 1.5 || s.supply < s.drinkPerDay) return 'water';
    if (s.foodDays < 2) return 'farmer';
    if (s.beds < s.pop - 1) return 'builder';
    if (G.storm.daysUntil <= 8) return 'warden';
    if (G.research.current) return 'researcher';
    return 'gatherer';
  }
  quarrel() {
    const L = this.G.pop.list; let worst = null, w = -0.2;
    for (const a of L) for (const b of L) if (a.id < b.id) { const r = ((a.rel[b.id] || 0) + (b.rel[a.id] || 0)) / 2; if (r < w) { w = r; worst = [a, b]; } }
    return worst;
  }
  isle() { const f = this.G.flags.islands; const l = ISLANDS.filter(I => f[I.id] && I.id !== 'crystal' && !I.hidden); return l[(this.count + l.length) % Math.max(1, l.length)] || null; }
  metrics() {
    const G = this.G, s = G.pop.stats(), f = G.build.ofType('field').filter(p => p.complete);
    return { water: s.water, food: s.food, beds: s.beds, stab: G.island.stability, supply: s.supply, fieldR: f.length ? Math.max(...f.map(p => p.range)) : 0,
      mood: s.happiness ?? 50, pop: s.pop };
  }
  fillT(t) {
    const G = this.G, s = G.pop.stats(), nc = this.newcomers(), q = this.quarrel(), I = this.isle(), f = G.build.ofType('field').filter(p => p.complete);
    return fillLine(t, G).replace(/\{need\}/g, ROLES[this.neededRole()]).replace(/\{newNames\}/g, nc.map(n => n.name.split(' ')[0]).join(', ') || 'the newcomer')
      .replace(/\{supply\}/g, Math.round(s.supply)).replace(/\{drink\}/g, Math.round(s.drinkPerDay)).replace(/\{interval\}/g, G.water.interval)
      .replace(/\{fieldR\}/g, f.length ? Math.max(...f.map(p => p.range)) : 0).replace(/\{fieldC\}/g, f.length ? Math.round(Math.min(...f.map(p => p.data.charge))) : 0)
      .replace(/\{isle\}/g, I ? I.name : 'that island').replace(/\{isleP\}/g, I ? I.pop : 'hundreds of').replace(/\{isleA\}/g, I ? I.attitude : 'Unknown')
      .replace(/\{qa\}/g, q ? q[0].name.split(' ')[0] : '').replace(/\{qb\}/g, q ? q[1].name.split(' ')[0] : '')
      .replace(/\{waterDays\}/g, s.waterDays.toFixed(1)).replace(/\{foodDays\}/g, s.foodDays.toFixed(1)).replace(/\{stormDays\}/g, G.storm.daysUntil);
  }
  situation(s) {
    const G = this.G, p = this.snap;
    if (G.storm.daysUntil <= 3) return 'storm';
    if (p && G.storm.count > p.storms) return 'after';
    if (s.waterDays < 1 || s.foodDays < 1) return 'crisis';
    if (this.newcomers().length) return 'new';
    if (!p) return 'first';
    const m = this.metrics(); if (m.water >= p.m.water && m.food >= p.m.food && m.stab >= p.m.stab - 1) return 'good';
    return 'normal';
  }
  begin() {
    const G = this.G; if (this.active) return;
    const act = G.pop.list.filter(n => n.state === 'active');
    this.members = act.sort((a, b) => a.id - b.id).slice(0, 6);
    if (!this.members.length) return;
    this.active = true; this.count++;
    G.ui.closeAll(); G.cinematic = true;
    const table = G.build.nearest(G.player.pos, ['table']);
    let seats;
    if (table) {
      seats = table.spots().map(s => { // 모든 자리가 단단한 땅 위에 오도록
        const p = s.p.clone();
        for (let i = 0; i < 12 && G.world.groundY(p.x, p.z, p.y + 2) === null; i++) p.lerp(new THREE.Vector3(0, p.y, 0), 0.12);
        p.y = G.world.groundY(p.x, p.z, p.y + 2) ?? p.y; return { p, yaw: Math.atan2(table.pos.x - p.x, table.pos.z - p.z) };
      });
      this.centre = table.pos.clone(); this.sit = true;
    } else {
      this.centre = G.island.arrival.clone(); this.sit = false; seats = [];
      const n = this.members.length + 1;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const p = this.centre.clone().add(new THREE.Vector3(Math.sin(a) * 1.1, 0, Math.cos(a) * 1.1)); p.y = G.world.groundY(p.x, p.z, p.y + 2) ?? p.y; seats.push({ p, yaw: a + Math.PI }); }
    }
    G.ui.fade(1);
    setTimeout(() => {
      this.members.forEach((n, i) => { const s = seats[(i + 1) % seats.length]; n.meetingSeat = s; n.meetingSit = this.sit; n.pos.copy(s.p); n.yaw = s.yaw; n.task = null; });
      const ps = seats[0]; G.player.pos.copy(ps.p); G.player.yaw = G.player.facing = ps.yaw; G.player.sitting = this.sit;
      this.camA = 0; G.ui.fade(0);
      this.agenda = this.pickAgenda(); this.run();
    }, 900);
    G.audio.ui('council');
  }
  pickAgenda() {
    const G = this.G, last = this.history.slice(-4).map(h => h.id);
    return TOPICS.filter(t => !t.when || t.when(G)).map(t => ({ t, u: t.urgency(G) + Math.random() * 0.5 - (last.includes(t.id) ? 0.9 : 0) }))
      .filter(x => x.u > 0.3).sort((a, b) => b.u - a.u).slice(0, this.members.length >= 4 ? 3 : 2).map(x => x.t);
  }
  // 지난 결정이 어떻게 됐는지 누군가 짚는다
  followUp() {
    const p = this.snap; if (!p || !p.decisions.length) return null;
    const d = p.decisions[Math.floor(Math.random() * p.decisions.length)], key = FOLLOW[d.opt]; if (!key) return null;
    const m = this.metrics(), diff = m[key] - p.m[key], good = diff > 0.5, bad = diff < -0.5;
    const n = this.members.find(x => x.id === (good ? d.proposer : d.critic)) || this.members[Math.floor(Math.random() * this.members.length)];
    const what = `${METRIC_NAME[key]} ${sign(diff)}${key === 'stab' || key === 'mood' ? '%' : key === 'fieldR' ? 'm' : ''}`;
    const T = good ? { precise: `Since we chose '${d.label}' last time: ${what}. It was the right call.`, warm: `I'm glad we chose '${d.label}'. ${what}.`, terse: `'${d.label}'. It worked. ${what}.`, curious: `Did you see what '${d.label}' did? ${what}!`, gruff: `'${d.label}' paid off. ${what}.` }
      : bad ? { precise: `We chose '${d.label}', and yet: ${what}. We should think again.`, warm: `'${d.label}'… didn't go as well as we hoped. ${what}.`, terse: `'${d.label}'. Failed. ${what}.`, curious: `Strange. We did '${d.label}' and got ${what}.`, gruff: `See? We went with '${d.label}' and got ${what}. What did I tell you.` }
      : { precise: `Since '${d.label}', ${METRIC_NAME[key]} has barely changed.`, warm: `We did '${d.label}', but it hasn't made much difference yet.`, terse: `'${d.label}'. No change.`, curious: `What '${d.label}' did… I can't tell yet.`, gruff: `'${d.label}'? Didn't change a thing.` };
    return { n, text: T[n.voice] };
  }
  // 두세 사람이 자기 사정을 말한다
  voices(chair) {
    const G = this.G, s = G.pop.stats(), out = [], used = new Set();
    const pool = this.members.filter(n => n !== chair).sort(() => Math.random() - 0.5);
    for (const n of pool) {
      if (out.length >= (this.members.length >= 4 ? 3 : 2)) break;
      let k = null;
      if (!n.bedId && s.beds < s.pop - 1) k = 'bed'; else if (n.needs.thirst < 35) k = 'thirsty'; else if (n.needs.hunger < 35) k = 'hungry'; else if (n.needs.mood < 35) k = 'sad'; else if (n.needs.mood > 80 && Math.random() < 0.5) k = 'happy';
      if (k && !used.has(k)) { used.add(k); out.push({ n, text: PERSONAL[k][n.voice] }); continue; }
      const c = G.pop.concernFor(n); if (used.has('c_' + c)) continue; used.add('c_' + c);
      out.push({ n, text: this.fillT(CONCERNS[c][n.voice]) });
    }
    return out;
  }
  async run() {
    const G = this.G, ui = G.ui, chair = this.members[(this.count - 1) % this.members.length], head = `Meeting of day ${G.time.day}`;
    const s = G.pop.stats(), p = this.snap, sit = this.situation(s);
    await ui.meetingLine(head, chair.name, this.fillT(OPENING[sit][chair.voice]), chair);
    let rep = `Population ${s.pop}. Stored water ${Math.floor(s.water)} drops (${s.waterDays.toFixed(1)} days, +${Math.round(s.supply)} a day). Food ${s.food} (${s.foodDays.toFixed(1)} days). Beds ${s.beds}/${s.pop}. Island stability ${Math.round(G.island.stability)}%. Void Storm in ${G.storm.daysUntil} days.`;
    if (p) { const m = this.metrics(); rep += ` — Since the day ${p.day} meeting: water ${sign(m.water - p.m.water)}, food ${sign(m.food - p.m.food)}, stability ${sign(m.stab - p.m.stab)}%, population ${sign(m.pop - p.m.pop)}.`; }
    await ui.meetingLine(head, 'Void Archive', rep, null);
    if (p && G.storm.count > p.storms && G.storm.report) {
      const R = G.storm.report, w = this.members.find(n => n.pref === 'warden') || this.members[0];
      const t = `Last storm: ${R.strikes} lightning strikes. ${R.blocked} blocked by the barrier. ${R.damaged.length} things damaged.` + (R.blocked > R.strikes / 2 ? ' The field did its job.' : R.damaged.length ? ' We need a wider barrier next time.' : '');
      await ui.meetingLine('Storm report', w.name, t, w);
    }
    const fu = this.followUp(); if (fu) await ui.meetingLine('Last decision', fu.n.name, fu.text, fu.n);
    for (const v of this.voices(chair)) await ui.meetingLine('In their own words', v.n.name, v.text, v.n);
    const decisions = [];
    for (const topic of this.agenda) {
      const stances = this.members.map(n => { const sc = topic.options.map(o => o.lean(n) + (Math.random() - 0.5) * 0.3); const best = sc.indexOf(Math.max(...sc)); return { n, opt: topic.options[best], strength: Math.abs(sc[0] - sc[1]) }; });
      for (const st of [...stances].sort((a, b) => b.strength - a.strength).slice(0, 4)) await ui.meetingLine(topic.title, st.n.name, this.fillT(topic.lines[st.opt.id][st.n.voice]), st.n);
      const choice = await ui.meetingChoice(topic, stances);
      const supporters = stances.filter(s => s.opt === choice), opposers = stances.filter(s => s.opt !== choice);
      choice.apply(G);
      supporters.forEach(s => { s.n.approval = Math.min(100, s.n.approval + 4); s.n.remember('meeting_' + topic.id, 4); supporters.forEach(o => { if (o !== s) s.n.rel[o.n.id] = Math.min(1, (s.n.rel[o.n.id] || 0) + 0.06); }); });
      opposers.forEach(s => { s.n.approval = Math.max(0, s.n.approval - (s.strength > 0.6 ? 6 : 3)); s.n.remember('meeting_' + topic.id, -4); });
      this.history.push({ day: G.time.day, id: topic.id, topic: topic.title, choice: choice.label });
      const dissent = opposers.sort((a, b) => b.strength - a.strength)[0];
      decisions.push({ opt: choice.id, label: choice.label, proposer: (supporters.sort((a, b) => b.strength - a.strength)[0] || {}).n?.id, critic: dissent?.n.id });
      G.story.addLog('council', `Day ${G.time.day} — ${topic.title} decided: ${choice.label}. For ${supporters.length}, against ${opposers.length}.`);
      if (dissent && dissent.strength > 0.25) await ui.meetingLine(topic.title, dissent.n.name, { precise: 'Put it on record: I\'m against it. I\'ll go along with it, though.', warm: 'Well… I hope you\'re right.', terse: 'A mistake. But I\'ll follow.', curious: 'Hm. We\'ll see, won\'t we?', gruff: 'Your call. Don\'t complain later.' }[dissent.n.voice], dissent.n);
      else if (supporters[0]) await ui.meetingLine(topic.title, supporters[0].n.name, { precise: 'Good. That\'s settled.', warm: 'Yes, that\'s the spirit.', terse: 'Agreed.', curious: 'Great!', gruff: 'Right. Done.' }[supporters[0].n.voice], supporters[0].n);
    }
    // 마무리: 다음 열흘에 무엇이 오는지
    const closer = this.members.find(n => n !== chair && n.voice !== chair.voice) || chair;
    const st = G.storm.daysUntil;
    const close = st <= 10 ? { precise: `The storm comes before the next meeting. In ${st} days.`, warm: `Next time we meet, the storm will be behind us. Stay safe, everyone.`, terse: `Storm in ${st} days. To your posts.`, curious: `The storm is ${st} days away. So much to do before then!`, gruff: `${st} days. No time to rest.` }
      : s.beds < s.pop - 1 ? { precise: 'I\'d like everyone to have a bed before the next meeting.', warm: 'Next time, let\'s all meet after a warm night\'s sleep.', terse: 'Beds first.', curious: 'I hope we don\'t have to talk about beds at the next meeting!', gruff: 'Next time, no more talk about the floor.' }
      : { precise: 'Good. We\'ll check the numbers in ten days.', warm: 'Well done. Let\'s eat something nice today.', terse: 'Done. Back to work.', curious: 'I\'m already looking forward to the next meeting.', gruff: 'That it? Back to work.' };
    await ui.meetingLine('Closing', closer.name, close[closer.voice], closer);
    if (this.count === 2 || (G.pop.list.length >= 8 && !G.flags.leaderLine)) { G.flags.leaderLine = true; await ui.meetingLine('Closing', chair.name, { precise: 'People have started calling you \'the Keeper\'. I thought you should know.', warm: 'Everyone\'s started calling you our leader. It suits you.', terse: 'They all follow you now. Don\'t waste it.', curious: 'The relics mention a crystal crown. Just saying.', gruff: 'They all look to you now. Don\'t let it go to your head.' }[chair.voice], chair); }
    this.snap = { day: G.time.day, m: this.metrics(), ids: G.pop.list.map(n => n.id), storms: G.storm.count, decisions };
    this.end();
  }
  end() {
    const G = this.G; G.ui.fade(1);
    setTimeout(() => {
      this.active = false; G.cinematic = false; G.player.sitting = false;
      this.members.forEach(n => { n.meetingSeat = null; n.task = null; });
      G.ui.meetingClose(); G.ui.fade(0); G.save.save(); G.emit('meetingEnd');
    }, 800);
  }
  updateCamera(dt) {
    if (!this.active || !this.centre) return false;
    const G = this.G; this.camA += dt * 0.08;
    const sp = G.ui.meetingSpeaker;
    let look = this.centre.clone().add(new THREE.Vector3(0, 1.0, 0)), pos;
    if (sp && sp.pos) {
      const dir = sp.pos.clone().sub(this.centre).setY(0).normalize();
      pos = this.centre.clone().add(dir.clone().multiplyScalar(-2.5)).add(new THREE.Vector3(0, 1.85, 0)).add(new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(0.9));
      look = sp.pos.clone().add(new THREE.Vector3(0, 1.1, 0));
    } else pos = this.centre.clone().add(new THREE.Vector3(Math.sin(this.camA) * 4.2, 2.6, Math.cos(this.camA) * 4.2));
    G.camera.position.lerp(pos, 1 - Math.exp(-dt * 2.5));
    this._look = (this._look || look.clone()).lerp(look, 1 - Math.exp(-dt * 3));
    G.camera.lookAt(this._look);
    return true;
  }
  toJSON() { return { count: this.count, history: this.history, snap: this.snap }; }
  load(o) { this.count = o.count || 0; this.history = o.history || []; this.snap = o.snap || null; }
}
