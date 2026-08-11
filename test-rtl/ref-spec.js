/* eslint react/no-multi-comp:0 react/jsx-no-bind:0 */
//
// RTL mirror of test/ref-spec.js
//
import { assert } from 'chai';
import React from 'react';
import { clearGetFormCache } from '../src/utils/get-form';

import { testCreateStore, testRender, getByTag } from './utils';

import {
  modelReducer,
  formReducer,
  Control,
  Form,
  LocalForm,
} from '../src';

describe('[RTL] getRef()', () => {
  const components = [
    [Control, 'input'],
    [Form, 'form'],
    [LocalForm, 'form'],
  ];

  const store = testCreateStore({
    test: modelReducer('test', {}),
    testForm: formReducer('test', {}),
  });

  beforeEach(() => {
    clearGetFormCache();
  });

  components.forEach(([RRFComponent, tag]) => {
    it(`should retrieve a component instance from ${RRFComponent.displayName}`, () => {
      let instance;

      function getRef(node) {
        instance = node;
      }

      const container = testRender(
        <RRFComponent
          model="test"
          getRef={getRef}
        />, store);

      const input = getByTag(container, tag);

      assert.equal(instance, input);
    });
  });
});
