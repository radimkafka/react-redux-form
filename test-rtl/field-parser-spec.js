//
// RTL mirror of test/field-parser-spec.js
//
import { assert } from 'chai';
import React from 'react';
import { combineReducers, createStore } from 'redux';
import { Provider } from 'react-redux';

import { modelReducer, Field, formReducer } from '../src';

import { renderTree, getByTag, changeValue } from './utils';

describe('[RTL] <Field parser={...} />', () => {
  context('standard usage', () => {
    const store = createStore(combineReducers({
      test: modelReducer('test', { foo: '' }),
      testForm: formReducer('test', { foo: '' }),
    }));

    const parseValue = val => ({
      data: val,
    });

    let input;

    beforeEach(() => {
      const container = renderTree(
        <Provider store={store}>
          <Field
            model="test.foo"
            parser={parseValue}
            validators={{
              isParsed: (val) => val
                && val.data
                && val.data === 'parse test',
            }}
          >
            <input type="text" />
          </Field>
        </Provider>
      );

      input = getByTag(container, 'input');
    });

    it('should parse the changed values given a parser function', () => {
      const expected = { data: 'foo' };

      changeValue(input, 'foo');

      assert.deepEqual(
        store.getState().test.foo,
        expected);
    });

    it('should parse before validation', () => {
      assert.isFalse(
        store.getState().testForm.foo.$form.validity.isParsed,
        'should not be valid yet');

      changeValue(input, 'parse test');

      assert.isTrue(
        store.getState().testForm.foo.$form.validity.isParsed);
    });
  });

  it('should parse the initial value immediately', () => {
    const store = createStore(combineReducers({
      test: modelReducer('test', { foo: 'initial' }),
      testForm: formReducer('test', { foo: 'initial' }),
    }));

    const parseValue = val => val.toUpperCase();

    const container = renderTree(
      <Provider store={store}>
        <Field
          model="test.foo"
          parser={parseValue}
        >
          <input type="text" />
        </Field>
      </Provider>
    );

    const input = getByTag(container, 'input');

    assert.equal(input.value, 'INITIAL');

    assert.equal(store.getState().test.foo, 'INITIAL');
  });

  it('should update the viewValue with only the data returned by parser', () => {
    const initial = { foo: '0123456789' };
    const expected = '0123';

    const store = createStore(combineReducers({
      test: modelReducer('test', initial),
      testForm: formReducer('test', initial),
    }));

    const parseValue = val => val.substring(0, 4);

    const container = renderTree(
      <Provider store={store}>
        <Field
          model="test.foo"
          parser={parseValue}
        >
          <input type="text" />
        </Field>
      </Provider>
    );

    const input = getByTag(container, 'input');
    changeValue(input, '012345678912341268374612837');

    assert.equal(input.value, expected);

    assert.equal(store.getState().test.foo, expected);
  });
});
