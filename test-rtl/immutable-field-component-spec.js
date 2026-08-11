import React from 'react';
import { assert } from 'chai';
import Immutable from 'immutable';
import { createStore, combineReducers } from 'redux';
import { flushSync } from 'react-dom';
import { Provider } from 'react-redux';

import { actions, formReducer } from '../src';
import {
  modelReducer as immutableModelReducer,
  Field as ImmutableField,
} from '../immutable';

import { renderTree, getByTag, changeValue } from './utils';

describe('[RTL] <Field> with Immutable.js', () => {
  const reducer = immutableModelReducer('test',
    Immutable.fromJS({ foo: 'bar' }));

  const store = createStore(combineReducers({
    test: reducer,
    testForm: formReducer('test', { foo: 'bar' }),
  }));
  // Raw createStore (not testCreateStore): flush-wrap dispatch so an external
  // change re-renders the control synchronously, as the legacy harness did.
  const rawDispatch = store.dispatch;
  store.dispatch = (action) => flushSync(() => rawDispatch(action));

  // The shim suite rendered once and shared the mounted control across all
  // three tests. RTL's root afterEach(cleanup) unmounts after every test, so
  // re-render before each one; the module-level store persists, so each test
  // still reads (and mutates) the same evolving state — preserving the original
  // sequential assertions.
  let input;
  beforeEach(() => {
    const container = renderTree(
      <Provider store={store}>
        <ImmutableField model="test.foo">
          <input />
        </ImmutableField>
      </Provider>
    );

    input = getByTag(container, 'input');
  });

  it('control should have the immutable model value', () => {
    assert.equal(input.value, 'bar');
  });

  it('should be able to change the value', () => {
    changeValue(input, 'new');

    assert.equal(store.getState().test.get('foo'), 'new');
    assert.equal(input.value, 'new');
  });

  it('should be able to externally change the value', () => {
    store.dispatch(actions.change('test.foo', 'external'));

    assert.equal(store.getState().test.get('foo'), 'external');
    assert.equal(input.value, 'external');
  });
});
