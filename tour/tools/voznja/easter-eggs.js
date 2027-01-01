export function createEasterEggs(show) {
  let lastTarget;
  let taps = [];
  let quietUntil = -Infinity;

  function tap(target, { spot, weather, speed }, timestamp) {
    if (!Number.isFinite(timestamp) || timestamp < quietUntil) return;
    if (target !== lastTarget) taps = [];
    lastTarget = target;
    if (target !== 'location' && !(target === 'speed' && speed === 0)) {
      taps = [];
      return;
    }
    taps = taps.filter(time => time <= timestamp && timestamp - time <= 2000);
    taps.push(timestamp);
    if (taps.length < 5) return;
    taps = [];
    quietUntil = timestamp + 2500;
    if (target === 'speed') show('Fićin servisni savjet: ako nešto zvecka, pojačaj radio.', 'service');
    else if (spot === 'alcaffe') show('U ALcaffeu znaju narudžbu: vozaču kratka, Fići malo ulja.', 'coffee');
    else if (weather === 'bozic') show('Sobovi su na pauzi. Fićo danas vuče saonice!', 'christmas');
    else show('U Pregradi Fićo ima prednost čim ga netko prepozna. Dakle, uvijek.', 'town');
  }

  return { tap };
}
