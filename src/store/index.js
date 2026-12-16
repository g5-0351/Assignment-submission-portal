import { configureStore } from '@reduxjs/toolkit'
import { assignmentsReducer, planReducer } from './slices'
import api from '../lib/api'
import { debounce } from '../lib/debounce'

// Save the plan to the database 600ms after the user stops changing it (debounce),
// so clicking "+" five times sends one request instead of five.
const savePlan = debounce((plan) => api.put('/plan', plan).catch(() => {}), 600)
const PLAN_ACTIONS = ['plan/addToPlan', 'plan/removeFromPlan', 'plan/setHours', 'plan/clearPlan']

// Middleware = code that runs on every dispatched action.
const planSaver = (storeApi) => (next) => (action) => {
  const result = next(action)
  if (PLAN_ACTIONS.includes(action.type)) savePlan(storeApi.getState().plan)
  return result
}

export const store = configureStore({
  reducer: {
    assignments: assignmentsReducer,
    plan: planReducer,
  },
  middleware: (getDefault) => getDefault().concat(planSaver),
})
