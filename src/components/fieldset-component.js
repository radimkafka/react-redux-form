import React, { Component } from 'react';
import PropTypes from 'prop-types';
import { connect } from 'react-redux';
import getModel from '../utils/get-model';
import omit from '../utils/omit';
import resolveModel from '../utils/resolve-model';
import FormContext from '../utils/form-context';

const propTypes = {
  model: PropTypes.string.isRequired,
  component: PropTypes.any,
  dispatch: PropTypes.func,
  store: PropTypes.shape({
    subscribe: PropTypes.func,
    dispatch: PropTypes.func,
    getState: PropTypes.func,
  }),
  storeSubscription: PropTypes.any,
};

class Fieldset extends Component {
  render() {
    const { component } = this.props;

    const allowedProps = omit(this.props, Object.keys(propTypes));

    const child = React.createElement(
      component,
      allowedProps);

    // Override the model for this subtree while preserving the localStore
    // inherited from an enclosing Form (Fieldset never provided localStore).
    const parent = this.context || {};

    return React.createElement(
      FormContext.Provider,
      { value: { model: this.props.model, localStore: parent.localStore || null } },
      child);
  }
}

Fieldset.displayName = 'Fieldset';

Fieldset.contextType = FormContext;

Fieldset.propTypes = propTypes;

Fieldset.defaultProps = {
  component: 'div',
};

function mapStateToProps(state, { model }) {
  const modelString = getModel(model, state);

  return {
    model: modelString,
  };
}

export default resolveModel(connect(mapStateToProps)(Fieldset));
