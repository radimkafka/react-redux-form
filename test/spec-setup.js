import { JSDOM } from 'jsdom';
import chai from 'chai';
import chaiSubset from 'chai-subset';

chai.use(chaiSubset);

const { window } = new JSDOM('<!doctype html><html><body></body></html>');

// jsdom 25 implements HTML5 constraint validation (willValidate/validity),
// which jsdom 9 (the version this suite was written against) did not. The
// library merges native validity into field errors when node.willValidate is
// true, so enabling it would inject native keys (e.g. valueMissing) the
// existing assertions don't expect. Restore the original test baseline by
// reporting willValidate=false (the library's behavior in real browsers is
// unchanged; this only affects the test environment).
[window.HTMLInputElement, window.HTMLTextAreaElement, window.HTMLSelectElement, window.HTMLButtonElement]
  .forEach((Ctor) => {
    Object.defineProperty(Ctor.prototype, 'willValidate', {
      configurable: true,
      get() { return false; },
    });
  });

// jsdom 25 throws InvalidStateError when a non-empty value is assigned to a
// file input (per spec); jsdom 9 tolerated it. React's controlled-input value
// restoration can assign such a value during commit, which would surface as an
// uncaught error in tests. Restore jsdom-9 leniency (no-op the assignment) so
// the library's unchanged behavior keeps working in the test environment.
(() => {
  const inputProto = window.HTMLInputElement.prototype;
  const valueDescriptor = Object.getOwnPropertyDescriptor(inputProto, 'value');
  Object.defineProperty(inputProto, 'value', {
    configurable: true,
    enumerable: valueDescriptor.enumerable,
    get() { return valueDescriptor.get.call(this); },
    set(v) {
      if (this.type === 'file' && v !== '' && v != null) return;
      valueDescriptor.set.call(this, v);
    },
  });
})();

global.window = window;
global.document = window.document;
// Node 21+ defines a read-only `navigator` global, so it can't be assigned
// directly — redefine it to expose jsdom's navigator (for userAgent, etc.).
Object.defineProperty(global, 'navigator', {
  value: window.navigator,
  configurable: true,
  writable: true,
});

// React 18+ schedules work via requestAnimationFrame/MessageChannel; provide
// working implementations (the old jsdom-9 setup deliberately threw here).
global.requestAnimationFrame = (callback) => setTimeout(() => callback(Date.now()), 0);
global.cancelAnimationFrame = (id) => clearTimeout(id);

// The test harness forces synchronous flushing (flushSync) so that direct
// store dispatches update the DOM synchronously, as react-redux 5 + legacy
// ReactDOM.render used to. When the library re-dispatches during the resulting
// render/commit, React emits a "flushSync was called from inside a lifecycle
// method" warning. That is purely an artifact of the harness, not library
// behavior, so filter it out to keep test output readable.
const originalConsoleError = console.error;
console.error = (...args) => {
  const first = args[0];
  if (typeof first === 'string' && first.indexOf('flushSync was called from inside a lifecycle method') !== -1) {
    return;
  }
  originalConsoleError.apply(console, args);
};
