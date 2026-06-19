import { createContext } from 'react';

// Replaces the library's legacy React context (removed in React 19). Carries
// the resolved parent `model` and the optional `localStore` down the tree.
// Defaults are null, which is behavior-identical to the old "no provider" case:
// resolveModel only branches when a parent model is truthy, and
// `store={localStore || undefined}` is unchanged when localStore is null.
const FormContext = createContext({ model: null, localStore: null });

FormContext.displayName = 'FormContext';

export default FormContext;
