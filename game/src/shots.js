// The screenshot scenes behind ?shot=start|play|race|end. Each one plays the real rules
// forward from a fresh world for a fixed time, steered by the same racing-line autopilot
// the AI rivals use, so the frame is what a short game really looks like and the same
// seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_FINISH } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 24;
const RACE_SECONDS = 62;
const END_LIMIT_SECONDS = 300;

export function stageShot(name, world) {
  const player = world.state.player;
  if (name === 'play' || name === 'race' || name === 'end') {
    world.startRace();
    world.skipCountdown();
    const limit = name === 'play' ? PLAY_SECONDS : name === 'race' ? RACE_SECONDS : END_LIMIT_SECONDS;
    const steps = Math.floor(limit / STEP);
    for (let i = 0; i < steps; i += 1) {
      const input = world.autopilot(player, 1);
      const events = world.step(STEP, input);
      if (name === 'end' && (events & EVENT_FINISH)) break;
      if (world.state.phase === 'results') break;
    }
    if (name === 'end' && world.state.phase !== 'results') {
      // Let the rest of the field finish so the results table is real.
      for (let i = 0; i < Math.floor(25 / STEP) && world.state.phase !== 'results'; i += 1) {
        world.step(STEP, world.autopilot(player, 0.7));
      }
    }
    return { screen: world.state.phase === 'results' ? SCREEN_OVER : SCREEN_PLAY };
  }
  world.reset();
  return { screen: SCREEN_TITLE };
}
