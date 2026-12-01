import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, delay, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { createQueryClient } from '../../../app/providers';
import { QUOTES_URL, server, setupMswServer } from '../../../test/msw-server';
import { QuotePage } from './QuotePage';

setupMswServer();

const quote = {
  quoteId: '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e',
  commissionRate: 0.0075,
  totalCommission: 2625,
};

const renderPage = () => {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={createQueryClient()}>
      <QuotePage />
    </QueryClientProvider>,
  );
  return user;
};

const fillForm = async (
  user: ReturnType<typeof userEvent.setup>,
  { amount = '350,000', term = '360', band = 'MEDIUM' } = {},
) => {
  if (amount) await user.type(screen.getByLabelText('Loan amount'), amount);
  if (term) await user.type(screen.getByLabelText('Loan term (months)'), term);
  if (band) await user.selectOptions(screen.getByLabelText('Risk band'), band);
};

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Generate Quote' }));

/**
 * Component checks with a mocked BFF. Validation messages, each error message and the full
 * journeys run against the real stack in tests/e2e; these cover what a browser test can't force
 * (server-side field errors) and keep one fast check per screen state.
 */
describe('QuotePage', () => {
  it('shows a field error when the user leaves the field, before submitting', async () => {
    const user = renderPage();
    const amount = screen.getByLabelText('Loan amount');
    await user.type(amount, '900');
    expect(screen.queryByText('Loan amount must be at least $1,000')).not.toBeInTheDocument();
    await user.tab();
    expect(await screen.findByText('Loan amount must be at least $1,000')).toBeInTheDocument();
    expect(amount).toHaveAttribute('aria-invalid', 'true');
  });
  it('shows a loading state, then the quote', async () => {
    let sentBody: unknown;
    server.use(
      http.post(QUOTES_URL, async ({ request }) => {
        sentBody = await request.json();
        await delay(50);
        return HttpResponse.json(quote);
      }),
    );
    const user = renderPage();
    await fillForm(user);
    await submit(user);

    const busyButton = screen.getByRole('button', { name: /Generating quote/ });
    expect(busyButton).toBeDisabled();

    const result = await screen.findByTestId('quote-result');
    expect(result).toHaveTextContent('$2,625.00');
    expect(result).toHaveTextContent('0.75%');
    expect(result).toHaveTextContent(quote.quoteId);
    expect(result).toHaveTextContent('For a $350,000.00 loan over 360 months, medium risk.');
    // "350,000" typed with a comma is sent as a number.
    expect(sentBody).toEqual({ loanAmount: 350_000, loanTermInMonths: 360, riskBand: 'MEDIUM' });
    expect(screen.getByRole('button', { name: 'Generate Quote' })).toBeEnabled();
  });

  it('shows a friendly error with a reference, and Try again recovers', async () => {
    let calls = 0;
    server.use(
      http.post(QUOTES_URL, () => {
        calls++;
        return calls === 1
          ? HttpResponse.json(
              {
                error: {
                  code: 'QUOTE_SERVICE_ERROR',
                  message: 'upstream exploded',
                  correlationId: 'ref-123',
                },
              },
              { status: 502 },
            )
          : HttpResponse.json(quote);
      }),
    );
    const user = renderPage();
    await fillForm(user);
    await submit(user);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("We couldn't generate a quote");
    expect(alert).toHaveTextContent('ref-123');
    expect(alert).not.toHaveTextContent('upstream exploded');

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByTestId('quote-result')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it('shows server-side field errors on the matching field', async () => {
    server.use(
      http.post(QUOTES_URL, () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'x',
              fieldErrors: { loanAmount: 'Amount rejected by server rules' },
            },
          },
          { status: 400 },
        ),
      ),
    );
    const user = renderPage();
    await fillForm(user);
    await submit(user);

    expect(await screen.findByText('Amount rejected by server rules')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Loan amount')).toHaveFocus());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
