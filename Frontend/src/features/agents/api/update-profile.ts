import { InferResponseType, InferRequestType } from 'hono/client';

import { useMutation } from '@tanstack/react-query';
import { client } from '@/lib/rpc';

/**
 * Custom hook to create an agent.
 *
 * @returns {object} - The mutation object containing the mutation function, loading state, and error state.
 */
type ResponseType = InferResponseType<
  typeof client.api.agent['update-profile'][':agentId']['$patch']
>;
type RequestType = InferRequestType<
  typeof client.api.agent['update-profile'][':agentId']['$patch']
>;

export const useUpdateProfile = () => {
  const mutation = useMutation<ResponseType, Error, RequestType>({
    mutationFn: async ({ json, param }) => {
      const response = await client.api.agent['update-profile'][':agentId'][
        '$patch'
      ]({
        json,
        param: { agentId: param.agentId },
      });
      console.log('response', response);
      return response.json();
    },
  });

  return mutation;
};
