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

there are a lot of mountains between us tonight. I counted. They do not matter.

This year was special to me because you were in it, even from far away. Thank you for every call, every message, every sleepy good night and every good morning that reached me from Tbilisi.

Distance has taught me one thing: home is not a place. Home is you.

In the new year I want fewer screens between us and more days side by side. More of your laugh in the same room. More plans that begin with the word together.

I read your wish. I will do everything I can to make it come true.

Happy New Year, my love. I am closer than I look.

I love you.`,

  // Signature under the letter
  sign: "Yours, Bakai ♥",

  // Should the letters be read aloud by the voice? (true / false)
  // Tip: record them in your own voice and put the files in voice/own/letter.mp3 and voice/own/midnight.mp3
  letterVoice: true,

  // Secret letter: appears only after the real midnight of January 1st (on her phone, Tbilisi time)
  midnightLetter: `So here it is.

My New Year arrives two hours before yours. So for two hours I have been standing in the new year, waiting for you to walk in.

It is nice here. But it only became a real new year just now, when it reached you too.

Call me this very minute. I am awake.

Happy New Year, Keta!`,

  // Automatic delivery of her wish to your Telegram. The wish is encrypted on her phone with
  // wishKey, dropped into the mailbox wishInbox, and a courier on GitHub forwards it to your bot
  // (see README, "Как до тебя доходит её желание"). Do not change these two lines by hand.
  wishInbox: "https://ntfy.sh/keta-wish-6ea1d54fc6644126e5248bd569f72bdd",
  wishKey: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuevD4NAFhuw/SYmj75Za01Fkwv7lZSM89M1ClIwILMcY2z0DIDoTpd8JMH21bj6KUV5cVGPYsfGYACkIA1r4wR4YrcjfDrgNNiCZ3RLPYxvBvecupOtKYozaXHaW6yyUSWixOD+0OI2kQpSmcUrYPDul22XbsNFJn9ZWlUd3PwKPM/sXit/LbgmPBUz6f2jWkMYn7uQDgXdMA/4BZiEzZjjfOAoY4GlBErnGiX5qjwwdhfxECcepZZ6yn3I3oB7Q0oVdwoG6w7rSLVI0QIIyH0zmCSVBR7maV63sDf3GYOe7MjJcfYAmwaCCKbdTKU7k+OOvYFUwVlzOKmudRMkntQIDAQAB",

  // Her wish can also be sent through her own messenger. Fill in at least one so the button opens
  // your chat directly; if both are empty she picks the chat herself.
  telegram: "",   // your Telegram username without @
  whatsapp: "",   // your WhatsApp number with country code, digits only

  // Gift coupons at the end (press and hold marks one as used)
  coupons: [
    { emoji: "🍝", title: "A dinner date over video", note: "Same dish, two cities. I cook, you laugh at the result" },
    { emoji: "🎬", title: "Movie night, synced to the second", note: "Your pick. Yes, even a romcom" },
    { emoji: "✉️", title: "A real paper letter", note: "Handwritten, sent by post to Tbilisi" },
    { emoji: "✈️", title: "The first day when we meet", note: "You plan every minute. I just say yes" },
    { emoji: "⭐", title: "One wish, any wish", note: "Within reason… actually no, any" },
  ],
};
