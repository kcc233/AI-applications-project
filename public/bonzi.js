'use strict';

(() => {
  const assetRoot = new URL('assets/bonzi/', document.currentScript.src);
  const assistant = document.querySelector('#bonzi-assistant');
  const button = document.querySelector('#bonzi-button');
  const idle = document.querySelector('#bonzi-idle');
  const canvas = document.querySelector('#bonzi-animation');
  const bubble = document.querySelector('#bonzi-help');
  let audioContext;
  let voiceBuffer;
  let voiceSource;
  let voiceRequest = 0;
  const painter = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let assets;
  let generation = 0;
  let animation = 0;

  function loadAnimation() {
    assets ??= (async () => {
      const sheet = new Image();
      sheet.src = new URL('animation.png', assetRoot).href;
      const [manifest] = await Promise.all([
        fetch(new URL('animation.json', assetRoot)).then(response => {
          if (!response.ok) throw new Error('Animation metadata unavailable');
          return response.json();
        }),
        sheet.decode(),
      ]);
      if (!Array.isArray(manifest.durations) || !manifest.durations.length || manifest.durations.some(duration => !(duration > 0))) throw new Error('Invalid animation timing');
      return { sheet, ...manifest };
    })().catch(error => { assets = undefined; throw error; });
    return assets;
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
    if (voiceSource) {
      voiceSource.stop();
      voiceSource.disconnect();
      voiceSource = undefined;
    }
  }
  async function playVoice() {
    stopVoice();
    const current = voiceRequest;
    try {
      const buffer = await prepareVoice();
      if (current !== voiceRequest || bubble.hidden) return;
      if (audioContext.state !== 'running') throw new Error('Audio needs another click');
      voiceSource = audioContext.createBufferSource();
      voiceSource.buffer = buffer;
      voiceSource.connect(audioContext.destination);
      voiceSource.start();
    } catch (error) {
      console.warn('BonziBuddy voice could not play', error);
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
  }
  function finishAnimation() {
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

  button.addEventListener('click', async () => {
    if (button.disabled) return;
    hideMessage();
    const current = ++generation;
    showMessage();
    if (motion.matches) return;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    try {
      const { sheet, width, height, columns, durations } = await loadAnimation();
      if (current !== generation) return;
      canvas.width = width;
      canvas.height = height;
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
        const elapsed = now - start;
        if (elapsed >= total) { animation = 0; finishAnimation(); return; }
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
  for (const event of ['pointerenter', 'focus']) button.addEventListener(event, () => { loadAnimation().catch(() => {}); });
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
