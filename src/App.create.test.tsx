// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from './App';

const mocks = vi.hoisted(() => ({
  currentUser: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('./features/composer/composerApi', async () => {
  const actual = await vi.importActual<typeof import('./features/composer/composerApi')>('./features/composer/composerApi');
  return { ...actual, USE_MOCK: false };
});
vi.mock('./features/rooms/auth', () => ({
  currentUser: mocks.currentUser,
  signOut: mocks.signOut,
  getCognitoJwt: vi.fn().mockResolvedValue('token'),
  signIn: vi.fn(),
  signUp: vi.fn(),
  confirmSignUp: vi.fn(),
  resendConfirmation: vi.fn(),
}));
vi.mock('./design/paperArt', async () => {
  const actual = await vi.importActual<typeof import('./design/paperArt')>('./design/paperArt');
  return { ...actual, installDefs: () => undefined };
});

const user = { userId: 'verified-user', email: 'friend@example.com', displayName: 'Friend' };

beforeEach(() => {
  mocks.currentUser.mockResolvedValue(user);
  window.history.replaceState({}, '', '/');
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('signed-in landing actions', () => {
  it('opens the create-room form from Create a room', async () => {
    render(<App />);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Create a room' }))[0]);
    expect(await screen.findByRole('heading', { name: 'Start a room' })).toBeTruthy();
    expect(screen.getByLabelText('Room name')).toBeTruthy();
  });

  it('opens the join-code form from Join a room', async () => {
    render(<App />);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Join a room' }))[0]);
    expect(await screen.findByLabelText('Room code or link')).toBeTruthy();
  });
});
