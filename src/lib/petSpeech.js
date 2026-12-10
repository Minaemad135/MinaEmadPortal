const PHRASES = {
  greeting: [
    ["hey there!", "مسا مسا"],
    ["hello, friend!", "ايه يا حبيب ابوك "],
  ],
  click: [
    ["that tickles!", "ايدك لتوحشك"],
  ],
  // jump: [
  //   ["wheee!", "قفزة!"],
  //   ["up we go!", "إلى الأعلى!"],
  // ],
  bump: [
    ["ouch!", "آخ!"],
    ["watch out!", "براحة يا عم"],
  ],
  idle: [
    ["what are you working on?", "على ماذا تعمل؟"],
    ["i like it here.", "أحب المكان هنا."],
    ["psst... take a break?", "بسس... خذ استراحة؟"],
  ],
  sleepy: [
    ["عايز افرد ضهري شوية..."],
  ],
  // excited: [
  //   ["look at me go!", "انظر إليّ!"],
  //   ["jump jump jump!", "قفز قفز قفز!"],
  // ],
};

let counter = 0;

export function pickPhrase(event, random = Math.random) {
  const list = PHRASES[event];
  if (!list || !list.length) return "";
  const pair = list[Math.floor(random() * list.length) % list.length];
  const text = counter % 2 === 0 ? pair[0] : pair[1];
  counter += 1;
  return text;
}

export { PHRASES };
