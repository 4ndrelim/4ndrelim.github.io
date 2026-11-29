import React, { useEffect, useRef } from 'react';

// A thin clay line across the top of the screen that fills up as you read a post.
// `targetRef` points at the post's text.
const ProgressLine = ({ targetRef }) => {
  const lineRef = useRef(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const target = targetRef.current;
      const line = lineRef.current;
      if (!target || !line) return;
      const { top, height } = target.getBoundingClientRect();
      // 0 when the first line of the post reaches the middle of the screen, 1 when the last does
      const progress = (window.innerHeight / 2 - top) / Math.max(1, height);
      line.style.transform = `scaleX(${Math.min(1, Math.max(0, progress))})`;
    };
    const onChange = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onChange, { passive: true });
    window.addEventListener('resize', onChange);
    return () => {
      window.removeEventListener('scroll', onChange);
      window.removeEventListener('resize', onChange);
      cancelAnimationFrame(frame);
    };
  }, [targetRef]);

  return (
    <div
      ref={lineRef}
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left scale-x-0 bg-accent"
    />
  );
};

export default ProgressLine;
