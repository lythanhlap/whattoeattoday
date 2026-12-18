// Reserve real space for the controls and the tallest scene before sizing the canvas.
export function portraitLayout(height, headerBottom, footerTop, contentHeight) {
  const end = footerTop - 10;
  const top = Math.round(Math.max(headerBottom + 8, Math.min(height * 0.538, end - contentHeight)));
  return {
    top,
    room: Math.max(0, end - top),
    center: (headerBottom + top) / 2,
    diameter: Math.max(0, top - headerBottom - 6),
  };
}

export function searchShift(formTop, contentBottom, viewportTop, viewportHeight) {
  const available = viewportTop + viewportHeight - 12;
  if (contentBottom <= available) return 0;
  return Math.min(0, Math.max(viewportTop + 8 - formTop, available - contentBottom));
}
