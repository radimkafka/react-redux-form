/* eslint-disable */
//
// Shared helpers for the RTL parallel suite — the React Testing Library
// counterparts of test/utils.js (which is built on the test-utils-shim).
//
// Translation guide (shim -> RTL):
//   renderIntoDocument(<X/>)              -> renderTree(<X/>)            (returns container)
//   findRenderedDOMComponentWithTag(t,x)  -> getByTag(container, x)
//   scryRenderedDOMComponentsWithTag(t,x) -> getAllByTag(container, x)
//   findRenderedDOMComponentWithClass     -> getByClass(container, c)
//   node.value = v; Simulate.change(node) -> changeValue(node, v)       (fireEvent)
//   genuine clicks / typing / focus       -> the exported `userEvent` instance
//
// Why fireEvent for value injection: the original specs set node.value
// directly then fire a single synthetic change. user-event types
// character-by-character (one change per keystroke), which changes outcomes
// for parser/formatter/debounce specs. fireEvent.change is the faithful 1:1
// analog of the shim's Simulate.change; user-event is reserved for genuine
// user interactions where realistic dispatch is the point.
//
import React from 'react';
import { flushSync } from 'react-dom';
import { render as rtlRender, fireEvent, within } from '@testing-library/react';
import userEventLib from '@testing-library/user-event';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import { Provider } from 'react-redux';
import thunk from 'redux-thunk';

// user-event v14 ships as an interop default export.
const userEvent = userEventLib.default || userEventLib;

// React 18+/19 render concurrently, so a store update made OUTSIDE a React
// event (a direct store.dispatch in a test) no longer re-renders synchronously.
// The specs assert the DOM synchronously after such dispatches, so wrap
// dispatch in flushSync to restore the legacy synchronous behavior. (Events
// dispatched via fireEvent/user-event already flush within act, so this only
// matters for direct dispatches.)
function withSyncDispatch(store) {
  const rawDispatch = store.dispatch;
  store.dispatch = (action) => flushSync(() => rawDispatch(action));
  return store;
}

export function testCreateStore(reducers, useThunk = false) {
  if (useThunk) {
    return withSyncDispatch(applyMiddleware(thunk)(createStore)(combineReducers(reducers)));
  }

  return withSyncDispatch(createStore(combineReducers(reducers)));
}

// Render a tree and return its container DOM node, mirroring what the shim's
// renderIntoDocument returned (every legacy call site only queried the result
// for DOM nodes, so the container is an equivalent handle).
export function renderTree(element) {
  const { container } = rtlRender(element);
  return container;
}

// Convenience: wrap a component in a <Provider> like test/utils.js's testRender.
export function testRender(component, store) {
  return renderTree(
    <Provider store={store}>
      {component}
    </Provider>
  );
}

// --- query helpers (tag/class) mirroring the shim's find*/scry* semantics ---

export function getAllByTag(container, tag) {
  return Array.from(container.querySelectorAll(tag));
}

export function getByTag(container, tag) {
  const nodes = getAllByTag(container, tag);
  if (nodes.length !== 1) {
    throw new Error(`getByTag: expected exactly 1 <${tag}>, found ${nodes.length}`);
  }
  return nodes[0];
}

export function getAllByClass(container, className) {
  return Array.from(container.querySelectorAll(`.${className}`));
}

export function getByClass(container, className) {
  const nodes = getAllByClass(container, className);
  if (nodes.length !== 1) {
    throw new Error(`getByClass: expected exactly 1 .${className}, found ${nodes.length}`);
  }
  return nodes[0];
}

// --- event helpers ---

// Faithful analog of `node.value = value; TestUtils.Simulate.change(node)`.
// fireEvent.change uses the native value setter so React's value tracker
// registers the change (same effect the shim achieved by hand).
export function changeValue(node, value) {
  fireEvent.change(node, { target: { value } });
}

export { fireEvent, within, userEvent };

// defaultTestContexts is pure data (the standard/immutable strategy adapters)
// with no DOM or shim dependency. Re-export the single source of truth so the
// two suites can never drift on what "standard" vs "immutable" means.
export { defaultTestContexts } from '../test/utils';
