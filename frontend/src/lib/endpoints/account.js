import { authHeaders } from '../authStorage';
import { client, toErrorMessage } from '../apiClient';

export async function signupUser(payload) {
  try {
    const { data } = await client.post('/users', payload);
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Signup failed'));
  }
}

export async function loginUser(email, password) {
  try {
    const { data } = await client.post('/auth/login', { email, password });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Login failed'));
  }
}

export async function loginUserByEmail(email, password) {
  const auth = await loginUser(email, password);
  return auth.user;
}

export async function getMyAccount(userId) {
  try {
    const { data } = await client.get('/me/account', {
      headers: authHeaders(userId),
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to load account'));
  }
}

export async function hydrateAccountFromToken(token) {
  try {
    const { data } = await client.get('/me/account', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to hydrate your account'));
  }
}

export async function updateMyAccount(userId, payload) {
  try {
    const { data } = await client.patch('/me/account', payload, {
      headers: authHeaders(userId),
    });
    return data;
  } catch (error) {
    throw new Error(toErrorMessage(error, 'Failed to update account'));
  }
}
