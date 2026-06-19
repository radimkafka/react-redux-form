/* eslint-disable */
import { assert } from 'chai';
import React from 'react';
import { flushSync } from 'react-dom';
import TestUtils from './test-utils-shim';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import { Provider } from 'react-redux';
import thunk from 'redux-thunk';
import sinon from 'sinon';

import _get from 'lodash.get';
import toPath from 'lodash.topath';
import i from 'icepick';
import Immutable from 'immutable';

import { controls, modelReducer, formReducer, Control, actions } from '../src';

export const defaultTestContexts = {
  standard: {
    object: {},
    get: (value, path) => {
      if (!path) return value;
      return _get(value, path);
    },
    set: (state, path, value) => i.setIn(state, path, value),
    length: (value) => value.length,
    getInitialState: (state) => state,
  },
  immutable: {
    object: new Immutable.Map(),
    get: (value, path) => {
      if (!path) return value.toJS();

      const result = value.getIn(toPath(path));
      try {
        return result.toJS();
      } catch (e) {
        return result;
      }
    },
    set: (state, path, value) => state.setIn(path, value),
    length: (value) => value.size,
    getInitialState: (state) => Immutable.fromJS(state),
  },
};

// React 18 createRoot renders concurrently, so a store update made outside a
// React event no longer re-renders synchronously the way react-redux 5 +
// legacy ReactDOM.render did. Tests dispatch directly and then assert the DOM
// synchronously, so wrap dispatch in flushSync to restore that behavior.
function withSyncDispatch(store) {
  const rawDispatch = store.dispatch;
  store.dispatch = (action) => flushSync(() => rawDispatch(action));
  return store;
}

export function testCreateStore(reducers, thunk = false) {
  if (thunk) {
    return withSyncDispatch(applyMiddleware(thunk)(createStore)(combineReducers(reducers)));
  }

  return withSyncDispatch(createStore(combineReducers(reducers)));
}

export function testRender(component, store) {
  return TestUtils.renderIntoDocument(
    <Provider store={store}>
    { component }
    </Provider>
  );
}
