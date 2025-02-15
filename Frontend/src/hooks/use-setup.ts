import { LOCAL } from '@/lib/constants/agent-data';
import { useEffect, useReducer } from 'react';

export type AgentSetup = {
  agentType: string;
  payment: boolean;
  formStep: number;
  evaluation: boolean;
};

const initialAgentSetup: AgentSetup = {
  agentType: '',
  payment: false,
  formStep: 0,
  evaluation: false,
};

type Action =
  | { type: 'SET_DEFAULT_STATE'; payload: AgentSetup }
  | { type: 'SET_FORM_STEP'; step: number }
  | { type: 'SELECT_TYPE'; agentType: string }
  | { type: 'BACK' }
  | { type: 'SKIP' }
  | { type: 'PAYMENT_SUCCESS' }
  | { type: 'EVALUATION_SUCCESS' }
  | { type: 'RESET_FORM_STEP' };

const initialState: AgentSetup = {
  agentType: '',
  payment: false,
  formStep: 2,
  evaluation: false,
};

const agentSetupReducer = (state: AgentSetup, action: Action): AgentSetup => {
  let newState;
  switch (action.type) {
    case 'SET_DEFAULT_STATE':
      return action.payload;
    case 'SET_FORM_STEP':
      newState = { ...state, formStep: action.step };
      localStorage.setItem(LOCAL.AGENT_SETUP, JSON.stringify(newState));
      return newState;
    case 'SELECT_TYPE':
      newState = {
        agentType: action.agentType,
        payment: false,
        formStep: 1,
        evaluation: false,
      };
      localStorage.setItem(LOCAL.AGENT_SETUP, JSON.stringify(newState));
      return newState;
    case 'BACK':
      newState = {
        ...state,
        formStep: state.formStep - 1,
        agentType: '',
        payment: false,
        evaluation: false,
      };
      localStorage.setItem(LOCAL.AGENT_SETUP, JSON.stringify(newState));
      return newState;
    case 'SKIP':
      newState = { ...state, formStep: 2 };
      localStorage.setItem(LOCAL.AGENT_SETUP, JSON.stringify(newState));
      return newState;
    case 'PAYMENT_SUCCESS':
      newState = { ...state, payment: true, formStep: 2 };
      localStorage.setItem(LOCAL.AGENT_SETUP, JSON.stringify(newState));
      return newState;
    case 'EVALUATION_SUCCESS':
      newState = { ...state, evaluation: true, formStep: 2 };
      localStorage.setItem(LOCAL.AGENT_SETUP, JSON.stringify(newState));
      return newState;
    case 'RESET_FORM_STEP':
      return initialAgentSetup;
    default:
      return state;
  }
};

export const useSetup = () => {
  const [agentSetup, dispatch] = useReducer(agentSetupReducer, initialState);

  useEffect(() => {
    const savedSetup = localStorage.getItem(LOCAL.AGENT_SETUP);
    if (savedSetup) {
      dispatch({ type: 'SET_DEFAULT_STATE', payload: JSON.parse(savedSetup) });
    } else {
      localStorage.setItem(LOCAL.AGENT_SETUP, JSON.stringify(initialState));
    }
  }, []);

  const setFormStep = (step: number) => {
    dispatch({ type: 'SET_FORM_STEP', step });
  };

  const onSelectType = (agentType: string) => {
    dispatch({ type: 'SELECT_TYPE', agentType });
  };

  const onBack = () => {
    dispatch({ type: 'BACK' });
  };

  const onSkip = () => {
    dispatch({ type: 'SKIP' });
  };

  const onPaymentSuccess = () => {
    dispatch({ type: 'PAYMENT_SUCCESS' });
  };

  const onEvaluationSuccess = () => {
    dispatch({ type: 'EVALUATION_SUCCESS' });
  };

  const resetFormStep = () => {
    dispatch({ type: 'RESET_FORM_STEP' });
  };

  return {
    formStep: agentSetup.formStep,
    agentSetup,
    onSelectType,
    onBack,
    onSkip,
    setFormStep,
    onPaymentSuccess,
    resetFormStep,
    onEvaluationSuccess,
  };
};
