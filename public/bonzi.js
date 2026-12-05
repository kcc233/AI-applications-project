'use strict';

(() => {
  const assetRoot = new URL('assets/bonzi/', document.currentScript.src);
  const assistant = document.querySelector('#bonzi-assistant');
  const button = document.querySelector('#bonzi-button');
  const idle = document.querySelector('#bonzi-idle');
  const canvas = document.querySelector('#bonzi-animation');
  const bubble = document.querySelector('#bonzi-help');
  const message = bubble.querySelector('p');
  const greeting = message.textContent;
  let audioContext;
  let voiceBuffer;
  let voiceSource;
  let voiceRequest = 0;
  let greetingGeneration;
  const painter = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const assets = new Map();
  let generation = 0;
  let animation = 0;

  function loadAnimation(name = 'animation') {
    if (assets.has(name)) return assets.get(name);
    const request = (async () => {
      const sheet = new Image();
      sheet.src = new URL(`${name}.png`, assetRoot).href;
      const [manifest] = await Promise.all([
        fetch(new URL(`${name}.json`, assetRoot)).then(response => {
          if (!response.ok) throw new Error('Animation metadata unavailable');
          return response.json();
        }),
        sheet.decode(),
      ]);
      if (!Array.isArray(manifest.durations) || !manifest.durations.length || manifest.durations.some(duration => !(duration > 0))) throw new Error('Invalid animation timing');
      return { sheet, ...manifest };
    })().catch(error => { assets.delete(name); throw error; });
    assets.set(name, request);
    return request;
  }

  function hideMessage() {
    stopVoice();
    bubble.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  }
  function prepareVoice() {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    // Resume during the click, before waiting for the animation or download.
    const resumed = audioContext.resume();
    voiceBuffer ??= fetch(new URL('greeting.mp3', assetRoot))
      .then(response => {
        if (!response.ok) throw new Error('Bonzi voice file unavailable');
        return response.arrayBuffer();
      })
      .then(data => audioContext.decodeAudioData(data))
      .catch(error => { voiceBuffer = undefined; throw error; });
    return Promise.all([resumed, voiceBuffer]).then(([, buffer]) => buffer);
  }
  function stopVoice() {
    voiceRequest += 1;
    if (greetingGeneration === generation) {
      generation += 1;
      finishAnimation();
    }
    greetingGeneration = undefined;
    if (voiceSource) {
      voiceSource.onended = null;
      voiceSource.stop();
      voiceSource.disconnect();
      voiceSource = undefined;
    }
  }
  async function playVoice() {
    stopVoice();
    const current = voiceRequest;
    greetingGeneration = generation;
    try {
      const buffer = await prepareVoice();
      if (current !== voiceRequest || bubble.hidden) return;
      if (audioContext.state !== 'running') throw new Error('Audio needs another click');
      voiceSource = audioContext.createBufferSource();
      voiceSource.buffer = buffer;
      voiceSource.connect(audioContext.destination);
      const source = voiceSource;
      source.onended = () => {
        if (current !== voiceRequest || source !== voiceSource) return;
        stopVoice();
      };
      source.start();
    } catch (error) {
      console.warn('BonziBuddy voice could not play', error);
      if (current === voiceRequest) stopVoice();
    }
  }
  function reset() {
    generation += 1;
    cancelAnimationFrame(animation);
    animation = 0;
    idle.hidden = false;
    canvas.hidden = true;
    button.disabled = false;
    button.setAttribute('aria-busy', 'false');
    hideMessage();
    message.textContent = greeting;
  }
  function finishAnimation() {
    cancelAnimationFrame(animation);
    animation = 0;
    idle.hidden = false;
    canvas.hidden = true;
    button.disabled = false;
    button.setAttribute('aria-busy', 'false');
  }
  function showMessage() {
    bubble.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    playVoice();
  }

  button.addEventListener('click', async event => {
    const swing = event.detail === 3;
    // Keep the button interactive so a triple-click can interrupt the greeting.
    if (event.detail > 1 && !swing) return;
    cancelAnimationFrame(animation);
    animation = 0;
    hideMessage();
    const current = ++generation;
    if (!swing) showMessage();
    if (motion.matches) { finishAnimation(); return; }
    button.setAttribute('aria-busy', 'true');
    try {
      const { sheet, width, height, columns, durations, referenceHeight = height, bottomPadding = 0 } = await loadAnimation(swing ? 'vine-swing' : 'animation');
      if (current !== generation) return;
      canvas.width = width;
      canvas.height = height;
      // Scale from the character’s standing height, excluding transparent padding.
      canvas.style.width = `${width / referenceHeight * 100}%`;
      canvas.style.bottom = `${-bottomPadding / referenceHeight * 100}%`;
      painter.imageSmoothingEnabled = false;
      idle.hidden = true;
      canvas.hidden = false;
      const ends = [];
      let total = 0;
      for (const duration of durations) ends.push(total += duration);
      let start;
      function draw(now) {
        if (current !== generation) return;
        start ??= now;
        const elapsed = swing ? now - start : (now - start) % total;
        if (swing && elapsed >= total) { animation = 0; finishAnimation(); return; }
        const frame = ends.findIndex(end => elapsed < end);
        painter.clearRect(0, 0, width, height);
        painter.drawImage(sheet, frame % columns * width, Math.floor(frame / columns) * height, width, height, 0, 0, width, height);
        animation = requestAnimationFrame(draw);
      }
      animation = requestAnimationFrame(draw);
    } catch (error) {
      console.warn('BonziBuddy animation could not load', error);
      if (current === generation) finishAnimation();
    }
  });
  for (const event of ['pointerenter', 'focus']) button.addEventListener(event, () => {
    loadAnimation().catch(() => {});
    loadAnimation('vine-swing').catch(() => {});
  });
  document.querySelector('#bonzi-help-close').addEventListener('click', hideMessage);
  assistant.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !bubble.hidden) {
      event.preventDefault();
      hideMessage();
      button.focus();
    }
  });
  document.addEventListener('desktoplogin', reset);
  document.addEventListener('desktoplogout', reset);
})();
