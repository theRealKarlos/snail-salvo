import { describe, expect, it } from 'vitest';
import { createSound } from '../../src/audio/sound';

describe('sound', () => {
  it('stays silent and harmless without Web Audio', () => {
    const sound = createSound();
    expect(() => sound.play('explosion')).not.toThrow();
    expect(sound.toggleMute()).toBe(true);
    expect(sound.toggleMute()).toBe(false);
  });
});
