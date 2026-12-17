select inquiry_id
from public.submit_client_inquiry_v2(
  '71e3cffc-7ae5-49c2-a4c1-9705c8a5cf21',
  'Concurrent Synthetic Client', 'concurrent@example.test', 'other',
  'A synthetic concurrent notification claim fixture.', null, null, null,
  true, repeat('e', 64)
);
