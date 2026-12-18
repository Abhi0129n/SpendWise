import api from "./api";

/**
 * Send a user chat message and optional conversation history to SpendWise AI.
 */
export async function sendChatMessage(message, history = []) {
  const response = await api.post(
    "/api/chat",
    { message, history },
    { timeout: 35000 }
  );
  return response.data;
}
