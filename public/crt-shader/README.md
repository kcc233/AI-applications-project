# Portfolio CRT integration

`crt-dom.js`, `crt-dom.css` and `crt-input.js` adapt the supplied Serenity `CRTShader.js` to the
existing live HTML interface. The original shader, WebGL demo and tweak panel
are preserved. The demo expects a canvas texture and cannot sample a DOM page;
loading it directly would also require its demo canvas, GIF and external panel.

The preset in `crt-dom.js` follows the supplied example with brightness and glow
softened for readability: scanline intensity 0.23, count 500, adaptive 0.75;
brightness 1.25, contrast 1.05, saturation 1.10;
bloom 0.35, threshold 0.50, RGB shift 1.00; vignette 0, curvature 0.225,
flicker 0.016. Vector scanlines follow the curved screen and use the shader's
adaptive-lighting equation. Flicker follows its 110-radian frequency and is
disabled when reduced motion is requested.

SVG uses the shader's full radial displacement equation at curvature 0.225.
There is no pixel cap on curvature: straight lines in the desktop, applications,
taskbar and games bend with the screen. The black aperture and its thin glass
rim are derived from the inverse of that same equation, rather than CSS corner
radii. Modal filters use viewport-relative origins to continue the same curve.

`crt-input.js` maps screen positions back to the live DOM's source coordinates
for hit testing, clicks, pointer capture, dragging, canvas movement and same-origin
iframes. Native trusted events/default behavior are retained when the hit target
already matches; displaced targets receive forwarded events. Keyboard activation
and the unfiltered CRT control bypass mapping. Mapping is disabled with CRT off.

SVG approximates the shader's bloom and RGB sampling.
Brightness uses perceptual gamma and bloom uses screen blending to retain
white text and pale XP panels instead of clipping them to white.
RGB ghost offsets are limited to 4 pixels to keep small website text legible.
Vignette is disabled to match the example; the thin glass rim remains dark.
These are compatible visual approximations, rather than a pixel-identical GLSL
render of the HTML interface.

The CRT button defaults to on, uses `aria-pressed`, and saves the preference in
local storage when available. Turning it off removes both the SVG filter and
glass overlay. Its position clears application close buttons and the taskbar.
The non-blocking overlay follows modal dialogs and fullscreen content so the
button remains accessible. Existing DOM nodes and event handlers are retained.

Tune the preset in `crt-dom.js` and reflections in `crt-dom.css`. No libraries
or network requests are required for the effect.
