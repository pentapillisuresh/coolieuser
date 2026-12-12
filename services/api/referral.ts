import client from './client';

export const createRefer = (
  data: { referrerId: number, referredId: number, status: 'pending' }
) => client.post(`/referral/track`, data);

