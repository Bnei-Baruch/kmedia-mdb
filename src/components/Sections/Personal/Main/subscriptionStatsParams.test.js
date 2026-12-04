import { subscriptionStatsParams } from './SubscriptionsItem';

// Local times throughout, so the day boundaries hold in any timezone.
const NOW = new Date(2026, 2, 10, 12).getTime();

describe('subscriptionStatsParams', () => {
  it('counts from the last update until tomorrow, for a collection', () => {
    const params = subscriptionStatsParams({ collection_uid: 'c1', updated_at: '2026-03-01T08:00:00' }, NOW);

    expect(params).toEqual({
      start_date: '2026-03-01',
      end_date  : '2026-03-11',
      count_only: true,
      collection: ['c1']
    });
  });

  it('falls back to created_at and filters by content type', () => {
    const params = subscriptionStatsParams({ content_type: 'LESSON_PART', created_at: '2026-02-20T08:00:00' }, NOW);

    expect(params.start_date).toBe('2026-02-20');
    expect(params.content_type).toEqual(['LESSON_PART']);
    expect(params.collection).toBeUndefined();
  });

  it('updated today: the window starts tomorrow, so nothing is new', () => {
    const params = subscriptionStatsParams({ collection_uid: 'c1', updated_at: '2026-03-10T09:00:00' }, NOW);

    expect(params.start_date).toBe('2026-03-11');
    expect(params.end_date).toBe('2026-03-11');
  });
});
