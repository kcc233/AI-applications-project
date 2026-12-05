'use strict';

(() => {
  // Reference preset with brightness and glow softened for text readability.
  const preset = Object.freeze({
    scanlineIntensity: 0.23, scanlineCount: 500, adaptiveIntensity: 0.75,
    brightness: 1.25, contrast: 1.05, saturation: 1.10,
    bloomIntensity: 0.35, bloomThreshold: 0.50, rgbShift: 1.00,
    vignetteStrength: 0.00, curvature: 0.225, flickerStrength: 0.016,
  });
  const storageKey = 'serenity-crt-enabled';
  const svgNS = 'http://www.w3.org/2000/svg';
  const definitions = document.createElementNS(svgNS, 'svg');
  definitions.classList.add('crt-filter-definitions');
  definitions.setAttribute('aria-hidden', 'true');
  definitions.innerHTML = `
    <filter id="serenity-crt-filter" x="-2%" y="-2%" width="104%" height="104%" color-interpolation-filters="sRGB">
      <feImage result="curve-map" preserveAspectRatio="none" x="0" y="0" width="100%" height="100%"/>
      <feDisplacementMap in="SourceGraphic" in2="curve-map" scale="0" xChannelSelector="R" yChannelSelector="G" result="curved"/>
      <feComponentTransfer in="curved" result="highlights">
        <feFuncR type="linear" slope="2" intercept="-${preset.bloomThreshold * 2}"/>
        <feFuncG type="linear" slope="2" intercept="-${preset.bloomThreshold * 2}"/>
        <feFuncB type="linear" slope="2" intercept="-${preset.bloomThreshold * 2}"/>
      </feComponentTransfer>
      <feGaussianBlur in="highlights" stdDeviation="1.2" result="glow"/>
      <feComponentTransfer in="glow" result="soft-glow">
        <feFuncR type="linear" slope="${preset.bloomIntensity}"/>
        <feFuncG type="linear" slope="${preset.bloomIntensity}"/>
        <feFuncB type="linear" slope="${preset.bloomIntensity}"/>
      </feComponentTransfer>
      <feBlend in="curved" in2="soft-glow" mode="screen" result="bloom"/>
      <feColorMatrix in="curved" type="matrix" values="0.08 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red"/>
      <feOffset in="red" dx="-3" result="red-shift"/>
      <feColorMatrix in="curved" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0.08 0 0  0 0 0 1 0" result="blue"/>
      <feOffset in="blue" dx="3" result="blue-shift"/>
      <feComposite in="bloom" in2="red-shift" operator="arithmetic" k2="1" k3="1" result="rg"/>
      <feComposite in="rg" in2="blue-shift" operator="arithmetic" k2="1" k3="1" result="rgb"/>
      <!-- Perceptual brightness preserves pale XP panels and white text. -->
      <feComponentTransfer in="rgb" result="bright">
        <feFuncR type="gamma" amplitude="1" exponent="${1 / preset.brightness}" offset="0"/>
        <feFuncG type="gamma" amplitude="1" exponent="${1 / preset.brightness}" offset="0"/>
        <feFuncB type="gamma" amplitude="1" exponent="${1 / preset.brightness}" offset="0"/>
      </feComponentTransfer>
      <feComponentTransfer in="bright" result="lit">
        <feFuncR type="linear" slope="${preset.contrast}" intercept="${0.5 * (1 - preset.contrast)}"/>
        <feFuncG type="linear" slope="${preset.contrast}" intercept="${0.5 * (1 - preset.contrast)}"/>
        <feFuncB type="linear" slope="${preset.contrast}" intercept="${0.5 * (1 - preset.contrast)}"/>
      </feComponentTransfer>
      <feColorMatrix in="lit" type="saturate" values="${preset.saturation}" result="colour"/>
      <feComposite in="colour" in2="curved" operator="in"/>
    </filter>`;
  document.body.append(definitions);

  // Serenity's curveRemapUV: coords *= 1 + dot(coords, coords) * curvature * .25.
  // Use the full reference curvature across the entire viewport. Pointer events
  // are mapped through this same equation by crt-input.js.
  const map = document.createElement('canvas');
  map.width = map.height = 512;
  const context = map.getContext('2d');
  const image = context.createImageData(map.width, map.height);
  const curveImage = definitions.querySelector('feImage');
  const displacement = definitions.querySelector('feDisplacementMap');
  function resizeCurve() {
    const width = innerWidth;
    const height = innerHeight;
    const curvature = preset.curvature;
    const scale = Math.max(width, height) * curvature / 2;
    const rgbOffset = Math.min(width * preset.rgbShift * 0.005, 4);
    definitions.querySelector('[result="red-shift"]').setAttribute('dx', String(-rgbOffset));
    definitions.querySelector('[result="blue-shift"]').setAttribute('dx', String(rgbOffset));
    for (let y = 0; y < map.height; y += 1) {
      for (let x = 0; x < map.width; x += 1) {
        const nx = (x + 0.5) / map.width * 2 - 1;
        const ny = (y + 0.5) / map.height * 2 - 1;
        const radius = nx * nx + ny * ny;
        const offset = (y * map.width + x) * 4;
        image.data[offset] = Math.round(255 * (0.5 + nx * radius * curvature * width / (8 * scale)));
        image.data[offset + 1] = Math.round(255 * (0.5 + ny * radius * curvature * height / (8 * scale)));
        image.data[offset + 2] = 128;
        image.data[offset + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    curveImage.setAttribute('href', map.toDataURL());
    displacement.setAttribute('scale', String(scale));
    updateFilterBounds(definitions.querySelector('#serenity-crt-filter'), { left: 0, top: 0 });
    geometryFilter.querySelector('feImage').setAttribute('href', map.toDataURL());
    geometryFilter.querySelector('feDisplacementMap').setAttribute('scale', String(scale));
    updateFilterBounds(geometryFilter, { left: 0, top: 0 });
    updateBezel();
    updateTopLayerFilters();
  }

  // Keep every surface, including modal dialogs, in the same viewport geometry.
  // Per-dialog filter origins prevent a second independent bend around each app.
  function updateFilterBounds(filter, bounds) {
    filter.setAttribute('filterUnits', 'userSpaceOnUse');
    for (const node of [filter, filter.querySelector('feImage')]) {
      node.setAttribute('x', String(-bounds.left));
      node.setAttribute('y', String(-bounds.top));
      node.setAttribute('width', String(innerWidth));
      node.setAttribute('height', String(innerHeight));
    }
  }
  const geometryFilter = document.createElementNS(svgNS, 'filter');
  geometryFilter.id = 'serenity-crt-geometry';
  geometryFilter.setAttribute('color-interpolation-filters', 'sRGB');
  geometryFilter.innerHTML = '<feImage result="curve-map" preserveAspectRatio="none"/><feDisplacementMap in="SourceGraphic" in2="curve-map" xChannelSelector="R" yChannelSelector="G"/>';
  definitions.append(geometryFilter);
  const topLayerFilters = new Map();
  function updateTopLayerFilters() {
    const hosts = document.querySelectorAll('dialog:modal, :fullscreen');
    for (const [host, filter] of topLayerFilters) {
      if (!host.matches(':modal, :fullscreen')) {
        host.style.removeProperty('--crt-content-filter');
        filter.remove();
        topLayerFilters.delete(host);
      }
    }
    for (const host of hosts) {
      let filter = topLayerFilters.get(host);
      if (!filter) {
        filter = definitions.querySelector('#serenity-crt-filter').cloneNode(true);
        filter.id = `serenity-crt-layer-${++layerId}`;
        definitions.append(filter);
        topLayerFilters.set(host, filter);
        host.style.setProperty('--crt-content-filter', `url("#${filter.id}")`);
      }
      filter.querySelector('feImage').setAttribute('href', map.toDataURL());
      filter.querySelector('feDisplacementMap').setAttribute('scale', displacement.getAttribute('scale'));
      updateFilterBounds(filter, host.getBoundingClientRect());
    }
  }
  let layerId = 0;

  function toSource(x, y) {
    const nx = x / innerWidth * 2 - 1;
    const ny = y / innerHeight * 2 - 1;
    const factor = 1 + (nx * nx + ny * ny) * preset.curvature * 0.25;
    return { x: (nx * factor + 1) * innerWidth / 2, y: (ny * factor + 1) * innerHeight / 2 };
  }
  function toScreen(x, y) {
    const nx = x / innerWidth * 2 - 1;
    const ny = y / innerHeight * 2 - 1;
    const radius = Math.hypot(nx, ny);
    let warped = radius;
    const k = preset.curvature * 0.25;
    for (let i = 0; i < 6; i += 1) {
      warped -= (warped + k * warped ** 3 - radius) / (1 + 3 * k * warped ** 2);
    }
    const factor = radius ? warped / radius : 1;
    return { x: (nx * factor + 1) * innerWidth / 2, y: (ny * factor + 1) * innerHeight / 2 };
  }
  // Draw the actual barrel-shaped aperture, rather than a rounded rectangle.
  const bezel = document.createElementNS(svgNS, 'svg');
  bezel.classList.add('crt-bezel');
  bezel.setAttribute('aria-hidden', 'true');
  function updateBezel() {
    bezel.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
    const points = [];
    const steps = 64;
    for (let side = 0; side < 4; side += 1) {
      for (let i = 0; i < steps; i += 1) {
        const t = i / steps;
        const x = [t, 1, 1 - t, 0][side] * innerWidth;
        const y = [0, t, 1, 1 - t][side] * innerHeight;
        const point = toScreen(x, y);
        points.push(`${point.x.toFixed(2)},${point.y.toFixed(2)}`);
      }
    }
    const aperture = `M${points.join('L')}Z`;
    // Vector scanlines follow the same radial curve without magnifying the
    // displacement texture's 8-bit quantization into stair-stepped stripes.
    const scanlines = [];
    for (let line = 0; line < preset.scanlineCount; line += 1) {
      const uv = (line + 0.5) / preset.scanlineCount;
      const adaptive = 1 - (Math.sin(uv * 30) * 0.5 + 0.5) * preset.adaptiveIntensity * 0.2;
      const points = [];
      for (let i = 0; i <= 32; i += 1) {
        const point = toScreen(innerWidth * i / 32, innerHeight * uv);
        points.push(`${point.x.toFixed(2)},${point.y.toFixed(2)}`);
      }
      scanlines.push(`<path d="M${points.join('L')}" opacity="${preset.scanlineIntensity * adaptive}"/>`);
    }
    const lineWidth = innerHeight / preset.scanlineCount * 2 / Math.PI;
    bezel.innerHTML = `<g fill="none" stroke="#000" stroke-width="${lineWidth}">${scanlines.join('')}</g>
      <path fill="#050608" fill-rule="evenodd" d="M0,0H${innerWidth}V${innerHeight}H0Z ${aperture}"/>
      <path d="${aperture}" fill="none" stroke="#020307" stroke-opacity=".4" stroke-width="8"/>
      <path d="${aperture}" fill="none" stroke="#b8d5e4" stroke-opacity=".22" stroke-width="1.5"/>`;
  }
  document.body.style.setProperty('--crt-flicker', String(preset.flickerStrength * 2));
  resizeCurve();
  window.addEventListener('resize', resizeCurve, { passive: true });

  const surface = document.createElement('div');
  surface.id = 'crt-surface';
  surface.setAttribute('popover', 'manual');
  const glass = document.createElement('div');
  glass.className = 'crt-glass';
  glass.setAttribute('aria-hidden', 'true');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'crt-toggle';
  toggle.setAttribute('aria-label', 'CRT effect');
  toggle.title = 'Toggle CRT screen effects';
  surface.append(glass, bezel, toggle);

  function setEnabled(enabled) {
    document.body.classList.toggle('crt-enabled', enabled);
    document.documentElement.classList.toggle('crt-enabled', enabled);
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.textContent = `CRT: ${enabled ? 'ON' : 'OFF'}`;
  }
  let enabled = true;
  try { enabled = localStorage.getItem(storageKey) !== 'false'; } catch { /* Storage is optional. */ }
  setEnabled(enabled);
  toggle.addEventListener('click', () => {
    const next = toggle.getAttribute('aria-pressed') !== 'true';
    setEnabled(next);
    try { localStorage.setItem(storageKey, String(next)); } catch { /* Keep working in private sessions. */ }
  });

  // Keep the control usable inside modal dialogs (outside nodes become inert),
  // and put the glass above dialogs/fullscreen without blocking any clicks.
  const modalOrder = [];
  function syncSurface() {
    for (let i = modalOrder.length - 1; i >= 0; i -= 1) {
      if (!modalOrder[i].matches(':modal')) modalOrder.splice(i, 1);
    }
    for (const dialog of document.querySelectorAll('dialog:modal')) {
      if (!modalOrder.includes(dialog)) modalOrder.push(dialog);
    }
    updateTopLayerFilters();
    const host = modalOrder.at(-1) || document.fullscreenElement || document.body;
    if (surface.parentElement !== host) {
      surface.hidePopover?.();
      host.append(surface);
    }
    if (surface.showPopover && !surface.matches(':popover-open')) surface.showPopover();
  }
  new MutationObserver(syncSurface).observe(document.body, {
    subtree: true, attributes: true, attributeFilter: ['open'],
  });
  document.addEventListener('fullscreenchange', syncSurface);
  syncSurface();
  window.SerenityCRT = Object.freeze({ toSource, toScreen, preset });
  window.installCRTInput({
    enabled: () => document.body.classList.contains('crt-enabled'),
    toSource, surface,
  });
})();
