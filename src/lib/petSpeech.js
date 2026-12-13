const PHRASES = {
  greeting: [
    ["مسا مسا"],
    ["ايه يا حبيب ابوك "],
  ],
  click: [["ايدك لتوحشك"]],
  bump: [["براحة يا عم"]],
  idle: [
    ["انتي ابوكي تاجر سلااح..."],
  ],
  sleepy: [["عايز افرد ضهري شوية..."]],
};

let counter = 0;

export function pickPhrase(event, random = Math.random) {
  const list = PHRASES[event];
  if (!list || !list.length) return "";
  const pair = list[Math.floor(random() * list.length) % list.length];
  const useSecond = counter % 2 === 1 && pair.length > 1 && pair[1];
  const text = useSecond ? pair[1] : pair[0];
  counter += 1;
  return text || "";
}

export { PHRASES };
