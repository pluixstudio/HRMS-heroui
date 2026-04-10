"use client";

import * as React from "react";

const TOAST_LIMIT = 5;

export type ToastVariant = "default" | "success" | "error" | "info" | "warning";

export type ToasterToast = {
  id: string;
  title?: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
  open?: boolean;
};

const actionTypes = {
  ADD_TOAST: "ADD_TOAST",
  REMOVE_TOAST: "REMOVE_TOAST",
} as const;

type Action =
  | { type: typeof actionTypes.ADD_TOAST; toast: ToasterToast }
  | { type: typeof actionTypes.REMOVE_TOAST; toastId: string };

type State = { toasts: ToasterToast[] };

export const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case actionTypes.ADD_TOAST:
      return {
        ...state,
        toasts: [action.toast, ...state.toasts].slice(0, TOAST_LIMIT),
      };
    case actionTypes.REMOVE_TOAST:
      return {
        ...state,
        toasts: state.toasts.filter((t) => t.id !== action.toastId),
      };
    default:
      return state;
  }
};

const listeners: Array<(state: State) => void> = [];
let memoryState: State = { toasts: [] };

function dispatch(action: Action) {
  memoryState = reducer(memoryState, action);
  listeners.forEach((l) => l(memoryState));
}

function genId() {
  return `toast-${Math.random().toString(36).slice(2, 9)}`;
}

type ToastInput = Omit<ToasterToast, "id" | "open"> & { id?: string };

export function toast(input: ToastInput) {
  const id = input.id ?? genId();
  const variant = input.variant ?? "default";
  const duration =
    input.duration ?? (variant === "error" ? 6000 : 4000);

  dispatch({
    type: actionTypes.ADD_TOAST,
    toast: {
      ...input,
      id,
      open: true,
      variant,
      duration,
    },
  });

  return {
    id,
    dismiss: () => dispatch({ type: actionTypes.REMOVE_TOAST, toastId: id }),
  };
}

export function useToast() {
  const [state, setState] = React.useState<State>(memoryState);

  React.useEffect(() => {
    listeners.push(setState);
    return () => {
      const i = listeners.indexOf(setState);
      if (i > -1) listeners.splice(i, 1);
    };
  }, []);

  return {
    ...state,
    toast,
    dismiss: (toastId?: string) => {
      if (toastId) dispatch({ type: actionTypes.REMOVE_TOAST, toastId });
      else memoryState.toasts.forEach((t) => dispatch({ type: actionTypes.REMOVE_TOAST, toastId: t.id }));
    },
  };
}
