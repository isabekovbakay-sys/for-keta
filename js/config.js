// ===== GIFT SETTINGS: change things here, nothing else needs touching =====
// After changing `name`, `nameSpoken`, `letter` or `midnightLetter`, run  node tools/voice.mjs
// so the voice-over matches the new text (lines that no longer match simply play without voice).
window.CONFIG = {
  // Her name as it appears on screen
  name: "Keta",

  // How the voice should pronounce it (spelled the way it sounds, for the speech engine)
  nameSpoken: "Keta",

  // Who it is from (used on the gifts screen: "Show a coupon to ___")
  from: "Bakai",

  // Memories: one opens after each of the 4 chapters and then hangs on the tree as an ornament.
  // photo: path to a picture in the photos folder (portrait or square), caption: handwritten line.
  // If photo is empty, the emoji is shown instead.
  memories: [
    { photo: "", emoji: "🌠", caption: "The day it all began" },
    { photo: "", emoji: "🐻", caption: "My favourite smile" },
    { photo: "", emoji: "⛸️", caption: "With you, even falling is fun" },
    { photo: "", emoji: "🏔️", caption: "Our best adventure" },
  ],

  // The main letter in the finale. An empty line starts a new paragraph.
  letter: `Keta,

this year was special to me, because you were in it.

Thank you for every single day. For your laugh, for your warmth, and for the way an ordinary evening turns into a celebration when you are near.

In the new year I want more of your smiles, more of our walks, more silly jokes and more plans made together. I want to be by your side when things are joyful, and when they are hard.

May everything you just wished for come true. I will do my best to help.

Happy New Year, my love. I love you.`,

  // Signature under the letter
  sign: "Yours, Bakai ♥",

  // Should the letters be read aloud by the voice? (true / false)
  // Tip: record them in your own voice and put the files in voice/own/letter.mp3 and voice/own/midnight.mp3
  letterVoice: true,

  // Secret letter: appears only after the real midnight of January 1st
  midnightLetter: `So here it is.

The first secret of the new year: I love you even more than I did last year.

If I am next to you right now, hug me. If I am not, call me this very minute.

Happy New Year!`,

  // Gift coupons at the end (press and hold marks one as used)
  coupons: [
    { emoji: "🍝", title: "Dinner anywhere you want", note: "You choose, I pay" },
    { emoji: "🎬", title: "Movie night under a blanket", note: "Your pick. Yes, even a romcom" },
    { emoji: "💆", title: "A massage with no time limit", note: "Valid all year" },
    { emoji: "⭐", title: "One wish, any wish", note: "Within reason… actually no, any" },
  ],
};
