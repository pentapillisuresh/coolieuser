import client from './client';

// GET /api/chats/:bookingId/messages
export const getMessages = (bookingId: number, params?: { page?: number; limit?: number }) =>
  client.get(`/chats/${bookingId}/messages`, { params });

// POST /api/chats/:bookingId/messages
export const sendMessage = (bookingId: number, message: string) =>
  client.post(`/chats/${bookingId}/messages`, { message });

// POST /api/chats/:bookingId/read
export const markAsRead = (bookingId: number) =>
  client.post(`/chats/${bookingId}/read`);