/* eslint no-return-assign:0 */
//
// RTL mirror of test/local-forms-spec.js
//
import React from 'react';
import { flushSync } from 'react-dom';
import { Control, LocalForm, actions } from '../src';
import { assert } from 'chai';

import { renderTree, getByTag, changeValue } from './utils';

// LocalForm owns its store internally (not created via testCreateStore), so its
// dispatch isn't flush-wrapped. Wrap the dispatch handed to getDispatch in
// flushSync so React re-renders/onUpdate/onChange fire synchronously, matching
// the legacy react-redux 5 + ReactDOM.render behavior these tests assume.
const flushed = (dispatch) => (action) => flushSync(() => dispatch(action));

describe('[RTL] local forms', () => {
  it('should exist', () => {
    assert.isFunction(LocalForm);
  });

  describe('standard usage with onUpdate', () => {
    let innerFormState;
    let dispatch;
    let input;

    // The shim suite renders once at describe-collection time and never
    // unmounts. RTL's root afterEach(cleanup) detaches between tests, so render
    // per-test in beforeEach (the two cases below are independent of each
    // other's mutations).
    beforeEach(() => {
      const form = renderTree(
        <LocalForm
          getDispatch={d => dispatch = flushed(d)}
          onUpdate={(formValue) => innerFormState = formValue}
        >
          <Control.text model=".foo" />
        </LocalForm>
      );

      input = getByTag(form, 'input');
    });

    it('should update with the loaded form value', () => {
      dispatch(actions.setPristine('local'));
      assert.containSubset(innerFormState, {
        $form: {
          pristine: true,
        },
      });
    });

    it('should behave like a normal form, with an internal Redux state', () => {
      changeValue(input, 'changed');

      assert.containSubset(innerFormState, {
        $form: {
          pristine: false,
        },
        foo: {
          pristine: false,
          value: 'changed',
        },
      });
    });
  });

  describe('standard usage with onChange', () => {
    let dispatch;
    let input;

    beforeEach(() => {
      const form = renderTree(
        <LocalForm getDispatch={d => dispatch = flushed(d)}>
          <Control.text model=".foo" />
        </LocalForm>
      );

      input = getByTag(form, 'input');
    });

    it('should initially have an empty object (by default) as the model value', () => {
      assert.equal(input.value, ''); // { foo: '' }
    });

    it('should behave like a normal form, with an internal Redux state', () => {
      dispatch(actions.change('local', { foo: 'changed' }));

      assert.equal(input.value, 'changed');
    });
  });

  describe('onChange with initialState', () => {
    let dispatch;
    let input;

    beforeEach(() => {
      const form = renderTree(
        <LocalForm
          getDispatch={d => dispatch = flushed(d)}
          initialState={{ foo: 'bar' }}
        >
          <Control.text model=".foo" />
        </LocalForm>
      );

      input = getByTag(form, 'input');
    });

    it('should initially have an empty object (by default) as the model value', () => {
      assert.equal(input.value, 'bar');
    });

    it('should behave like a normal form, with an internal Redux state', () => {
      dispatch(actions.change('local', { foo: 'changed' }));

      assert.equal(input.value, 'changed');
    });
  });

  describe('getDispatch', () => {
    let innerModelState;
    let dispatcher;

    beforeEach(() => {
      renderTree(
        <LocalForm
          onChange={(modelValue) => innerModelState = modelValue}
          getDispatch={d => dispatcher = flushed(d)}
          initialState={{
            foo: '',
            bar: '',
          }}
        >
          <Control.text model=".foo" />
        </LocalForm>
      );
    });

    it('should provide a dispatch function', () => {
      assert.isFunction(dispatcher);
    });

    it('should allow normal dispatch behavior', () => {
      dispatcher(actions.change('local.foo', 'changed foo'));

      assert.equal(innerModelState.foo, 'changed foo');
    });

    it('should allow thunk-like behaviour', () => {
      dispatcher(actions.merge('local', {
        foo: 'FOO',
        bar: 'BAR',
      }));

      assert.deepEqual(innerModelState, {
        foo: 'FOO',
        bar: 'BAR',
      });
    });
  });
});
