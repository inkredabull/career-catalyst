// jsdom doesn't perform real layout, so getBoundingClientRect() always
// returns zeros by default — which would make every element look
// "invisible" to isVisible(). Stub a sane non-zero default so visibility
// checks reflect presence-in-the-DOM for these tests; individual tests can
// still override it per-element to simulate a genuinely hidden element.
// Guarded: this setup file runs for every test file, including ones
// explicitly opted into the plain Node environment (e.g.
// bundle-freshness.test.ts), where `Element` doesn't exist.
if (typeof Element !== 'undefined') {
  Element.prototype.getBoundingClientRect = function () {
    return {
      width: 100,
      height: 20,
      top: 0,
      left: 0,
      right: 100,
      bottom: 20,
      x: 0,
      y: 0,
      toJSON() {
        return this;
      },
    } as DOMRect;
  };
}
