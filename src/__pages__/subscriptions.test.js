import React from 'react';
import { screen, waitFor } from '@testing-library/react';

import { SubscriptionsItem } from '../components/Sections/Personal/Main/SubscriptionsItem';
import { mockServer } from '../testing/server';
import { renderPage } from '../testing/renderPage';

const item = { id: 1, collection_uid: 'col1', updated_at: '2020-01-01T10:00:00' };
const t    = k => k;


describe('Personal page: subscription card', () => {
  let server;
  afterEach(() => server.close());

  it('shows how many units are new since the last visit', async () => {
    server = mockServer([[/api\.test\/stats\/cu_class\?/, { total: 5 }]]);
    const { container } = renderPage(<SubscriptionsItem item={item} t={t}/>, { path: '/en/personal' });

    expect(await screen.findByText('personal.subsNewUnits - 5')).toBeTruthy();
    expect(container.querySelector('.ui.red.card')).toBeTruthy();

    const [url] = server.calls.filter(u => u.includes('stats/cu_class'));
    expect(url).toContain('start_date=2020-01-01');
    expect(url).toContain('count_only=true');
    expect(url).toContain('collection=col1');
  });

  it('no new units: green card, zero', async () => {
    server = mockServer([[/stats\/cu_class/, { total: 0 }]]);
    const { container } = renderPage(<SubscriptionsItem item={item} t={t}/>, { path: '/en/personal' });

    await waitFor(() => expect(server.calls.some(u => u.includes('stats/cu_class'))).toBe(true));
    expect(await screen.findByText('personal.subsNewUnits - 0')).toBeTruthy();
    expect(container.querySelector('.ui.green.card')).toBeTruthy();
  });

  it('two cards for the same subscription share one request', async () => {
    server = mockServer([[/stats\/cu_class/, { total: 2 }]]);
    renderPage(<><SubscriptionsItem item={item} t={t}/><SubscriptionsItem item={{ ...item }} t={t}/></>, { path: '/en/personal' });

    expect((await screen.findAllByText('personal.subsNewUnits - 2'))).toHaveLength(2);
    expect(server.calls.filter(u => u.includes('stats/cu_class'))).toHaveLength(1);
  });
});
