// The walkthrough video: downloads only when it scrolls into view, plays muted on a loop while
// visible, and pauses when it leaves. With "reduce motion" turned on it never starts by itself;
// it shows play controls instead. Used by the home page and by the static How to play page.

export function lazyLoop(video) {
  if (!video || video.dataset.attached) return () => {};
  video.dataset.attached = '1';
  const load = () => {
    if (!video.getAttribute('src')) video.src = video.dataset.src;
  };
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    video.controls = true;
    load();
    return () => {};
  }
  const watcher = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        load();
        // Some browsers refuse to autoplay (data saver, low power): let the visitor press play.
        video.play().catch(() => (video.controls = true));
      } else {
        video.pause();
      }
    },
    { threshold: 0.35 },
  );
  watcher.observe(video);
  return () => watcher.disconnect();
}

// Static pages mark their video with data-walkthrough and load this file as a module.
for (const video of document.querySelectorAll('video[data-walkthrough]')) lazyLoop(video);
