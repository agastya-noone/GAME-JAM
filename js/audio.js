const SOUND_PATTERNS = {
  footstep: [
    { frequency: 105, endFrequency: 65, duration: 0.12, gain: 0.045, type: "triangle" },
    { frequency: 420, endFrequency: 260, duration: 0.07, delay: 0.015, gain: 0.018 }
  ],
  jump: [
    { frequency: 145, endFrequency: 220, duration: 0.16, gain: 0.035, type: "triangle" },
    { frequency: 380, endFrequency: 540, duration: 0.12, delay: 0.015, gain: 0.012 }
  ],
  land: [
    { frequency: 92, endFrequency: 48, duration: 0.17, gain: 0.055, type: "triangle" },
    { frequency: 240, endFrequency: 110, duration: 0.1, delay: 0.01, gain: 0.018 }
  ],
  anchor: [
    { frequency: 310, endFrequency: 470, duration: 0.24, gain: 0.025, type: "sine" },
    { frequency: 620, endFrequency: 790, duration: 0.18, delay: 0.035, gain: 0.012 }
  ],
  timeline: [
    { frequency: 170, endFrequency: 360, duration: 0.42, gain: 0.035, type: "sine" },
    { frequency: 540, endFrequency: 260, duration: 0.5, delay: 0.025, gain: 0.018 }
  ],
  fusePickup: [
    { frequency: 520, endFrequency: 780, duration: 0.13, gain: 0.025 },
    { frequency: 780, endFrequency: 920, duration: 0.16, delay: 0.09, gain: 0.018 }
  ],
  relayRepair: [
    { frequency: 180, endFrequency: 260, duration: 0.22, gain: 0.035, type: "triangle" },
    { frequency: 410, endFrequency: 650, duration: 0.28, delay: 0.12, gain: 0.025 },
    { frequency: 760, endFrequency: 1040, duration: 0.38, delay: 0.29, gain: 0.02 }
  ],
  salvage: [
    { frequency: 250, endFrequency: 360, duration: 0.15, gain: 0.025, type: "triangle" },
    { frequency: 680, endFrequency: 880, duration: 0.2, delay: 0.11, gain: 0.018 }
  ],
  equip: [
    { frequency: 130, endFrequency: 180, duration: 0.15, gain: 0.03, type: "triangle" },
    { frequency: 340, endFrequency: 510, duration: 0.22, delay: 0.09, gain: 0.022 }
  ],
  magnetic: [
    { frequency: 80, endFrequency: 145, duration: 0.28, gain: 0.04, type: "sawtooth" },
    { frequency: 260, endFrequency: 390, duration: 0.32, delay: 0.02, gain: 0.018 }
  ],
  magneticRelease: [
    { frequency: 240, endFrequency: 90, duration: 0.22, gain: 0.035, type: "triangle" }
  ],
  objective: [
    { frequency: 440, endFrequency: 560, duration: 0.13, gain: 0.018 },
    { frequency: 660, endFrequency: 790, duration: 0.18, delay: 0.1, gain: 0.02 }
  ],
  factoryRestored: [
    { frequency: 110, endFrequency: 165, duration: 0.65, gain: 0.035, type: "triangle" },
    { frequency: 330, endFrequency: 440, duration: 0.55, delay: 0.12, gain: 0.025 },
    { frequency: 550, endFrequency: 660, duration: 0.7, delay: 0.32, gain: 0.02 }
  ],
  levelComplete: [
    { frequency: 330, endFrequency: 330, duration: 0.28, gain: 0.022 },
    { frequency: 440, endFrequency: 440, duration: 0.34, delay: 0.18, gain: 0.022 },
    { frequency: 660, endFrequency: 660, duration: 0.6, delay: 0.4, gain: 0.025 }
  ],
  metalAmbience: [
    { frequency: 660, endFrequency: 410, duration: 0.44, gain: 0.012, type: "triangle" },
    { frequency: 920, endFrequency: 570, duration: 0.34, delay: 0.04, gain: 0.006 }
  ]
};

const AMBIENCE_PROFILES = {
  FUTURE: {
    windLevel: 0.075,
    windCutoff: 420,
    machineFrequency: 48,
    machineLevel: 0.026,
    electricalFrequency: 63,
    electricalLevel: 0.01
  },
  PAST: {
    windLevel: 0.035,
    windCutoff: 560,
    machineFrequency: 72,
    machineLevel: 0.038,
    electricalFrequency: 94,
    electricalLevel: 0.018
  }
};

const MUSIC_CHORDS = {
  FUTURE: [
    [55, 82.4, 110, 164.8],
    [49, 73.4, 98, 146.8],
    [43.7, 65.4, 87.3, 130.8],
    [49, 73.4, 98, 146.8]
  ],
  PAST: [
    [73.4, 110, 146.8, 220],
    [65.4, 98, 130.8, 196],
    [82.4, 123.5, 164.8, 246.9],
    [73.4, 110, 146.8, 220]
  ]
};

export class AudioManager {
  constructor(elements) {
    this.elements = elements;
    this.context = null;
    this.masterGain = null;
    this.ambienceBus = null;
    this.musicBus = null;
    this.effectsBus = null;
    this.ambienceLayers = {};
    this.musicLayers = {};
    this.musicTimer = 0;
    this.musicChordIndex = 0;
    this.activeSounds = new Set();
    this.muted = false;
    this.volume = Number(elements.volume.value);
    this.timeline = "FUTURE";
    this.stepDistance = 0;
    this.ambientSoundTimer = 0;
    this.motorOscillator = null;
    this.motorGain = null;
    this.motorActive = false;
    this.motorPitch = 58;
    this.motorUpdateTimer = 0;
    this.unlocking = null;
    this.started = false;

    this.handleUserGesture = this.handleUserGesture.bind(this);
    this.handleToggle = this.handleToggle.bind(this);
    this.handleVolumeChange = this.handleVolumeChange.bind(this);

    elements.toggle.addEventListener("click", this.handleToggle);
    elements.volume.addEventListener("input", this.handleVolumeChange);
    this.updateToggle();
  }

  attachToCanvas(canvas) {
    canvas.addEventListener("pointerdown", this.handleUserGesture);
  }

  handleUserGesture() {
    this.started = true;
    this.unlock().catch((error) => {
      console.error("Could not start game audio:", error);
      this.elements.toggle.textContent = "AUDIO ERROR";
    });
  }

  handleToggle() {
    this.muted = !this.muted;
    this.updateToggle();

    if (this.muted) {
      this.updateMasterGain();
    } else if (this.started) {
      this.handleUserGesture();
    }
  }

  handleVolumeChange() {
    this.volume = Number(this.elements.volume.value);
    this.updateMasterGain();
  }

  updateToggle() {
    this.elements.toggle.textContent = this.muted ? "AUDIO OFF" : "AUDIO ON";
    this.elements.toggle.setAttribute("aria-pressed", String(!this.muted));
  }

  async unlock() {
    if (this.unlocking) {
      return this.unlocking;
    }

    this.unlocking = this.initializeAudio();
    try {
      await this.unlocking;
    } finally {
      this.unlocking = null;
    }
  }

  async initializeAudio() {
    if (!this.context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        this.elements.toggle.textContent = "AUDIO N/A";
        this.elements.toggle.disabled = true;
        return;
      }

      this.context = new AudioContextClass();
      this.masterGain = this.context.createGain();
      this.ambienceBus = this.context.createGain();
      this.musicBus = this.context.createGain();
      this.effectsBus = this.context.createGain();
      this.ambienceBus.gain.value = 0.7;
      this.musicBus.gain.value = 0.7;
      this.effectsBus.gain.value = 0.8;
      this.ambienceBus.connect(this.masterGain);
      this.musicBus.connect(this.masterGain);
      this.effectsBus.connect(this.masterGain);
      this.masterGain.connect(this.context.destination);
      this.createAmbience();
      this.createMusic();
      this.createMotorLoop();
    }

    if (this.context.state === "suspended") {
      await this.context.resume();
    }

    this.updateMasterGain();
    this.setTimeline(this.timeline);
    this.scheduleMetallicSound();
  }

  createAmbience() {
    const sampleRate = this.context.sampleRate;
    const noiseBuffer = this.context.createBuffer(1, sampleRate * 2, sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) {
      samples[index] = (Math.random() * 2 - 1) * 0.45;
    }

    for (const [timeline, profile] of Object.entries(AMBIENCE_PROFILES)) {
      const layerGain = this.context.createGain();
      layerGain.gain.value = 0;
      layerGain.connect(this.ambienceBus);

      const wind = this.context.createBufferSource();
      wind.buffer = noiseBuffer;
      wind.loop = true;
      const windFilter = this.context.createBiquadFilter();
      windFilter.type = "lowpass";
      windFilter.frequency.value = profile.windCutoff;
      const windGain = this.context.createGain();
      windGain.gain.value = profile.windLevel;
      wind.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(layerGain);
      wind.start();

      this.addAmbientTone(
        layerGain,
        profile.machineFrequency,
        profile.machineLevel,
        "triangle"
      );
      this.addAmbientTone(
        layerGain,
        profile.electricalFrequency,
        profile.electricalLevel,
        "sine"
      );

      this.ambienceLayers[timeline] = layerGain;
    }
  }

  createMusic() {
    for (const [timeline, chords] of Object.entries(MUSIC_CHORDS)) {
      const layerGain = this.context.createGain();
      layerGain.gain.value = 0;
      layerGain.connect(this.musicBus);

      const voices = [0.035, 0.024, 0.016, 0.01].map((level, index) => {
        const oscillator = this.context.createOscillator();
        const voiceGain = this.context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = chords[0][index];
        voiceGain.gain.value = level;
        oscillator.connect(voiceGain);
        voiceGain.connect(layerGain);
        oscillator.start();
        return oscillator;
      });

      this.musicLayers[timeline] = { gain: layerGain, voices, chords };
    }

    this.musicTimer = window.setInterval(() => {
      if (!this.context || this.context.state !== "running") {
        return;
      }

      this.musicChordIndex = (this.musicChordIndex + 1) % MUSIC_CHORDS.FUTURE.length;
      this.updateMusicChord();
    }, 8200);
  }

  updateMusicChord() {
    const now = this.context.currentTime;
    for (const layer of Object.values(this.musicLayers)) {
      const chord = layer.chords[this.musicChordIndex];
      layer.voices.forEach((voice, index) => {
        voice.frequency.setTargetAtTime(chord[index], now, 2.4);
      });
    }
  }

  addAmbientTone(destination, frequency, volume, waveform) {
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = waveform;
    oscillator.frequency.value = frequency;
    gain.gain.value = volume;
    oscillator.connect(gain);
    gain.connect(destination);
    oscillator.start();
  }

  createMotorLoop() {
    this.motorOscillator = this.context.createOscillator();
    this.motorGain = this.context.createGain();
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 210;
    this.motorOscillator.type = "triangle";
    this.motorOscillator.frequency.value = 58;
    this.motorGain.gain.value = 0;
    this.motorOscillator.connect(filter);
    filter.connect(this.motorGain);
    this.motorGain.connect(this.effectsBus);
    this.motorOscillator.start();
  }

  setTimeline(timeline) {
    this.timeline = timeline === "PAST" ? "PAST" : "FUTURE";
    if (!this.context) {
      return;
    }

    const now = this.context.currentTime;
    for (const [name, layer] of Object.entries(this.ambienceLayers)) {
      layer.gain.cancelScheduledValues(now);
      layer.gain.setValueAtTime(layer.gain.value, now);
      layer.gain.linearRampToValueAtTime(
        name === this.timeline ? 1 : 0,
        now + 1.2
      );
    }

    for (const [name, layer] of Object.entries(this.musicLayers)) {
      const layerGain = layer.gain.gain;
      layerGain.cancelScheduledValues(now);
      layerGain.setValueAtTime(layerGain.value, now);
      layerGain.linearRampToValueAtTime(
        name === this.timeline ? 1 : 0,
        now + 2.4
      );
    }
  }

  updateMasterGain() {
    if (!this.masterGain || !this.context) {
      return;
    }

    const now = this.context.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(
      this.muted ? 0 : this.volume,
      now,
      0.04
    );
  }

  updateMovement(deltaTime, speed, isMoving, isGrounded) {
    if (!this.context || this.context.state !== "running") {
      return;
    }

    const walking = isMoving && isGrounded;
    const now = this.context.currentTime;
    if (walking !== this.motorActive) {
      this.motorGain.gain.cancelScheduledValues(now);
      this.motorGain.gain.setTargetAtTime(walking ? 0.035 : 0.0001, now, 0.12);
      this.motorActive = walking;
    }

    if (walking) {
      this.motorUpdateTimer += deltaTime;
      if (this.motorUpdateTimer >= 0.12) {
        this.motorPitch = 52 + Math.min(speed, 6) * 5;
        this.motorOscillator.frequency.cancelScheduledValues(now);
        this.motorOscillator.frequency.setTargetAtTime(this.motorPitch, now, 0.12);
        this.motorUpdateTimer = 0;
      }
      this.stepDistance += speed * deltaTime;
      if (this.stepDistance >= 1.85) {
        this.stepDistance %= 1.85;
        this.play("footstep");
      }
    } else {
      this.stepDistance = 0;
      this.motorUpdateTimer = 0;
    }
  }

  play(name) {
    if (
      this.muted ||
      !this.context ||
      this.context.state !== "running" ||
      this.activeSounds.has(name)
    ) {
      return;
    }

    const pattern = SOUND_PATTERNS[name];
    if (!pattern) {
      return;
    }

    this.activeSounds.add(name);
    let remainingNotes = pattern.length;
    const releaseSound = () => {
      remainingNotes -= 1;
      if (remainingNotes === 0) {
        this.activeSounds.delete(name);
      }
    };

    for (const note of pattern) {
      const oscillator = this.context.createOscillator();
      const envelope = this.context.createGain();
      const startTime = this.context.currentTime + (note.delay || 0);
      const duration = note.duration;
      oscillator.type = note.type || "sine";
      oscillator.frequency.setValueAtTime(note.frequency, startTime);
      oscillator.frequency.exponentialRampToValueAtTime(
        note.endFrequency,
        startTime + duration
      );
      envelope.gain.setValueAtTime(0.0001, startTime);
      envelope.gain.linearRampToValueAtTime(
        note.gain,
        startTime + Math.min(0.015, duration / 3)
      );
      envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
      oscillator.connect(envelope);
      envelope.connect(this.effectsBus);
      oscillator.onended = () => {
        oscillator.disconnect();
        envelope.disconnect();
        releaseSound();
      };
      oscillator.start(startTime);
      oscillator.stop(startTime + duration + 0.02);
    }
  }

  scheduleMetallicSound() {
    if (this.ambientSoundTimer) {
      window.clearTimeout(this.ambientSoundTimer);
    }

    const delay = 14000 + Math.random() * 18000;
    this.ambientSoundTimer = window.setTimeout(() => {
      this.play("metalAmbience");
      this.scheduleMetallicSound();
    }, delay);
  }
}
