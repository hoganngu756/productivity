import { createContext } from 'react';

/** Opens the choice of subjects, which is for the whole app, from the menu of a view. */
export const OpenSubjectsContext = createContext<() => void>(() => {});
