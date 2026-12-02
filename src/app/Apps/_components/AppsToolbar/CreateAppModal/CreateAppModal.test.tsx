import React from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import renderComponent from 'testing/utils';
import { Apps as Hooks } from '@tapis/tapisui-hooks';
import CreateAppModal from './CreateAppModal';

jest.mock('@tapis/tapisui-hooks');
jest.mock('./Settings/AdvancedSettings', () => () => null);

describe('CreateAppModal', () => {
  let createApp: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    createApp = jest.fn();
    (Hooks.useCreateApp as jest.Mock).mockReturnValue({
      createApp,
      isLoading: false,
      error: null,
      reset: jest.fn(),
    });
    (Hooks.queryKeys as any) = { list: 'apps/list' };
  });

  it('moves from the overview to the form and confirms a successful app', async () => {
    renderComponent(<CreateAppModal toggle={jest.fn()} />);

    expect(screen.getByText('App Creation Overview')).toBeInTheDocument();
    expect(screen.queryByText('guided')).not.toBeInTheDocument();
    expect(screen.queryByText('json editor')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Create App Form')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Application ID/), {
      target: { value: 'my-app' },
    });
    fireEvent.change(screen.getByLabelText(/Container Image/), {
      target: { value: 'ghcr.io/example/my-app:1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create App' }));

    await waitFor(() => expect(createApp).toHaveBeenCalled());
    const [request, , callbacks] = createApp.mock.calls[0];
    expect(request.reqPostApp).toMatchObject({
      id: 'my-app',
      version: '1.0',
      containerImage: 'ghcr.io/example/my-app:1',
    });

    act(() => callbacks.onSuccess());

    expect(screen.getByText('App Created')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Open my-app:1.0' })
    ).toHaveAttribute('href', '/apps/my-app/1.0');
    expect(screen.getByText(/make public/)).toBeInTheDocument();
  });
});
