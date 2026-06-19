import React, { PureComponent } from 'react';
import PropTypes from 'prop-types';
import FormContext from './form-context';

function resolveModel(model, parentModel) {
  if (parentModel) {
    if (model[0] === '.' || model[0] === '[') {
      return `${parentModel}${model}`;
    }

    if (typeof model === 'function') {
      return (state) => model(state, parentModel);
    }
  }

  return model;
}

export default function wrapWithModelResolver(WrappedComponent) {
  class ResolvedModelWrapper extends PureComponent {
    render() {
      const { model: parentModel, localStore } = this.context;
      const resolvedModel = resolveModel(
        this.props.model,
        parentModel);

      return (<WrappedComponent
        {...this.props}
        model={resolvedModel}
        store={localStore || undefined}
      />);
    }
  }

  ResolvedModelWrapper.displayName = `Modeled(${WrappedComponent.displayName})`;

  ResolvedModelWrapper.propTypes = {
    model: PropTypes.any,
  };

  // Modern context replaces the legacy contextTypes; `this.context` becomes the
  // FormContext value object ({ model, localStore }) of the same shape.
  ResolvedModelWrapper.contextType = FormContext;

  return ResolvedModelWrapper;
}
