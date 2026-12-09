// Reanimated 4 can't start under Jest (no worklets runtime), and its bundled mock loads native
// pieces too. The shadcn components only use animated wrappers and enter/exit animations, so this
// mock provides exactly that: animated components render as plain ones, animations are no-ops.
jest.mock('react-native-reanimated', () => {
  const RN = require('react-native');
  // FadeIn.duration(200).delay(50).reduceMotion(...) and friends: any chain returns the same no-op.
  const animation = new Proxy(function () {}, { get: () => () => animation, apply: () => animation });
  const Animated = {
    View: RN.View,
    Text: RN.Text,
    ScrollView: RN.ScrollView,
    Image: RN.Image,
    createAnimatedComponent: (C) => C,
  };
  const exports = { __esModule: true, default: Animated, ...Animated, ReduceMotion: { System: 'system', Always: 'always', Never: 'never' } };
  return new Proxy(exports, { get: (target, key) => (key in target ? target[key] : animation) });
});
