// The walkthrough video on the home page and How to play. Once the page has finished loading it
// fetches the cut that fits the screen (upright for phones held upright, wide for everything else)
// and plays it muted, once; it pauses while scrolled out of view. A button turns the sound on.
// Tapping the video pauses it, and tapping again plays it. A paused or finished video stays as it is
// when scrolled back: after the first play it only plays again when someone taps it.
// With "reduce motion" turned on it never starts by itself: it shows play controls instead.
// Inside an auction room the home page is not rendered, so nothing is downloaded there.

const UPRIGHT = '(max-width: 700px) and (orientation: portrait)';

export function attachWalkthrough(figure) {
  const video = figure?.querySelector('video');
  if (!video || figure.dataset.attached) return () => {};
  figure.dataset.attached = '1';
  const upright = !!window.matchMedia?.(UPRIGHT).matches;
  if (upright) {
    figure.classList.add('upright');
    video.poster = video.dataset.posterUpright;
    video.width = 1080;
    video.height = 1350;
  }
  const still = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Until the watcher reports, play only where there is no watcher.
  let visible = !('IntersectionObserver' in window);
  let gone = false;
  let held = false; // paused by the visitor, or played to the end

  const start = () => {
    if (gone || video.getAttribute('src')) return;
    video.preload = still ? 'metadata' : 'auto';
    video.src = upright ? video.dataset.srcUpright : video.dataset.src;
    if (still) showControls();
    else if (visible) play();
  };
  const showControls = () => {
    video.controls = true;
    figure.classList.add('controls');
  };
  // Some browsers refuse to autoplay (data saver, low power): then the visitor presses play.
  // A play cut short by pause() (scrolled away) is not a refusal.
  const play = () =>
    video.play().catch((e) => {
      if (e.name !== 'AbortError') showControls();
    });

  // Tap to pause and play. With the browser's own controls showing, those do the job instead.
  const mark = document.createElement('span');
  mark.className = 'playmark';
  mark.setAttribute('aria-hidden', 'true');
  figure.querySelector('.frame')?.append(mark);
  video.addEventListener('click', () => {
    if (video.controls) return;
    if (!video.getAttribute('src')) start();
    held = !video.paused;
    if (held) video.pause();
    else play();
  });
  video.addEventListener('play', () => figure.classList.remove('held'));
  video.addEventListener('pause', () => figure.classList.toggle('held', held));
  // One play by itself, then it rests on the end card until tapped.
  video.addEventListener('ended', () => {
    held = true;
    figure.classList.add('held');
  });

  const sound = figure.querySelector('button.sound');
  if (sound) {
    sound.hidden = false;
    sound.addEventListener('click', () => {
      video.muted = !video.muted;
      sound.setAttribute('aria-pressed', String(!video.muted));
      sound.querySelector('span').textContent = video.muted ? 'Sound on' : 'Sound off';
      if (!video.getAttribute('src')) start();
      if (!video.muted && video.paused) {
        held = false;
        play();
      }
    });
  }

  let watcher;
  if (!still && 'IntersectionObserver' in window) {
    watcher = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (!video.getAttribute('src')) return;
        if (visible && !held) play();
        else if (!visible) video.pause();
      },
      { threshold: 0.2 },
    );
    watcher.observe(video);
  }

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });

  // Leaving the page (for a room) stops the download as well as the video.
  return () => {
    gone = true;
    window.removeEventListener('load', start);
    watcher?.disconnect();
    video.pause();
    if (video.getAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
  };
}

// Static pages mark their video's figure with data-walkthrough and load this file as a module.
for (const figure of document.querySelectorAll('figure[data-walkthrough]')) attachWalkthrough(figure);
