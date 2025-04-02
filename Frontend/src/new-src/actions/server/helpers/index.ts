"use server"

import * as AgentHelpers from './agents';
import * as AuthHelpers from './auth';
import * as OverviewHelpers from './overview';

// Export as an async function to comply with 'use server' requirements
export async function getHelpers() {
  return {
    AgentHelpers,
    AuthHelpers,
    OverviewHelpers
  };
}

