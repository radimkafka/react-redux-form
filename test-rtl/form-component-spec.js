/* eslint react/no-multi-comp:0 react/jsx-no-bind:0 */
//
// RTL mirror of test/form-component-spec.js
//
import { assert } from 'chai';
import React from 'react';
import PropTypes from 'prop-types';
import { createPortal } from 'react-dom';
import { createStore, combineReducers } from 'redux';
import { Provider } from 'react-redux';
import createTestStore from 'redux-test-store';
import sinon from 'sinon';

import { act } from '@testing-library/react';

import isValid from '../src/form/is-valid';
import {
  defaultTestContexts,
  testCreateStore,
  testRender,
  renderTree,
  getByTag,
  getAllByTag,
  getByClass,
  changeValue,
  fireEvent,
} from './utils';
import { clearGetFormCache } from '../src/utils/get-form';

import {
  Form as _Form,
  modelReducer as _modelReducer,
  formReducer as _formReducer,
  Field as _Field,
  Control as _Control,
  actions as _actions,
  actionTypes,
  combineForms as _combineForms,
} from '../src';
import {
  Form as ImmutableForm,
  modelReducer as immutableModelReducer,
  formReducer as immutableFormReducer,
  Field as ImmutableField,
  Control as ImmutableControl,
  actions as immutableActions,
  combineForms as immutableCombineForms,
} from '../immutable';

const testContexts = {
  standard: {
    ...defaultTestContexts.standard,
    Form: _Form,
    modelReducer: _modelReducer,
    formReducer: _formReducer,
    Field: _Field,
    Control: _Control,
    actions: _actions,
    combineForms: _combineForms,
  },
  immutable: {
    ...defaultTestContexts.immutable,
    Form: ImmutableForm,
    modelReducer: immutableModelReducer,
    formReducer: immutableFormReducer,
    Field: ImmutableField,
    Control: ImmutableControl,
    actions: immutableActions,
    combineForms: immutableCombineForms,
  },
};

Object.keys(testContexts).forEach((testKey) => {
  const testContext = testContexts[testKey];
  const Form = testContext.Form;
  const modelReducer = testContext.modelReducer;
  const formReducer = testContext.formReducer;
  const Field = testContext.Field;
  const Control = testContext.Control;
  const actions = testContext.actions;
  const object = testContext.object;
  const get = testContext.get;
  const getInitialState = testContext.getInitialState;
  const combineForms = testContext.combineForms;

  describe(`[RTL] <Form> component (${testKey} context)`, () => {
    beforeEach(() => {
      clearGetFormCache();
    });

    describe('wraps component if specified', () => {
      const store = testCreateStore({
        testForm: formReducer('test', object),
        test: modelReducer('test'),
      });

      it('should wrap children with specified component (string)', () => {
        const form = renderTree(
          <Provider store={store}>
            <Form model="test" component="section" />
          </Provider>
        );

        const wrapper = getByTag(form, 'section');

        assert.ok(wrapper);
      });

      it('should wrap children with specified component (class)', () => {
        class Wrapper extends React.Component {
          render() {
            const { children, ...other } = this.props;
            return <form className="wrapper" {...other}>{children}</form>;
          }
        }
        Wrapper.propTypes = {
          children: PropTypes.object,
        };
        const form = renderTree(
          <Provider store={store}>
            <Form model="test" component={Wrapper} />
          </Provider>
        );

        const wrapper = getByClass(form, 'wrapper');

        assert.ok(wrapper);
      });
      it('Renders as <form> by default', () => {
        const field = renderTree(
          <Provider store={store}>
            <Form model="test" />
          </Provider>
        );

        const wrapper = getByTag(field, 'form');

        assert.ok(wrapper);
      });
    });

    describe('validation on submit', () => {
      function fixture() {
        const initialState = getInitialState({ foo: '', bar: '' });
        const store = testCreateStore({
          testForm: formReducer('test', initialState),
          test: modelReducer('test', initialState),
        });

        let timesValidated = 0;

        function getTimesValidated() {
          return timesValidated;
        }

        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              validators={{
                foo: (val) => {
                  timesValidated += 1;
                  return val === 'testing foo';
                },
                bar: {
                  one: (val) => val && val.length >= 1,
                  two: (val) => val && val.length >= 2,
                },
              }}
              validateOn="submit"
            >
              <Field model="test.foo">
                <input type="text" />
              </Field>

              <Field model="test.bar">
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        const formElement = getByTag(form, 'form');

        const [fooControl, barControl] = getAllByTag(form, 'input');

        return {
          store,
          form,
          formElement,
          fooControl,
          barControl,
          timesValidated: getTimesValidated,
        };
      }

      it('should not validate before submit', () => {
        const { timesValidated } = fixture();

        assert.equal(timesValidated(), 0);
      });

      it('should not validate on change', () => {
        const { fooControl, timesValidated } = fixture();

        changeValue(fooControl, '');

        assert.equal(timesValidated(), 0);
      });

      it('should validate all validators on submit', () => {
        const {
          formElement,
          store,
          timesValidated,
          fooControl,
        } = fixture();

        assert.equal(timesValidated(), 0);

        fireEvent.submit(formElement);

        assert.equal(timesValidated(), 1);

        assert.isFalse(store.getState().testForm.foo.valid);

        changeValue(fooControl, 'testing foo');

        assert.equal(
          get(store.getState().test, 'foo'),
          'testing foo');

        assert.equal(timesValidated(), 1,
          'should not have validated again before submit');

        fireEvent.submit(formElement);

        assert.equal(timesValidated(), 2);

        assert.isTrue(store.getState().testForm.foo.valid);
      });

      it('should allow for keywise validation', () => {
        const { formElement, store, barControl } = fixture();

        fireEvent.submit(formElement);

        assert.containSubset(
          store.getState().testForm.bar,
          {
            errors: { one: true, two: true },
          });

        assert.isFalse(store.getState().testForm.bar.valid);

        changeValue(barControl, '1');

        assert.equal(
          get(store.getState().test, 'bar'),
          '1');

        fireEvent.submit(formElement);

        assert.containSubset(
          store.getState().testForm.bar,
          {
            errors: { one: false, two: true },
          });

        assert.isFalse(store.getState().testForm.bar.valid);

        changeValue(barControl, '12');

        assert.equal(
          get(store.getState().test, 'bar'),
          '12');

        fireEvent.submit(formElement);

        assert.containSubset(
          store.getState().testForm.bar,
          {
            errors: { one: false, two: false },
          });

        assert.isTrue(store.getState().testForm.bar.valid);
      });
    });

    describe('error validation on submit', () => {
      const initialState = getInitialState({
        foo: '',
        bar: '',
      });
      const store = testCreateStore({
        testForm: formReducer('test'),
        test: modelReducer('test', initialState),
      });

      let formElement;
      let fooControl;
      let barControl;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              errors={{
                foo: (val) => val !== 'valid foo' && 'invalid foo',
                bar: {
                  one: (val) => val.length < 1 && 'bar too short',
                  two: (val) => val.length > 2 && 'bar too long',
                },
              }}
            >
              <Field model="test.foo">
                <input type="text" />
              </Field>

              <Field model="test.bar">
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        formElement = getByTag(form, 'form');

        [fooControl, barControl] = getAllByTag(form, 'input');
      });

      it('should validate all validators on submit', () => {
        fireEvent.submit(formElement);

        assert.containSubset(
          store.getState().testForm.foo,
          {
            errors: 'invalid foo',
          });

        assert.isFalse(store.getState().testForm.foo.valid);

        changeValue(fooControl, 'valid foo');

        fireEvent.submit(formElement);

        assert.containSubset(
          store.getState().testForm.foo,
          {
            errors: false,
          });

        assert.isTrue(store.getState().testForm.foo.valid);
      });

      it('should allow for keywise validation', () => {
        fireEvent.submit(formElement);

        assert.containSubset(
          store.getState().testForm.bar,
          {
            errors: {
              one: 'bar too short',
              two: false,
            },
          });

        assert.isFalse(store.getState().testForm.bar.valid);

        changeValue(barControl, '1');
        fireEvent.submit(formElement);

        assert.containSubset(
          store.getState().testForm.bar,
          {
            errors: {
              one: false,
              two: false,
            },
          });

        assert.isTrue(store.getState().testForm.bar.valid);

        changeValue(barControl, '12');
        fireEvent.submit(formElement);

        assert.containSubset(
          store.getState().testForm.bar,
          {
            errors: {
              one: false,
              two: false,
            },
          });

        assert.isTrue(store.getState().testForm.bar.valid);

        changeValue(barControl, '123');
        fireEvent.submit(formElement);

        assert.containSubset(
          store.getState().testForm.bar,
          {
            errors: {
              one: false,
              two: 'bar too long',
            },
          });

        assert.isFalse(store.getState().testForm.bar.valid);
      });
    });

    describe('submit validation with blur update fields', () => {
      const initialState = getInitialState({
        foo: '',
        bar: '',
      });
      const store = testCreateStore({
        testForm: formReducer('test', initialState),
        test: modelReducer('test', initialState),
      });

      const required = (v) => !!(v && v.length);

      let inputs;
      let formNode;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              validators={{
                foo: required,
                bar: required,
              }}
              validateOn="submit"
            >
              <Field model="test.foo" updateOn="blur">
                <input type="text" />
              </Field>

              <Field model="test.bar" updateOn="blur">
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        inputs = getAllByTag(form, 'input');
        formNode = getByTag(form, 'form');
      });

      it('fields should not be validated initially', () => {
        assert.ok(store.getState().testForm.foo.valid);
        assert.ok(store.getState().testForm.bar.valid);
      });

      it('fields should not be validated after change', () => {
        changeValue(inputs[0], '');
        changeValue(inputs[1], '');

        assert.ok(store.getState().testForm.foo.valid);
        assert.ok(store.getState().testForm.bar.valid);
      });

      it('fields should be validated after submit', () => {
        fireEvent.submit(formNode);

        assert.isFalse(store.getState().testForm.foo.valid);
        assert.isFalse(store.getState().testForm.bar.valid);
      });

      it('fields should be validated with current values after submit', () => {
        fireEvent.submit(formNode);

        // Not valid yet
        assert.isFalse(store.getState().testForm.foo.valid);
        assert.isFalse(store.getState().testForm.bar.valid);

        changeValue(inputs[0], 'first');
        changeValue(inputs[1], 'second');

        fireEvent.submit(formNode);

        // Still not valid yet
        assert.isFalse(store.getState().testForm.foo.valid);
        assert.isFalse(store.getState().testForm.bar.valid);

        // Change model
        fireEvent.blur(inputs[0]);
        fireEvent.blur(inputs[1]);

        fireEvent.submit(formNode);

        // Should be valid
        assert.ok(store.getState().testForm.foo.valid);
        assert.ok(store.getState().testForm.bar.valid);
      });
    });

    describe('error validation from silent changes on submit', () => {
      const initialState = getInitialState({
        foo: 'valid foo',
        bar: '',
      });
      const store = testCreateStore({
        testForm: formReducer('test'),
        test: modelReducer('test', initialState),
      });

      let formElement;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              errors={{
                foo: (val) => val !== 'valid foo' && 'invalid foo',
                bar: {
                  one: (val) => val.length < 1 && 'bar too short',
                  two: (val) => val.length > 2 && 'bar too long',
                },
              }}
            >
              <Field model="test.foo">
                <input type="text" />
              </Field>

              <Field model="test.bar">
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        formElement = getByTag(form, 'form');
      });

      it('should show correct initial error messages', () => {
        assert.deepEqual(
          store.getState().testForm.bar.errors,
          {
            one: 'bar too short',
            two: false,
          });
      });

      it('should validate errors upon submit after silent changes', () => {
        store.dispatch(actions.load('test.foo', 'nope'));

        fireEvent.submit(formElement);

        assert.equal(
          store.getState().testForm.foo.errors,
          'invalid foo');
      });
    });

    describe('validation on change (default)', () => {
      const initialState = getInitialState({
        foo: '',
        bar: '',
      });
      const store = testCreateStore({
        testForm: formReducer('test'),
        test: modelReducer('test', initialState),
      });

      let timesBarValidationCalled = 0;

      let fooControl;

      beforeEach(() => {
        // The shim suite rendered once and asserted on a counter incremented
        // by initial-load validation. RTL remounts per test, so reset the
        // counter at each mount to preserve the original single-mount intent.
        timesBarValidationCalled = 0;
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              validators={{
                foo: (val) => val && val === 'testing foo',
                bar: {
                  one: (val) => val && val.length >= 1,
                  two: (val) => val && val.length >= 2,
                  called: () => {
                    timesBarValidationCalled += 1;
                    return true;
                  },
                },
              }}
            >
              <Field model="test.foo">
                <input type="text" />
              </Field>

              <Field model="test.bar">
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        [fooControl] = getAllByTag(form, 'input');
      });

      it('should validate form validators initially on load', () => {
        assert.equal(timesBarValidationCalled, 1);
      });

      it('should validate form validators on field change', () => {
        changeValue(fooControl, 'invalid');

        assert.containSubset(
          store.getState().testForm.foo,
          {
            errors: true,
          });

        assert.isFalse(store.getState().testForm.foo.valid);

        changeValue(fooControl, 'testing foo');

        assert.containSubset(
          store.getState().testForm.foo,
          {
            errors: false,
          });

        assert.isTrue(store.getState().testForm.foo.valid);
      });

      it('should NOT run validation for fields that have not changed', () => {
        changeValue(fooControl, 'invalid');

        assert.equal(timesBarValidationCalled, 1);
      });
    });

    describe('error validation on change', () => {
      const initialState = getInitialState({
        foo: '',
        bar: '',
      });
      const store = testCreateStore({
        testForm: formReducer('test'),
        test: modelReducer('test', initialState),
      });

      let timesBarValidationCalled = 0;

      let fooControl;

      beforeEach(() => {
        // The shim suite rendered once and asserted on a counter incremented
        // by initial-load validation. RTL remounts per test, so reset the
        // counter at each mount to preserve the original single-mount intent.
        timesBarValidationCalled = 0;
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              errors={{
                foo: (val) => val !== 'valid foo' && 'invalid foo',
                bar: () => {
                  timesBarValidationCalled += 1;
                  return 'bar validated';
                },
              }}
              validateOn="change"
            >
              <Field model="test.foo">
                <input type="text" />
              </Field>

              <Field model="test.bar">
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        [fooControl] = getAllByTag(form, 'input');
      });

      it('should validate form validators initially on load', () => {
        assert.equal(timesBarValidationCalled, 1);
      });

      it('should validate form error validators on field change', () => {
        changeValue(fooControl, 'invalid');

        assert.containSubset(
          store.getState().testForm.foo,
          {
            errors: 'invalid foo',
          });

        assert.isFalse(store.getState().testForm.foo.valid);

        changeValue(fooControl, 'valid foo');

        assert.containSubset(
          store.getState().testForm.foo,
          {
            errors: false,
          });

        assert.isTrue(store.getState().testForm.foo.valid);
      });

      it('should NOT run validation for fields that have not changed', () => {
        changeValue(fooControl, 'testing');

        assert.equal(timesBarValidationCalled, 1);
      });
    });

    describe('maintaining field validation state', () => {
      const initialState = getInitialState({
        foo: '',
        bar: '',
      });

      const required = (val) => val && val.length;

      const store = testCreateStore({
        testForm: formReducer('test', initialState),
        test: modelReducer('test', initialState),
      });

      let fooControl;
      let barControl;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              validators={{
                foo: required,
                bar: required,
              }}
              validateOn="change"
            >
              <Field model="test.foo">
                <input type="text" />
              </Field>

              <Field model="test.bar">
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        [fooControl, barControl] = getAllByTag(form, 'input');
      });

      it('should initially be invalid', () => {
        assert.isFalse(store.getState().testForm.$form.valid);
      });

      it('should still be invalid if fields are still invalid', () => {
        changeValue(fooControl, 'valid');

        assert.isTrue(
          store.getState().testForm.foo.valid,
          'foo should be valid');
        assert.isFalse(
          store.getState().testForm.bar.valid,
          'bar should be invalid');

        assert.isFalse(
          store.getState().testForm.$form.valid,
          'form should be invalid');
      });

      it('should be valid once all fields are valid', () => {
        changeValue(fooControl, 'valid');
        changeValue(barControl, 'valid');

        assert.isTrue(
          store.getState().testForm.foo.valid,
          'foo should be valid');
        assert.isTrue(
          store.getState().testForm.bar.valid,
          'bar should be valid');

        assert.isTrue(
          store.getState().testForm.$form.valid,
          'form should be valid');
      });
    });

    describe('onSubmit() prop', () => {
      const initialState = getInitialState({
        foo: '',
        bar: '',
        baz: '',
      });
      const store = testCreateStore({
        testForm: formReducer('test'),
        test: modelReducer('test', initialState),
      });

      let submitValue = null;
      let submitEventValue = null;

      let formElement;
      let fooControl;
      let barControl;
      let bazControl;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              validators={{
                foo: (val) => val && val === 'valid',
                baz: {
                  validationKey: (val) => val && val === 'valid',
                },
              }}
              errors={{
                bar: (val) => val !== 'bar' && 'bar invalid',
              }}
              onSubmit={(val, event) => {
                submitValue = val;
                submitEventValue = event;
                return true;
              }}
            >
              <Field model="test.foo">
                <input type="text" />
              </Field>

              <Field model="test.bar">
                <input type="text" />
              </Field>

              <Field model="test.baz">
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        formElement = getByTag(form, 'form');

        [fooControl, barControl, bazControl] = getAllByTag(form, 'input');
      });

      it('should NOT call onSubmit if form is invalid', () => {
        fireEvent.submit(formElement);

        assert.isNull(submitValue);

        changeValue(fooControl, 'valid');

        assert.isTrue(
          store.getState().testForm.foo.valid);

        assert.isNull(submitValue);
        assert.isNull(submitEventValue);
      });

      it('should set submitFailed to true if form is invalid and submitted', () => {
        fireEvent.submit(formElement);

        assert.isTrue(store.getState().testForm.$form.submitFailed);
      });

      it('should call onSubmit with model value and event if form is valid', () => {
        changeValue(barControl, 'bar');

        fireEvent.submit(formElement);

        assert.isNull(submitValue,
          'should not be valid yet because baz is still invalid');

        changeValue(bazControl, 'valid');

        assert.deepEqual(
          get(store.getState().test),
          {
            foo: 'valid',
            bar: 'bar',
            baz: 'valid',
          });

        fireEvent.submit(formElement);

        assert.deepEqual(
          get(submitValue),
          {
            bar: 'bar',
            baz: 'valid',
            foo: 'valid',
          });

        assert.instanceOf(submitEventValue.target, window.HTMLElement,
          'second argument should be event with a target');
      });
    });

    describe('onSubmit() mixing form and field validation', () => {
      it('should NOT call onSubmit if any form subfield is invalid', () => {
        const initialState = getInitialState({
          foo: '',
        });
        const store = testCreateStore({
          testForm: formReducer('test'),
          test: modelReducer('test', initialState),
        });

        let submitValue = null;

        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              validators={{
                '': () => true,
              }}
              onSubmit={(val) => {
                submitValue = val;
                return true;
              }}
            >
              <Field
                model="test.foo"
                validators={{ fieldLevel: () => false }}
              >
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        const formElement = getByTag(form, 'form');

        fireEvent.submit(formElement);

        assert.isNull(submitValue);

        assert.isFalse(store.getState().testForm.$form.submitted);
      });
    });

    describe('validation of form itself', () => {
      const initialState = getInitialState({
        foo: '',
        bar: '',
      });
      const store = testCreateStore({
        testForm: formReducer('test'),
        test: modelReducer('test', initialState),
      });

      let formElement;
      let fooControl;
      let barControl;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              validators={{
                '': {
                  foobar: (val) => get(val, 'foo') + get(val, 'bar') === 'foobar',
                },
              }}
              errors={{
                '': {
                  formError: (val) => get(val, 'foo') === 'error' && 'form error',
                },
              }}
            >
              <Field model="test.foo">
                <input type="text" />
              </Field>
              <Field model="test.bar">
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        formElement = getByTag(form, 'form');

        [fooControl, barControl] = getAllByTag(form, 'input');
      });

      it('should be able to set keyed validation to the form model', () => {
        fireEvent.submit(formElement);

        assert.isFalse(store.getState().testForm.$form.valid);

        changeValue(fooControl, 'foo');

        changeValue(barControl, 'bar');

        fireEvent.submit(formElement);

        assert.isTrue(store.getState().testForm.$form.valid);
      });

      it('should be able to set keyed errors to the form model', () => {
        changeValue(fooControl, 'error');
        fireEvent.submit(formElement);

        assert.containSubset(
          store.getState().testForm.$form,
          {
            errors: {
              foobar: true,
              formError: 'form error',
            },
          });

        assert.isFalse(store.getState().testForm.$form.valid);
      });
    });

    describe('external validators', () => {
      const initialState = getInitialState({
        foo: '',
        bar: '',
      });
      const store = testCreateStore({
        testForm: formReducer('test'),
        test: modelReducer('test', initialState),
      });

      let timesSubmitCalled = 0;

      function handleSubmit() {
        timesSubmitCalled++;
      }

      let formElement;
      let inputElement;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              onSubmit={handleSubmit}
            >
              <Field
                model="test.foo"
                validators={{
                  required: (val) => val && val.length > 5,
                }}
              >
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        formElement = getByTag(form, 'form');
        inputElement = getByTag(form, 'input');
      });

      it('should initially be invalid if the form state is invalid', () => {
        fireEvent.submit(formElement);

        assert.equal(timesSubmitCalled, 0);
      });

      it('should prevent onSubmit if the form state is invalid after change', () => {
        changeValue(inputElement, 'short');

        fireEvent.submit(formElement);

        assert.equal(timesSubmitCalled, 0);
      });

      it('should submit once the form state is valid after change', () => {
        changeValue(inputElement, 'longer');

        fireEvent.submit(formElement);

        assert.equal(timesSubmitCalled, 1);
      });
    });

    describe('deep state path', () => {
      const initialState = getInitialState({
        foo: 'deep foo',
      });
      const formsReducer = combineReducers({
        testForm: formReducer('forms.test'),
        test: modelReducer('forms.test', initialState),
      });
      const store = testCreateStore({
        forms: formsReducer,
      });

      let input;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="forms.test"
            >
              <Control model=".foo" />
            </Form>
          </Provider>
        );

        input = getByTag(form, 'input');
      });

      it('should resolve the model value', () => {
        assert.equal(input.value, 'deep foo');
      });
    });

    describe('invalidating async validity on form change', () => {
      const initialState = getInitialState({ val: 'invalid' });
      const store = createTestStore(testCreateStore({
        test: modelReducer('test', initialState),
        testForm: formReducer('test', initialState),
      }));

      function handleSubmit() {
        const promise = new Promise((resolve, reject) => reject('Form is invalid'));

        store.dispatch(actions.submit('test', promise));
      }

      let formElement;
      let inputElement;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              onSubmit={handleSubmit}
            >
              <Field model="test.foo">
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        formElement = getByTag(form, 'form');
        inputElement = getByTag(form, 'input');
      });

      it('should set errors from rejected submit handler on valid submit', (done) => {
        store.when(actionTypes.SET_ERRORS, (state) => {
          assert.isFalse(isValid(state.testForm));
          assert.equal(state.testForm.$form.errors, 'Form is invalid');
          done();
        });

        fireEvent.submit(formElement);
      });

      it('should set validity on form changes after submit failed', () => {
        changeValue(inputElement, 'valid');

        assert.isTrue(store.getState().testForm.$form.valid);
      });
    });

    describe('invalidating async validity on form change with form validators', () => {
      const initialState = getInitialState({ foo: 'invalid' });
      const store = createTestStore(testCreateStore({
        test: modelReducer('test', initialState),
        testForm: formReducer('test', initialState),
      }));

      function handleSubmit() {
        store.dispatch(actions.batch('test', [
          actions.setSubmitFailed('test'),
          actions.setErrors('test', 'Form is invalid', { errors: true }),
        ]));
      }

      let formElement;
      let inputElement;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              validators={{
                foo: (val) => val && val.length,
              }}
              onSubmit={handleSubmit}
            >
              <Field model="test.foo">
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        formElement = getByTag(form, 'form');
        inputElement = getByTag(form, 'input');
      });

      it('should set errors from rejected submit handler on valid submit', () => {
        assert.isTrue(store.getState().testForm.$form.valid);

        fireEvent.submit(formElement);

        assert.containSubset(
          store.getState().testForm.$form,
          { errors: 'Form is invalid' });
      });

      it('should set validity on form changes after submit failed', () => {
        changeValue(inputElement, 'valid');

        assert.isTrue(store.getState().testForm.$form.valid);
      });
    });

    describe('submit after fields valid but form invalid', () => {
      const handleSubmit = sinon.spy((val) => val);

      const initialState = getInitialState({
        pass1: '',
        pass2: '',
      });
      const store = createTestStore(testCreateStore({
        test: modelReducer('test', initialState),
        testForm: formReducer('test', initialState),
      }));

      const passwordsMatch = (val) => get(val, 'pass1') === get(val, 'pass2');
      const required = (val) => val && val.length;

      let formElement;
      let pass1;
      let pass2;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              validators={{
                '': [passwordsMatch],
                pass1: [required],
                pass2: [required],
              }}
              onSubmit={handleSubmit}
              validateOn="submit"
            >
              <Field model="test.pass1">
                <input />
              </Field>
              <Field model="test.pass2">
                <input />
              </Field>
            </Form>
          </Provider>
        );

        formElement = getByTag(form, 'form');
        [pass1, pass2] = getAllByTag(form, 'input');
      });

      it('should fail to submit with valid fields but an invalid form', () => {
        fireEvent.submit(formElement);

        assert.isFalse(store.getState().testForm.$form.valid);
        assert.isTrue(store.getState().testForm.$form.submitFailed);

        changeValue(pass1, 'aaa');
        changeValue(pass2, 'bbb');

        fireEvent.submit(formElement);

        assert.isTrue(handleSubmit.callCount === 0);

        assert.isTrue(store.getState().testForm.$form.submitFailed);
        assert.isFalse(store.getState().testForm.$form.valid);
      });

      it('should submit with valid fields and a valid form', () => {
        changeValue(pass2, 'aaa');

        fireEvent.submit(formElement);

        assert.isTrue(store.getState().testForm.$form.valid);

        assert.isTrue(handleSubmit.calledOnce);

        assert.isFalse(store.getState().testForm.$form.submitFailed);

        assert.ok(store.getState().testForm.$form.valid);
      });
    });

    describe('form revalidation after manual validation', () => {
      const initialState = getInitialState({ foo: 'bar' });
      const store = testCreateStore({
        login: modelReducer('login', initialState),
        loginForm: formReducer('login', initialState),
      });
      const handleSubmit = (values) => {
        if (get(values, 'foo') !== 'changed') {
          store.dispatch(actions.setValidity('login', {
            correctDetails: false,
          }));
        }
      };

      let input;
      let formNode;

      beforeEach(() => {
        const form = testRender(
          <Form model="login" onSubmit={handleSubmit}>
            <Field model="login.foo">
              <input />
            </Field>
          </Form>, store);

        input = getByTag(form, 'input');
        formNode = getByTag(form, 'form');
      });

      it('should revalidate after being set invalid', () => {
        fireEvent.submit(formNode);

        assert.isFalse(store.getState().loginForm.$form.valid);

        changeValue(input, 'changed');

        fireEvent.submit(formNode);

        assert.isTrue(store.getState().loginForm.$form.valid);
      });
    });

    describe('form reducer name isolation', () => {
      const store = testCreateStore({
        user: modelReducer('user'),
        userForm: formReducer('user'),
        userEx: modelReducer('userEx'),
        userExForm: formReducer('userEx'),
      });

      const isRequired = (val) => val && val.length;

      class UserForm extends React.Component {
        componentDidMount() {
          store.dispatch(actions.change('userEx', { username: '', email: '' }));
        }

        render() {
          return (
            <Form
              model="userEx"
              validators={{
                username: isRequired,
                email: isRequired,
              }}
            >
              <Field model="userEx.username">
                <input type="text" />
              </Field>

              <Field model="userEx.email">
                <input type="text" />
              </Field>
            </Form>
          );
        }
      }

      beforeEach(() => {
        renderTree(
          <Provider store={store}>
            <UserForm />
          </Provider>
        );
      });

      it('the similarly-named userEx form should not be valid in presence of'
        + 'valid user form', () => {
        assert.isFalse(store.getState().userExForm.$form.valid);
      });
    });

    describe('field validation and external changes', () => {
      const initialState = getInitialState({
        foo: '',
        bar: '',
      });
      const store = testCreateStore({
        test: modelReducer('test', initialState),
        testForm: formReducer('test', initialState),
      });

      it('should validate form on external (async) change', () => {
        const required = (val) => val && val.length;

        renderTree(
          <Provider store={store}>
            <Form model="test">
              <Field
                model="test.foo"
                validators={{ required }}
              >
                <input type="text" />
              </Field>
              <Field
                model="test.bar"
                validators={{ required }}
              >
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        assert.isFalse(store.getState().testForm.$form.valid);

        store.dispatch(actions.change('test', {
          foo: 'foo valid',
          bar: 'bar valid',
        }));

        assert.isTrue(store.getState().testForm.$form.valid);
      });
    });

    xdescribe('reset event on form', () => {
      it('should reset the model on the onReset event', () => {
        const initialState = getInitialState({ foo: '' });
        const store = testCreateStore({
          test: modelReducer('test', initialState),
          testForm: formReducer('test', initialState),
        });

        const form = renderTree(
          <Provider store={store}>
            <Form model="test">
              <Field model="test.foo">
                <input type="text" />
              </Field>
              <button type="reset" />
            </Form>
          </Provider>
        );

        const input = getByTag(form, 'input');
        const reset = getByTag(form, 'button');

        changeValue(input, 'changed');

        assert.equal(get(store.getState().test, 'foo'), 'changed');

        fireEvent.click(reset);

        assert.equal(get(store.getState().test, 'foo'), '');
      });
    });

    describe('programmatically submitting', () => {
      it('the form node should be able to be submitted with submit()', () => {
        const initialState = getInitialState({ foo: '' });
        const store = testCreateStore({
          test: modelReducer('test', initialState),
          testForm: formReducer('test', initialState),
        });

        const handleSubmit = sinon.spy((val) => val);

        const app = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              onSubmit={handleSubmit}
            >
              <Field
                model="test.foo"
              >
                <input type="text" />
              </Field>
            </Form>
          </Provider>
        );

        const form = getByTag(app, 'form');

        form.submit();

        assert.isTrue(handleSubmit.calledOnce);
      });
    });

    it('the form node should be able to be referenced', () => {
      const initialState = getInitialState({ foo: '' });
      const store = testCreateStore({
        test: modelReducer('test', initialState),
        testForm: formReducer('test', initialState),
      });

      const handleSubmit = sinon.spy((val) => val);

      class App extends React.Component {
        attachNode(node) {
          // getRef passes the form's DOM node directly (the library assigns a
          // .submit() helper onto it). react-redux 9 connected components do
          // not forward React refs, so use the library's getRef API.
          this.node = node;
        }

        handleClick() {
          this.node.submit();
        }

        render() {
          return (
            <div>
              <Form
                model="test"
                onSubmit={handleSubmit}
                getRef={this.attachNode.bind(this)}
              >
                <Field
                  model="test.foo"
                >
                  <input type="text" />
                </Field>
              </Form>
              <button onClick={this.handleClick.bind(this)} />
            </div>
          );
        }
      }

      const app = renderTree(
        <Provider store={store}>
          <App />
        </Provider>
      );

      const button = getByTag(app, 'button');

      fireEvent.click(button);

      assert.isTrue(handleSubmit.calledOnce);
    });

    describe('function as children', () => {
      const initialState = getInitialState({ foo: 'bar' });
      const store = testCreateStore({
        test: modelReducer('test', initialState),
        testForm: formReducer('test', initialState),
      });

      let form;
      let input;

      beforeEach(() => {
        form = testRender(
          <Form model="test">
            {(formValue) =>
              <Field model={`${formValue.$form.model}.foo`}>
                <input className={formValue.foo.focus ? 'focused' : ''} />
              </Field>
            }
          </Form>, store);

        input = getByTag(form, 'input');
      });

      it('treats the return value as expected with normal children', () => {
        assert.equal(input.value, 'bar');

        changeValue(input, 'testing');

        assert.equal(input.value, 'testing');
        assert.equal(get(store.getState().test, 'foo'), 'testing');
      });

      it('rerenders the function when the form value changes', () => {
        assert.throws(() => getByClass(form, 'focused'));

        fireEvent.focus(input);

        assert.isTrue(store.getState().testForm.foo.focus);

        assert.ok(getByClass(form, 'focused'));
      });
    });

    describe('validation on validation prop change', () => {
      const initialState = getInitialState({
        foo: '',
        bar: '',
      });
      // Fresh store per test: the counters track validations from a single
      // mount, but RTL remounts per test and a shared/persisted store causes
      // an extra revalidation pass on remount. A per-test store reproduces the
      // shim suite's single-mount semantics exactly.
      let store;

      let timesOneValidationCalled = 0;
      let timesTwoValidationCalled = 0;

      class ValidationChanger extends React.Component {
        constructor() {
          super();
          this.state = { validateOne: true };
        }

        toggleValidateOne = () => {
          this.setState({ validateOne: !this.state.validateOne });
        };

        validators() {
          if (this.state.validateOne) {
            return {
              foo: () => {
                timesOneValidationCalled += 1;
                return true;
              },
            };
          }
          return {
            foo: () => {
              timesTwoValidationCalled += 1;
              return true;
            },
          };
        }

        render() {
          return (
            <Provider store={store}>
              <Form model="test" validators={this.validators()}>
                <Field model="test.foo">
                  <input type="text" />
                </Field>
                <button onClick={this.toggleValidateOne}>Toggle One Validate</button>
              </Form>
            </Provider>
          );
        }
      }

      let toggleButton;
      let formNode;

      beforeEach(() => {
        // The shim suite rendered once and asserted on counters incremented by
        // initial-load validation. RTL remounts per test, so reset the counters
        // at each mount to preserve the original single-mount intent.
        timesOneValidationCalled = 0;
        timesTwoValidationCalled = 0;
        store = testCreateStore({
          testForm: formReducer('test'),
          test: modelReducer('test', initialState),
        });
        const form = renderTree(<ValidationChanger />);

        [toggleButton] = getAllByTag(form, 'button');
        formNode = getByTag(form, 'form');
      });

      it('should validate form validators initially on load', () => {
        assert.equal(timesOneValidationCalled, 1);
        assert.equal(timesTwoValidationCalled, 0);
      });

      it('should revalidate on form validators changing', () => {
        // The toggle <button> has no explicit type, so it defaults to
        // type="submit". The shim's Simulate.click fires a synthetic click
        // only (no browser default), but jsdom honors the default action and
        // would submit the form, running an extra validation pass. Suppress the
        // click's default action so it stays a pure click, matching the shim.
        // (preventDefault on the click cancels the would-be form submission;
        // the React onClick handler that toggles the validators still runs.)
        const preventSubmit = (e) => e.preventDefault();
        toggleButton.addEventListener('click', preventSubmit);

        fireEvent.click(toggleButton);

        toggleButton.removeEventListener('click', preventSubmit);

        assert.equal(timesOneValidationCalled, 1);
        assert.equal(timesTwoValidationCalled, 1);
      });
    });

    describe('validation of nested/deep model values', () => {
      const initialState = getInitialState({
        items: [
          { name: 'one' },
          { name: 'two' },
        ],
      });
      const store = testCreateStore({
        testForm: formReducer('test', initialState),
        test: modelReducer('test', initialState),
      });

      let formElement;
      let input2;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              validators={{
                'items[].name': (name) => name && name.length,
              }}
            >
            {get(initialState, 'items').map((item, i) =>
              <Control model={`test.items[${i}].name`} key={`test.items[${i}].name`} />
            )}
            </Form>
          </Provider>
        );
        formElement = getByTag(form, 'form');

        [, input2] = getAllByTag(form, 'input');
      });

      it('should initially validate each item', () => {
        const { $form, items } = store.getState().testForm;
        assert.isTrue(items[0].name.valid);
        assert.isTrue(items[1].name.valid);
        assert.isTrue($form.valid);
      });

      it('after submit should stay valid', () => {
        fireEvent.submit(formElement);
        const { $form, items } = store.getState().testForm;

        assert.isTrue(items[0].name.valid);
        assert.isTrue(items[1].name.valid);
        assert.isTrue($form.valid);
      });

      it('should check validity of each item on change', () => {
        changeValue(input2, '');
        const { $form, items } = store.getState().testForm;

        assert.isTrue(items[0].name.valid);
        assert.isFalse(items[1].name.valid);
        assert.isFalse($form.valid);
      });
    });

    describe('submit after field invalid', () => {
      const initialState = getInitialState({ username: '' });
      const store = testCreateStore({
        login: modelReducer('login', initialState),
        loginForm: formReducer('login', initialState),
      });
      const handleSubmit = sinon.spy((val) => val);

      let formNode;
      let input;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="login"
              onSubmit={handleSubmit}
              validators={{ username: (val) => !!val }}
              validateOn="submit"
            >
              <Field model="login.username">
                <input />
              </Field>
            </Form>
          </Provider>
        );

        formNode = getByTag(form, 'form');
        input = getByTag(form, 'input');
      });

      it('should be invalid after initial submit', () => {
        fireEvent.submit(formNode);

        assert.isTrue(handleSubmit.callCount === 0);

        assert.isFalse(store.getState().loginForm.$form.valid);
        assert.isFalse(store.getState().loginForm.username.valid);
      });

      it('should submit after found to be valid', () => {
        // In the shim suite these two its shared a single mount, so this case
        // ran after the prior submit had already validated `username` invalid.
        // RTL remounts per test (resetting per-field validity), so reproduce
        // that precondition by submitting the still-invalid form first. This
        // leaves `username.valid` false without calling onSubmit (form invalid),
        // matching the state the original relied on.
        fireEvent.submit(formNode);
        assert.isTrue(handleSubmit.callCount === 0);

        changeValue(input, 'changed');

        assert.isFalse(store.getState().loginForm.username.valid,
          'should not be valid yet');

        fireEvent.submit(formNode);

        assert.isTrue(store.getState().loginForm.$form.valid);
        assert.isTrue(store.getState().loginForm.username.valid);

        assert.isTrue(handleSubmit.calledOnce);
      });
    });

    describe('form-wide validation with no form validators', () => {
      const initialState = getInitialState({ foo: '', bar: '' });

      const store = testCreateStore({
        test: modelReducer('test', initialState),
        testForm: formReducer('test', initialState),
      });

      const required = (val) => !!(val && val.length);

      let foo;
      let bar;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form model="test">
              <Control model=".foo" validators={{ required }} />
              <Control model=".bar" validators={{ required }} />
            </Form>
          </Provider>
        );

        [foo, bar] = getAllByTag(form, 'input');
      });

      it('should initially be invalid', () => {
        assert.isFalse(store.getState().testForm.$form.valid);
      });

      it('should still be invalid after only one field made valid', () => {
        changeValue(foo, 'changed');

        assert.isTrue(store.getState().testForm.foo.valid);
        assert.isFalse(store.getState().testForm.$form.valid);
      });

      it('should be valid after only both fields are made valid', () => {
        changeValue(foo, 'changed');
        changeValue(bar, 'changed');

        assert.isTrue(store.getState().testForm.foo.valid);
        assert.isTrue(store.getState().testForm.bar.valid);
        assert.isTrue(store.getState().testForm.$form.valid);
      });
    });

    describe('form validation as function', () => {
      const initialState = getInitialState({
        items: [
          { name: 'one' },
          { name: 'two' },
          { name: 'three' },
          { name: 'four' },
        ],
      });
      const store = testCreateStore({
        testForm: formReducer('test', initialState),
        test: modelReducer('test', initialState),
      });

      let input1;
      let input2;
      let input3;
      let input4;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              validators={(model) => {
                const field1 = 'items[0].name';
                const field2 = 'items[1].name';
                const field4 = 'items[3].name';
                const hasValue = (value) => value && value.length;

                const field1Value = get(model, field1);
                const field2Value = get(model, field2);
                const field4Value = get(model, field4);

                const notRequired = () => Boolean(hasValue(field1Value) || hasValue(field2Value));
                const containsOne = field1Value.includes('one');
                const validations = {};

                validations[field1] = {
                  required: notRequired(),
                  needsOne: containsOne,
                };
                validations[field2] = {
                  required: notRequired(),
                };
                validations[field4] = {
                  required: hasValue(field4Value),
                };
                return validations;
              }}
              errors={{
                'items[2].name': (value) => (
                  value.includes('three')
                    ? false
                    : { invalidThree: 'invalid three' }
                ),
              }}
            >
              <Control model="test.items[0].name" />
              <Control model="test.items[1].name" />
              <Control model="test.items[2].name" />
              <Control
                model="test.items[3].name"
                validators={{
                  needsFour: (val) => val.includes('four'),
                }}
              />
            </Form>
          </Provider>
        );

        [input1, input2, input3, input4] = getAllByTag(form, 'input');
      });

      it('should initially validate each item', () => {
        const { $form, items } = store.getState().testForm;
        assert.isTrue(items[0].name.valid);
        assert.isTrue(items[1].name.valid);
        assert.isTrue($form.valid);
      });

      it('should check validity of each item on change', () => {
        changeValue(input2, '');
        const { $form, items } = store.getState().testForm;

        assert.isTrue(items[0].name.valid);
        assert.isTrue(items[1].name.valid);
        assert.isTrue($form.valid);

        changeValue(input1, '');

        const { $form: $form1, items: items1 } = store.getState().testForm;

        assert.isFalse(items1[0].name.valid);
        assert.isFalse(items1[1].name.valid);
        assert.isFalse($form1.valid);
      });

      it('should set validation type on change', () => {
        changeValue(input2, '');
        changeValue(input1, '');
        const { $form, items } = store.getState().testForm;

        assert.isFalse(items[0].name.validity.required);
        assert.isTrue(items[0].name.errors.required);
        assert.isFalse(items[1].name.validity.required);
        assert.isTrue(items[1].name.errors.required);
        assert.isFalse($form.valid);
      });

      it('should aggregate errors and validations.', () => {
        changeValue(input1, '');
        changeValue(input2, '');
        changeValue(input3, 'foo');
        const { $form, items } = store.getState().testForm;

        assert.isFalse(items[0].name.validity.required);
        assert.isFalse(items[0].name.validity.needsOne);

        assert.isTrue(items[0].name.errors.required);
        assert.isTrue(items[0].name.errors.needsOne);

        assert.isFalse(items[1].name.validity.required);
        assert.isTrue(items[1].name.errors.required);

        assert.isFalse(items[2].name.validity.invalidThree);
        assert.equal(items[2].name.errors.invalidThree, 'invalid three');

        assert.isFalse($form.valid);
      });

      it('should aggregate form validations and field validations.', () => {
        changeValue(input4, '');

        const { $form, items } = store.getState().testForm;

        assert.isFalse(items[3].name.validity.required);
        assert.isFalse(items[3].name.validity.needsFour);

        assert.isTrue(items[3].name.errors.required);
        assert.isTrue(items[3].name.errors.needsFour);

        assert.isFalse($form.valid);
      });
    });

    describe('submit valid form no validators', () => {
      const initialState = getInitialState({ foo: '' });

      const store = testCreateStore({
        test: modelReducer('test', initialState),
        testForm: formReducer('test', initialState),
      });

      const handleSubmit = sinon.spy((val) => val);

      let formNode;

      beforeEach(() => {
        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              onSubmit={handleSubmit}
            >
              <Control model=".foo" />
            </Form>
          </Provider>
        );

        formNode = getByTag(form, 'form');
      });

      it('should initially be valid and not pending', () => {
        assert.isTrue(store.getState().testForm.$form.valid);
        assert.isFalse(store.getState().testForm.$form.pending);
      });

      it('should call onSubmit() prop and not set to pending after submitting', () => {
        fireEvent.submit(formNode);

        assert.isTrue(handleSubmit.calledOnce);

        assert.isFalse(store.getState().testForm.$form.pending);
        assert.isFalse(store.getState().testForm.$form.submitFailed);
      });
    });

    describe('triggering a submit remotely', () => {
      const initialState = getInitialState({ foo: '' });

      const store = testCreateStore({
        test: modelReducer('test', initialState),
        testForm: formReducer('test', initialState),
      });

      const handleSubmit = sinon.spy((val) => val);

      beforeEach(() => {
        renderTree(
          <Provider store={store}>
            <Form
              model="test"
              onSubmit={handleSubmit}
            >
              <Control model=".foo" />
            </Form>
          </Provider>
        );
      });

      it('should call onSubmit() prop when submit intent is remotely triggered', () => {
        store.dispatch(actions.submit('test'));

        assert.isTrue(handleSubmit.calledOnce);
      });
    });

    describe('onSubmitFailed() prop', () => {
      it('should call onSubmitFailed() prop if submit attempted with invalid form', () => {
        const initialState = getInitialState({ foo: '' });

        const store = testCreateStore({
          test: modelReducer('test', initialState),
          testForm: formReducer('test', initialState),
        });

        let handleSubmitFailedCalledWith = null;

        function handleSubmitFailed(val) {
          handleSubmitFailedCalledWith = val;
        }

        const form = renderTree(
          <Provider store={store}>
            <Form
              model="test"
              onSubmitFailed={handleSubmitFailed}
              validators={{
                foo: (val) => val.length,
              }}
            >
              <Control model=".foo" />
            </Form>
          </Provider>
        );

        const formNode = getByTag(form, 'form');

        fireEvent.submit(formNode);

        assert.containSubset(handleSubmitFailedCalledWith, {
          $form: {
            model: 'test',
            valid: false,
          },
          foo: {
            model: 'test.foo',
            valid: false,
            errors: true,
          },
        });

        assert.isFalse(store.getState().testForm.$form.pending);
        assert.isTrue(store.getState().testForm.$form.submitFailed);
      });
    });


    describe('form validation with models in collections', () => {
      it('validates if item in initialState', () => {
        const initialState = getInitialState({ test1: {} });

        const store = testCreateStore({
          test: modelReducer('tests', initialState),
          testForm: formReducer('tests', initialState),
        });

        let handleSubmitFailedCalledWith = null;

        function handleSubmitFailed(val) {
          handleSubmitFailedCalledWith = val;
        }

        const form = renderTree(
          <Provider store={store}>
            <Form
              model="tests.test1"
              onSubmitFailed={handleSubmitFailed}
              validators={{
                foo: (val) => val,
              }}
            >
              <Control model=".foo" />
            </Form>
          </Provider>
        );

        const formNode = getByTag(form, 'form');

        fireEvent.submit(formNode);

        assert.containSubset(handleSubmitFailedCalledWith, {
          $form: {
            model: 'tests.test1',
            valid: false,
          },
          foo: {
            model: 'tests.test1.foo',
            valid: false,
            errors: true,
          },
        });

        assert.isFalse(store.getState().testForm.test1.$form.pending);
        assert.isTrue(store.getState().testForm.test1.$form.submitFailed);
      });

      it('validates if item not in initialState', () => {
        const initialState = getInitialState({ test1: {} });

        const store = testCreateStore({
          test: modelReducer('tests', initialState),
          testForm: formReducer('tests', initialState),
        });

        let handleSubmitFailedCalledWith = null;

        function handleSubmitFailed(val) {
          handleSubmitFailedCalledWith = val;
        }

        const form = renderTree(
          <Provider store={store}>
            <Form
              model="tests.test2"
              onSubmitFailed={handleSubmitFailed}
              validators={{
                foo: (val) => val,
              }}
            >
              <Control model=".foo" />
            </Form>
          </Provider>
        );

        const formNode = getByTag(form, 'form');

        fireEvent.submit(formNode);

        assert.containSubset(handleSubmitFailedCalledWith, {
          $form: {
            model: 'tests.test2',
            valid: false,
          },
          foo: {
            model: 'tests.test2.foo',
            valid: false,
            errors: true,
          },
        });

        assert.isFalse(store.getState().testForm.test2.$form.pending);
        assert.isTrue(store.getState().testForm.test2.$form.submitFailed);
      });
    });


    describe('getDispatch() prop', () => {
      it('should provide dispatch to callback', (done) => {
        const initialState = getInitialState({ foo: '' });

        const store = testCreateStore({
          test: modelReducer('test', initialState),
          testForm: formReducer('test', initialState),
        });

        function handleGetDispatch(dispatch) {
          assert.isFunction(dispatch);

          dispatch(actions.setPending('test.foo'));

          assert.isTrue(store.getState().testForm.foo.pending);

          done();
        }

        renderTree(
          <Provider store={store}>
            <Form
              model="test"
              getDispatch={handleGetDispatch}
            />
          </Provider>
        );
      });
    });

    describe('deep async validity', () => {
      const initialState = getInitialState({ foo: '' });

      const store = testCreateStore({
        test: modelReducer('test', initialState),
        testForm: formReducer('test', initialState),
      });

      const handleSubmit = sinon.spy((val) => val);

      beforeEach(() => {
        renderTree(
          <Provider store={store}>
            <Form
              model="test"
              onSubmit={handleSubmit}
            >
              <Control model=".foo" />
            </Form>
          </Provider>
        );
      });

      beforeEach(() => {
        store.dispatch(actions.reset('test'));
      });

      it('should allow submit if non-async validity is valid', () => {
        store.dispatch(actions.setValidity('test.foo', { asyncValid: false }, { async: true }));
        store.dispatch(actions.setValidity('test.foo', { syncValid: false }, { merge: true }));

        assert.isFalse(store.getState().testForm.foo.valid);

        store.dispatch(actions.submit('test'));

        assert.isFalse(handleSubmit.calledOnce,
          'not called because sync validity is invalid');

        store.dispatch(actions.setValidity('test.foo', { syncValid: true }, { merge: true }));

        assert.isFalse(store.getState().testForm.foo.valid);

        store.dispatch(actions.submit('test'));

        assert.isTrue(handleSubmit.calledOnce,
          'called because sync validity is valid');
      });
    });

    describe('form and field combined validation', () => {
      it('should combine form and field validation', () => {
        const initialUserState = getInitialState({ name: '' });

        const store = createStore(combineForms({
          user: initialUserState,
        }));

        const app = renderTree(
          <Provider store={store}>
            <Form
              model="user"
              validators={() => ({ name: { formValidation: false } })}
              validateOn="submit"
            >
              <Field
                model=".name"
                validators={{ fieldValidation: (value) => value && value.length }}
                validateOn="blur"
              >
                <input type="text" />
              </Field>

              <button type="submit">Submit</button>
            </Form>
          </Provider>
        );

        const form = getByTag(app, 'form');

        fireEvent.submit(form);

        assert.deepEqual(store.getState().forms.user.name.validity, {
          fieldValidation: false,
          formValidation: false,
        });
      });
    });

    describe('form rendered via createPortal', () => {
      it('should NOT call onSubmit of outer form when inner form is submitted', () => {
        const initialState = getInitialState({
          foo: '',
        });
        const store = testCreateStore({
          testForm: formReducer('test'),
          test: modelReducer('test', initialState),
        });

        const onOuterSubmit = sinon.spy();
        const onInnerSubmit = sinon.spy();

        const portalTarget = document.createElement('div');

        const form = renderTree(
          <Provider store={store}>
            <Form model="test" onSubmit={onOuterSubmit}>
              {createPortal(
                <Form model="test" className="inner-form" onSubmit={onInnerSubmit} />,
                portalTarget,
              )}
            </Form>
          </Provider>
        );

        // Attach the portal target under the root container so a native submit
        // dispatched inside the portal reaches React's root-level event
        // delegation (React 18 delegates events at the createRoot container).
        form.appendChild(portalTarget);

        const formElement = getByClass(portalTarget, 'inner-form');

        fireEvent.submit(formElement);

        assert.isFalse(onOuterSubmit.called);
        assert.ok(onInnerSubmit.calledOnce);
      });
    });
  });
});
