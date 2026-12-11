// The whole story, line by line. Pure data: the game reads it for the dialogue,
// and tools/voice.mjs reads it to generate the voice-over (voice/<key>_<n>.mp3).
// {name} is replaced with CONFIG.name on screen and with CONFIG.nameSpoken in the voice.
// If you change a line, run `node tools/voice.mjs` again so the voice matches the text.

export const SPEAKERS = {
  narrator: { name: '' },
  sparkle: { name: 'Sparkle' },
  bunny: { name: 'Pip the Bunny' },
  owl: { name: 'Old Owl' },
  snowman: { name: 'Snowman' },
  blizzard: { name: 'The Blizzard' },
  him: { name: '' },
};

export const SCRIPT = {
  // ---------- prologue ----------
  intro_a: [
    ['narrator', 'High in the mountains, where the snow squeaks under your paws and the stars hang low, there lived a little bear named {name}.'],
    ['narrator', 'Every year, on the last night of December, the Great Tree on the hill lit up. Its light could be seen across a hundred mountains, and the New Year followed it home.'],
    ['narrator', 'This year, {name} was waiting for more than the holiday. She was waiting for someone who had promised to be back before the clock struck twelve.'],
  ],
  intro_b: [
    ['narrator', 'But just before midnight, the Blizzard came down from the pass. She tore every light off the tree, scattered them through the forest, and blew out the great star.'],
    ['narrator', 'It grew dark. So dark that nobody could have found the way home.'],
  ],
  intro_c: [
    ['sparkle', '{name}! {name}, is that you? Phew, I barely made it!'],
    ['sparkle', 'I am Sparkle. I am a spark from his lantern. He is walking to you across the pass, but the Blizzard has buried every trail.'],
    ['sparkle', 'He told me: fly to {name}. If anyone can light the tree again, it is her. Shall we go? I know where the lights fell.'],
  ],

  // ---------- chapter 1: the meadow ----------
  catch_pre: [
    ['sparkle', 'Look! The lights got caught in the sky above the meadow. They are falling like stars!'],
    ['bunny', 'Oh! I thought the sky was breaking... I am scared of the dark. May I watch you catch them?'],
    ['sparkle', 'Slide your finger left and right, and catch the stars in your basket. Let the snowballs go by!'],
  ],
  catch_win: [
    ['bunny', 'Wow! With you, the dark is not scary at all. Here, I found one too. It is still warm.'],
    ['sparkle', 'The first light is ours! And look... there is something hidden inside.'],
  ],

  // ---------- chapter 2: the forest ----------
  garland_pre: [
    ['owl', 'Hoo. Who walks through my forest at this hour? Ah. It is {name}.'],
    ['owl', 'The Blizzard tangled my garland, and my old eyes are not what they used to be. Would you untangle it for me?'],
    ['sparkle', 'Tap a piece of wire to turn it. Lead the current from the socket to every bulb.'],
  ],
  garland_win: [
    ['owl', 'Hoo! How wonderful! My forest has not glowed like this in a hundred years.'],
    ['owl', 'A word of advice, little bear. The Blizzard is not wicked. Every year she watches the celebration from far away, and nobody ever waves.'],
    ['sparkle', 'The second light! On to the lake.'],
  ],

  // ---------- chapter 3: the lake ----------
  ice_pre: [
    ['snowman', 'Stop right there! The ice is very slippery! I have been standing here since last winter, so I see everything. A light is frozen right in the middle of the lake.'],
    ['sparkle', 'On the ice, you slide until something stops you. Swipe or tap a direction, and reach the light.'],
  ],
  ice_win: [
    ['snowman', 'Bravo! Ten out of ten for style.'],
    ['snowman', 'And if you meet the one who is crossing the pass, tell him I pointed the way with my twig arm.'],
    ['sparkle', 'He is getting closer, {name}. I can feel it. My glow is getting warmer.'],
  ],

  // ---------- chapter 4: the mountain ----------
  sled_pre: [
    ['narrator', 'At the top of the mountain, the Blizzard herself was waiting.'],
    ['blizzard', 'You again, with your little lights. Every year you light the tree, you laugh, you hold each other close... and nobody has ever invited me.'],
    ['sparkle', 'So that is why...'],
    ['blizzard', 'I sent the last light sliding down the slope. Catch it, and it is yours.'],
    ['sparkle', 'Hop on the sled! Tap to jump over the snowdrifts, and collect the sparks on the way.'],
  ],
  sled_win: [
    ['narrator', '{name} caught the last light. But she did not run off to the tree. She turned around, and looked up at the Blizzard.'],
  ],
  sled_friend: [
    ['blizzard', 'Me? You mean it?'],
    ['blizzard', 'Then I will clear the road for you. And for him, too.'],
    ['narrator', 'And for the first time in a hundred winters, the Blizzard blew softly, softly. Up on the pass, the trails opened.'],
  ],

  // ---------- finale: the tree ----------
  tree_pre: [
    ['sparkle', 'Here it is. Our tree. So dark...'],
    ['sparkle', 'Tap the lights below to put them back on the branches.'],
  ],
  tree_secret: [
    ['sparkle', 'Beautiful... But the great star on top is still dark.'],
    ['sparkle', 'Do you want to know a secret? Before he set out, he told me something.'],
    ['sparkle', 'He said: the brightest star is not on the tree. The brightest star is waiting for me at home.'],
    ['sparkle', 'It is you, {name}. You are his light.'],
  ],
  tree_lit: [
    ['narrator', 'The light of the Great Tree spilled over the mountains. It could be seen across a hundred peaks.'],
    ['narrator', 'And up on the pass, someone lifted his head, and smiled.'],
  ],
  tree_home: [
    ['sparkle', 'It is him! He is here! He found the way!'],
    ['narrator', 'He did not say a word. He just held her close, the way you do when you have walked a very long way home.'],
    ['sparkle', 'It is almost midnight! Quick, {name}. When the clock strikes, you must make a wish.'],
  ],
  tree_wish: [
    ['sparkle', 'Your wish flew up to the stars. It will come true. I am a spark, I know these things.'],
    ['sparkle', 'And now, the clock! Tap it, and strike twelve times.'],
  ],
  tree_happy: [
    ['sparkle', 'Happy New Year, {name}!'],
  ],
  tree_letter: [
    ['narrator', 'And then he reached into his coat, and handed her a letter.'],
  ],
  tree_gifts: [
    ['narrator', 'And under the tree, there were gifts. The kind you cannot wrap.'],
  ],
};

// The two options offered to the player after the sled ride (both are kind: there is no wrong answer).
export const CHOICE = {
  sled: ['Come to the tree with us', 'Spend New Year with us'],
};

// Short fingerprint of a line, used to check that a voice file still matches the text on screen.
export function hashText(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
