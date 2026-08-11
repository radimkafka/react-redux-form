/* eslint-disable */
//
// Setup for the parallel React Testing Library suite.
//
// This suite mirrors the assertions of the shim-based suite under test/, but
// drives rendering and interaction through @testing-library/react +
// @testing-library/user-event instead of the test-utils-shim. Running both
// suites green on React 19 is the validation gate for dropping the shim.
//
// We reuse the exact jsdom environment + console filtering from the original
// spec-setup so the two suites differ ONLY in how they render and dispatch
// events, not in their DOM baseline.
//
import '../test/spec-setup';
import { cleanup, configure } from '@testing-library/react';

// React's act() warns unless the environment opts in. Mocha is not a known
// test runner to React, so we set this explicitly.
global.IS_REACT_ACT_ENVIRONMENT = true;

configure({
  // The shim suite asserts synchronously right after an event. Keep RTL's
  // default (sync) wrappers; user-event still awaits where it must.
  reactStrictMode: false,
});

// RTL appends each render's container to document.body; unmount + detach
// between tests so queries can't leak across cases. Registered as a mocha
// root hook (a --require'd file runs before mocha's global afterEach exists).
export const mochaHooks = {
  afterEach() {
    cleanup();
  },
};
