(() => {
  let context = null;
  let output = null;
  let enabled = true;
  let lastVoiceAt = 0;

  const ELEMENT_SOUND = {
    "金": { start: 660, end: 180, wave: "triangle", filter: 3200, noise: 0.024, ring: 1.72, pitch: 1.45, rate: 1.10 },
    "木": { start: 390, end: 130, wave: "sine", filter: 1900, noise: 0.022, ring: 2.04, pitch: 1.60, rate: 1.12 },
    "水": { start: 470, end: 155, wave: "sine", filter: 1400, noise: 0.015, ring: 1.5, pitch: 1.55, rate: 1.05 },
    "火": { start: 720, end: 86, wave: "sawtooth", filter: 3600, noise: 0.038, ring: 2.48, pitch: 1.70, rate: 1.16 },
    "土": { start: 250, end: 52, wave: "square", filter: 1000, noise: 0.03, ring: 1.25, pitch: 1.35, rate: 1.06 },
  };
  const IMPACT = {
    attack: { time: 0.13, gain: 0.056, sweep: 1.0 },
    skill: { time: 0.20, gain: 0.067, sweep: 1.18 },
    combo: { time: 0.23, gain: 0.069, sweep: 1.30 },
    burst: { time: 0.28, gain: 0.074, sweep: 1.43 },
    ultimate: { time: 0.35, gain: 0.082, sweep: 1.58 },
    enemy: { time: 0.18, gain: 0.060, sweep: 1.12 },
    dodge: { time: 0.14, gain: 0.045, sweep: 1.35 },
  };

  function attach(audioContext, outputNode) { context = audioContext || null; output = outputNode || context?.destination || null; }
  function setEnabled(value) {
    enabled = Boolean(value);
    if (!enabled) stopVoice();
  }

  function playPulse(kind = "hat", volume = 0.018) {
    if (!enabled || !context || context.state !== "running") return;
    const now = context.currentTime;
    if (kind === "kick") {
      const osc = context.createOscillator(), amp = context.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.12);
      amp.gain.setValueAtTime(Math.max(0.0001, volume), now);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(amp); amp.connect((output || context.destination)); osc.start(now); osc.stop(now + 0.15);
      return;
    }
    const length = Math.max(1, Math.floor(context.sampleRate * 0.035));
    const buffer = context.createBuffer(1, length, context.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), amp = context.createGain();
    source.buffer = buffer;
    filter.type = "highpass"; filter.frequency.value = kind === "shaker" ? 3200 : 6200;
    amp.gain.setValueAtTime(Math.max(0.0001, volume), now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    source.connect(filter); filter.connect(amp); amp.connect((output || context.destination)); source.start(now); source.stop(now + 0.04);
  }

  function playImpact(kind, element) {
    if (!enabled || !context || context.state !== "running") return;
    const profile = ELEMENT_SOUND[element] || ELEMENT_SOUND["金"];
    const shape = IMPACT[kind] || IMPACT.attack;
    const now = context.currentTime;
    const oscillator = context.createOscillator(), filter = context.createBiquadFilter(), envelope = context.createGain();
    oscillator.type = profile.wave;
    oscillator.frequency.setValueAtTime(profile.start * shape.sweep, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(36, profile.end * shape.sweep), now + shape.time);
    filter.type = "lowpass"; filter.frequency.setValueAtTime(profile.filter, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, profile.filter * 0.40), now + shape.time);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(shape.gain, now + 0.009);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + shape.time);
    oscillator.connect(filter); filter.connect(envelope); envelope.connect((output || context.destination));
    oscillator.start(now); oscillator.stop(now + shape.time + 0.02);

    const ring = context.createOscillator(), ringGain = context.createGain();
    ring.type = element === "水" || element === "木" ? "sine" : "triangle";
    ring.frequency.setValueAtTime(profile.start * profile.ring * shape.sweep, now);
    ring.frequency.exponentialRampToValueAtTime(Math.max(120, profile.start * profile.ring * 0.72), now + shape.time * 0.58);
    ringGain.gain.setValueAtTime(0.0001, now);
    ringGain.gain.exponentialRampToValueAtTime(shape.gain * 0.25, now + 0.008);
    ringGain.gain.exponentialRampToValueAtTime(0.0001, now + shape.time * 0.62);
    ring.connect(ringGain); ringGain.connect((output || context.destination)); ring.start(now); ring.stop(now + shape.time * 0.68);

    const length = Math.max(1, Math.floor(context.sampleRate * Math.min(0.075, shape.time * 0.38)));
    const buffer = context.createBuffer(1, length, context.sampleRate), samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const noise = context.createBufferSource(), noiseFilter = context.createBiquadFilter(), noiseGain = context.createGain();
    noise.buffer = buffer; noiseFilter.type = element === "水" ? "lowpass" : "bandpass"; noiseFilter.frequency.value = profile.filter;
    noiseGain.gain.setValueAtTime(profile.noise * (shape.gain / 0.06), now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.07, shape.time * 0.38));
    noise.connect(noiseFilter); noiseFilter.connect(noiseGain); noiseGain.connect((output || context.destination));
    noise.start(now); noise.stop(now + Math.min(0.08, shape.time * 0.4));
  }

  // 选声：优先年轻女声/增强版，避开低沉男声；getVoices 首次可能为空，监听 voiceschanged 缓存
  const PREFERRED_VOICES = {
    zh: ["tingting", "婷婷", "mei-jia", "meijia", "美佳", "xiaoxiao", "晓晓", "yaoyao", "瑶瑶", "sin-ji", "sinji", "善怡", "xiaoyi", "晓伊", "xiaohan", "晓涵"],
    en: ["samantha", "karen", "moira", "tessa", "zira", "aria", "jenny", "allison", "ava", "susan", "catherine", "fiona", "veena"],
  };
  const AVOID_VOICES = ["daniel", "alex", "fred", "kangkang", "康康", "yunyang", "云扬", "yunxi", "云希", "yunjian", "云健", "li-mu", "limu", "李牧", "aaron", "arthur", "george", "thomas", "rishi"];
  const QUALITY_VOICE_WORDS = ["premium", "enhanced", "neural", "natural"];
  let cachedVoices = [];
  function refreshVoices() {
    try { cachedVoices = window.speechSynthesis?.getVoices() || []; } catch (_) { cachedVoices = []; }
    return cachedVoices;
  }
  if (typeof window !== "undefined" && window.speechSynthesis) {
    refreshVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
  }
  function scoreVoice(voice, language) {
    const name = String(voice?.name || "").toLowerCase();
    const lang = String(voice?.lang || "").toLowerCase().replace("_", "-");
    if (!lang.startsWith(language)) return -Infinity;
    let score = 100;
    if (lang === (language === "en" ? "en-us" : "zh-cn")) score += 10;
    const preferred = PREFERRED_VOICES[language] || [];
    const index = preferred.findIndex((item) => name.includes(item));
    if (index >= 0) score += 60 - index * 2;
    if (QUALITY_VOICE_WORDS.some((word) => name.includes(word))) score += 40;
    if (AVOID_VOICES.some((item) => name.includes(item))) score -= 80;
    if (voice.default) score += 5;
    if (voice.localService) score += 5;
    return score;
  }
  function pickPartnerVoice(language, voices) {
    const list = Array.isArray(voices) && voices.length ? voices : (cachedVoices.length ? cachedVoices : refreshVoices());
    let best = null, bestScore = -Infinity;
    for (const voice of list) {
      const score = scoreVoice(voice, language);
      if (score > bestScore) { bestScore = score; best = voice; }
    }
    return bestScore === -Infinity ? null : best;
  }
  // 儿童化发声参数：五行基础音调已上抬，胜利更雀跃，每次轻微随机浮动避免机械感
  function partnerVoiceParams(element, cue, random = Math.random) {
    const profile = ELEMENT_SOUND[element] || ELEMENT_SOUND["金"];
    const cuePitch = cue === "victory" ? 0.12 : cue === "skill" ? 0.05 : 0;
    const cueRate = cue === "victory" ? 0.04 : cue === "skill" ? 0.02 : 0;
    const pitch = Math.min(1.9, Math.max(1.25, profile.pitch + cuePitch + (random() * 0.1 - 0.05)));
    const rate = Math.min(1.22, Math.max(1.0, profile.rate + cueRate));
    return { pitch, rate };
  }

  function speakPartner(partnerId, cue, element) {
    if (!enabled || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    const now = Date.now();
    if (cue !== "victory" && now - lastVoiceAt < 1900) return;
    const line = window.PARTNER_VOICE_LINES?.[partnerId]?.[cue];
    if (!line) return;
    const language = document.documentElement.lang === "en" ? "en" : "zh";
    const text = typeof line === "string" ? line : line[language];
    if (typeof text !== "string" || !text.trim()) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language === "en" ? "en-US" : "zh-CN";
      utterance.volume = 0.92;
      const params = partnerVoiceParams(element, cue);
      utterance.pitch = params.pitch; utterance.rate = params.rate;
      const voice = pickPartnerVoice(language);
      if (voice) utterance.voice = voice;
      window.speechSynthesis.speak(utterance);
      lastVoiceAt = now;
    } catch (_) {
      // Device voice engines vary; combat and music continue if one is unavailable.
    }
  }

  function stopVoice() { if (window.speechSynthesis) window.speechSynthesis.cancel(); }
  window.GameAudio = { attach, setEnabled, playPulse, playImpact, speakPartner, stopVoice, pickPartnerVoice, partnerVoiceParams };
})();
