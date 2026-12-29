import client from './client';

export const createRefer = (
  data: { referrerId: number, referredId: number, status: 'pending' }
) => client.post(`/referral/track`, data);

/**
 * GET /api/referrals
 * Returns the logged-in user's referrals (as referrer).
 */
export const getMyReferrals = async (params = {}) => {
  const res = await client.get("/referral", { params });
  return res.data;
};