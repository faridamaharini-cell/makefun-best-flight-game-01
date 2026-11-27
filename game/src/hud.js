// hud.js — the instruments and screens of Meridian Sky Courier.
// One job: keep every DOM readout (altitude, speed, heading, throttle,
// fuel, score, rings, timer, warnings) in step with the game state, and
// show exactly one screen at a time: title, pause, crash, mission done,
// or tour complete. No game logic lives here.

const $ = (id) => document.getElementById(id);

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function createHud() {
  return {
    screen: 'title',
    warnedLowFuel: false,
  };
}

function compassLabel(degrees) {
  const idx = Math.round(degrees / 45) % 8;
  return `${COMPASS_POINTS[idx]} ${String(Math.round(degrees)).padStart(3, '0')}°`;
}

function setWarning(id, on) {
  const el = $(id);
  if (el) el.classList.toggle('lit', on);
}

// Called every frame while playing. values: { alt, speedKmh, heading,
// throttle, fuel, score, ringsLeft, ringsTotal, timeLeft, missionName,
// stalled, outOfFuel, offCourse, grounded }
export function updateHud(hud, v) {
  $('hud-alt').textContent = `${Math.max(0, Math.round(v.alt))} m`;
  $('hud-speed').textContent = `${Math.round(v.speedKmh)} km/h`;
  $('hud-heading').textContent = compassLabel(v.heading);
  $('hud-throttle').textContent = `${Math.round(v.throttle * 100)}%`;
  $('hud-fuel').textContent = `${Math.max(0, Math.round(v.fuel))}%`;
  $('hud-score').textContent = String(v.score);
  $('hud-rings').textContent = `${v.ringsLeft} / ${v.ringsTotal}`;
  $('hud-mission').textContent = v.missionName;
  const mm = Math.floor(Math.max(0, v.timeLeft) / 60);
  const ss = Math.floor(Math.max(0, v.timeLeft) % 60);
  $('hud-time').textContent = `${mm}:${String(ss).padStart(2, '0')}`;

  const throttleBar = $('hud-throttle-bar');
  if (throttleBar) throttleBar.style.width = `${Math.round(v.throttle * 100)}%`;
  const fuelBar = $('hud-fuel-bar');
  if (fuelBar) {
    fuelBar.style.width = `${Math.max(0, Math.round(v.fuel))}%`;
    fuelBar.classList.toggle('low', v.fuel < 25);
  }

  setWarning('warn-fuel', v.fuel < 25);
  setWarning('warn-stall', v.stalled);
  setWarning('warn-terrain', v.alt < 12 && !v.grounded);
  setWarning('warn-course', v.offCourse);

  const note = $('hud-note');
  if (note) {
    if (v.outOfFuel) note.textContent = 'OUT OF FUEL — GLIDE TO THE RUNWAY';
    else if (v.stalled) note.textContent = 'STALL — NOSE DOWN, ADD THROTTLE';
    else if (v.offCourse) note.textContent = 'LEAVING THE ARCHIPELAGO — TURN BACK';
    else if (v.fuel < 25) note.textContent = 'LOW FUEL — FIND A GREEN RING OR LAND';
    else note.textContent = '';
  }
}

function showOnly(id) {
  for (const name of ['screen-title', 'screen-pause', 'screen-crash', 'screen-done', 'screen-tour', 'screen-failed']) {
    const el = $(name);
    if (el) el.classList.toggle('hidden', name !== id);
  }
  const hud = $('hud');
  if (hud) hud.classList.toggle('hidden', id === 'screen-title' || id === 'screen-tour');
}

export function showTitle(hud, missionName, briefing, best) {
  hud.screen = 'title';
  $('title-mission').textContent = missionName;
  $('title-briefing').textContent = briefing;
  $('title-best').textContent = best > 0 ? `Best score so far: ${best}` : 'First flight — good skies, courier.';
  showOnly('screen-title');
}

export function showPause(hud) {
  hud.screen = 'pause';
  showOnly('screen-pause');
}

export function showCrash(hud, reason, score, ringsDone, ringsTotal) {
  hud.screen = 'crash';
  $('crash-reason').textContent = reason;
  $('crash-score').textContent = `Score ${score} · Rings ${ringsDone} / ${ringsTotal}`;
  showOnly('screen-crash');
}

export function showFailed(hud, reason, score) {
  hud.screen = 'failed';
  $('failed-reason').textContent = reason;
  $('failed-score').textContent = `Score ${score}`;
  showOnly('screen-failed');
}

export function showMissionDone(hud, missionName, ringScore, timeBonus, total) {
  hud.screen = 'done';
  $('done-mission').textContent = missionName;
  $('done-rings').textContent = `Rings: +${ringScore}`;
  $('done-time').textContent = `Landing time bonus: +${timeBonus}`;
  $('done-total').textContent = `Total score: ${total}`;
  showOnly('screen-done');
}

export function showTourComplete(hud, total) {
  hud.screen = 'tour';
  $('tour-total').textContent = `Final score: ${total}`;
  showOnly('screen-tour');
}

export function hideScreens(hud) {
  hud.screen = 'playing';
  showOnly(null);
}
