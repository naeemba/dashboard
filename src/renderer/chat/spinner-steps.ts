const STEPS = 16;

// Any frame the window draws, such as one for a mouse move, works out the style of every running animation
// whose progress has changed. So the spinners turn in steps, all at the same moment, and most frames find
// nothing changed. Set here because CSS can only ease between keyframes, which leaves the progress itself
// changing every frame.
export function stepSpinner({ animationName, target }: AnimationEvent): void {
  if (animationName !== 'chat-spin') return;
  for (const animation of (target as Element).getAnimations()) {
    animation.effect?.updateTiming({ easing: `steps(${STEPS})` });
    animation.startTime = 0;
  }
}
